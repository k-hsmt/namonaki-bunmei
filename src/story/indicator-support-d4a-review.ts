/**
 * Issue #40 D4a: review-only support of knowledge, culture and exchange by the actual state, and the support of four
 * institutions (ruleId indicator-support-d4a-review). Never used by a production entry; a trial passes a setting through
 * the review event policy (story/event-policy-d2a-review).
 *
 * D4a Human review (Q2): an indicator above its support falls each year by r × (value − support); below it nothing falls.
 * The gains (events, choices, the yearly chances) are production's. No random deduction and no extra RNG draw. The
 * support is read from the state confirmed at the end of the previous year (computed at the start of the year, before
 * anything of the year changes it), applied once in the yearly drift, and never stored.
 *
 * The inputs (units and normalization; the three districts and settlements that exist: the unused population slot is
 * never read):
 *  - tradeShare: for each of the two routes between the districts, the years with trade among the last 20 confirmed years
 *    divided by 20 (fewer than 20 years so far count as no trade); the mean of the two routes. 0..1.
 *    A proxy of trade between the districts only: it does not stand for every exchange, and no trade on the routes does
 *    not by itself mean that exchange stopped.
 *  - tradeNetwork, archive: the strength of the institution (memory legacy) / 100. 0..1.
 *    The custom of records is one side of what maintains knowledge, not all of it.
 *  - practicesActive: the active practices (communal stores, council, records) of the three settlements, 0..9.
 *    A provisional proxy of the base that carries culture on, not of all cultural activity.
 *  - practiceSites: per kind, the settlements (of three) where the practice is active / 3. 0..1.
 *  - coverage: the food coverage of each district in its last confirmed year; the mean of the three districts. 0..1.
 *  - cohesion: the civilization's cohesion at the end of the previous year (0..100; read by the council's support only).
 *
 * Supports (trial values, D4a Human review Q8; final values in D4c). The floor is a floor of the support, never of the
 * indicator: knowledge and culture can still fall below it by events and choices, and then nothing makes them fall more.
 *  - exchange  = clamp(20 + 160 × tradeShare + 20 × tradeNetwork, 0, 100)
 *  - knowledge = max(floor, 30 × archive + 30 × min(1, tradeShare / 0.5) + 40)  (the 40 of the formula is the floor)
 *  - culture   = max(floor, 60 × min(1, practicesActive / 6) + 40)
 *  With the floor removed (floor 0), the constant 40 is removed too: the support is only what the state shows.
 * Institutions (ageLegacies reads a support 0..100; the four others keep production's indicators, Human review Q6):
 *  - trade_network = min(100, 200 × tradeShare); archive = 100 × practiceSites.archive;
 *  - council = min(100 × practiceSites.council, cohesion); granary = min(100 × practiceSites.granary, 100 × coverage).
 */
import type {CivilizationState} from './engine.js';

export const INDICATOR_SUPPORT_D4A_ID='indicator-support-d4a-review' as const;
export interface IndicatorSupportSetting {
 readonly id:string;
 readonly exchange:boolean;readonly knowledge:boolean;readonly culture:boolean;readonly legacies:boolean;
 /** production's yearly knowledge chance raised by the archive (+strength/5000); removed when false (Human review Q4) */
 readonly archiveBonus:boolean;
 readonly floorKnowledge:40|0;readonly floorCulture:40|0;readonly rate:number;
}
const S=(id:string,o:Partial<Omit<IndicatorSupportSetting,'id'|'rate'>>):IndicatorSupportSetting=>Object.freeze({id,exchange:false,knowledge:false,culture:false,legacies:false,archiveBonus:true,floorKnowledge:40,floorCulture:40,rate:.02,...o});
/** The comparison settings (D4a Human review): each change alone, the combinations, and with and without the floors. */
export const INDICATOR_SETTINGS_D4A=Object.freeze({
 'k1':S('k1',{knowledge:true}),// the archive's gain kept, the fall added
 'k2':S('k2',{archiveBonus:false}),// the archive's gain removed, no fall
 'k':S('k',{knowledge:true,archiveBonus:false}),
 'k-nofloor':S('k-nofloor',{knowledge:true,archiveBonus:false,floorKnowledge:0}),
 'c':S('c',{culture:true}),
 'c-nofloor':S('c-nofloor',{culture:true,floorCulture:0}),
 'x':S('x',{exchange:true}),
 'l':S('l',{legacies:true}),
 'xkc':S('xkc',{exchange:true,knowledge:true,culture:true,archiveBonus:false}),
 'xkc-nofloor-k':S('xkc-nofloor-k',{exchange:true,knowledge:true,culture:true,archiveBonus:false,floorKnowledge:0}),
 'xkc-nofloor-c':S('xkc-nofloor-c',{exchange:true,knowledge:true,culture:true,archiveBonus:false,floorCulture:0}),
 'xkc-nofloor':S('xkc-nofloor',{exchange:true,knowledge:true,culture:true,archiveBonus:false,floorKnowledge:0,floorCulture:0}),
 'all':S('all',{exchange:true,knowledge:true,culture:true,legacies:true,archiveBonus:false}),
});
export type IndicatorSettingName=keyof typeof INDICATOR_SETTINGS_D4A;
export const isIndicatorSetting=(x:unknown):x is IndicatorSupportSetting=>Object.values(INDICATOR_SETTINGS_D4A).includes(x as IndicatorSupportSetting);

