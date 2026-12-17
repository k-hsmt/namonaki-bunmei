/**
 * Issue #40 D3e stage 3A: experience weights on the event candidates (review-only; D3e design §10–§11).
 *
 * Read only from the episode transitions confirmed through the year before (the store's committedThrough when the
 * year's events are drawn): this year's transitions never weigh this year's draw. Nothing is stored: the weights are
 * derived again every year from the confirmed history, so a save restores them by itself. Only the weights of the
 * candidates that are already eligible change; the yearly draw probability, the eligibility, the repeat suppression and
 * the single RNG draw of the selection stay as they are. A candidate is never lifted from weight 0.
 *
 * Experiences (D3e §10.2; the Human review of stage 2): an experience is a confirmed transition of a start, a
 * response, a failure, a resolution or an abandonment; it is keyed by its root fact, and the same root counts once,
 * from the first year a transition cites it (a later transition citing it again does not renew it). The mapping of A
 * (only what the record of the event itself grounds):
 *  - flood-damage (+ dike): a recovery episode started on damage from a flood. The root is the flood record. The dike's
 *    own record names 洪水の経験 as its cause.
 *  - storage-failed (no candidate): a food or trade response failed while the response was a granary practice taking
 *    root (communal storage / local storage). The root is the practice record. It was mapped to − first_granary, but
 *    the practice record is the first_granary event itself, so the failure always comes after the once-only turning
 *    point and the weight never applied (D3e §12.5; removed by the Human review §13). The experience is still derived
 *    and reported; a retry or re-establishment after an institution failed is left to D4a/D4c.
 * Held (no ground in the records): irrigation after a food failure (nothing ties the shortage to water or the fields);
 * ferry after a route closure (a crossing becoming routine is not the closed route restored). Society: no candidate
 * whose text is checked against the Society. A resolution is never taken as the success of a response.
 *
 * Strength of an experience in year y: 0.5^((y − year)/50), and 0 from 200 years on. Per candidate, the product of
 * 1 + 0.5 × strength (each + experience) and 1 − 0.3 × strength (each − experience), bounded to [0.5, 2.0] after the
 * product (opposite experiences of one candidate multiply before the bound). A + experience is void while the
 * institution the candidate establishes already stands (memory.legacies: dike → waterworks).
 */
import type {CivilizationState} from './engine.js';
import {episodesAt} from './episodes.js';

export const EXPERIENCE_WEIGHTS_D3E_A=Object.freeze({halfLife:50,horizon:200,plus:.5,minus:.3,min:.5,max:2});
export type ExperienceType='flood-damage'|'storage-failed';
export interface Experience {readonly type:ExperienceType;readonly root:string;readonly year:number;readonly transition:string}
/** A candidate's experience: its type, its sign and the institution that voids a + (none: never void). */
export interface ExperienceMapping {readonly type:ExperienceType;readonly sign:1|-1;readonly legacy?:string}
/** Candidate → the experience that weighs it (A). */
export const EXPERIENCE_MAP_D3E_A:Readonly<Record<string,ExperienceMapping>>=Object.freeze({
 dike:Object.freeze({type:'flood-damage',sign:1,legacy:'waterworks'}),
});
const GRANARY=/^(川辺|丘陵|入り江)で共同備蓄が根づく$/;

/** The experiences confirmed through `through`, each root once (its first year). */
export function experiencesThrough(s:Readonly<CivilizationState>,through:number):readonly Experience[] {
 if(!s.episodes||through<0)return [];
 const byId=new Map(s.history.map(r=>[r.id,r])),out=new Map<string,Experience>();
 const add=(e:Experience)=>{const k=e.type+':'+e.root;if(!out.has(k))out.set(k,e);};
 for(const e of episodesAt(s,Math.min(through,s.episodes.committedThrough)))for(const t of e.transitions){
  const cited=t.evidence.filter(x=>x.type==='record').map(x=>byId.get(x.id)).filter(r=>!!r);
  if(e.kind==='recovery'&&t.kind==='started')for(const r of cited)if(r!.kind==='flood')add({type:'flood-damage',root:r!.id,year:t.year,transition:t.id});
  if((e.kind==='food'||e.kind==='trade')&&t.kind==='response-failed')for(const r of cited)if(GRANARY.test(r!.title))add({type:'storage-failed',root:r!.id,year:t.year,transition:t.id});
 }
 return Object.freeze([...out.values()].sort((a,b)=>a.year-b.year||a.root.localeCompare(b.root)));
}

