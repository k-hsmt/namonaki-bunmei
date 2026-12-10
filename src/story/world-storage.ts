/**
 * Issue #40 D5-2a Q2 (docs/issue40-d5-design.md §25): the envelope of the earlier world saves (v5–v10), kept for the
 * lower-layer tests and audits of those worlds. The browser slot search and write of earlier versions (findWorldSave,
 * storeWorldSave, higherPriorityWorldSaveKeys) are removed: the production slots are production-storage.ts.
 */
import {worldSaveMode,parseWorldSaveAsync,serializeWorldSave,type WorldSave} from './world-save.js';
import {encodeSaveEnvelope,decodeWorldSaveText,StoredWorldTooLargeError} from './world-save-envelope.js';
export {decodeWorldSaveText,StoredWorldTooLargeError};
export async function encodeWorldSave(save:WorldSave):Promise<{json:string;plain:string}>{
 return encodeSaveEnvelope(serializeWorldSave(save),save.version,worldSaveMode(save));
}
export async function decodeWorldSave(json:string):Promise<WorldSave>{
 const {text,mode}=await decodeWorldSaveText(json);
 const save=await parseWorldSaveAsync(text);if(mode!==null&&worldSaveMode(save)!==mode)throw Error('World mode mismatch');return save;
}
