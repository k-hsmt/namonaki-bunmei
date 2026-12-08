/**
 * Issue #40 D4b-2: land productivity of the districts (ruleId land-productivity-d4b2-review, kept as recorded), read by
 * civilization-rule-v2's population setting (`land` L1, `climate` C2; story/district-population).
 * Design: docs/issue40-d4b2-design.md §4 and the Human review §9.
 *
 * Everything here is a pure function of the world's initial terrain record and its seed, computed when a review batch
 * is made; nothing is stored and the civilization's RNG is never read. The terrain revisions of #34 (earthwork) are not
 * read (their effects stay #34's), and the irrigation's modifier of the river's harvest is applied as before, apart.
 *
 * L1 (land from the terrain; Human review Q3):
 *  - arable_i = flat ground cells + 0.5 × slope cells of the district's ground band (rows 96..179; land cells that are
 *    not a cliff or a sandbar). A relative proxy of the land's capacity only: the cells are never read as an area.
 *  - land_i = the reviewed table's land_i × arable_i / BASE.arable_i
 *  - the river's yield = 1.20 × (1 + 0.2 × (min(1.5, nearWater / BASE.nearWater) − 1)); nearWater is the river's
 *    patches (of 440) within reach of freshwater (#34's water buffer > 0). The hills (no freshwater) and the coast
 *    (freshwater in a few worlds only; that is #144's local environment) keep the table's yield.
 *  - BASE: fixed, versioned values (land-terrain-l1-v1), the means over the 70 worlds of the D4b comparison (the first
 *    ten tuning seeds of each biome); never recomputed from the worlds being compared.
 * L2 (the entry for #144's coefficients; Human review Q4): q_i multiplies the district's harvest factor (its yield per
 *    person), apart from the irrigation's modifier and P2. In D4b-2 q_i = 1.
 * Issue #144 stage 1 (docs/issue144-s1-productivity-design.md §3, Human review §9; trial values climate-productivity-s1-v1,
 * game assumptions, not measured coefficients): from the world's initial climate (#47 initial-climate-v1, a pure function
 * of the seed) and each district's fresh water (#34's water buffer of its patches, the same proxy as L1):
 *  - s_T = clamp((T − T₀)/(T₁ − T₀), 0, 1) with T the effective temperature, T₀ −110, T₁ −20
 *  - M_i = M + W × (patches within reach of freshwater / 440) with M the effective moisture, W 80;
 *    s_M,i = clamp((M_i − M₀)/(M₁ − M₀), 0, 1), M₀ −110, M₁ −20
 *  - capacity κ_i = κ_min + (1 − κ_min) × s_T × s_M,i (κ_min 0.10, at most 1; no normalization): the land × κ_i
 *  (CLIMATE_S1 keeps the values of the C1q and C1-sea comparisons as recorded; neither was adopted: q_i = 1)
 *  Rain concentration, the annual range and tropical heat are not used (Human review Q6). The irrigation's modifier
 *  (#34) and the yearly drought stay as they are, apart; L1's river yield reads the same water proxy as a yield (per
 *  person), #144 as the moisture of the land (its capacity).
 */
import {readOwnedRecordPhysics} from '../terrain/owned-record-physics.js';
import {waterBuffers} from '../environment/model-v1.js';
import type {GeneratedFacilityReview} from './generated-facility-review.js';
import {generateClimateBaseline} from '../climate/initial-climate-v1.js';

export const LAND_PRODUCTIVITY_D4B2_ID='land-productivity-d4b2-review' as const;
/** The reviewed table (story/regional-economy), repeated here as the scale L1 keeps. */
export const LAND_TABLE=Object.freeze({land:Object.freeze([55000,17500,38000]),yield:Object.freeze([1.20,1.10,1.15])});
export const LAND_L1_BASE=Object.freeze({id:'land-terrain-l1-v1',arable:Object.freeze([23517.4,24006.0,17142.0]),nearWater:232.2});
const SITES=['river-bank','hill-side','coast-inlet'] as const;

/** The arable proxy of a district from the initial terrain record (flat ground + half the slopes). */
export function arableOf(review:GeneratedFacilityReview,site:typeof SITES[number]):number {
 const r=readOwnedRecordPhysics(review.terrain.sites[site].physics);let flat=0,slope=0;
 for(let i=96*320;i<57600;i++){if(r.surface[i]!==1||r.bearing[i]!==0||r.grade[i]===2)continue;if(r.grade[i]===1)slope++;else flat++;}
 return flat+.5*slope;
}
export const nearWaterOf=(review:GeneratedFacilityReview,site:typeof SITES[number]):number=>waterBuffers(review,site).filter(b=>b>0).length;
export const riverYieldFactor=(nearWater:number):number=>1+.2*(Math.min(1.5,nearWater/LAND_L1_BASE.nearWater)-1);

/** D5-1b: only L1 with C2 (civilization-rule-v2's land) remains; the table land, the sensitivities (D4b-2), C1 and its q
 *  and sea variants (#144 stage 1) and C2's half, yield and mean variants (#144 stage 2) were not adopted and were removed. */
