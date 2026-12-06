/**
 * Issue #40 D2b: the review-only save of a world advanced with the review event policy (format namonaki-review-save).
 *
 * D0 §10.1: D2–D4 use their own trial save, never accepted as a production save (the production envelope rejects it, and
 * a review world cannot be prepared as a production save). Human review of D2a: D2b/D2c must save and restore review
 * worlds, including a pending branch.
 *
 * The save records the new world's seed, the review policy and every operation since year 0 (advance / choose), plus a
 * SHA-256 of the resulting history (civilization state and architecture ledger). Restoring replays the operations from a
 * new world under the same policy and accepts the save only when the replayed history has the same hash, the same year
 * and the same pending state: nothing is redrawn differently and nothing missing is inferred. The rule is deterministic,
 * so the replay reproduces the saved history exactly; a tampered save (operations, hash, unknown fields) is rejected.
 * Issue #40 D2c: with episodes, the typed episode history is part of the hashed state and is checked on save and load.
 * Restoring costs a replay (about 7 s per 5000 years in Node): acceptable for review, not a production design.
 */
import {createNewArchitectureWorld} from './new-world.js';
import {advanceArchitectureWorld,chooseArchitectureWorld,type ArchitectureProductionWorld} from '../architecture/production-v1.js';
import {createEventPolicyD2a,EVENT_POLICY_D2A_ID,type EventDrawReceipt,type ChoiceDrawReceipt,type EventPolicyInternal} from './event-policy-d2a-review.js';
import type {InteractionCaptureInternal} from './economy-observer.js';
import {checkEpisodeHistory} from './episode-d2c-review.js';
import {EPISODE_FOOD_D3A} from './episode-food-d3a-review.js';
import {EPISODE_TRADE_D3B} from './episode-trade-d3b-review.js';
import {EPISODE_RECOVERY_D3C} from './episode-recovery-d3c-review.js';
import {EPISODE_SOCIETY_D3D} from './episode-society-d3d-review.js';
import {EPISODE_ALL_D3E} from './episode-all-d3e-review.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A,EXPERIENCE_WEIGHTS_POLICY_D3E_B} from './experience-weights-d3e-review.js';
import {INDICATOR_SETTINGS_D4A,type IndicatorReceipt,type IndicatorSettingName} from './indicator-support-d4a-review.js';
import {POPULATION_SETTINGS_D4B,type PopulationSettingName} from './population-d4b-review.js';
import {climateDeviation} from './climate-deviation-s2-review.js';
import {HARDSHIP_SETTINGS_D4C1,type HardshipSettingName} from './hardship-d4c1-review.js';
import {RECOVERY_SETTINGS_D4C2,checkGrowthSettingD4c2,type RecoverySettingName} from './recovery-d4c2-review.js';
import {INSTITUTION_SETTINGS_D4C3,type InstitutionSettingName} from './institutions-d4c3-review.js';
import {MEMORY_SETTINGS_D4C4} from './memory-d4c4-review.js';

