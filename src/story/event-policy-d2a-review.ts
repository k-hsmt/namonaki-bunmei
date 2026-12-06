/**
 * Issue #40 D2a: review-only event eligibility and yearly draw probability (ruleId civilization-events-d2a-review).
 *
 * Never used by a production entry (new world, advance, choose, saves, UI). A trial passes a policy explicitly through
 * the production terrain advance; the world it produces is marked review-only, cannot be saved, and can only continue with
 * the same policy. At D5 the adopted parts become the default rule and this review structure is removed.
 *
 * Eligibility (Human decision Q2a on D2a): a candidate whose text states a fact the confirmed ledgers record is a
 * candidate only when that fact is confirmed. Ledger facts are read as confirmed at the end of the previous year (y-1,
 * D0 §8 step 1); the drought and epidemic counters and the six values are this year's basic state, computed before the
 * draw (D0 §8 step 2). What an event changes when it happens (its values, an institution it forms) is its outcome and is
 * never required beforehand. A kind whose text states nothing the ledgers record has no requirement (listed as 'none').
 * The weights, the repeat suppression and the turning points are production's; only the eligible set and the yearly
 * draw probability change. The RNG is used exactly as production: one draw per year against the probability, then one
 * draw to select when there is at least one candidate.
 */
import {checkEpisodeSet,type EpisodeDefinitionSet} from './episode-d2c-review.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A,EXPERIENCE_WEIGHTS_POLICY_D3E_B,type EventWeightPolicy,type ChoiceWeightPolicy,type CandidateWeight} from './experience-weights-d3e-review.js';
import {siteAt,type SettlementHistory} from './settlement-history.js';
import {isIndicatorSetting,INDICATOR_SETTINGS_D4A,type IndicatorSupportSetting,type IndicatorReceipt} from './indicator-support-d4a-review.js';
import {isPopulationSetting,type PopulationSettingD4b} from './population-d4b-review.js';
import {isHardshipSetting,hardshipD4c1} from './hardship-d4c1-review.js';
import {isRecoverySetting} from './recovery-d4c2-review.js';
import {isInstitutionSetting} from './institutions-d4c3-review.js';
import {isMemorySetting} from './memory-d4c4-review.js';
import type {CivilizationState} from './engine.js';

export const EVENT_POLICY_D2A_ID='civilization-events-d2a-review' as const;
/** D2a Human review: hardship-linked adopted (0.07 + 0.40 × hardship; final coefficients in D4c). The others were not adopted. */
export const EVENT_POLICY_SETTINGS=['hardship-linked'] as const;
export type EventPolicySetting=typeof EVENT_POLICY_SETTINGS[number];

/** The confirmed facts the requirements read. */
export interface ConfirmedEventFacts {
 readonly ledgerYear:number;
 readonly inhabitedSites:number;readonly uninhabitedSite:boolean;readonly townOrLarger:boolean;
 readonly marketStanding:boolean;readonly riverMarketStanding:boolean;readonly granaryStanding:boolean;
 readonly councilSites:number;readonly splitCommunity:boolean;readonly riverInhabited:boolean;readonly coastInhabited:boolean;
 readonly communalWork:boolean;readonly archivePractice:boolean;
 readonly districtShortage:boolean;readonly recentTrade:boolean;readonly pastDisease:boolean;readonly pastConflict:boolean;
 readonly pastRecordEvent:boolean;readonly drought:boolean;
}
export type EventRequirement='town'|'market'|'river-market'|'granary'|'council-two-sites'|'two-inhabited-sites'|'communal-work'|
 'split-community'|'river-inhabited'|'coast-inhabited'|'district-shortage'|'drought'|'recent-trade'|'past-disease'|'past-conflict'|
 'past-record-activity'|'suspended'|'none';

