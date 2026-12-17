/** Dedicated production writer: the economic layer of a new world. D5-2a-2: it no longer advances or chooses on its own
 * (the terrain layer's advance carries it); no public C2 progression, codec or ownership calls. */
import {economicProductionBoundary,assertProductionBoundary} from '../story/trial-boundary.js';
import {createGeneratedWorldSave,restoreGeneratedWorld,validateWorldSave,type GeneratedWorldSave} from '../story/world-save.js';
import {lastObservedYear} from '../story/civilization-state-read.js';
import {createRegionalEconomy} from '../story/regional-economy.js';
import {coupledRuntimeRules} from './coupled-types-v1.js';
import {irrigationEconomyRule} from './economy-types-v1.js';
import {captureEconomicOriginInternal} from './economic-origin-internal.js';
import {reviewBaseHash} from './wire-v1.js';
import {economicOriginDialect,type EconomicProductionWorld} from './economic-production-types-v1.js';
import {ownEconomicProductionWorldInternal as own,knownEconomicProductionWorldInternal as known} from './economic-production-owned-internal.js';
import type {GeneratedBridgeReview} from '../story/generated-bridge-review.js';
export async function introduceEconomicProduction(input:GeneratedBridgeReview|EconomicProductionWorld):Promise<EconomicProductionWorld>{
 if(input.format==='irrigation-economic-production-world-v1'){known(input);return input;}
 assertProductionBoundary(input);return createEconomicProductionFromSave(createGeneratedWorldSave(input));
}
export async function createEconomicProductionFromSave(input:GeneratedWorldSave):Promise<EconomicProductionWorld>{
 const save=validateWorldSave(input) as GeneratedWorldSave;
 if(save.version!==6||save.state.pending||save.state.year>=10000)throw Error('Economic introduction requires a confirmed v6 year below 10000');
 const base=restoreGeneratedWorld(save),year=lastObservedYear(base.review.state);
 const originPrefix=captureEconomicOriginInternal(save,economicOriginDialect),originHash=await reviewBaseHash(save);
 return own({...base,format:'irrigation-economic-production-world-v1',status:'production',review:{...base.review,economicPolicyBoundary:economicProductionBoundary},economicCoupling:{schemaVersion:1,ruleId:economicProductionBoundary,policy:'combined',formula:irrigationEconomyRule,runtimeRules:coupledRuntimeRules,introducedYear:year,confirmedThrough:year,originPending:false,originRngState:base.review.state.rngState,initialEconomy:structuredClone(base.review.state.economy??createRegionalEconomy()),originPrefix,originHash,receipts:[],phases:[],checkpoints:[],prepared:null}});
}