export const strength=(age:number)=>age>=EXPERIENCE_WEIGHTS_D3E_A.horizon||age<1?0:Math.pow(.5,age/EXPERIENCE_WEIGHTS_D3E_A.halfLife);

export type CandidateStatus='applied'|'ineligible'|'zero-base'|'legacy-void'|'no-effect';
export interface CandidateWeight {
 readonly kind:string;readonly experiences:number;readonly strength:number;readonly factor:number;readonly status:CandidateStatus;
 readonly base:number;readonly shareWithout:number;readonly shareWith:number;
}
/**
 * The factor of each candidate of the pool, and a report of every mapped candidate with an experience in force (pure:
 * the experiences, the year, the standing institutions and the pool decide it). `map` is the candidate mapping (A by
 * default; another mapping only in the tests of the common calculation, e.g. a − experience).
 */
export function weightCandidates(experiences:readonly Experience[],year:number,legacies:ReadonlySet<string>,
 pool:readonly {kind:string;weight:number}[],eligible:(kind:string)=>boolean,
 map:Readonly<Record<string,ExperienceMapping>>=EXPERIENCE_MAP_D3E_A):{factors:number[];report:CandidateWeight[]} {
 const C=EXPERIENCE_WEIGHTS_D3E_A,factorOf=new Map<string,{factor:number;n:number;sum:number;void:boolean}>();
 for(const [kind,m] of Object.entries(map)){
  let f=1,n=0,sum=0,voided=false;
  for(const e of experiences){if(e.type!==m.type)continue;
   const st=strength(year-e.year);if(!st)continue;n++;sum+=st;
   if(m.sign>0){if(m.legacy!==undefined&&legacies.has(m.legacy)){voided=true;continue;}f*=1+C.plus*st;}else f*=1-C.minus*st;}
  if(n)factorOf.set(kind,{factor:Math.min(C.max,Math.max(C.min,f)),n,sum,void:voided});
 }
 const factors=pool.map(p=>factorOf.get(p.kind)?.factor??1);
 const total=pool.reduce((a,p)=>a+p.weight,0),totalWith=pool.reduce((a,p,i)=>a+p.weight*factors[i]!,0);
 const report:CandidateWeight[]=[];
 for(const [kind,v] of factorOf){
  const i=pool.findIndex(p=>p.kind===kind),base=i<0?0:pool[i]!.weight;
  const status:CandidateStatus=!eligible(kind)?'ineligible':i<0?'zero-base':v.factor!==1?'applied':v.void?'legacy-void':'no-effect';
  report.push({kind,experiences:v.n,strength:+v.sum.toFixed(4),factor:+v.factor.toFixed(4),status,base,
   shareWithout:i<0||!total?0:+(base/total).toFixed(5),shareWith:i<0||!totalWith?0:+(base*factors[i]!/totalWith).toFixed(5)});
 }
 return {factors,report};
}

/** The A weights as an event-policy option: the factor of each candidate of the year's pool (review-only). */
export interface EventWeightPolicy {
 readonly id:'experience-weights-d3e-a';
 readonly factors:(s:Readonly<CivilizationState>,pool:readonly {kind:string;weight:number}[],eligible:(kind:string)=>boolean)=>{factors:number[];report:CandidateWeight[];ms:number};
}
export const EXPERIENCE_WEIGHTS_POLICY_D3E_A:EventWeightPolicy=Object.freeze({id:'experience-weights-d3e-a' as const,
 factors:(s:Readonly<CivilizationState>,pool:readonly {kind:string;weight:number}[],eligible:(kind:string)=>boolean)=>{
  const t=globalThis.performance?.now()??0;
  // the draw of year y reads what was confirmed through y - 1
  const through=s.episodes?s.episodes.committedThrough:-1;
  if(through>=s.year)throw Error('experience weights: this year is already committed');
  const legacies=new Set(Object.keys((s as {memory?:{legacies?:object}}).memory?.legacies??{}));
  const r=weightCandidates(experiencesThrough(s,through),s.year,legacies,pool,eligible);
  return {...r,ms:(globalThis.performance?.now()??0)-t};
 }});
/*
 * Issue #40 D3e stage 3B (experience weights on the people's own choice of a branch: choice-failed, food-shortage) was not
 * adopted (D4c-5 final review); D5-1b removed it. The choice is drawn on the institutions' weights alone.
 */