/** Requirement of every production event kind (a kind missing here is an error, not an eligible candidate). */
export const EVENT_REQUIREMENTS:Readonly<Record<string,EventRequirement>>=Object.freeze({
 decline:'suspended',abandon:'suspended',rebirth:'suspended',cold:'suspended',well:'suspended',storm:'suspended',
 first_city:'town',market:'market',first_port:'river-market',first_granary:'granary',
 first_confederation:'council-two-sites',council:'two-inhabited-sites',tax:'communal-work',split:'split-community',first_fragment:'split-community',
 flood:'river-inhabited',irrigation:'river-inhabited',dike:'river-inhabited',fish:'river-inhabited',fishing_ban:'river-inhabited',ferry:'river-inhabited',
 navigation:'coast-inhabited',famine:'district-shortage',drought:'drought',isolation:'recent-trade',healing:'past-disease',reconciliation:'past-conflict',
 first_library:'past-record-activity',
 earthquake:'none',eruption:'none',harvest:'none',disease:'none',migration:'none',arrival:'none',trade:'none',
 language:'none',ritual:'none',song:'none',craft:'none',writing:'none',dispute:'none',fire:'none',garden:'none',forest:'none',peace:'none',
 salt:'none',pottery:'none',midwife:'none',new_crops:'none',marriage:'none',funeral:'none',
 pilgrim:'none',apprentice:'none',storyteller:'none',landslide:'none',artisan:'none',
 first_archive:'none',first_terrace:'none',
});
/** Kinds held back because the current model cannot confirm what their text states (never inferred; D2a Human review). */
export const SUSPENDED_EVENTS:Readonly<Record<string,{readonly reason:string;readonly revisit:string}>>=Object.freeze({
 decline:{reason:'衰退の実際の状態遷移を根拠にする再設計が必要',revisit:'D4b'},
 abandon:{reason:'地区の無人化の実際の状態遷移を根拠にする再設計が必要',revisit:'D4b'},
 rebirth:{reason:'再定住の実際の状態遷移を根拠にする再設計が必要',revisit:'D4b'},
 cold:{reason:'文が述べる空き家の発生を確認できない',revisit:'空き家を確定するモデルの後'},
 well:{reason:'井戸の建設を確定するモデルがない',revisit:'井戸を確定するモデルの後'},
 storm:{reason:'自然現象と実際の被害（住まいの喪失）を区別し、喪失を事前に検証できない',revisit:'D3c'},
});
/** Where the fact each requirement reads comes from, and how a finished history re-checks it. */
export const REQUIREMENT_SOURCES:Readonly<Record<Exclude<EventRequirement,'suspended'|'none'>,string>>=Object.freeze({
 town:'settlement-ledger','market':'settlement-ledger','river-market':'settlement-ledger',granary:'settlement-ledger',
 'council-two-sites':'settlement-ledger','two-inhabited-sites':'settlement-ledger','communal-work':'settlement-ledger',
 'split-community':'settlement-ledger','river-inhabited':'settlement-ledger','coast-inhabited':'settlement-ledger',
 'district-shortage':'economy','recent-trade':'economy','past-disease':'chronicle','past-conflict':'chronicle+settlement-ledger',
 'past-record-activity':'chronicle+settlement-ledger',drought:'basic-state (draw receipt only)',
});

// Issue #40 D4b-2 (Human review Q2): a building or a community of a district nobody lives in is not in use: only an
// inhabited district's standing buildings and community count (an empty district appears only with P4's review model)
const standing=(site:ReturnType<typeof siteAt>,kind:string)=>!!site?.inhabited&&!!site.buildings.some(b=>b.kind===kind&&b.condition!=='ruined');
export type LedgerEventFacts=Pick<ConfirmedEventFacts,'ledgerYear'|'inhabitedSites'|'uninhabitedSite'|'townOrLarger'|'marketStanding'|
 'riverMarketStanding'|'granaryStanding'|'councilSites'|'splitCommunity'|'riverInhabited'|'coastInhabited'|'communalWork'|'archivePractice'>;
