/**
 * Issue #40 D5-3a (docs/issue40-d5-design.md §20.4, §21): the browser persistence of the production UI, v11 only.
 *
 *  - Slot `namonaki-story-v11` is the only one opened. A slot that does not open is reported; no other slot is opened in
 *    its place. Older slots (v10 and before, the current and legacy keys) are never read as worlds: their raw strings can
 *    be exported as they are and deleted only by an explicit, confirmed request. Nothing is deleted automatically.
 *  - Writing: the v11 packet (≤16MiB) is encoded as it will be stored (gzip envelope or plain, ≤4MiB), then that very
 *    string is decoded and read again by the v11 reader (no validated object is reused) and the restored world is
 *    compared with the world being saved. Only then is the slot written, once. Any failure leaves the world and every
 *    slot as they were.
 *  - A file to export is the plain packet (≤16MiB), checked the same way; nothing else is offered as a restorable file.
 */
import {CLIMATE_WORLD_SAVE_KEY,ARCHITECTURE_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY,WORLD_SAVE_KEY} from './world-save.js';
import {CURRENT_SAVE_KEY,LEGACY_SAVE_KEYS} from './housing-persistence.js';
import {encodeWorldSave,decodeWorldSaveText,StoredWorldTooLargeError} from './world-storage.js';
import {WORLD_SAVE_V11_KEY,WORLD_SAVE_V11_MAX_BYTES,prepareWorldSaveV11,readWorldSaveV11,restoreWorldSaveV11,compareRestoredWorldInternal,WorldSaveTooLargeError,type WorldSaveV11} from './world-save-v11.js';

export {WORLD_SAVE_V11_KEY,WorldSaveTooLargeError,StoredWorldTooLargeError};
/** Every slot an earlier version may have written (never opened as a world). */
export const OLD_WORLD_SAVE_KEYS:readonly string[]=Object.freeze([...new Set([CLIMATE_WORLD_SAVE_KEY,ARCHITECTURE_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY,WORLD_SAVE_KEY,CURRENT_SAVE_KEY,...LEGACY_SAVE_KEYS])].filter(k=>k!==WORLD_SAVE_V11_KEY));
/** A save (slot or file) of an earlier version: not opened, not converted. */
export class OldWorldSaveError extends Error {constructor(version:unknown){super(`A world save of an earlier version (${String(version)}); start a new world`);this.name='OldWorldSaveError';}}
/** A v11 save that could not be read (corrupt, changed or failing a check). Its value is left as it is. */
export class UnreadableWorldSaveError extends Error {constructor(cause:unknown){super('The saved world could not be opened: '+(cause instanceof Error?cause.message:String(cause)));this.name='UnreadableWorldSaveError';}}
/** The packet read back from what would be stored differs from the world (the slot is not written). */
export class WorldSaveCheckError extends Error {constructor(cause:unknown){super('The save could not be confirmed: '+(cause instanceof Error?cause.message:String(cause)));this.name='WorldSaveCheckError';}}

const bytesOf=(text:string)=>new TextEncoder().encode(text).length;
export interface OldSlot {readonly key:string;readonly bytes:number}
/** What the browser holds: the v11 slot's raw string and the earlier slots present (keys only; nothing is parsed). */
export function inspectWorldSlots(read:(key:string)=>string|null):{readonly current:string|null;readonly old:readonly OldSlot[]}{
 const old:OldSlot[]=[];for(const key of OLD_WORLD_SAVE_KEYS){const raw=read(key);if(raw!==null)old.push({key,bytes:bytesOf(raw)});}
 return {current:read(WORLD_SAVE_V11_KEY),old};
}
/** The version a save text declares (gzip envelope or plain; the earliest saves had no format). Never decompressed. */
export function declaredWorldSaveVersion(text:string):unknown {
 let raw:unknown;try{raw=JSON.parse(text);}catch{return undefined;}
 return raw&&typeof raw==='object'&&!Array.isArray(raw)&&'version' in raw?(raw as {version:unknown}).version:undefined;
}
/**
 * Opens a v11 save text (a slot's value or a file). An earlier version is refused by its declared version alone
 * (OldWorldSaveError); a v11 text that fails any check is UnreadableWorldSaveError.
 */
export async function openWorldSaveText(text:string):Promise<WorldSaveV11>{
 const version=declaredWorldSaveVersion(text);
 if(version!==11){if(typeof version==='number'&&version<11)throw new OldWorldSaveError(version);throw new UnreadableWorldSaveError('unknown save');}
 try{const {text:inner}=await decodeWorldSaveText(text);return await readWorldSaveV11(JSON.parse(inner));}
 catch(error){throw new UnreadableWorldSaveError(error);}
}
export interface CheckedWorldSave {
 readonly packet:WorldSaveV11;
 /** The string for the browser slot, or null when it would exceed 4MiB (the file export is still available). */
 readonly stored:string|null;
 /** The plain packet for a file (≤16MiB), checked like the stored string. */
 readonly file:string;
}
/** Prepares and checks a save of the world; throws WorldSaveTooLargeError (>16MiB) or WorldSaveCheckError. */
export async function prepareCheckedWorldSave(world:Parameters<typeof prepareWorldSaveV11>[0]):Promise<CheckedWorldSave>{
 const packet=await prepareWorldSaveV11(world);
 let stored:string|null,file:string;
 try{const encoded=await encodeWorldSave(packet);stored=encoded.json;file=encoded.plain;}
 catch(error){if(!(error instanceof StoredWorldTooLargeError))throw error;stored=null;file=JSON.stringify(packet);}
 if(bytesOf(file)>WORLD_SAVE_V11_MAX_BYTES)throw new WorldSaveTooLargeError(bytesOf(file));
 try{
  // Read back from the very text: the stored string when there is one (its payload must be the file text), else the file.
  const {text}=await decodeWorldSaveText(stored??file);if(text!==file)throw Error('the stored payload differs from the file');
  const restored=restoreWorldSaveV11(await readWorldSaveV11(JSON.parse(text)));
  await compareRestoredWorldInternal(world,restored);
 }catch(error){throw new WorldSaveCheckError(error);}
 return {packet,stored,file};
}
/** Writes a checked save to the v11 slot (one setItem). A refused write leaves the slot as it was. */
export function writeCheckedWorldSave(storage:Pick<Storage,'setItem'>,save:CheckedWorldSave):'saved'|'too-large-for-browser'|'storage-failed'{
 if(save.stored===null)return 'too-large-for-browser';
 try{storage.setItem(WORLD_SAVE_V11_KEY,save.stored);return 'saved';}catch{return 'storage-failed';}
}
/** Whether the v11 slot holds a save that opens (the save button asks before replacing one that does not). */
export async function currentSlotOpens(text:string|null):Promise<boolean>{
 if(text===null)return true;
 try{await openWorldSaveText(text);return true;}catch{return false;}
}
/** The raw value of a slot, for a file, exactly as stored (no decompression, no check). */
export function rawSlotFile(read:(key:string)=>string|null,key:string):string|null {
 if(key!==WORLD_SAVE_V11_KEY&&!OLD_WORLD_SAVE_KEYS.includes(key))throw Error('Unknown save slot');return read(key);
}
/** Deletes earlier-version slots the person confirmed (never the v11 slot). */
export function deleteOldSlots(storage:Pick<Storage,'removeItem'>,keys:readonly string[]):void {
 for(const key of keys){if(!OLD_WORLD_SAVE_KEYS.includes(key))throw Error('Only an earlier-version slot can be deleted here');storage.removeItem(key);}
}