export interface SupportInputs {
 readonly tradeShare:number;readonly tradeNetwork:number;readonly archive:number;readonly practicesActive:number;
 readonly practiceSites:{readonly granary:number;readonly council:number;readonly archive:number};readonly coverage:number;readonly cohesion:number;
}
export interface IndicatorSupports {
 readonly exchange?:number;readonly knowledge?:number;readonly culture?:number;
 readonly legacy?:{readonly trade_network:number;readonly archive:number;readonly council:number;readonly granary:number};
}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));

/** The inputs from the confirmed state, or null before the first year is confirmed (no economy or society yet). */
export function supportInputs(s:CivilizationState):SupportInputs|null {
 const e=s.economy,society=s.society;
 if(!e||!society)return null;
 if(e.routes.length!==2||e.districts.length!==3||society.sites.length!==3)throw Error('indicator support: unexpected districts or routes');
 const sites=society.sites,on=(k:'granary'|'council'|'archive')=>sites.filter(x=>x.practices.some(p=>p.kind===k&&p.active)).length/3;
 const strength=(k:string)=>(s.memory?.legacies as Record<string,{strength:number}|undefined>|undefined)?.[k]?.strength??0;
 return {tradeShare:e.routes.reduce((a,r)=>a+r.tradeYears.filter(Boolean).length/20,0)/2,tradeNetwork:strength('trade_network')/100,archive:strength('archive')/100,
  practicesActive:sites.reduce((a,x)=>a+x.practices.filter(p=>p.active).length,0),practiceSites:{granary:on('granary'),council:on('council'),archive:on('archive')},
  coverage:e.districts.reduce((a,d)=>a+(d.coverage.at(-1)??1),0)/3,cohesion:s.cohesion};
}
/** The supports of a setting (only the enabled ones). Pure. */
export function supportsOf(i:SupportInputs,setting:IndicatorSupportSetting):IndicatorSupports {
 const base=(floor:number)=>floor?40:0;
 return {
  ...(setting.exchange?{exchange:clamp(20+160*i.tradeShare+20*i.tradeNetwork,0,100)}:{}),
  ...(setting.knowledge?{knowledge:Math.max(setting.floorKnowledge,30*i.archive+30*Math.min(1,i.tradeShare/.5)+base(setting.floorKnowledge))}:{}),
  ...(setting.culture?{culture:Math.max(setting.floorCulture,60*Math.min(1,i.practicesActive/6)+base(setting.floorCulture))}:{}),
  ...(setting.legacies?{legacy:{trade_network:Math.min(100,200*i.tradeShare),archive:100*i.practiceSites.archive,
   council:Math.min(100*i.practiceSites.council,i.cohesion),granary:Math.min(100*i.practiceSites.granary,100*i.coverage)}}:{}),
 };
}

/** The year's capacity and pressure, the parts of the food drift (rain, knowledge, pressure, the rest: institutions and
 * the constant) and the population growth rate used (after its clamp), with the population before it (review-only). */
export interface AnnualTerms {readonly carrying:number;readonly pressure:number;readonly rain:number;readonly knowledge:number;readonly pressureFood:number;readonly rest:number;readonly growth:number;readonly populationBefore:number}
/** One change of an indicator in a year (review-only audit; never persisted). `amount` is what was asked, before the clamp. */
export interface IndicatorChange {readonly source:string;readonly dimension:'food'|'cohesion'|'knowledge'|'exchange'|'culture';readonly amount:number;readonly before:number;readonly after:number}
/** A year's support (read at the start of the year) and every change of the five indicators in it; or a choice's changes. */
export type IndicatorReceipt=
 {readonly kind:'year';readonly year:number;readonly inputs:SupportInputs|null;readonly supports:IndicatorSupports;readonly changes:readonly IndicatorChange[];
  /** Issue #40 D4b: the terms of the year's food drift and population growth (capacity, pressure; read only) */
  readonly annual?:AnnualTerms;
  /** Issue #40 D4b: with a population setting, each district's coverage of the year before, growth, people, the floor */
  readonly districts?:{readonly coverage:readonly (number|undefined)[];readonly growth:readonly number[];readonly before:readonly number[];readonly after:readonly number[];readonly floorAdded:number;
   readonly supply:{readonly target:number;readonly coverage:number;readonly reserveShare:number}|null};
  /** Issue #40 D4c-3: each existing institution's ageing of the year (support, carrier, chance, draw, loss) */
  readonly ageing?:readonly import('./institutions-d4c3-review.js').AgeingDetail[];
  /** Issue #40 D4c-3: the carriers' and the D4c-3 supports' inputs (read from the confirmed state; observer only) */
  readonly institutionInputs?:import('./institutions-d4c3-review.js').InstitutionInputsD4c3;
  /** Issue #40 D4c-3: the knowledge support's parts under an institution setting */
  readonly knowledgeParts?:{readonly archive:number;readonly trade:number;readonly base:number;readonly floor:number};
  /** Issue #40 D4c-3 stage C: each district's strain and recovery counters and split mark at the start of the year (society) */
  readonly society?:{readonly strain:readonly number[];readonly recovery:readonly number[];readonly split:readonly boolean[]}}|
 {readonly kind:'choice';readonly year:number;readonly changes:readonly IndicatorChange[]};
