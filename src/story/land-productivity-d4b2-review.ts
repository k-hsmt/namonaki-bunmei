/**
 * Issue #40 D4b-2: review-only land productivity of the districts (ruleId land-productivity-d4b2-review). Never used by
 * a production entry; a trial names a population setting with `land` or `sensitivity` (story/population-d4b-review).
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
 * Sensitivity (Human review Q5; never a candidate): multipliers of the land (the capacity, not the yield per person):
 *  - world σ: one lognormal factor per world, exp(σz − σ²/2) (mean 1), z from four uniforms (Irwin–Hall, variance 1)
 *    clamped to ±3: σ = 0.2 → 0.54..1.79; σ = 0.4 → 0.28..3.06.
 *  - district σ: one such factor per district (σ = 0.3 → 0.39..2.35).
 *  - era: a factor per century u_k = 0.6 + 0.6 × uniform (0.6..1.2, mean 0.9), linear between the centuries' starts.
 */
import {terrainHash} from '../terrain/terrain-hash-v1.js';
import {readOwnedRecordPhysics} from '../terrain/owned-record-physics.js';
import {waterBuffers} from '../environment/model-v1.js';
import type {GeneratedFacilityReview} from './generated-facility-review.js';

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

const unit=(seed:number,axis:string,n:number)=>(terrainHash(['d4b2-sensitivity',seed,axis,n])+.5)/4294967296;
const normal=(seed:number,axis:string)=>Math.max(-3,Math.min(3,((unit(seed,axis,0)+unit(seed,axis,1)+unit(seed,axis,2)+unit(seed,axis,3))-2)*Math.sqrt(3)));
export const lognormal=(z:number,sigma:number):number=>Math.exp(sigma*z-sigma*sigma/2);

export interface LandSettingD4b2 {readonly land?:'table'|'terrain-l1';readonly sensitivity?:{readonly world?:number;readonly district?:number;readonly era?:boolean}}
export interface ReviewProductivity {
 readonly id:typeof LAND_PRODUCTIVITY_D4B2_ID;
 /** the land of each district in a year (people fed at a factor of 1) */
 landAt(year:number):readonly number[];
 readonly yield:readonly number[];
 /** L2: #144's coefficients (1 in D4b-2) */
 readonly q:readonly number[];
 /** what the land was derived from (for the audit) */
 readonly basis:{readonly arable?:readonly number[];readonly nearWater?:number;readonly world?:number;readonly district?:readonly number[]};
}
/** The productivity of a world under a setting (pure; from the initial terrain and the seed). */
export function reviewProductivity(setting:LandSettingD4b2,review:GeneratedFacilityReview):ReviewProductivity {
 const seed=review.state.seed;let land=[...LAND_TABLE.land],yields=[...LAND_TABLE.yield];const basis:{arable?:number[];nearWater?:number;world?:number;district?:number[]}={};
 if(setting.land==='terrain-l1'){
  const arable=SITES.map(s=>arableOf(review,s)),near=nearWaterOf(review,'river-bank');
  land=land.map((v,i)=>v*arable[i]!/LAND_L1_BASE.arable[i]!);yields[0]=yields[0]!*riverYieldFactor(near);basis.arable=arable;basis.nearWater=near;
 }
 const sens=setting.sensitivity;
 if(sens?.world){const m=lognormal(normal(seed,'world'),sens.world);land=land.map(v=>v*m);basis.world=m;}
 if(sens?.district){const m=SITES.map((_,i)=>lognormal(normal(seed,'district-'+i),sens.district!));land=land.map((v,i)=>v*m[i]!);basis.district=m;}
 const era=sens?.era?(year:number)=>{const k=Math.floor(year/100),a=.6+.6*unit(seed,'era',k),b=.6+.6*unit(seed,'era',k+1);return a+(b-a)*(year%100)/100;}:null;
 const frozen=Object.freeze(land);
 return Object.freeze({id:LAND_PRODUCTIVITY_D4B2_ID,landAt:era?(year:number)=>{const e=era(year);return land.map(v=>v*e);}:()=>frozen,yield:Object.freeze(yields),q:Object.freeze([1,1,1]),basis:Object.freeze(basis)});
}
