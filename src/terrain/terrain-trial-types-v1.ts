import type {terrainChangeTrialBoundary} from '../story/trial-boundary.js';
import type {terrainCutRuntimeRules,TerrainCutDecision} from './terrain-cut-rules-v1.js';
import type {captureTerrainOriginInternal} from './terrain-trial-origin-internal.js';
export interface TerrainChangeLedger {
 readonly schemaVersion:1;readonly ruleId:typeof terrainChangeTrialBoundary;readonly policy:'none'|'cut';
 readonly runtimeRules:typeof terrainCutRuntimeRules;readonly introducedYear:number;readonly confirmedThrough:number;readonly originHash:string;
 readonly originPrefix:ReturnType<typeof captureTerrainOriginInternal>;readonly decisions:readonly TerrainCutDecision[];
}
