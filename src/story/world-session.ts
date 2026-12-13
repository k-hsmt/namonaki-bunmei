/**
 * Issue #40 D5-2a-2 (§28 Q1): the world session advances and chooses the architecture world only. The intermediate
 * worlds (baseline, irrigated, economic, terrain) are made inside the creation of a new world and inside the
 * architecture world's advance; they are no longer advanced, chosen, saved, restored or upgraded on their own.
 */
import {advanceArchitectureWorld,chooseArchitectureWorld} from '../architecture/production-v1.js';
import {type WorldSession,isArchitectureSessionInternal as architecture,architectureProductionSession} from './world-view.js';
export {type BaselineGeneratedSession,type EconomicGeneratedSession,type TerrainGeneratedSession,type ArchitectureGeneratedSession,type WorldSession,architectureProductionSession,worldStreetscapeAt,type ArchitectureChronicleNote,worldArchitectureChronicle,worldFloraAt,worldRuinContext,worldStructurePainter,terrainProductionSession,economicProductionSession,generatedSession,observeWorldSession,drawWorldSession,observeGeneratedWorldSession,worldTerrainDevelopmentAtYear} from './world-view.js';
const MAX_YEAR=10000;
export async function advanceWorldSessionAsync(session:WorldSession,maxYears=36):Promise<WorldSession>{
 if(!architecture(session))throw Error('Only architecture worlds advance');
 if(!Number.isSafeInteger(maxYears)||maxYears<0||maxYears>MAX_YEAR)throw Error('Invalid world advance');
 const years=Math.min(maxYears,Math.max(0,MAX_YEAR-session.state.year));
 return years?architectureProductionSession(await advanceArchitectureWorld(session.architecture,years,'stop',{stopAtNewRecord:true})):session;
}
export async function chooseWorldSessionAsync(session:WorldSession,index:number|'random'):Promise<WorldSession>{
 if(!architecture(session))throw Error('Only architecture worlds choose');
 return architectureProductionSession(await chooseArchitectureWorld(session.architecture,index));
}