/** The settlement-ledger facts as confirmed at the end of `year` (pure; also used to audit a finished history). */
export function ledgerEventFactsAt(history:SettlementHistory,year:number):LedgerEventFacts {
 const sites=[0,1,2].map(i=>siteAt(history,i,year)),inhabited=sites.filter(v=>v?.inhabited);
 return {ledgerYear:year,inhabitedSites:inhabited.length,uninhabitedSite:sites.some(v=>v&&!v.inhabited),
  townOrLarger:inhabited.some(v=>v!.scale>=2),marketStanding:sites.some(v=>standing(v,'market')),riverMarketStanding:standing(sites[0],'market'),
  granaryStanding:sites.some(v=>standing(v,'granary')),
  councilSites:sites.filter(v=>v?.practices.some(p=>p.kind==='council'&&p.active)).length,
  splitCommunity:sites.some(v=>v&&v.inhabited&&v.communityId!=='founding-community'),riverInhabited:!!sites[0]?.inhabited,coastInhabited:!!sites[2]?.inhabited,
  // communal work or an institution for it: a council or communal-store practice, or a standing meeting hall
  communalWork:sites.some(v=>v&&(v.practices.some(p=>(p.kind==='council'||p.kind==='granary')&&p.active)||standing(v,'hall'))),
  archivePractice:sites.some(v=>v?.practices.some(p=>p.kind==='archive'&&p.active))};
}
/** Facts for this year's draw: ledgers as confirmed at the end of year - 1, counters of this year's basic state. */
export function confirmedEventFacts(s:CivilizationState):ConfirmedEventFacts {
 const year=s.year-1,ledger=s.observation;
 if(!ledger?.sites)throw Error('event policy: missing settlement ledger');
 if(ledger.lastYear!==year)throw Error('event policy: facts must be read from the previous confirmed year');
 const f=ledgerEventFactsAt(ledger.sites,year);
 return {...f,districtShortage:!!s.economy?.districts.some(d=>d.shortageYears>0),recentTrade:!!s.economy?.routes.some(r=>r.tradeYears.some(Boolean)),
  pastDisease:s.lastKind.disease!==undefined,pastConflict:s.lastKind.dispute!==undefined||f.splitCommunity,
  pastRecordEvent:s.lastKind.first_archive!==undefined||s.lastKind.writing!==undefined,drought:s.drought>0};
}
/** Requirements read from the settlement ledger alone (auditable afterwards from a finished history). */
export const LEDGER_REQUIREMENTS:readonly EventRequirement[]=Object.freeze(['town','market','river-market','granary',
 'council-two-sites','two-inhabited-sites','communal-work','split-community','river-inhabited','coast-inhabited']);

export function meetsRequirement(requirement:EventRequirement,f:ConfirmedEventFacts):boolean {
 switch(requirement){
  case 'town':return f.townOrLarger;case 'market':return f.marketStanding;
  case 'river-market':return f.riverMarketStanding;case 'granary':return f.granaryStanding;case 'council-two-sites':return f.councilSites>=2;
  case 'two-inhabited-sites':return f.inhabitedSites>=2;case 'communal-work':return f.communalWork;case 'split-community':return f.splitCommunity;case 'river-inhabited':return f.riverInhabited;
  case 'coast-inhabited':return f.coastInhabited;case 'district-shortage':return f.districtShortage;case 'drought':return f.drought;
  case 'recent-trade':return f.recentTrade;case 'past-disease':return f.pastDisease;case 'past-conflict':return f.pastConflict;
  case 'past-record-activity':return f.pastRecordEvent||f.archivePractice;case 'suspended':return false;case 'none':return true;
 }
}

/** Hardship of this year's basic state, 0..1: low food, low cohesion, drought, epidemic (one quarter each). */
export function hardship(s:CivilizationState):number {
 return ((s.food<40?1:s.food<55?.5:0)+(s.cohesion<40?1:s.cohesion<55?.5:0)+(s.drought>2?1:s.drought>0?.5:0)+(s.epidemic>0?1:0))/4;
}
/** The yearly draw probability (adopted: hardship-linked, D2a Human review). */
export const DRAW_PROBABILITY:Readonly<Record<EventPolicySetting,(s:CivilizationState)=>number>>=Object.freeze({
 'hardship-linked':s=>.07+.40*hardship(s),
});

