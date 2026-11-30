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
import {episodesAt} from './episode-d2c-review.js';

export const EXPERIENCE_WEIGHTS_D3E_A=Object.freeze({halfLife:50,horizon:200,plus:.5,minus:.3,min:.5,max:2});
export type ExperienceType='flood-damage'|'storage-failed'|'choice-failed'|'food-shortage';
export interface Experience {
 readonly type:ExperienceType;readonly root:string;readonly year:number;readonly transition:string;
 /** choice-failed: the action chosen (its stable key). */
 readonly actionId?:string;
}
/**
 * A candidate's experience: its type, its sign, the institution that voids a + (none: never void), and for an action
 * the actionId the experience must carry (only the same action's own experience weighs it).
 */
export interface ExperienceMapping {readonly type:ExperienceType;readonly sign:1|-1;readonly legacy?:string;readonly actionId?:string}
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
  for(const e of experiences){if(e.type!==m.type||(m.actionId!==undefined&&e.actionId!==m.actionId))continue;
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
 * Issue #40 D3e stage 3B: experience weights on the people's own choice of a branch (review-only; D3e design §14–§15).
 *
 * The branch is presented and the people's choice drawn once (one rng.next()), as before; only the weights of its
 * actions change: the existing weight (the strength of the institution the action continues, 1..3) times the factor of
 * the same calculation as A (same constants, bounds 0.5..2.0 after the product; no floor on the probability: P1).
 * Read from the episode transitions confirmed through the year before; nothing is stored. Who chose (the people or the
 * observer) never changes an experience: the same action leads to the same world.
 *  - choice-failed (− the same action of scarce-stores): a food episode took the scarce-stores choice as its response
 *    (decision:<actionId>, the choice record cited) and that response failed (it ran 15 years and a district concerned
 *    was 15 years in shortage). The shortage went on while the action was the response; the action is not claimed to
 *    have caused it. The root is the choice record. A trial, a change of response, a resolution or an abandonment makes
 *    no experience; no success is defined (no record ties an improvement to a response).
 *  - food-shortage (+ surplus/add-stores, 将来の不足に備える): a food episode started citing a confirmed shortage record.
 *    The root is that shortage record (each district's record its own fact). A situation lived through, not the
 *    action's success. Void while the granary institution stands (the action continues it).
 */
/** Branch action (templateId/actionId) → the experience that weighs it (B). */
export const CHOICE_MAP_D3E_B:Readonly<Record<string,ExperienceMapping>>=Object.freeze({
 'scarce-stores/share-stores':Object.freeze({type:'choice-failed',sign:-1,actionId:'share-stores'}),
 'scarce-stores/local-judgement':Object.freeze({type:'choice-failed',sign:-1,actionId:'local-judgement'}),
 'scarce-stores/seek-new-land':Object.freeze({type:'choice-failed',sign:-1,actionId:'seek-new-land'}),
 'surplus/add-stores':Object.freeze({type:'food-shortage',sign:1,legacy:'granary'}),
});
const SHORTAGE=/の食糧不足が続く$/;

/** The choice experiences confirmed through `through`, each root once (its first year). */
export function choiceExperiencesThrough(s:Readonly<CivilizationState>,through:number):readonly Experience[] {
 if(!s.episodes||through<0)return [];
 const byId=new Map(s.history.map(r=>[r.id,r])),out=new Map<string,Experience>();
 const add=(e:Experience)=>{const k=e.type+':'+e.root;if(!out.has(k))out.set(k,e);};
 for(const e of episodesAt(s,Math.min(through,s.episodes.committedThrough))){if(e.kind!=='food')continue;
  for(const t of e.transitions){
   const cited=t.evidence.filter(x=>x.type==='record').map(x=>byId.get(x.id)).filter(r=>!!r);
   if(t.kind==='started')for(const r of cited)if(SHORTAGE.test(r!.title))add({type:'food-shortage',root:r!.id,year:t.year,transition:t.id});
   if(t.kind==='response-failed'){
    const kind=(t.state as {response?:{kind?:string;record?:string}|null}).response?.kind??'';
    if(!kind.startsWith('decision:'))continue;
    const choice=byId.get((t.state as {response:{record:string}}).response.record);
    const decision=choice&&s.decisions.find(d=>d.year===choice.year&&d.templateId==='scarce-stores');
    // the choice record, the response and the failure must agree (a confirmed tie, never a guess)
    if(!choice||choice.tag!=='選択'||!t.evidence.some(x=>x.type==='record'&&x.id===choice.id)||!decision||'decision:'+decision.actionId!==kind)throw Error('choice experience: '+t.id+' does not tie to its choice');
    add({type:'choice-failed',root:choice.id,year:t.year,transition:t.id,actionId:decision.actionId!});
   }
  }
 }
 return Object.freeze([...out.values()].sort((a,b)=>a.year-b.year||a.root.localeCompare(b.root)));
}

/** The B weights as an event-policy option: the factor of each action of the branch presented (review-only). */
export interface ChoiceWeightPolicy {
 readonly id:'experience-weights-d3e-b';
 readonly factors:(s:Readonly<CivilizationState>,templateId:string,actionIds:readonly string[],base:readonly number[])=>{factors:number[];report:CandidateWeight[];ms:number};
}
export const EXPERIENCE_WEIGHTS_POLICY_D3E_B:ChoiceWeightPolicy=Object.freeze({id:'experience-weights-d3e-b' as const,
 factors:(s:Readonly<CivilizationState>,templateId:string,actionIds:readonly string[],base:readonly number[])=>{
  const t=globalThis.performance?.now()??0;
  const through=s.episodes?s.episodes.committedThrough:-1;
  if(through>=s.year)throw Error('choice weights: this year is already committed');
  const map=Object.fromEntries(Object.entries(CHOICE_MAP_D3E_B).filter(([k])=>k.startsWith(templateId+'/')));
  const legacies=new Set(Object.keys((s as {memory?:{legacies?:object}}).memory?.legacies??{}));
  const r=weightCandidates(choiceExperiencesThrough(s,through),s.year,legacies,actionIds.map((a,i)=>({kind:templateId+'/'+a,weight:base[i]!})),()=>true,map);
  return {...r,ms:(globalThis.performance?.now()??0)-t};
 }});
