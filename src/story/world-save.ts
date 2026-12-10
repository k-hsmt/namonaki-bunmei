import type {TerrainProductionSave} from '../terrain/terrain-production-wire-v1.js';
import {knownClimateWorldPacket,validateClimateWorldSave,PreClimateWorldError,type ClimateWorldSave} from '../climate/climate-world-v1.js';
export {CLIMATE_WORLD_SAVE_KEY,PreClimateWorldError,OutdatedWorldSaveError} from '../climate/climate-world-v1.js';
import {terrainProductionPacketWorldInternal} from '../terrain/terrain-production-owned-internal.js';
import {validateTerrainProductionSave} from '../terrain/terrain-production-history-v1.js';
import type {EconomicProductionSave} from '../irrigation/economic-production-wire-v1.js';
import {knownEconomicProductionPacketInternal} from '../irrigation/economic-production-owned-internal.js';
import {validateEconomicProductionSave} from '../irrigation/economic-production-history-v1.js';
import {assertProductionBoundary} from './trial-boundary.js';
import {validateCoupledVegetation,validateEnvironment,type CoupledVegetation,type EnvironmentHistory} from '../environment/history-v1.js';
import {validateProductionWorld,ownProductionWorld} from '../irrigation/production-history-v1.js';
import type {ProductionIrrigation} from '../irrigation/production-types-v1.js';
/** Production v5 contract. Versioned readers preserve compact v1 and organic v2 progression. */
import {validateVegetationHistory,type VegetationHistory} from '../vegetation/history-v1.js';
import {createGeneratedSaveDraft,validateGeneratedSaveDraft,restoreGeneratedSaveDraft,generatedDraftMaxBytes,type GeneratedSaveDraftReview} from './generated-save-draft-review.js';
import {migrateLegacySave,validateLegacySaveDraft,type LegacySaveDraft} from './legacy-terrain-save.js';
import type {GeneratedBridgeReview} from './generated-bridge-review.js';
import {wireObject,assertJsonWire} from './generated-state-review.js';
import {ARCHITECTURE_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY} from './save-slot-keys.js';
export {ARCHITECTURE_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY,ECONOMIC_WORLD_SAVE_KEY,WORLD_SAVE_KEY,IRRIGATED_WORLD_SAVE_KEY};
import {compactPlacementPolicy,organicPlacementPolicy,productionPlacementPolicy} from '../terrain/placement-policy-v1.js';
export {compactPlacementPolicy,organicPlacementPolicy,productionPlacementPolicy};
import type {WorldSaveV11} from './world-save-v11.js';
import {promoteGenerated,ownEnvironmentSave,productionCandidate,environmentSaveTemplate,parseProductionV6Async} from './production-origin-v6.js';
import {knownWorldSaveV11} from './world-save-v11-registry.js';
/** Issue #35 D2-d/D3: the normal new-world default from v0.7 (architecture-production-world-v1). */
/** v9 (pre-climate) slot: still looked up so an old save is reported, never read as the current world (B2a). */
export type GeneratedWorldSave=Omit<GeneratedSaveDraftReview,'format'|'status'|'progressionPolicy'|'rendererId'|'version'>&{
 readonly version:5|6;readonly format:'namonaki-world-save';readonly progressionPolicy:typeof productionPlacementPolicy|typeof organicPlacementPolicy|typeof compactPlacementPolicy;readonly rendererId:'generated-scene-v1'|'generated-scene-v2'|'generated-scene-v3'|'generated-scene-v4'|'generated-scene-v5'|'generated-scene-v6';readonly vegetation?:VegetationHistory|CoupledVegetation;readonly environment?:EnvironmentHistory;readonly irrigation?:ProductionIrrigation;readonly environmentAppearance?:'landscape-v2'|'landscape-v3';
};
export type LegacyWorldSave=Omit<LegacySaveDraft,'format'|'status'>&{readonly format:'namonaki-world-save'};
export type WorldSave=GeneratedWorldSave|LegacyWorldSave|EconomicProductionSave|TerrainProductionSave|ClimateWorldSave|WorldSaveV11;
/** v9 wraps a complete native v8 packet; its terrain mode is the nested world's. */
export function worldSaveMode(save:WorldSave):'generated'|'legacy-fixed'{return save.version===11?'generated':save.version===10?save.world.world.initialTerrain.mode:save.initialTerrain.mode;}
export function generatedWorld(save:WorldSave):save is GeneratedWorldSave|EconomicProductionSave|TerrainProductionSave|ClimateWorldSave|WorldSaveV11{return worldSaveMode(save)==='generated';}
function promoteLegacy(d:LegacySaveDraft):LegacyWorldSave {const {format:_,status:__,...payload}=d;return {...payload,format:'namonaki-world-save'};}
export function validateWorldSave(raw:unknown):WorldSave {
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===11){if(knownWorldSaveV11(raw))return raw;throw Error('External v11 saves require the asynchronous reader');}
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===10){if(knownClimateWorldPacket(raw))return raw;throw Error('External v10 saves require the asynchronous reader');}
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===9)throw new PreClimateWorldError(9);
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===8){if(terrainProductionPacketWorldInternal(raw))return raw as TerrainProductionSave;throw Error('External v8 saves require the asynchronous reader');}
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===7){if(knownEconomicProductionPacketInternal(raw))return raw as EconomicProductionSave;throw Error('External v7 saves require the asynchronous reader');}
 assertProductionBoundary(raw);
 if(raw&&typeof raw==='object'&&environmentSaveTemplate(raw)!==undefined)return raw as GeneratedWorldSave;
 if(raw&&typeof raw==='object'&&'version' in raw&&raw.version===6){const c=productionCandidate(raw);return ownEnvironmentSave(c.save,validateProductionWorld(c.world));}
 const d=wireObject(raw,['format','version','schemaVersion','initialTerrain','progressionPolicy','state'],['rendererId','landHistory','origin','vegetation','environment']);
 if(d.format!=='namonaki-world-save'||d.version!==5||d.schemaVersion!==1)throw Error('Unknown world save contract');
 const t=d.initialTerrain as {mode?:unknown}|null;
 if(t?.mode==='generated'){
  wireObject(d,['format','version','schemaVersion','initialTerrain','progressionPolicy','rendererId','landHistory','state'],['vegetation','environment']);
  const p=wireObject(d.progressionPolicy,['id','reservationMode','limits']);
  if(!['terrain-placement-v1','terrain-placement-v2','terrain-placement-v3'].includes(p.id as string)||p.reservationMode!=='field-only'||!['generated-scene-v1','generated-scene-v2','generated-scene-v3','generated-scene-v4','generated-scene-v5'].includes(d.rendererId as string))throw Error('Unknown production policy or renderer');
  if(d.environment!==undefined)assertJsonWire(d);
  const {vegetation,environment,...payload}=d;
  if((vegetation!==undefined)!==(d.rendererId!=='generated-scene-v1')||(environment!==undefined)!==(['generated-scene-v3','generated-scene-v4','generated-scene-v5'].includes(d.rendererId as string)))throw Error('Vegetation/environment renderer mismatch');
  const draft=validateGeneratedSaveDraft({...payload,format:'namonaki-generated-save-draft',status:'review-only',rendererId:'generated-scene-review-v1',progressionPolicy:{...p,id:p.id==='terrain-placement-v3'?'generated-land-review-v3':p.id==='terrain-placement-v2'?'generated-land-review-v2':'generated-land-review-v1'}});
  const base=promoteGenerated(draft);if(vegetation===undefined)return base;
  const review=restoreGeneratedSaveDraft(draft).review;if(environment!==undefined){const v=validateCoupledVegetation(vegetation,review);const e=validateEnvironment(environment,v,review);return ownEnvironmentSave({...base,rendererId:d.rendererId as 'generated-scene-v3'|'generated-scene-v4'|'generated-scene-v5',vegetation:v,environment:e},{format:'generated-bridge-review',status:'review-only',review,vegetation:v,environment:e,...(d.rendererId==='generated-scene-v5'?{environmentAppearance:'landscape-v3' as const}:d.rendererId==='generated-scene-v4'?{environmentAppearance:'landscape-v2' as const}:{})});}
  return {...base,rendererId:'generated-scene-v2',vegetation:validateVegetationHistory(vegetation,review)};
 }
 if(t?.mode==='legacy-fixed'){
  wireObject(d,['format','version','schemaVersion','initialTerrain','progressionPolicy','origin','state']);
  return promoteLegacy(validateLegacySaveDraft({...d,format:'namonaki-legacy-save-draft',status:'review-only'}));
 }
 throw Error('Unknown world terrain mode');
}
export function createGeneratedWorldSave(review:GeneratedBridgeReview):GeneratedWorldSave {assertProductionBoundary(review);
 if(review.irrigation){validateProductionWorld(review);const base=promoteGenerated(createGeneratedSaveDraft(review));return ownEnvironmentSave({...base,version:6,rendererId:'generated-scene-v6',vegetation:review.vegetation,environment:review.environment,irrigation:review.irrigation,...(review.environmentAppearance?{environmentAppearance:review.environmentAppearance}:{})},review);}
 if(review.environmentAppearance!==undefined&&(!['landscape-v2','landscape-v3'].includes(review.environmentAppearance)||!review.environment))throw Error('Invalid environment appearance');
 if(review.review.reservationMode!=='field-only')throw Error('Unapproved production reservation mode');const base=promoteGenerated(createGeneratedSaveDraft(review));if(review.environment){const v=validateCoupledVegetation(review.vegetation,review.review);const e=validateEnvironment(review.environment,v,review.review);return ownEnvironmentSave({...base,rendererId:review.environmentAppearance==='landscape-v3'?'generated-scene-v5':review.environmentAppearance==='landscape-v2'?'generated-scene-v4':'generated-scene-v3',vegetation:v,environment:e},{...review,vegetation:v,environment:e});}return review.vegetation?{...base,rendererId:'generated-scene-v2',vegetation:validateVegetationHistory(review.vegetation,review.review)}:base;
}
export function restoreGeneratedWorld(save:GeneratedWorldSave):GeneratedBridgeReview {
 assertProductionBoundary(save);
 const valid=validateWorldSave(save) as GeneratedWorldSave,cached=environmentSaveTemplate(valid);if(cached){const result={...cached,review:{...cached.review,state:structuredClone(cached.review.state)}};return result.irrigation?ownProductionWorld(result):result;}
 const {vegetation,environment,...payload}=valid;
 const restored=restoreGeneratedSaveDraft({...payload,format:'namonaki-generated-save-draft',status:'review-only',rendererId:'generated-scene-review-v1',progressionPolicy:{...valid.progressionPolicy,id:valid.progressionPolicy.id==='terrain-placement-v3'?'generated-land-review-v3':valid.progressionPolicy.id==='terrain-placement-v2'?'generated-land-review-v2':'generated-land-review-v1'}});
 if(environment){const v=validateCoupledVegetation(vegetation,restored.review);return {...restored,vegetation:v,environment:validateEnvironment(environment,v,restored.review)};}return vegetation?{...restored,vegetation:validateVegetationHistory(vegetation,restored.review)}:restored;
}
export async function parseWorldSaveAsync(json:string):Promise<WorldSave>{
 if(typeof json!=='string'||new TextEncoder().encode(json).length>generatedDraftMaxBytes)throw Error('World save exceeds 16MiB');const raw:unknown=JSON.parse(json);
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===11)return (await import('./world-save-v11.js')).validateWorldSaveV11(raw);
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===10)return validateClimateWorldSave(raw);
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===9)throw new PreClimateWorldError(9);
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===8)return validateTerrainProductionSave(raw);
 if(raw&&typeof raw==='object'&&'version'in raw&&raw.version===7)return validateEconomicProductionSave(raw);
 if(raw&&typeof raw==='object'&&'version' in raw&&raw.version===6)return parseProductionV6Async(json);return parseWorldSave(json);
}
export function migrateOldWorld(raw:unknown):LegacyWorldSave{return promoteLegacy(migrateLegacySave(raw));}
export function parseWorldSave(json:string):WorldSave {
 if(typeof json!=='string'||new TextEncoder().encode(json).length>generatedDraftMaxBytes)throw Error('World save exceeds 16MiB');
 const raw:unknown=JSON.parse(json);if(raw&&typeof raw==='object'&&'version' in raw&&[2,3,4].includes(raw.version as number)&&!('format' in raw))return migrateOldWorld(raw);
 return validateWorldSave(raw);
}
export function serializeWorldSave(save:WorldSave):string {const json=JSON.stringify(validateWorldSave(save));if(new TextEncoder().encode(json).length>generatedDraftMaxBytes)throw Error('World save exceeds 16MiB');return json;}