export const REVIEW_SAVE_FORMAT='namonaki-review-save' as const;
export const REVIEW_POLICIES=['hardship-linked','hardship-linked+decisions-d2b','hardship-linked+decisions-d2b+episodes-food-d3a','hardship-linked+decisions-d2b+episodes-trade-d3b','hardship-linked+decisions-d2b+episodes-recovery-d3c','hardship-linked+decisions-d2b+episodes-society-d3d','hardship-linked+decisions-d2b+episodes-all-d3e','hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a','hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-b','hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab',
 // Issue #40 D4a: the indicator support settings on the D3e world without the experience weights (the comparison base)
 ...(Object.keys(INDICATOR_SETTINGS_D4A) as IndicatorSettingName[]).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-${k}` as const),
 // Issue #40 D4a final check: the adopted plan (xkc) with the D3e experience weights A + B on it (reported apart)
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+indicators-d4a-xkc',
 // Issue #40 D4b: the population settings, each on its D4a indicator setting (xkc, or xkc without the knowledge floor)
 ...(Object.keys(POPULATION_SETTINGS_D4B) as PopulationSettingName[]).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-${k}` as const),
 // Issue #40 D4b final verification: the bases with the D3e experience weights A + B on them (reported apart)
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up','hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up-C1',
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up-C2',
 // Issue #40 D4c-1: the hardship settings on the base p134-L1-up-C2
 ...(Object.keys(HARDSHIP_SETTINGS_D4C1) as HardshipSettingName[]).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+hardship-d4c1-${k}` as const),
 // Issue #40 D4c-2: the recovery settings on the base p134-L1-up-C2
 ...(Object.keys(RECOVERY_SETTINGS_D4C2) as RecoverySettingName[]).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-${k}` as const),
 // D4c-2 final verification: the recovery settings with the D3e experience weights A + B
 ...(Object.keys(RECOVERY_SETTINGS_D4C2) as RecoverySettingName[]).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up-C2+recovery-d4c2-${k}` as const),
 // Issue #40 D4c-3: the institution and support settings on the base p134-L1-up-C2 + Rp + S1 + HL1
 ...(Object.keys(INSTITUTION_SETTINGS_D4C3) as InstitutionSettingName[]).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${k}` as const),
 // D4c-3 stage C review: I3's identity with the D3e experience weights A + B on
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3',
 // D4c-3 final verification (§13): I2-slow, C-Ix and C-Ix + I3 with A + B on
 ...(['i2-slow','c-ix','c-ix-i3'] as const).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${k}` as const),
 // Issue #40 D4c-4 (§12): R0 on the base (+ I3), I2-slow and C-Ix + I3, each with and without A + B
 ...(['i3','i2-slow','c-ix-i3'] as const).flatMap(k=>[`hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${k}+memory-d4c4-r0` as const,
  `hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${k}+memory-d4c4-r0` as const]),
 // Issue #40 D4c-5 stage 0: I2-slow + I3, and the base without HL1 (each without and with A + B); stage 1: the base with A alone
 ...(['','+weights-d3e-ab'] as const).flatMap(w=>[`hardship-linked+decisions-d2b+episodes-all-d3e${w}+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i2-slow-i3+memory-d4c4-r0` as const,
  `hardship-linked+decisions-d2b+episodes-all-d3e${w}+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1+institutions-d4c3-i3+memory-d4c4-r0` as const]),
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0',
 // Issue #40 D4c-5 stage 2 (Human review ①): I2-slow + I3 and C-Ix + I3 with A alone (without A: stage 0 and D4c-4 R0 above)
 ...(['i2-slow-i3','c-ix-i3'] as const).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${k}+memory-d4c4-r0` as const),
 // Issue #40 D4c-5 stage 3 (Human review ②): H1 on the base (I3) and on C-Ix + I3, with A alone (without H1: stage 1 and 2 above)
 ...(['i3','c-ix-i3'] as const).map(k=>`hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+hardship-d4c1-h1+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${k}+memory-d4c4-r0` as const)] as const;
export type ReviewPolicyName=typeof REVIEW_POLICIES[number];
export type ReviewOperation=readonly ['advance',number,'stop'|'automatic']|readonly ['choose',number|'random'];
export interface ReviewSave {
 readonly format:typeof REVIEW_SAVE_FORMAT;readonly schemaVersion:1;readonly ruleId:typeof EVENT_POLICY_D2A_ID;readonly policy:ReviewPolicyName;
 readonly seed:number;readonly operations:readonly ReviewOperation[];readonly year:number;readonly pending:boolean;readonly historySha256:string;
}
interface Log {readonly seed:number;readonly policy:ReviewPolicyName;readonly operations:readonly ReviewOperation[]}
const logs=new WeakMap<ArchitectureProductionWorld,Log>();
const fail=(m:string):never=>{throw Error('review save: '+m);};
const WEIGHTS:Partial<Record<ReviewPolicyName,{weights?:typeof EXPERIENCE_WEIGHTS_POLICY_D3E_A;choiceWeights?:typeof EXPERIENCE_WEIGHTS_POLICY_D3E_B;indicators?:typeof INDICATOR_SETTINGS_D4A[IndicatorSettingName]}>>={
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab+indicators-d4a-xkc':{weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A,choiceWeights:EXPERIENCE_WEIGHTS_POLICY_D3E_B,indicators:INDICATOR_SETTINGS_D4A.xkc},
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-b':{choiceWeights:EXPERIENCE_WEIGHTS_POLICY_D3E_B},
 'hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-ab':{weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A,choiceWeights:EXPERIENCE_WEIGHTS_POLICY_D3E_B},
};
const INDICATORS_PREFIX='hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-',POPULATION_HEAD='hardship-linked+decisions-d2b+episodes-all-d3e';
/**
 * Issue #40 D4c-5 (Human review Q4): a policy name with a population setting, read part by part. The grammar, each part at
 * most once and in this order: the D3e head, [+weights-d3e-a | +weights-d3e-ab], +population-d4b-<p>,
 * [+hardship-d4c1-<h>], [+recovery-d4c2-<r>], [+institutions-d4c3-<i>], [+memory-d4c4-r0]. An unknown part or value, a
 * repeated part or another order does not parse (null); which names are allowed is still REVIEW_POLICIES alone, and the
 * dependencies between the parts are checked by createEventPolicyD2a. The names made before keep their meaning and key.
 */
