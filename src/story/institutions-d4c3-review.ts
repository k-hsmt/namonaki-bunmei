/**
 * Issue #40 D4c-3 (review-only; docs/issue40-d4c3-design.md §9): the institutions' ageing by their carriers, the supports
 * of exchange and knowledge read from lasting relations and from the state, P2 for analysis, and the link of an
 * institution's re-formation to its previous loss. Never used by a production entry; a trial passes a setting through the
 * review event policy (story/event-policy-d2a-review), on a population setting.
 *
 * Inputs (no RNG; read from the state confirmed at the end of the previous year, before anything of the year changes it):
 *  - the settlement ledger of year − 1: a district counts only while inhabited; a practice only while active; a market or
 *    a workshop only while intact (damaged and ruined buildings do not count).
 *  - the economy's routes: an agreement counts while its record is held (the economy clears it when it pauses after five
 *    unpaid years), the route is not blocked and both its districts are inhabited.
 * Carriers (I2; Human review Q2):
 *  - granary: an inhabited district with an active communal-store practice (the granary building alone is not one);
 *  - council: an inhabited district with an active council practice (cohesion is not a condition);
 *  - archive: an inhabited district with an active record practice;
 *  - trade_network: an agreement, or an open route with both districts inhabited and an intact market in each (the market
 *    is an approximation of the trade's carriers, not their measure);
 *  - waterworks, care, migration, fracture: no carrier in the model (the review world has no channel or dike history;
 *    D4c-3 §9.3): production's rule.
 * Ageing (one rng.next() per existing institution a year in every setting, even when the chance is 0):
 *  - I1 (analysis): a support ≥ 55 never weakens (chance 0); below 55 production's rule.
 *  - I2-zero: a carrier → chance 0; I2-slow: a carrier → 1.44 % a year, −1. No carrier → 22.4 % a year, −2 (production's
 *    rate below 36). The other four kinds: production's rule.
 * Supports (exchange, knowledge; culture is production's xkc):
 *  - exchange  T0  = clamp(20 + 160 × tradeShare + 20 × tradeNetwork, 0, 100) (xkc)
 *              T0x = clamp(20 + 20 × tradeNetwork, 0, 100) (analysis: the trade term removed)
 *              T1  = clamp(20 + 40 × agreements / 2 + 20 × inhabited districts with an intact market / 3 + 20 × tradeNetwork, 0, 100)
 *  - knowledge = [max(40, …) only with the constant 40] archive term 30 × archive + trade term 30 × min(1, tradeShare / 0.5)
 *    (removed by Kt) + base: the constant 40 (xkc), none (K1: the constant and the floor that would replace it), or
 *    K2: 20 + 20 × (an inhabited district with an active record practice) + 10 × min(1, intact workshops of the inhabited
 *    districts / 2) with no floor. The workshops are an indirect proxy of craft, not a level of technology.
 * P2 (analysis only, not adopted): the harvest × (0.85 + 0.30 × knowledge / 100) of the year before (population-d4b-review).
 * I3: a re-formation record cites the record of the same kind's previous loss (relatedIds only; nothing else changes).
 */
import type {CivilizationState,LegacyKind} from './engine.js';
import {siteAt} from './settlement-history.js';
import {links} from './regional-economy.js';
import type {SupportInputs,IndicatorSupportSetting} from './indicator-support-d4a-review.js';

