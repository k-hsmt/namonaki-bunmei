/**
 * Issue #40 D4c-3 (review-only; docs/issue40-d4c3-design.md §9): the institutions' ageing by their carriers, the supports
 * of exchange and knowledge read from lasting relations and from the state, P2 for analysis, and the link of an
 * institution's re-formation to its previous loss. Never used by a production entry; a trial passes a setting through the
 * review event policy (story/civilization-events), on a population setting.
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
 * Supports (exchange, knowledge; culture is production's xkc), the same values as xkc's:
 *  - exchange  = clamp(20 + 160 × tradeShare + 20 × tradeNetwork, 0, 100)
 *  - knowledge = max(40, 30 × archive + 30 × min(1, tradeShare / 0.5) + 40)
 * I3: a re-formation record cites the record of the same kind's previous loss (relatedIds only; nothing else changes).
 * The ageing is production's (one rng.next() per existing institution a year).
 *
 * D5-1b: only I3 (civilization-rule-v2's setting) remains. The ageing by carriers (I1, I2-zero, I2-slow), the other
 * supports (T0x, T1, Kt, K1, K2, Ka0, Xa0), P2, their combinations (stage C) and the controlled cases (ctl-*) were not
 * adopted and were removed. The carriers are still read for the indicator observer (story/indicator-support).
 */
import type {CivilizationState,LegacyKind} from './engine.js';
import {siteAt} from './settlement-history.js';
import {links} from './regional-economy.js';
import type {SupportInputs,IndicatorSupportSetting} from './indicator-support.js';

export const INSTITUTIONS_D4C3_ID='institutions-d4c3-review' as const;
/** The institutions' setting of civilization-rule-v2: I3 (D4c-3 Human review; the only one kept by D5-1b). */
export interface InstitutionSettingD4c3 {readonly id:string;readonly links:'i3'}
export const INSTITUTION_SETTINGS_D4C3=Object.freeze({
 'i3':Object.freeze({id:'i3',links:'i3'}) as InstitutionSettingD4c3,
});
export type InstitutionSettingName=keyof typeof INSTITUTION_SETTINGS_D4C3;
export const isInstitutionSetting=(x:unknown):x is InstitutionSettingD4c3=>Object.values(INSTITUTION_SETTINGS_D4C3).includes(x as InstitutionSettingD4c3);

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
/** The supports of exchange and knowledge under I3 (culture stays xkc's). Pure. */
export function supportsD4c3(i:SupportInputs,indicators:IndicatorSupportSetting):{exchange:number;knowledge:number;knowledgeParts:{archive:number;trade:number;base:number;floor:number}} {
 if(!indicators.exchange||!indicators.knowledge||indicators.floorKnowledge!==40)throw Error('institutions: needs the xkc indicator setting');
 const tn=20*i.tradeNetwork,exchange=clamp(20+160*i.tradeShare+tn,0,100);
 const archive=30*i.archive,trade=30*Math.min(1,i.tradeShare/.5),base=40,floor=40;
 return {exchange,knowledge:Math.max(floor,archive+trade+base),knowledgeParts:{archive,trade,base,floor}};
}

/** One institution's ageing of a year (audit tap; never persisted). The rule is production's: no carrier is read. */
export interface AgeingDetail {readonly kind:LegacyKind;readonly before:number;readonly support:number;readonly carrier:null;readonly chance:number;readonly draw:number;readonly loss:number;readonly after:number;readonly rule:'production'}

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
