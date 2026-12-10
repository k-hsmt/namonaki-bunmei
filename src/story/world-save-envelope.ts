/**
 * Issue #40 D5-2a S1 (docs/issue40-d5-design.md §23.3, §24.2): the browser envelope of a save (the gzip wrapper and its
 * bounds) without the old save module. Moved unchanged from world-storage.ts; the v11 slot frame encodes and decodes
 * through this module, and world-storage.ts uses the same functions for the earlier versions.
 */
import {terrainProductionStoredMaxBytes} from '../terrain/terrain-production-contract-v1.js';
import {base64,unbase64,bounded} from './save-bytes.js';
import {wireObject} from './generated-state-review.js';
import {knownWorldSaveV11} from './world-save-v11-registry.js';
import type {WorldSaveV11} from './world-save-v11.js';
/** Issue #40 D5-3a: a v11 world whose stored string would exceed the browser slot's 4MiB (the file export keeps 16MiB). */
export class StoredWorldTooLargeError extends Error {constructor(bytes:number){super(`Stored world is ${bytes} bytes (browser limit 4MiB)`);this.name='StoredWorldTooLargeError';}}
const limit=16*1024*1024,format='namonaki-world-save-gzip';
/** The stored string (gzip envelope or plain) of a save's plain JSON. `version` and `mode` are the save's. */
export async function encodeSaveEnvelope(plain:string,version:number,mode:string):Promise<{json:string;plain:string}>{
 const source=new TextEncoder().encode(plain);
 // v11: the 4MiB browser limit applies to the string actually stored, compressed or not.
 const storedLimit=(json:string)=>{if(version===11&&new TextEncoder().encode(json).length>terrainProductionStoredMaxBytes)throw new StoredWorldTooLargeError(new TextEncoder().encode(json).length);return json;};
 if(typeof CompressionStream!=='function')return {json:storedLimit(plain),plain};
 const compressed=await bounded(new Blob([source]).stream().pipeThrough(new CompressionStream('gzip')),limit);
 const json=JSON.stringify({format,version,schemaVersion:1,mode,encoding:'gzip-base64-v1',uncompressedBytes:source.length,data:base64(compressed)});
 if((version===8||version===10)&&json.length<plain.length&&new TextEncoder().encode(json).length>terrainProductionStoredMaxBytes)throw Error('Compressed terrain production exceeds 4MiB');
 return {json:storedLimit(json.length<plain.length?json:plain),plain};
}
/** A validated v11 packet's stored string (the steps of world-storage.ts encodeWorldSave for version 11). */
export async function encodeWorldSaveV11(packet:WorldSaveV11):Promise<{json:string;plain:string}>{
 if(!knownWorldSaveV11(packet))throw Error('External v11 saves require the asynchronous reader');
 const plain=JSON.stringify(packet);if(new TextEncoder().encode(plain).length>limit)throw Error('World save exceeds 16MiB');
 return encodeSaveEnvelope(plain,11,'generated');
}
/** The save's JSON text: the string itself, or the gzip envelope's payload (bounded by its declared size). */
export async function decodeWorldSaveText(json:string):Promise<{text:string;mode:string|null}>{
 // D5-2a (§24.2): a missing slot (null) or another non-string value is not a size error.
 if(typeof json!=='string')throw Error('Stored world is not a text');
 if(new TextEncoder().encode(json).length>limit)throw Error('Stored world exceeds 16MiB');
 const raw:unknown=JSON.parse(json);if(!raw||typeof raw!=='object'||!('format' in raw)||raw.format!==format)return {text:json,mode:null};
 const d=wireObject(raw,['format','version','schemaVersion','mode','encoding','uncompressedBytes','data']);
 if(![5,6,7,8,9,10,11].includes(d.version as number)||d.schemaVersion!==1||!['generated','legacy-fixed'].includes(d.mode as string)||d.encoding!=='gzip-base64-v1'||!Number.isSafeInteger(d.uncompressedBytes)||Number(d.uncompressedBytes)<1||Number(d.uncompressedBytes)>limit||typeof DecompressionStream!=='function')throw Error('Unknown compressed world contract');
 if((d.version===8||d.version===9||d.version===10||d.version===11)&&(d.mode!=='generated'||new TextEncoder().encode(json).length>terrainProductionStoredMaxBytes))throw Error('Unknown or oversized compressed terrain world');
 const bytes=await bounded(new Blob([new Uint8Array(unbase64(d.data))]).stream().pipeThrough(new DecompressionStream('gzip')),Number(d.uncompressedBytes));
 if(bytes.length!==d.uncompressedBytes)throw Error('World length mismatch');const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),inner:unknown=JSON.parse(text);
 if(!inner||typeof inner!=='object'||!('version' in inner)||inner.version!==d.version)throw Error('Mixed world payload');
 return {text,mode:d.mode as string};
}