export const INSTITUTIONS_D4C3_ID='institutions-d4c3-review' as const;
export type DecayForm='d0'|'i1'|'i2-zero'|'i2-slow';
export type ExchangeForm='x0'|'t0x'|'t1';
export type KnowledgeBase='c40'|'none'|'k2';
export interface InstitutionSettingD4c3 {
 readonly id:string;readonly decay:DecayForm;readonly exchange:ExchangeForm;
 /** false removes the trade term of the knowledge support (Kt) */
 readonly knowledgeTrade:boolean;readonly knowledgeBase:KnowledgeBase;
 /** P2 (analysis only) */
 readonly knowledgeYield:boolean;
 readonly links:'l0'|'i3';
 /** false removes 30 × archive from the knowledge support (Ka0, analysis only; stage C review) */
 readonly archiveTerm:boolean;
 /** false removes 20 × tradeNetwork from the exchange support (Xa0, analysis only; stage C review) */
 readonly tradeNetworkTerm:boolean;
 /** a controlled case (never a natural run): the carrier of `kind` reads as absent for from ≤ year < to; the ledger is untouched */
 readonly control?:{readonly kind:'granary'|'council'|'archive'|'trade_network';readonly from:number;readonly to:number};
}
const S=(id:string,o:Partial<Omit<InstitutionSettingD4c3,'id'>>):InstitutionSettingD4c3=>Object.freeze({id,decay:'d0',exchange:'x0',knowledgeTrade:true,knowledgeBase:'c40',knowledgeYield:false,links:'l0',archiveTerm:true,tradeNetworkTerm:true,...o});
const SLOW={decay:'i2-slow'} as const,X1={exchange:'t1'} as const,KTK2={knowledgeTrade:false,knowledgeBase:'k2'} as const;
const CTL=(kind:'granary'|'council'|'archive'|'trade_network')=>Object.freeze({kind,from:1500,to:2500});
/** D4c-3 Human review (CONDITIONAL GO) Q8: stage A (analysis) and stage B (candidates); I3 alone for its identity check. */
export const INSTITUTION_SETTINGS_D4C3=Object.freeze({
 'i1':S('i1',{decay:'i1'}),
 't0x-x':S('t0x-x',{exchange:'t0x'}),
 'kt':S('kt',{knowledgeTrade:false}),
 't0x':S('t0x',{exchange:'t0x',knowledgeTrade:false}),
 'k1':S('k1',{knowledgeBase:'none'}),
 'p2':S('p2',{knowledgeYield:true}),
 'i2-zero':S('i2-zero',{decay:'i2-zero'}),
 'i2-slow':S('i2-slow',{decay:'i2-slow'}),
 't1-x':S('t1-x',{exchange:'t1'}),
 'k2':S('k2',{knowledgeBase:'k2'}),
 'i3':S('i3',{links:'i3'}),
 // stage C (Human review of stage A and B, Q5): the combinations, and Ka0 / Xa0 on C-all (analysis only)
 'c-ix':S('c-ix',{...SLOW,...X1}),
 'c-k':S('c-k',{...KTK2}),
 'c-ik':S('c-ik',{...SLOW,...KTK2}),
 'c-all':S('c-all',{...SLOW,...X1,...KTK2}),
 'c-all-ka0':S('c-all-ka0',{...SLOW,...X1,...KTK2,archiveTerm:false}),
 'c-all-xa0':S('c-all-xa0',{...SLOW,...X1,...KTK2,tradeNetworkTerm:false}),
 // final verification (§13): I3 on C-Ix, for its identity on the other seed group
 'c-ix-i3':S('c-ix-i3',{...SLOW,...X1,links:'i3'}),
 // D4c-4 final review (Q2): I2-slow with I3, for D4c-5 (the existing i2-slow keeps its meaning)
 'i2-slow-i3':S('i2-slow-i3',{...SLOW,links:'i3'}),
 // controlled cases (stage C review: the path of one institution from its carrier's loss; never counted with natural runs)
 'ctl-granary':S('ctl-granary',{...SLOW,control:CTL('granary')}),
 'ctl-council':S('ctl-council',{...SLOW,control:CTL('council')}),
 'ctl-archive':S('ctl-archive',{...SLOW,control:CTL('archive')}),
 'ctl-trade':S('ctl-trade',{...SLOW,control:CTL('trade_network')}),
});
export type InstitutionSettingName=keyof typeof INSTITUTION_SETTINGS_D4C3;
export const isInstitutionSetting=(x:unknown):x is InstitutionSettingD4c3=>Object.values(INSTITUTION_SETTINGS_D4C3).includes(x as InstitutionSettingD4c3);
export const DECAY=Object.freeze({slow:.0144,none:.224,noneLoss:2});
export const CARRIER_KINDS:readonly LegacyKind[]=Object.freeze(['granary','council','archive','trade_network']);

