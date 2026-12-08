/**
 * Issue #40 D5-1b (docs/issue40-d5-design.md §18; Human decision: skip with a reason): saving is unavailable until v11.
 *
 * - The v10 save cannot carry a civilization-rule-v2 world (its reader rejects the state), so the production save
 *   refuses before writing. Tests of the save itself (round-trip, storage slots, tamper rejection) are kept and skipped
 *   with SAVE_UNAVAILABLE; D5-3a rewrites them for v11 and turns them on again.
 * - Tests that only used a save packet's hash to compare two worlds compare the same content without saving:
 *   `terrainDigest` hashes the wire content the v8 packet is made of (the payload `payloadHash` committed to), and
 *   `checkArchitectureInMemory` runs the reader's own recomputation (interaction check + full ledger recompute).
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {terrainProductionWireInternal} from '../../dist/terrain/terrain-production-wire-v1.js';
import {freezeReview} from '../../dist/irrigation/wire-v1.js';
import * as P from '../../dist/architecture/production-v1.js';
import * as I from '../../dist/architecture/interaction-v1.js';

export const SAVE_UNAVAILABLE='D5-1b: saving is unavailable until v11 (v10 cannot carry civilization-rule-v2); rewritten for v11 in D5-3a';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
/** The content of a terrain production world as its v8 packet carried it. */
export const terrainDigest=world=>sha(freezeReview(terrainProductionWireInternal(world)));
/** The architecture world: its terrain content and its ledger. */
export const architectureDigest=world=>sha({terrain:terrainDigest(world.terrain),architecture:world.architecture});
/** What loading a v9 packet checked, in memory: the interaction agrees with the world and the ledger is the full recompute. */
export function checkArchitectureInMemory(world){
 I.verifyInteraction(world.architecture.interaction,world.terrain,0);
 assert.equal(JSON.stringify(P.expectedArchitectureLedger(world.terrain,world.architecture.interaction)),JSON.stringify(world.architecture),'the ledger is the full recompute');
}