const POPULATION_GRAMMAR=/^hardship-linked\+decisions-d2b\+episodes-all-d3e(?:\+weights-d3e-(a|ab))?\+population-d4b-([^+]+)(?:\+hardship-d4c1-([^+]+))?(?:\+recovery-d4c2-([^+]+))?(?:\+institutions-d4c3-([^+]+))?(\+memory-d4c4-r0)?$/;
const own=<T extends object>(o:T,k:string|undefined):T[keyof T]|undefined=>k!==undefined&&Object.hasOwn(o,k)?o[k as keyof T]:undefined;
export function parsePopulationPolicyInternal(name:string){
 const m=POPULATION_GRAMMAR.exec(name);if(!m)return null;
 const [,w,pn,hn,rn,nn,mem]=m;
 const population=own(POPULATION_SETTINGS_D4B,pn)??fail('unknown population setting');
 return {weights:(w??'none') as 'none'|'a'|'ab',population,
  hardship:hn===undefined?undefined:own(HARDSHIP_SETTINGS_D4C1,hn)??fail('unknown hardship setting'),
  recovery:rn===undefined?undefined:own(RECOVERY_SETTINGS_D4C2,rn)??fail('unknown recovery setting'),
  institutions:nn===undefined?undefined:own(INSTITUTION_SETTINGS_D4C3,nn)??fail('unknown institution setting'),
  memory:mem?MEMORY_SETTINGS_D4C4.r0:undefined};
}
// a policy with a population setting: the parts as options of the review event policy. The autonomous choice can be
// observed in every such policy (D4c-5 additional item); without B its factors are 1.
const populationPolicy=(q:NonNullable<ReturnType<typeof parsePopulationPolicyInternal>>,observeDraw?:(r:EventDrawReceipt)=>void,observeChoice?:(r:ChoiceDrawReceipt)=>void,observeIndicators?:(r:IndicatorReceipt)=>void):EventPolicyInternal=>
 createEventPolicyD2a('hardship-linked',{...(observeDraw?{observeDraw}:{}),decisions:true,episodes:EPISODE_ALL_D3E,
  ...(q.weights!=='none'?{weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A}:{}),...(q.weights==='ab'?{choiceWeights:EXPERIENCE_WEIGHTS_POLICY_D3E_B}:{}),...(observeChoice?{observeChoice}:{}),
  indicators:INDICATOR_SETTINGS_D4A[q.population.indicators],population:q.population,...(q.population.climate?.startsWith('s2')?{climateDeviation}:{}),...(observeIndicators?{observeIndicators}:{}),
  ...(q.hardship?{hardship:q.hardship}:{}),...(q.recovery?{recovery:q.recovery}:{}),...(q.institutions?{institutions:q.institutions}:{}),...(q.memory?{memory:q.memory}:{})});
