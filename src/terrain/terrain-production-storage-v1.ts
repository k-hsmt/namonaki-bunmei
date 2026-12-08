/** Complete v8 preparation; gzip/import and browser keys use the normal WorldSave envelope. */
import {freezeReview} from '../irrigation/wire-v1.js';
import {terrainRevisionHash} from './terrain-revision-wire-v1.js';
import {terrainProductionWireInternal,type TerrainProductionSave} from './terrain-production-wire-v1.js';
import {terrainProductionMaxBytes} from './terrain-production-contract-v1.js';
import {knownTerrainProductionWorldInternal,ownTerrainProductionPacketInternal} from './terrain-production-owned-internal.js';
import type {TerrainProductionWorld} from './terrain-production-types-v1.js';
import {reviewOnlyWorldKeyInternal} from '../story/civilization-events.js';
/** Issue #40 D5-1b: saving is unavailable until v11 (D5-3a). */
export const TERRAIN_PRODUCTION_SAVE_UNAVAILABLE='Saving is unavailable until save format v11 (civilization-rule-v2); existing saves are untouched';
export async function prepareTerrainProductionSave(world:TerrainProductionWorld):Promise<TerrainProductionSave>{
 knownTerrainProductionWorldInternal(world);if(reviewOnlyWorldKeyInternal(world)!==undefined)throw Error('A world advanced with a review-only event policy cannot be saved');
 // Issue #40 D5-1b (approved unsaveable period): the v10 save does not carry civilization-rule-v2; saving returns with v11 (D5-3a).
 // This refuses before anything is written, so an existing save is never overwritten.
 throw Error(TERRAIN_PRODUCTION_SAVE_UNAVAILABLE);
 const payload=freezeReview(terrainProductionWireInternal(world)),packet={...payload,payloadHash:await terrainRevisionHash(payload)};if(new TextEncoder().encode(JSON.stringify(packet)).length>terrainProductionMaxBytes)throw Error('Terrain production exceeds 16MiB');return ownTerrainProductionPacketInternal(packet,world);
}
