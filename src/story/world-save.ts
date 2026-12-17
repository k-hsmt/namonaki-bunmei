/**
 * Issue #40 D5-2a-2 (§28 Q1): the generated v6 world as the economic origin. The economic layer takes the irrigated
 * world of a new world as a v6 production world (createEconomicProductionFromSave), and the v11 reader rebuilds that
 * origin from the recorded ledger (§26.1: kept). The v5–v10 saves, the fixed-terrain (legacy) world and the old
 * synchronous/asynchronous readers are removed: old saves are only exported raw or deleted (story/production-storage).
 */
import {assertProductionBoundary} from './trial-boundary.js';
import type {EnvironmentHistory,CoupledVegetation} from '../environment/history-v1.js';
import {validateProductionWorld,ownProductionWorld} from '../irrigation/production-history-v1.js';
import type {ProductionIrrigation} from '../irrigation/production-types-v1.js';
import type {VegetationHistory} from '../vegetation/history-v1.js';
import {createGeneratedSaveDraft,type GeneratedSaveDraftReview} from './generated-save-draft-review.js';
import type {GeneratedBridgeReview} from './generated-bridge-review.js';
import type {compactPlacementPolicy,organicPlacementPolicy,productionPlacementPolicy} from '../terrain/placement-policy-v1.js';
import {promoteGenerated,ownEnvironmentSave,productionCandidate,environmentSaveTemplate} from './production-origin-v6.js';
export type GeneratedWorldSave=Omit<GeneratedSaveDraftReview,'format'|'status'|'progressionPolicy'|'rendererId'|'version'>&{
 readonly version:5|6;readonly format:'namonaki-world-save';readonly progressionPolicy:typeof productionPlacementPolicy|typeof organicPlacementPolicy|typeof compactPlacementPolicy;readonly rendererId:'generated-scene-v1'|'generated-scene-v2'|'generated-scene-v3'|'generated-scene-v4'|'generated-scene-v5'|'generated-scene-v6';readonly vegetation?:VegetationHistory|CoupledVegetation;readonly environment?:EnvironmentHistory;readonly irrigation?:ProductionIrrigation;readonly environmentAppearance?:'landscape-v2'|'landscape-v3';
};
/** A v6 production world: one owned here (identity), or a raw one checked by the v6 reader. */
export function validateWorldSave(raw:unknown):GeneratedWorldSave {
 assertProductionBoundary(raw);
 if(raw&&typeof raw==='object'&&environmentSaveTemplate(raw)!==undefined)return raw as GeneratedWorldSave;
 if(raw&&typeof raw==='object'&&'version' in raw&&raw.version===6){const c=productionCandidate(raw);return ownEnvironmentSave(c.save,validateProductionWorld(c.world));}
 throw Error('Unknown world save contract (only the v6 production origin is read here)');
}
/** The v6 production world of an irrigated generated world (the economic layer's input). */
export function createGeneratedWorldSave(review:GeneratedBridgeReview):GeneratedWorldSave {assertProductionBoundary(review);
 if(!review.irrigation)throw Error('The economic origin needs an irrigated world');
 validateProductionWorld(review);const base=promoteGenerated(createGeneratedSaveDraft(review));
 return ownEnvironmentSave({...base,version:6,rendererId:'generated-scene-v6',vegetation:review.vegetation,environment:review.environment,irrigation:review.irrigation,...(review.environmentAppearance?{environmentAppearance:review.environmentAppearance}:{})},review);
}
export function restoreGeneratedWorld(save:GeneratedWorldSave):GeneratedBridgeReview {
 assertProductionBoundary(save);
 const cached=environmentSaveTemplate(validateWorldSave(save))??(()=>{throw Error('Unowned v6 production world');})();
 const result={...cached,review:{...cached.review,state:structuredClone(cached.review.state)}};
 return result.irrigation?ownProductionWorld(result):result;
}