const policyOf=(name:ReviewPolicyName,observeDraw?:(r:EventDrawReceipt)=>void,observeChoice?:(r:ChoiceDrawReceipt)=>void,observeIndicators?:(r:IndicatorReceipt)=>void):EventPolicyInternal=>
 name.startsWith(POPULATION_HEAD)&&name.includes('+population-d4b-')?populationPolicy(parsePopulationPolicyInternal(name)??fail('policy name out of the grammar'),observeDraw,observeChoice,observeIndicators):
 name.startsWith(INDICATORS_PREFIX)?createEventPolicyD2a('hardship-linked',{...(observeDraw?{observeDraw}:{}),decisions:true,episodes:EPISODE_ALL_D3E,
  indicators:INDICATOR_SETTINGS_D4A[name.slice(INDICATORS_PREFIX.length) as IndicatorSettingName]??fail('unknown indicator setting'),...(observeIndicators?{observeIndicators}:{})}):
 name==='hardship-linked+decisions-d2b+episodes-all-d3e'&&observeIndicators?createEventPolicyD2a('hardship-linked',{...(observeDraw?{observeDraw}:{}),decisions:true,episodes:EPISODE_ALL_D3E,observeIndicators}):
 WEIGHTS[name]?createEventPolicyD2a('hardship-linked',{...(observeDraw?{observeDraw}:{}),decisions:true,episodes:EPISODE_ALL_D3E,...WEIGHTS[name],...(observeChoice&&WEIGHTS[name]!.choiceWeights?{observeChoice}:{}),...(observeIndicators?{observeIndicators}:{})}):
 createEventPolicyD2a('hardship-linked',{...(observeDraw?{observeDraw}:{}),decisions:name!=='hardship-linked',...(name==='hardship-linked+decisions-d2b+episodes-food-d3a'?{episodes:EPISODE_FOOD_D3A}:name==='hardship-linked+decisions-d2b+episodes-trade-d3b'?{episodes:EPISODE_TRADE_D3B}:name==='hardship-linked+decisions-d2b+episodes-recovery-d3c'?{episodes:EPISODE_RECOVERY_D3C}:name==='hardship-linked+decisions-d2b+episodes-society-d3d'?{episodes:EPISODE_SOCIETY_D3D}:name==='hardship-linked+decisions-d2b+episodes-all-d3e'?{episodes:EPISODE_ALL_D3E}:name==='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a'?{episodes:EPISODE_ALL_D3E,weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A}:{})});
/** Review tests only: the event policy a review policy name makes (no observers). */
export function reviewEventPolicyInternal(name:ReviewPolicyName):EventPolicyInternal {if(!REVIEW_POLICIES.includes(name))fail('unknown policy');return policyOf(name);}
const logOf=(world:ArchitectureProductionWorld)=>logs.get(world)??fail('not a review world made by this module');
const next=(world:ArchitectureProductionWorld,log:Log,op:ReviewOperation)=>{logs.set(world,{...log,operations:[...log.operations,op]});return world;};

export async function createReviewWorld(seed:number,policy:ReviewPolicyName):Promise<ArchitectureProductionWorld> {
 if(!REVIEW_POLICIES.includes(policy))fail('unknown policy');
 const world=(await createNewArchitectureWorld(seed)).architecture;
 // the new world itself is the production one; its review copy is the same object only until the first operation
 logs.set(world,{seed,policy,operations:[]});return world;
}
export async function advanceReviewWorld(world:ArchitectureProductionWorld,years:number,choices:'stop'|'automatic'='automatic',
 observe?:{readonly draw?:(r:EventDrawReceipt)=>void;readonly choice?:(r:ChoiceDrawReceipt)=>void;readonly economy?:(c:InteractionCaptureInternal)=>void;readonly indicators?:(r:IndicatorReceipt)=>void}):Promise<ArchitectureProductionWorld> {
 const log=logOf(world);if(!Number.isSafeInteger(years)||years<1)fail('invalid years');
 // an indicator observer is accepted on the D3e base and its weighted runs (to measure them) and on the D4a settings
 if(observe?.indicators&&log.policy!=='hardship-linked+decisions-d2b+episodes-all-d3e'&&!WEIGHTS[log.policy]&&!log.policy.startsWith(INDICATORS_PREFIX)&&!parsePopulationPolicyInternal(log.policy))fail('indicator observer needs the D3e base or a D4a setting');
 const result=await advanceArchitectureWorld(world,years,choices,{},observe?.economy,policyOf(log.policy,observe?.draw,observe?.choice,observe?.indicators));
 // the years actually run (a 'stop' advance ends at the first branch): replaying them stops at the same branch, and the
 // save's bound on years counts the history, not what was asked for
 const ran=result.terrain.review.state.year-world.terrain.review.state.year;
 return result===world?world:next(result,log,['advance',ran,choices]);
}
export async function chooseReviewWorld(world:ArchitectureProductionWorld,index:number|'random',
 observe?:{readonly economy?:(c:InteractionCaptureInternal)=>void}):Promise<ArchitectureProductionWorld> {
 const log=logOf(world);if(index!=='random'&&(!Number.isSafeInteger(index)||index<0))fail('invalid choice');
 return next(await chooseArchitectureWorld(world,index,policyOf(log.policy),observe?.economy),log,['choose',index]);
}

