/**
 * Issue #40 D5-3a (docs/issue40-d5-design.md §21): helpers for the tests of the v11 world save.
 *
 * - `saveText(world)` is what the browser slot would hold (gzip envelope or plain) and `fileText(world)` the exported file.
 * - `readText(text)` reads a slot or file the way the production UI does (no cached packet is reused).
 * - `resealed(packet, change)` applies `change` to a copy and recomputes `payloadHash`, so the test reaches the checks
 *   behind the commitment (the proofs and the derived hashes) instead of stopping at the hash.
 * - `savedClaiming(packet, ledger)` is a save that claims another architecture ledger: v11 does not store the ledger,
 *   only its hash, so a changed ledger can only be presented this way (§21.2: a hash cannot restore the ledger).
 */
import assert from 'node:assert/strict';
import {prepareWorldSaveV11,readWorldSaveV11,validateWorldSaveV11,restoreWorldSaveV11,canonicalHashInternal,compareRestoredWorldInternal} from '../../dist/story/world-save-v11.js';
import {openWorldSaveText,prepareCheckedWorldSave} from '../../dist/story/production-storage.js';
import {encodeWorldSave} from '../../dist/story/world-storage.js';
import {terrainRevisionHash} from '../../dist/terrain/terrain-revision-wire-v1.js';
import {architectureProductionSession} from '../../dist/story/world-view.js';

export const fileText=async world=>JSON.stringify(await prepareWorldSaveV11(world));
export const saveText=async world=>(await encodeWorldSave(await prepareWorldSaveV11(world))).json;
export const readText=async text=>restoreWorldSaveV11(await openWorldSaveText(text));
/** Issue #40 D5-2a (§24.2): a session's v11 packet, and a session opened from a save text (the production path). */
export const saveSession=session=>prepareWorldSaveV11(session.architecture);
export const openSession=async text=>architectureProductionSession(await readText(text));
/** Saves, reads back from the stored text and checks the restored world is the same (the pre-write check). */
export async function roundTrip(world){
 const checked=await prepareCheckedWorldSave(world);const restored=await readText(checked.stored??checked.file);
 await compareRestoredWorldInternal(world,restored);return {checked,restored};
}
export async function resealed(packet,change){
 const d=JSON.parse(JSON.stringify(packet));change(d);const {payloadHash:_,...content}=d;d.payloadHash=await terrainRevisionHash(content);return d;
}
/** A save claiming `ledger` (a changed copy of the world's) as its architecture ledger. */
export async function savedClaiming(packet,ledger){const hash=await canonicalHashInternal(ledger);assert.notEqual(hash,packet.derivedHashes.architecture,'the change must change the ledger');return resealed(packet,d=>{d.derivedHashes.architecture=hash;});}
export {prepareWorldSaveV11,readWorldSaveV11,validateWorldSaveV11,restoreWorldSaveV11};