export interface LandSettingD4b2 {readonly land?:'terrain-l1';readonly climate?:'s2'}
export const CLIMATE_S1=Object.freeze({id:'climate-productivity-s1-v1',T0:-110,T1:-20,M0:-110,M1:-20,W:80,kappaMin:.10,qMin:.90,qSpan:.15,sea:.30,patches:440});
const clamp01=(v:number)=>Math.max(0,Math.min(1,v));
/**
 * Issue #144 stage 2 (docs/issue144-s2-climate-design.md; Human review §8; trial values climate-productivity-s2-v1, game
 * assumptions): #34's long-term climate deviations added to the initial climate of stage 1, read for year y from the
 * deviations confirmed at the end of year y − 1 (never a later one). C2 replaces C1 (never both):
 *  - s2 (a = 1): κ_i(y) from T + a × temperature(y−1) and M + W × fresh water + a × humidity(y−1)
 *  (CLIMATE_S2 keeps the values of s2-half, s2-yield and s2-mean as recorded; none was adopted)
 * The deviations (story/climate-deviation) are #34's calm controls moved by 1 every second year toward the
 * century's control, rebuilt from the seed by the environment writer's rule; tests check them against the environment
 * the world records.
 */
export const CLIMATE_S2=Object.freeze({id:'climate-productivity-s2-v1',a:1,aHalf:.5,yieldSpan:.10,qMin:.95,qMax:1.05,meanWindow:Object.freeze([1,5000])});
/** The deviations of #34's long-term climate at the end of a year: supplied by the review entry (story/climate-deviation-
 * s2-review), never imported here, so that no save reader loads a climate producer through this module. */
export type ClimateDeviationSource=(seed:number,year:number)=>{readonly humidity:number;readonly temperature:number};
/** #144 stage 1: the suitability s_T × s_M,i of each district and its κ and q (pure). */
export function climateProductivity(temperature:number,moisture:number,nearWater:readonly number[]){
 const C=CLIMATE_S1,sT=clamp01((temperature-C.T0)/(C.T1-C.T0));
 return nearWater.map(n=>{const m=moisture+C.W*n/C.patches,sM=clamp01((m-C.M0)/(C.M1-C.M0)),s=sT*sM;
  return {sT,sM,kappa:C.kappaMin+(1-C.kappaMin)*s,q:C.qMin+C.qSpan*s};});
}
export interface ReviewProductivity {
 readonly id:typeof LAND_PRODUCTIVITY_D4B2_ID;
 /** the land of each district in a year (people fed at a factor of 1) */
 landAt(year:number):readonly number[];
 readonly yield:readonly number[];
 /** L2: #144's coefficients (1 in D4b-2) */
 readonly q:readonly number[];
 /** what the land was derived from (for the audit) */
 readonly basis:{readonly arable?:readonly number[];readonly nearWater?:number;
  readonly climate?:{readonly temperature:number;readonly moisture:number;readonly nearWater:readonly number[];readonly kappa:readonly number[];readonly q:readonly number[];readonly land:readonly number[]}};
}
/** The productivity of a world under a setting (pure; from the initial terrain and the seed). */
export function reviewProductivity(setting:LandSettingD4b2,review:GeneratedFacilityReview,climateDeviation?:ClimateDeviationSource):ReviewProductivity {
 const seed=review.state.seed,land=[...LAND_TABLE.land],yields=[...LAND_TABLE.yield],q=[1,1,1];const basis:{arable?:number[];nearWater?:number;climate?:NonNullable<ReviewProductivity['basis']['climate']>}={};
 if(setting.land==='terrain-l1'){
  const arable=SITES.map(s=>arableOf(review,s)),near=nearWaterOf(review,'river-bank');
  for(let i=0;i<3;i++)land[i]=land[i]!*arable[i]!/LAND_L1_BASE.arable[i]!;yields[0]=yields[0]!*riverYieldFactor(near);basis.arable=arable;basis.nearWater=near;
 }
 let landYear:((year:number)=>readonly number[])|null=null;
 if(setting.climate==='s2'){
  if(typeof climateDeviation!=='function')throw Error('land productivity: C2 needs the climate deviations of the review entry');
  const c=generateClimateBaseline(seed),near=SITES.map(s=>nearWaterOf(review,s)),base=[...land],k0=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,near);
  const a=CLIMATE_S2.a,at=(year:number)=>{const d=climateDeviation(seed,Math.max(0,year-1));return climateProductivity(c.effectiveTemperature+a*d.temperature,c.effectiveMoisture+a*d.humidity,near);};
  landYear=year=>at(year).map((x,i)=>base[i]!*x.kappa);
  basis.climate={temperature:c.effectiveTemperature,moisture:c.effectiveMoisture,nearWater:near,kappa:k0.map(x=>x.kappa),q,land:k0.map(x=>x.kappa)};
 }
 const frozen=Object.freeze(land);
 return Object.freeze({id:LAND_PRODUCTIVITY_D4B2_ID,landAt:landYear??(()=>frozen),yield:Object.freeze(yields),q:Object.freeze(q),basis:Object.freeze(basis)});
}