async function historyHash(world:ArchitectureProductionWorld):Promise<string> {
 // D4c-2 (§12): the policy is part of the hash, so a save relabelled with another setting is rejected even where the
 // two settings have not yet made different histories (review saves only; earlier review saves no longer restore).
 const bytes=new TextEncoder().encode(JSON.stringify({policy:logOf(world).policy,state:world.terrain.review.state,architecture:world.architecture}));
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export async function prepareReviewSave(world:ArchitectureProductionWorld):Promise<ReviewSave> {
 const log=logOf(world),state=world.terrain.review.state;checkEpisodeHistory(state);
 return Object.freeze({format:REVIEW_SAVE_FORMAT,schemaVersion:1,ruleId:EVENT_POLICY_D2A_ID,policy:log.policy,seed:log.seed,
  operations:Object.freeze(log.operations.map(op=>Object.freeze([...op]) as ReviewOperation)),year:state.year,pending:!!state.pending,historySha256:await historyHash(world)});
}
/** Validates the save, replays it from a new world and checks the replayed history. Never repairs anything. */
export async function restoreReviewSave(raw:unknown):Promise<ArchitectureProductionWorld> {
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('save must be an object');
 const d=JSON.parse(JSON.stringify(raw)) as Record<string,unknown>;
 if(Object.keys(d).sort().join(',')!=='format,historySha256,operations,pending,policy,ruleId,schemaVersion,seed,year')fail('unknown fields');
 if(d.format!==REVIEW_SAVE_FORMAT||d.schemaVersion!==1||d.ruleId!==EVENT_POLICY_D2A_ID)fail('unknown review save contract');
 if(!REVIEW_POLICIES.includes(d.policy as ReviewPolicyName))fail('unknown policy');
 if(!Number.isSafeInteger(d.seed)||(d.seed as number)<1||(d.seed as number)>0xffffffff)fail('invalid seed');
 if(!Number.isSafeInteger(d.year)||(d.year as number)<0||(d.year as number)>10000||typeof d.pending!=='boolean')fail('invalid year');
 if(typeof d.historySha256!=='string'||!/^[0-9a-f]{64}$/.test(d.historySha256))fail('invalid history hash');
 if(!Array.isArray(d.operations)||d.operations.length>20000)fail('invalid operations');
 let total=0;
 for(const op of d.operations as unknown[]){
  if(!Array.isArray(op))fail('invalid operation');const o=op as unknown[];
  if(o[0]==='advance'){if(o.length!==3||!Number.isSafeInteger(o[1])||(o[1] as number)<1||!['stop','automatic'].includes(o[2] as string))fail('invalid advance');total+=o[1] as number;}
  else if(o[0]==='choose'){if(o.length!==2||!(o[1]==='random'||Number.isSafeInteger(o[1])&&(o[1] as number)>=0))fail('invalid choice');}
  else fail('unknown operation');
 }
 if(total>10000)fail('operations exceed 10000 years');
 let world=await createReviewWorld(d.seed as number,d.policy as ReviewPolicyName);
 for(const op of d.operations as ReviewOperation[])world=op[0]==='advance'?await advanceReviewWorld(world,op[1],op[2]):await chooseReviewWorld(world,op[1]);
 const state=world.terrain.review.state;
 if(state.year!==d.year||!!state.pending!==d.pending)fail('the replayed history does not reach the saved year');
 if(await historyHash(world)!==d.historySha256)fail('the replayed history differs from the saved one');
 checkEpisodeHistory(state);
 // D4c-2: a site's growth counter must belong to the save's own setting (never mixed implicitly).
 const rn=(d.policy as string).split('+institutions-d4c3-')[0]!.split('+recovery-d4c2-')[1];checkGrowthSettingD4c2(state.observation?.sites??[],rn===undefined?'s0':RECOVERY_SETTINGS_D4C2[rn as RecoverySettingName].growth);
 return world;
}
