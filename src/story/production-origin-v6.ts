/**
 * Issue #40 D5-2a S1 (docs/issue40-d5-design.md §23.3, §24.1, §24.5): the reader of the v6 production world. The economic
 * and terrain origins of a v7/v8 ledger are rebuilt as a v6 world and read here (an internal check derived from the old
 * contract, not the opening of an old save). Moved unchanged from story/world-save.ts so that a v11 reader does not load
 * the old save module (its v2–v4 civilization migration and the engine). world-save.ts uses the same functions and the
 * same WeakMap: an environment save is owned in one place.
 */
import {assertProductionBoundary} from './trial-boundary.js';
import {validateCoupledVegetation,type EnvironmentHistory} from '../environment/history-v1.js';
import {validateProductionWorldAsync} from '../irrigation/production-history-v1.js';
import type {ProductionIrrigation} from '../irrigation/production-types-v1.js';
import {freezeVegetation} from '../vegetation/history-v1.js';
import {validateGeneratedSaveDraft,restoreGeneratedSaveDraft,generatedDraftMaxBytes,type GeneratedSaveDraftReview} from './generated-save-draft-review.js';
import type {GeneratedBridgeReview} from './generated-bridge-review.js';
import {wireObject,assertJsonWire} from './generated-state-review.js';
import {compactPlacementPolicy,organicPlacementPolicy,productionPlacementPolicy} from '../terrain/placement-policy-v1.js';
import type {GeneratedWorldSave} from './world-save.js';

export function promoteGenerated(d:GeneratedSaveDraftReview):GeneratedWorldSave {
 const {format:_,status:__,progressionPolicy:___,rendererId:____,...payload}=d;
 return {...payload,format:'namonaki-world-save',progressionPolicy:d.progressionPolicy.id==='generated-land-review-v3'?productionPlacementPolicy:d.progressionPolicy.id==='generated-land-review-v2'?organicPlacementPolicy:compactPlacementPolicy,rendererId:'generated-scene-v1'};
}
// Only fully validated, deeply frozen environmental saves can reuse a restore template.
// Each session receives a fresh mutable civilization; source worlds are never frozen here.
const environmentSaves=new WeakMap<object,GeneratedBridgeReview>();
export function ownEnvironmentSave(save:GeneratedWorldSave,source:GeneratedBridgeReview):GeneratedWorldSave {assertProductionBoundary(source);
 const parts=structuredClone({...source.review,terrain:null,state:null}),template:GeneratedBridgeReview={...source,review:{...parts,terrain:source.review.terrain,state:save.state as GeneratedBridgeReview['review']['state']}};
 freezeVegetation(template);freezeVegetation(save);environmentSaves.set(save,template);return save;
}
/** Structural validation shares the existing terrain/civilization reader, never a D2 ecology replay. */
export function productionCandidate(raw:unknown):{save:GeneratedWorldSave;world:GeneratedBridgeReview}{
 assertJsonWire(raw);const text=JSON.stringify(raw);if(new TextEncoder().encode(text).length>generatedDraftMaxBytes)throw Error('World save exceeds 16MiB');
 const d=wireObject(JSON.parse(text),['format','version','schemaVersion','initialTerrain','progressionPolicy','rendererId','landHistory','state','vegetation','environment','irrigation'],['environmentAppearance']);
 const p=wireObject(d.progressionPolicy,['id','reservationMode','limits']);if(d.format!=='namonaki-world-save'||d.version!==6||d.schemaVersion!==1||d.rendererId!=='generated-scene-v6'||p.id!=='terrain-placement-v3'||p.reservationMode!=='field-only'||d.environmentAppearance!==undefined&&!['landscape-v2','landscape-v3'].includes(d.environmentAppearance as string))throw Error('Unknown production v6 contract');
 const {irrigation,environment,vegetation,environmentAppearance,...parts}=d;
 const draft=validateGeneratedSaveDraft({...parts,version:5,format:'namonaki-generated-save-draft',status:'review-only',rendererId:'generated-scene-review-v1',progressionPolicy:{...p,id:'generated-land-review-v3'}}),restored=restoreGeneratedSaveDraft(draft),v=validateCoupledVegetation(vegetation,restored.review);
 const save={...promoteGenerated(draft),version:6,rendererId:'generated-scene-v6',vegetation:v,environment,irrigation,...(environmentAppearance?{environmentAppearance}:{})} as GeneratedWorldSave;
 return {save,world:{...restored,vegetation:v,environment:environment as EnvironmentHistory,irrigation:irrigation as ProductionIrrigation,...(environmentAppearance?{environmentAppearance:environmentAppearance as 'landscape-v2'|'landscape-v3'}:{})}};
}
/** The environment save's restore template, when the save was validated here (identity, never a copy). */
export function environmentSaveTemplate(save:object):GeneratedBridgeReview|undefined{return environmentSaves.get(save);}
/** A v6 production world (the same steps as story/world-save.ts parseWorldSaveAsync for version 6). */
export async function parseProductionV6Async(json:string):Promise<GeneratedWorldSave>{
 if(typeof json!=='string'||new TextEncoder().encode(json).length>generatedDraftMaxBytes)throw Error('World save exceeds 16MiB');const raw:unknown=JSON.parse(json);
 if(!raw||typeof raw!=='object'||!('version' in raw)||raw.version!==6)throw Error('Unknown production v6 contract');
 const candidate=productionCandidate(raw);await new Promise(resolve=>setTimeout(resolve,0));const world=await validateProductionWorldAsync(candidate.world);return ownEnvironmentSave(candidate.save,world);
}