/** What the carriers and the D4c-3 supports read, from the state confirmed at the end of the previous year. */
export interface InstitutionInputsD4c3 {
 readonly inhabited:readonly boolean[];
 readonly practice:{readonly granary:boolean;readonly council:boolean;readonly archive:boolean};
 /** routes with a held agreement, not blocked, both districts inhabited (0..2) */
 readonly agreements:number;
 /** open routes with both districts inhabited and an intact market in each (0..2) */
 readonly marketRoutes:number;
 /** inhabited districts with an intact market (0..3) */
 readonly marketDistricts:number;
 /** intact workshops in the inhabited districts */
 readonly workshops:number;
 readonly carriers:{readonly granary:boolean;readonly council:boolean;readonly archive:boolean;readonly trade_network:boolean};
}
export function institutionInputsD4c3(s:CivilizationState):InstitutionInputsD4c3|null {
 const ledger=s.observation,e=s.economy;
 if(!ledger?.sites||!e)return null;
 if(ledger.lastYear!==s.year-1)throw Error('institutions: inputs must be read from the previous confirmed year');
 if(e.routes.length!==links.length)throw Error('institutions: unexpected routes');
 const sites=[0,1,2].map(i=>siteAt(ledger.sites,i,s.year-1)),inhabited=sites.map(v=>!!v?.inhabited);
 const practice=(k:'granary'|'council'|'archive')=>sites.some(v=>!!v?.inhabited&&v.practices.some(p=>p.kind===k&&p.active));
 const intact=(i:number,kind:string)=>inhabited[i]?sites[i]!.buildings.filter(b=>b.kind===kind&&b.condition==='intact').length:0;
 const agreements=links.filter(({from,to},j)=>{const r=e.routes[j]!;return !!r.agreementRecord&&!r.blocked&&inhabited[from]&&inhabited[to];}).length;
 const marketRoutes=links.filter(({from,to},j)=>!e.routes[j]!.blocked&&intact(from,'market')>0&&intact(to,'market')>0).length;
 const p={granary:practice('granary'),council:practice('council'),archive:practice('archive')};
 return {inhabited,practice:p,agreements,marketRoutes,marketDistricts:[0,1,2].filter(i=>intact(i,'market')>0).length,
  workshops:[0,1,2].reduce((a,i)=>a+intact(i,'workshop'),0),
  carriers:{granary:p.granary,council:p.council,archive:p.archive,trade_network:agreements>0||marketRoutes>0}};
}

const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
/** The D4c-3 supports of exchange and knowledge (culture stays xkc's). Pure. */
export function supportsD4c3(i:SupportInputs,q:InstitutionInputsD4c3,indicators:IndicatorSupportSetting,setting:InstitutionSettingD4c3):{exchange:number;knowledge:number;knowledgeParts:{archive:number;trade:number;base:number;floor:number}} {
 if(!indicators.exchange||!indicators.knowledge||indicators.floorKnowledge!==40)throw Error('institutions: needs the xkc indicator setting');
 const tn=setting.tradeNetworkTerm?20*i.tradeNetwork:0;
 const exchange=setting.exchange==='t0x'?clamp(20+tn,0,100)
  :setting.exchange==='t1'?clamp(20+40*q.agreements/2+20*q.marketDistricts/3+tn,0,100)
  :clamp(20+160*i.tradeShare+tn,0,100);
 const archive=setting.archiveTerm?30*i.archive:0,trade=setting.knowledgeTrade?30*Math.min(1,i.tradeShare/.5):0;
 const base=setting.knowledgeBase==='c40'?40:setting.knowledgeBase==='k2'?20+20*(q.practice.archive?1:0)+10*Math.min(1,q.workshops/2):0;
 const floor=setting.knowledgeBase==='c40'?40:0;
 return {exchange,knowledge:Math.max(floor,archive+trade+base),knowledgeParts:{archive,trade,base,floor}};
}

/** One institution's ageing chance and loss under a setting; undefined keeps production's rule. Pure. */
export function ageingRuleD4c3(setting:InstitutionSettingD4c3,kind:LegacyKind,support:number,carriers:InstitutionInputsD4c3['carriers']|null,year?:number):{chance:number;loss:number;carrier:boolean|null}|undefined {
 if(setting.decay==='i1')return support>=55?{chance:0,loss:1,carrier:null}:undefined;
 if(setting.decay==='i2-zero'||setting.decay==='i2-slow'){
  if(!CARRIER_KINDS.includes(kind))return undefined;
  // before the first confirmed year there is no ledger: no carrier can be read (the institutions of year 0 are none)
  const c=setting.control,controlled=!!c&&c.kind===kind&&year!==undefined&&year>=c.from&&year<c.to;
  const carrier=!controlled&&!!carriers?.[kind as 'granary'];
  return carrier?{chance:setting.decay==='i2-zero'?0:DECAY.slow,loss:1,carrier}:{chance:DECAY.none,loss:DECAY.noneLoss,carrier};
 }
 return undefined;
}

