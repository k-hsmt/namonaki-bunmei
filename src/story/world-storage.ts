import {terrainProductionStoredMaxBytes} from '../terrain/terrain-production-contract-v1.js';
import {CLIMATE_WORLD_SAVE_KEY,ARCHITECTURE_WORLD_SAVE_KEY,worldSaveMode,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY,parseWorldSaveAsync,serializeWorldSave,validateWorldSave,type WorldSave} from './world-save.js';
import {CURRENT_SAVE_KEY,LEGACY_SAVE_KEYS} from './housing-persistence.js';
import {base64,unbase64,bounded} from './compressed-save-draft-review.js';
import {WORLD_SAVE_V11_KEY} from './world-save-v11.js';
/** Issue #40 D5-3a: a v11 world whose stored string would exceed the browser slot's 4MiB (the file export keeps 16MiB). */
export class StoredWorldTooLargeError extends Error {constructor(bytes:number){super(`Stored world is ${bytes} bytes (browser limit 4MiB)`);this.name='StoredWorldTooLargeError';}}
import {wireObject} from './generated-state-review.js';
const limit=16*1024*1024,format='namonaki-world-save-gzip';
export async function encodeWorldSave(save:WorldSave):Promise<{json:string;plain:string}>{
 const plain=serializeWorldSave(save),source=new TextEncoder().encode(plain);
 // v11: the 4MiB browser limit applies to the string actually stored, compressed or not.
 const storedLimit=(json:string)=>{if(save.version===11&&new TextEncoder().encode(json).length>terrainProductionStoredMaxBytes)throw new StoredWorldTooLargeError(new TextEncoder().encode(json).length);return json;};
 if(typeof CompressionStream!=='function')return {json:storedLimit(plain),plain};
 const compressed=await bounded(new Blob([source]).stream().pipeThrough(new CompressionStream('gzip')),limit);
 const json=JSON.stringify({format,version:save.version,schemaVersion:1,mode:worldSaveMode(save),encoding:'gzip-base64-v1',uncompressedBytes:source.length,data:base64(compressed)});
 if((save.version===8||save.version===10)&&json.length<plain.length&&new TextEncoder().encode(json).length>terrainProductionStoredMaxBytes)throw Error('Compressed terrain production exceeds 4MiB');
 return {json:storedLimit(json.length<plain.length?json:plain),plain};
}
export async function decodeWorldSave(json:string):Promise<WorldSave>{
 const {text,mode}=await decodeWorldSaveText(json);
 const save=await parseWorldSaveAsync(text);if(mode!==null&&worldSaveMode(save)!==mode)throw Error('World mode mismatch');return save;
}
/** The save's JSON text: the string itself, or the gzip envelope's payload (bounded by its declared size). */
export async function decodeWorldSaveText(json:string):Promise<{text:string;mode:string|null}>{
 if(typeof json!=='string'||new TextEncoder().encode(json).length>limit)throw Error('Stored world exceeds 16MiB');
 const raw:unknown=JSON.parse(json);if(!raw||typeof raw!=='object'||!('format' in raw)||raw.format!==format)return {text:json,mode:null};
 const d=wireObject(raw,['format','version','schemaVersion','mode','encoding','uncompressedBytes','data']);
 if(![5,6,7,8,9,10,11].includes(d.version as number)||d.schemaVersion!==1||!['generated','legacy-fixed'].includes(d.mode as string)||d.encoding!=='gzip-base64-v1'||!Number.isSafeInteger(d.uncompressedBytes)||Number(d.uncompressedBytes)<1||Number(d.uncompressedBytes)>limit||typeof DecompressionStream!=='function')throw Error('Unknown compressed world contract');
 if((d.version===8||d.version===9||d.version===10||d.version===11)&&(d.mode!=='generated'||new TextEncoder().encode(json).length>terrainProductionStoredMaxBytes))throw Error('Unknown or oversized compressed terrain world');
 const bytes=await bounded(new Blob([new Uint8Array(unbase64(d.data))]).stream().pipeThrough(new DecompressionStream('gzip')),Number(d.uncompressedBytes));
 if(bytes.length!==d.uncompressedBytes)throw Error('World length mismatch');const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),inner:unknown=JSON.parse(text);
 if(!inner||typeof inner!=='object'||!('version' in inner)||inner.version!==d.version)throw Error('Mixed world payload');
 return {text,mode:d.mode as string};
}
/** The browser slot an explicit save writes (v5 shares the v6 slot, as before). */
const slotOf=(save:WorldSave)=>save.version===11?WORLD_SAVE_V11_KEY:save.version===10?CLIMATE_WORLD_SAVE_KEY:save.version===8?TERRAIN_WORLD_SAVE_KEY:save.version===7?ECONOMIC_WORLD_SAVE_KEY:IRRIGATED_WORLD_SAVE_KEY;
export async function findWorldSave(read:(key:string)=>string|null):Promise<WorldSave|null>{
 for(const key of [CLIMATE_WORLD_SAVE_KEY,ARCHITECTURE_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY,WORLD_SAVE_KEY,CURRENT_SAVE_KEY,...LEGACY_SAVE_KEYS]){const raw=read(key);if(raw!==null)return decodeWorldSave(raw);}return null;
}
export async function storeWorldSave(storage:Pick<Storage,'setItem'>,save:WorldSave):Promise<{status:'saved'}|{status:'not-saved';exportJson:string}>{
 let encoded;try{encoded=await encodeWorldSave(save);}catch(error){if(save.version===8||save.version===10)return {status:'not-saved',exportJson:serializeWorldSave(save)};throw error;}try{storage.setItem(slotOf(save),encoded.json);return {status:'saved'};}catch{return {status:'not-saved',exportJson:encoded.plain};}
}

/** After a successful explicit save, these older-priority slots would shadow it.
 * The selected complete world must be written before the caller removes any slot.
 * Lower priority among these is removed first; old backups below the chosen key remain. */
export function higherPriorityWorldSaveKeys(save:WorldSave):readonly string[]{
 const key=slotOf(validateWorldSave(save));
 const order=[CLIMATE_WORLD_SAVE_KEY,ARCHITECTURE_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY];return order.slice(0,order.indexOf(key)).reverse();
}
