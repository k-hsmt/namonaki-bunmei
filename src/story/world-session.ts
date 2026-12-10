import {introduceTerrainProduction,advanceTerrainProductionWorld,chooseTerrainProductionWorld,improveTerrainProductionEnvironment,slowTerrainProductionClimate} from '../terrain/terrain-production-progression-v1.js';
import {prepareTerrainProductionSave} from '../terrain/terrain-production-storage-v1.js';
import {restoreTerrainProductionSave} from '../terrain/terrain-production-history-v1.js';
import {introduceEconomicProduction,advanceEconomicProductionWorld,chooseEconomicProductionWorld,improveEconomicProductionEnvironment,slowEconomicProductionClimate} from '../irrigation/economic-production-progression-v1.js';
import {prepareEconomicProductionSave} from '../irrigation/economic-production-storage-v1.js';
import {restoreEconomicProductionSave} from '../irrigation/economic-production-history-v1.js';
import {advanceArchitectureWorld,chooseArchitectureWorld} from '../architecture/production-v1.js';
import {restoreClimateWorldSave} from '../climate/climate-world-v1.js';
import {prepareWorldSaveV11,restoreWorldSaveV11} from './world-save-v11.js';
import {assertProductionBoundary} from './trial-boundary.js';
import {introduceProductionIrrigation,slowProductionClimate} from '../irrigation/production-progression-v1.js';
import {ownProductionWorld} from '../irrigation/production-history-v1.js';
import {relaxEnvironment} from '../environment/progression-v1.js';
import type {CoupledVegetation} from '../environment/model-v1.js';
import {advance,choose,chooseAutomatically} from './engine.js';
import {legacyNames} from './civilization-state-read.js';
import {advanceGeneratedBridgeReview,chooseGeneratedBridgeReview,chooseAutomaticallyGeneratedBridgeReview} from './generated-bridge-review.js';
import {createGeneratedWorldSave,generatedWorld,restoreGeneratedWorld,validateWorldSave,type WorldSave} from './world-save.js';
import {type WorldSession,isArchitectureSessionInternal as architecture,architectureProductionSession,isTerrainSessionInternal as terrain,terrainProductionSession,isEconomicSessionInternal as economic,economicProductionSession,generatedSession} from './world-view.js';
export {type BaselineGeneratedSession,type EconomicGeneratedSession,type TerrainGeneratedSession,type ArchitectureGeneratedSession,type WorldSession,architectureProductionSession,worldStreetscapeAt,type ArchitectureChronicleNote,worldArchitectureChronicle,worldFloraAt,worldRuinContext,worldStructurePainter,terrainProductionSession,economicProductionSession,generatedSession,observeWorldSession,drawWorldSession,observeGeneratedWorldSession,worldTerrainDevelopmentAtYear} from './world-view.js';
/** One explicit mode controls progression, observation and persistence together. */
export function restoreWorldSession(save:WorldSave):WorldSession {
 const valid=validateWorldSave(save);if(valid.version===11)return architectureProductionSession(restoreWorldSaveV11(valid));if(valid.version===10)return architectureProductionSession(restoreClimateWorldSave(valid));if(valid.version===8)return terrainProductionSession(restoreTerrainProductionSave(valid));if(valid.version===7)return economicProductionSession(restoreEconomicProductionSave(valid));if(generatedWorld(valid))return generatedSession(restoreGeneratedWorld(valid));
 if(!valid.state.history.length)throw Error('Missing legacy birth record');
 if(valid.state.memory){const memory=valid.state.memory;if(!memory.legacies||typeof memory.legacies!=='object'||Array.isArray(memory.legacies)||!Array.isArray(memory.log)||memory.log.some(e=>!e||!Number.isSafeInteger(e.year)||e.year<0||e.year>valid.state.year||!Object.hasOwn(legacyNames,e.kind)))throw Error('Invalid legacy memory');}
 return {mode:'legacy-fixed',template:valid,state:structuredClone(valid.state)};
}
export function saveWorldSession(session:WorldSession):WorldSave {if(architecture(session))throw Error('Architecture sessions require prepareWorldSessionSave');if(terrain(session))throw Error('Terrain sessions require prepareWorldSessionSave');if(economic(session))throw Error('Economic sessions require prepareWorldSessionSave');if(session.mode==='generated')assertProductionBoundary(session.review);
 return session.mode==='generated'?createGeneratedWorldSave(session.review):validateWorldSave({...session.template,state:session.state});
}
export function advanceWorldSession(session:WorldSession,maxYears=36):WorldSession {
 if(terrain(session))throw Error('Terrain sessions require asynchronous advance');
 if(economic(session)){if(!Number.isSafeInteger(maxYears)||maxYears<0||maxYears>10000)throw Error('Invalid world advance');const years=Math.min(maxYears,Math.max(0,10000-session.state.year));return years?economicProductionSession(advanceEconomicProductionWorld(session.review,years,'stop',{stopAtNewRecord:true})):session;}
 if(session.mode==='generated')assertProductionBoundary(session.review);
 if(!Number.isSafeInteger(maxYears)||maxYears<0||maxYears>10000)throw Error('Invalid world advance');
 if(session.mode==='generated'&&session.review.irrigation){maxYears=Math.min(maxYears,Math.max(0,10000-session.state.year));if(!maxYears)return session;}
 if(session.mode==='generated')return generatedSession(advanceGeneratedBridgeReview(session.review,maxYears,'stop',{stopAtNewRecord:true}));
 const state=structuredClone(session.state),start=state.history.length;
 for(let i=0;i<maxYears&&!state.pending;i++){advance(state,1);if(state.history.length>start)break;}return {...session,state};
}
export function chooseWorldSession(session:WorldSession,index:number|'random'):WorldSession {if(terrain(session))throw Error('Terrain sessions require asynchronous choice');if(economic(session))return economicProductionSession(chooseEconomicProductionWorld(session.review,index));if(session.mode==='generated')assertProductionBoundary(session.review);
 if(session.mode==='generated')return generatedSession(index==='random'?chooseAutomaticallyGeneratedBridgeReview(session.review):chooseGeneratedBridgeReview(session.review,index));
 const state=structuredClone(session.state);if(index==='random')chooseAutomatically(state);else choose(state,index);return {...session,state};
}
/** Explicit future-only opt-in. Existing foundations, records and terrain stay intact. */
export function improveWorldGrowth(session:WorldSession):WorldSession {if(architecture(session))return session;if(terrain(session))return session;if(economic(session))return session;if(session.mode==='generated')assertProductionBoundary(session.review);
 if(session.mode!=='generated')throw Error('Fixed worlds do not support generated growth');
 if(session.review.review.growthPattern==='organic-v3')return session;
 return generatedSession({...session.review,review:{...session.review.review,growthPattern:'organic-v3'}});
}