/** One institution's ageing of a year (review-only audit; never persisted). */
export interface AgeingDetail {readonly kind:LegacyKind;readonly before:number;readonly support:number;readonly carrier:boolean|null;readonly chance:number;readonly draw:number;readonly loss:number;readonly after:number;readonly rule:'production'|'review'}

// ---- institution lives (I3; IDs derived from the chronicle, no stored field) ----
export const LOSS_TITLE_SUFFIX='が失われる';
export interface InstitutionLife {readonly id:string;readonly kind:LegacyKind;readonly from:number;readonly to:number|null;readonly lossId:string|null;readonly previousLossId:string|null}
/**
 * The lives of the institutions up to `upTo` (inclusive), each named by its formation record's ID. Every formation and
 * loss of memory.log must match exactly one chronicle record of the same year (formation: kind legacy-formed-<kind>;
 * loss: the title `<name>が失われる`, with or without kind legacy-lost-<kind>), and every such record one log entry;
 * otherwise this throws. `names` maps a kind to its name (engine's legacyNames).
 */
export function institutionLives(s:Pick<CivilizationState,'history'|'memory'>,names:Readonly<Record<LegacyKind,string>>,upTo=Infinity):InstitutionLife[] {
 const log=(s.memory?.log??[]).filter(e=>e.year<=upTo&&(e.action==='formed'||e.action==='lost'));
 const byTitle=new Map(Object.entries(names).map(([k,n])=>[n+LOSS_TITLE_SUFFIX,k as LegacyKind]));
 const records=s.history.filter(h=>h.year<=upTo&&h.tag==='継承'&&(h.kind?.startsWith('legacy-formed-')||byTitle.has(h.title)));
 const used=new Set<string>(),open=new Map<LegacyKind,{id:string;from:number;previousLossId:string|null}>(),lastLoss=new Map<LegacyKind,string>(),lives:InstitutionLife[]=[];
 for(const e of log){
  const match=records.filter(h=>h.year===e.year&&(e.action==='formed'?h.kind===`legacy-formed-${e.kind}`:byTitle.get(h.title)===e.kind&&(h.kind===undefined||h.kind===`legacy-lost-${e.kind}`)));
  if(match.length!==1)throw Error(`institutions: ${e.action} of ${e.kind} in ${e.year} matches ${match.length} records`);
  const id=match[0]!.id;used.add(id);
  if(e.action==='formed'){if(open.has(e.kind))throw Error('institutions: formed twice');open.set(e.kind,{id,from:e.year,previousLossId:lastLoss.get(e.kind)??null});}
  else{const o=open.get(e.kind);if(!o)throw Error('institutions: lost without a life');lives.push({id:o.id,kind:e.kind,from:o.from,to:e.year,lossId:id,previousLossId:o.previousLossId});open.delete(e.kind);lastLoss.set(e.kind,id);}
 }
 if(records.some(h=>!used.has(h.id)))throw Error('institutions: a record without its log entry');
 for(const [kind,o] of open)lives.push({id:o.id,kind,from:o.from,to:null,lossId:null,previousLossId:o.previousLossId});
 return lives.sort((a,b)=>a.from-b.from||a.id.localeCompare(b.id));
}
/** I3: the record of the same kind's latest loss, when the latest formation-or-loss record of the kind is a loss. */
export function previousLossRecord(history:CivilizationState['history'],kind:LegacyKind,name:string):string|undefined {
 for(let i=history.length-1;i>=0;i--){const h=history[i]!;if(h.tag!=='継承')continue;
  if(h.kind===`legacy-formed-${kind}`)return undefined;
  if(h.title===name+LOSS_TITLE_SUFFIX)return h.id;}
 return undefined;
}
