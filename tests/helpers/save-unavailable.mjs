/**
 * Issue #40 D5-1b (docs/issue40-d5-design.md §18): in-memory digests of a world's content.
 *
 * - The save tests skipped in D5-1b were rewritten for v11 in D5-3a (§21.7) and use tests/helpers/world-save-v11.mjs.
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