/** Explicit appearance upgrade; every recorded model value stays intact. */
export function improveWorldEnvironment(session:WorldSession):WorldSession {if(architecture(session))return session;if(terrain(session))return terrainProductionSession(improveTerrainProductionEnvironment(session.review));if(economic(session))return economicProductionSession(improveEconomicProductionEnvironment(session.review));if(session.mode==='generated')assertProductionBoundary(session.review);
 if(session.mode!=='generated'||!session.review.environment)throw Error('No recorded environment');
 if(session.review.environmentAppearance==='landscape-v3')return session;
 const next={...session.review,environmentAppearance:'landscape-v3' as const};return generatedSession(next.irrigation?ownProductionWorld(next):next);
}

/** Switch only future climate; observation, civilization and past ecology stay identical. */
export function slowWorldClimate(session:WorldSession):WorldSession {if(architecture(session))return session;if(terrain(session))return terrainProductionSession(slowTerrainProductionClimate(session.review));if(economic(session))return economicProductionSession(slowEconomicProductionClimate(session.review));if(session.mode==='generated')assertProductionBoundary(session.review);
 if(session.mode!=='generated'||!session.review.environment)throw Error('No recorded environment');
 if(session.review.irrigation)return generatedSession(slowProductionClimate(session.review));
 const environment=relaxEnvironment(session.review.environment,session.review.vegetation as CoupledVegetation,session.review.review);
 return environment===session.review.environment?session:generatedSession({...session.review,environment});
}

export function enableWorldIrrigation(session:WorldSession):WorldSession {if(architecture(session))return session;if(terrain(session))return session;if(economic(session))return session;if(session.mode!=='generated')throw Error('Generated environment required');return generatedSession(introduceProductionIrrigation(session.review));}

/** Complete async v7/v8 hashing before exposing a WorldSave to the common storage envelope. */
export async function prepareWorldSessionSave(session:WorldSession):Promise<WorldSave>{return architecture(session)?prepareWorldSaveV11(session.architecture):terrain(session)?prepareTerrainProductionSave(session.review):economic(session)?prepareEconomicProductionSave(session.review):saveWorldSession(session);}
export async function enableWorldEconomicCoupling(session:WorldSession):Promise<WorldSession>{
 if(architecture(session)||terrain(session))return session;
 if(economic(session))return session;if(session.mode!=='generated')throw Error('Generated v6 required');
 return economicProductionSession(await introduceEconomicProduction(session.review));
}
/** New asynchronous contract; historical session APIs retain synchronous behavior. */
export async function advanceWorldSessionAsync(session:WorldSession,maxYears=36):Promise<WorldSession>{
 const v9=architecture(session);
 if(!v9&&!terrain(session))return advanceWorldSession(session,maxYears);
 if(!Number.isSafeInteger(maxYears)||maxYears<0||maxYears>10000)throw Error('Invalid world advance');const years=Math.min(maxYears,Math.max(0,10000-session.state.year));
 if(v9)return years?architectureProductionSession(await advanceArchitectureWorld(session.architecture,years,'stop',{stopAtNewRecord:true})):session;
 return years?terrainProductionSession(await advanceTerrainProductionWorld(session.review,years,'stop',{stopAtNewRecord:true})):session;
}
export async function chooseWorldSessionAsync(session:WorldSession,index:number|'random'):Promise<WorldSession>{return architecture(session)?architectureProductionSession(await chooseArchitectureWorld(session.architecture,index)):terrain(session)?terrainProductionSession(await chooseTerrainProductionWorld(session.review,index)):chooseWorldSession(session,index);}
export async function enableWorldTerrainDevelopment(session:WorldSession):Promise<WorldSession>{
 if(architecture(session)||terrain(session))return session;if(!economic(session))throw Error('Recorded v7 economics required for terrain adoption');return terrainProductionSession(await introduceTerrainProduction(session.review));
}