/** One year's draw, as the policy saw it (review-only audit; never persisted). */
export interface EventDrawReceipt {
 readonly year:number;readonly probability:number;
 readonly inputs:{readonly food:number;readonly cohesion:number;readonly drought:number;readonly epidemic:number};
 readonly facts:ConfirmedEventFacts;readonly drawn:boolean;readonly candidates:number;readonly selected:string|null;
 /** Issue #40 D3e stage 3A: with a weight policy, the mapped candidates with an experience in force, and the time. */
 readonly weights?:readonly CandidateWeight[]|undefined;readonly weightMs?:number|undefined;
 /** With a weight policy: the candidate the same draw selects from the same pool, in the same order, without weights. */
 readonly selectedWithout?:string|null|undefined;
 /** Issue #40 D4c-1: the districts' burden B of the year (with a hardship setting; D4c-5 stage 3: with any population
  *  setting, so that H1's hardship can be read on the same state without H1), and W1's weights and its counterfactual */
 readonly burden?:number|undefined;readonly w1?:{readonly burden:number;readonly shareBefore:number;readonly shareAfter:number;readonly selectedWithout:string|null}|undefined;
}
/** Issue #40 D3e stage 3B: one presented branch, as the people's choice saw it (review-only audit; never persisted). */
export interface ChoiceDrawReceipt {
 readonly year:number;readonly templateId:string;readonly actionIds:readonly string[];
 /** The existing weights (institutions), the factors (1 without B), the weights used, the one draw, and the index with and without. */
 readonly base:readonly number[];readonly factors:readonly number[];readonly weights:readonly number[];readonly draw:number;
 readonly autonomousIndex:number;readonly indexWithout:number;
 /** Issue #40 D4c-5: the same draw with the institutions' weights removed (the factors alone; 1 without B). */
 readonly indexWithoutInstitutions:number;
 readonly report:readonly CandidateWeight[];readonly ms:number;
 /** Issue #40 D4c-5 (observer only, B off): what B would have done at this choice, from the same confirmed state and the
  *  same draw — the factors, their report and the index. No rng, no state change; absent when B is on or with no episodes. */
 readonly shadowB?:{readonly factors:readonly number[];readonly report:readonly CandidateWeight[];readonly index:number};
}
export interface EventPolicyInternal {
 readonly ruleId:typeof EVENT_POLICY_D2A_ID;readonly setting:EventPolicySetting;
 readonly facts:(s:CivilizationState)=>ConfirmedEventFacts;
 readonly eligible:(kind:string,facts:ConfirmedEventFacts)=>boolean;
 readonly drawProbability:(s:CivilizationState)=>number;
 /** Review-only audit tap: one frozen receipt per drawn-or-not year. */
 readonly observeDraw?:(receipt:EventDrawReceipt)=>void;
 /** Issue #40 D2b: issue-based branches and the people's own choice (story/decision-policy-d2b-review). */
 readonly decisions?:boolean;
 /** Issue #40 D2c: the episode definitions committed at the end of each year (story/episode-d2c-review). */
 readonly episodes?:EpisodeDefinitionSet;
 /** Issue #40 D3e stage 3A: experience weights on the eligible candidates (story/experience-weights-d3e-review). */
 readonly weights?:EventWeightPolicy;
 /** Issue #40 D3e stage 3B: experience weights on the people's own choice of a branch. */
 readonly choiceWeights?:ChoiceWeightPolicy;
 /** Review-only audit tap: one frozen receipt per branch presented. */
 readonly observeChoice?:(receipt:ChoiceDrawReceipt)=>void;
 /** Issue #40 D4c-5: with the choice observed and B off, B is computed for the receipt only (never used for the choice). */
 readonly shadowChoiceWeights?:ChoiceWeightPolicy;
 /** Issue #40 D4a: the support of knowledge, culture, exchange and four institutions (story/indicator-support-d4a-review). */
 readonly indicators?:IndicatorSupportSetting;
 /** Review-only audit tap: one frozen receipt per year (support and changes) and per choice (changes). */
 readonly observeIndicators?:(receipt:IndicatorReceipt)=>void;
 /** Issue #144 stage 2: #34's climate deviations for a time-varying land (story/climate-deviation-s2-review), from the review entry */
 readonly climateDeviation?:import('./land-productivity-d4b2-review.js').ClimateDeviationSource;
 /** Issue #40 D4c-1: the hardship, cohesion and crisis weights (story/hardship-d4c1-review); needs a population setting. */
 readonly hardship?:import('./hardship-d4c1-review.js').HardshipSettingD4c1;
 /** Issue #40 D4c-2: the housing blocks' reoccupation, the builds and the scale's growth counting (story/recovery-d4c2-review); needs a population setting. */
 readonly recovery?:import('./recovery-d4c2-review.js').RecoverySettingD4c2;
 /** Issue #40 D4c-3: the institutions' ageing, the supports of exchange and knowledge, P2 and I3 (story/institutions-d4c3-review); needs a population setting. */
 readonly institutions?:import('./institutions-d4c3-review.js').InstitutionSettingD4c3;
 /** Issue #40 D4c-4: R0, the memory left as it was when a choice's growth changes nothing (story/memory-d4c4-review); needs a population setting. */
 readonly memory?:import('./memory-d4c4-review.js').MemorySettingD4c4;
 /** Issue #40 D4b: the districts' population from their own supply (story/population-d4b-review); needs its indicators. */
 readonly population?:PopulationSettingD4b;
}
const policies=new WeakSet<object>();
export function createEventPolicyD2a(setting:EventPolicySetting,options:{readonly observeDraw?:(receipt:EventDrawReceipt)=>void;readonly decisions?:boolean;readonly episodes?:EpisodeDefinitionSet;readonly weights?:EventWeightPolicy;readonly choiceWeights?:ChoiceWeightPolicy;readonly observeChoice?:(receipt:ChoiceDrawReceipt)=>void;readonly indicators?:IndicatorSupportSetting;readonly observeIndicators?:(receipt:IndicatorReceipt)=>void;readonly population?:PopulationSettingD4b;readonly climateDeviation?:import('./land-productivity-d4b2-review.js').ClimateDeviationSource;readonly hardship?:import('./hardship-d4c1-review.js').HardshipSettingD4c1;readonly recovery?:import('./recovery-d4c2-review.js').RecoverySettingD4c2;readonly institutions?:import('./institutions-d4c3-review.js').InstitutionSettingD4c3;readonly memory?:import('./memory-d4c4-review.js').MemorySettingD4c4}={}):EventPolicyInternal {
 if(options.population!==undefined&&(!isPopulationSetting(options.population)||options.indicators!==INDICATOR_SETTINGS_D4A[options.population.indicators]||!options.episodes||!options.decisions))throw Error('event policy: unknown population setting, or not on its indicator setting');
 if(options.indicators!==undefined&&!isIndicatorSetting(options.indicators))throw Error('event policy: unknown indicator setting');
 if(options.observeIndicators!==undefined&&(typeof options.observeIndicators!=='function'))throw Error('event policy: invalid indicator observer');
 if(options.choiceWeights!==undefined&&options.choiceWeights!==EXPERIENCE_WEIGHTS_POLICY_D3E_B)throw Error('event policy: unknown choice weight policy');
 if(options.choiceWeights!==undefined&&(options.episodes===undefined||!options.decisions))throw Error('event policy: choice weights need the episodes and the decisions');
 if(options.observeChoice!==undefined&&(typeof options.observeChoice!=='function'||!options.decisions))throw Error('event policy: invalid choice observer');
 if(options.weights!==undefined&&options.weights!==EXPERIENCE_WEIGHTS_POLICY_D3E_A)throw Error('event policy: unknown weight policy');
 if(options.weights!==undefined&&options.episodes===undefined)throw Error('event policy: weights need the episodes');
 if(options.episodes!==undefined)checkEpisodeSet(options.episodes);
 if(options.decisions!==undefined&&typeof options.decisions!=='boolean')throw Error('event policy: invalid decisions option');
 if(!EVENT_POLICY_SETTINGS.includes(setting))throw Error('event policy: unknown setting');
 if(options.observeDraw!==undefined&&typeof options.observeDraw!=='function')throw Error('event policy: invalid draw observer');
 if(options.climateDeviation!==undefined&&(typeof options.climateDeviation!=='function'||!options.population))throw Error('event policy: climate deviations need a population setting');
 if(options.hardship!==undefined&&(!isHardshipSetting(options.hardship)||!options.population))throw Error('event policy: a hardship setting needs a population setting');
 if(options.recovery!==undefined&&(!isRecoverySetting(options.recovery)||!options.population))throw Error('event policy: a recovery setting needs a population setting');
 if(options.institutions!==undefined&&(!isInstitutionSetting(options.institutions)||!options.population||options.population.knowledgeYield))throw Error('event policy: an institution setting needs a population setting without P2');
 if(options.memory!==undefined&&(!isMemorySetting(options.memory)||!options.population))throw Error('event policy: a memory setting needs a population setting');
 const policy=Object.freeze({ruleId:EVENT_POLICY_D2A_ID,setting,facts:confirmedEventFacts,...(options.climateDeviation?{climateDeviation:options.climateDeviation}:{}),...(options.observeDraw?{observeDraw:options.observeDraw}:{}),...(options.decisions?{decisions:true}:{}),...(options.episodes?{episodes:options.episodes}:{}),...(options.weights?{weights:options.weights}:{}),...(options.choiceWeights?{choiceWeights:options.choiceWeights}:{}),...(options.observeChoice?{observeChoice:options.observeChoice}:{}),...(options.observeChoice&&!options.choiceWeights&&options.episodes?{shadowChoiceWeights:EXPERIENCE_WEIGHTS_POLICY_D3E_B}:{}),...(options.indicators?{indicators:options.indicators}:{}),...(options.observeIndicators?{observeIndicators:options.observeIndicators}:{}),...(options.population?{population:options.population}:{}),
  eligible:(kind:string,facts:ConfirmedEventFacts)=>{const r=EVENT_REQUIREMENTS[kind];if(r===undefined)throw Error('event policy: no requirement for '+kind);return meetsRequirement(r,facts);},
  ...(options.hardship?{hardship:options.hardship}:{}),...(options.recovery?{recovery:options.recovery}:{}),...(options.institutions?{institutions:options.institutions}:{}),...(options.memory?{memory:options.memory}:{}),
  drawProbability:options.hardship?((h:import('./hardship-d4c1-review.js').HardshipSettingD4c1)=>(s:CivilizationState)=>.07+.40*hardshipD4c1(s,h))(options.hardship):DRAW_PROBABILITY[setting]});
 policies.add(policy);return policy;
}
/** Only policies made here are accepted (a look-alike object is rejected). Returns its key. */
export function checkEventPolicyInternal(policy:unknown):string {
 if(!policy||typeof policy!=='object'||!policies.has(policy))throw Error('event policy: use createEventPolicyD2a');
 const p=policy as EventPolicyInternal;return p.ruleId+':'+p.setting+(p.decisions?'+decisions-d2b':'')+(p.episodes?'+episodes:'+p.episodes.id:'')+(p.weights?'+weights:'+p.weights.id:'')+(p.choiceWeights?'+choice-weights:'+p.choiceWeights.id:'')+(p.indicators?'+indicators-d4a:'+p.indicators.id:'')+(p.population?'+population-d4b:'+p.population.id:'')+(p.hardship?'+hardship-d4c1:'+p.hardship.id:'')+(p.recovery?'+recovery-d4c2:'+p.recovery.id:'')+(p.institutions?'+institutions-d4c3:'+p.institutions.id:'')+(p.memory?'+'+p.memory.id:'');
}

// ---- review-only worlds ----
const reviewWorlds=new WeakMap<object,string>();
export function markReviewOnlyWorldInternal(world:object,key:string):void {reviewWorlds.set(world,key);}
export function reviewOnlyWorldKeyInternal(world:object):string|undefined {return reviewWorlds.get(world);}
/**
 * A world advances with an event policy only from year 0 (a new world) or when it was already advanced with the same
 * policy; a review-only world never continues without it. Returns the key the result must carry (or undefined).
 */
export function continueReviewOnlyWorldInternal(world:object,year:number,policy:unknown):string|undefined {
 const held=reviewWorlds.get(world),key=policy===undefined?undefined:checkEventPolicyInternal(policy);
 if(held!==key){
  if(held!==undefined)throw Error('event policy: a review-only world continues only with its own policy');
  if(year!==0)throw Error('event policy: a review-only rule starts from a new world (year 0)');
 }
 return key;
}
