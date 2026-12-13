import {introduceTerrainProduction} from '../terrain/terrain-production-progression-v1.js';
import {terrainProductionSession,type TerrainGeneratedSession} from './world-session.js';
import {introduceEconomicProduction} from '../irrigation/economic-production-progression-v1.js';
import {introduceProductionIrrigation} from '../irrigation/production-progression-v1.js';
import {coupleVegetation,createEnvironment} from '../environment/progression-v1.js';
/** This producer is loaded only when explicitly creating a new generated world. */
import {createInitialVegetation} from '../vegetation/initial-v1.js';
import {validateVegetationHistory} from '../vegetation/history-v1.js';
import {generateWorldPrototype} from '../terrain/world-prototype.js';
import {captureTerrainRecord} from '../terrain/capture-terrain-record.js';
import {captureRiverReaches} from '../terrain/river-reaches-review.js';
import {createGeneratedBridgeReview} from './generated-bridge-review.js';
import {generatedSession,observeWorldSession,type BaselineGeneratedSession} from './world-session.js';
/**
 * Issue #40 D5-2a-2 (§28 Q1): a new world is made through its layers in order (the baseline generated world with its
 * year-0 observation, irrigation, economics, terrain), and only the architecture world is public. The intermediate
 * worlds are not created, exposed or advanced on their own; the steps, their order and the year-0 observation are
 * unchanged (the placement policy terrain-placement-v3 / growth pattern organic-v3, vegetation and environment).
 */
function createBaselineWorld(seed:number):BaselineGeneratedSession {
 if(!Number.isSafeInteger(seed)||seed<1||seed>0xffffffff)throw Error('Invalid world seed');
 const result=generateWorldPrototype(seed);if(result.status!=='ok')throw Error('No viable world');
 const terrain=captureTerrainRecord(result.world,'world-terrain-v1'),review=createGeneratedBridgeReview(terrain,captureRiverReaches(terrain),'field-only','organic-v3');
 if(review.status!=='review-only')throw Error('No viable initial settlement');
 const v=coupleVegetation(validateVegetationHistory(createInitialVegetation(review.review),review.review));
 const session=generatedSession({...review,vegetation:v,...(v.schemaVersion===2?{environment:createEnvironment(v,review.review,true),environmentAppearance:'landscape-v3' as const}:{})});
 for(let i=0;i<3;i++)observeWorldSession(session,0,i);return session;
}
async function createTerrainWorld(seed:number):Promise<TerrainGeneratedSession>{
 const irrigated=generatedSession(introduceProductionIrrigation(createBaselineWorld(seed).review)).review;// the boundary checks of the former irrigated-world step
 return terrainProductionSession(await introduceTerrainProduction(await introduceEconomicProduction(irrigated)));
}

import {introduceArchitectureProduction} from '../architecture/production-v1.js';
import {architectureProductionSession,type ArchitectureGeneratedSession} from './world-session.js';
/** The new world (Issue #35 D2-d/D3): the terrain world of the seed with architecture recorded from year 0. */
export async function createNewArchitectureWorld(seed:number):Promise<ArchitectureGeneratedSession>{
 return architectureProductionSession(introduceArchitectureProduction((await createTerrainWorld(seed)).review));
}
