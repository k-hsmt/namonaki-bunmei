/**
 * Issue #40 D3e stage 2: the read-only observation structure of the episodes (review-only; derived, never stored).
 *
 * Pure functions of a civilization and an observation year: they read the confirmed episode transitions and the
 * chronicle through that year and nothing later, write nothing, draw no number and are not saved. The transitions,
 * the states, the saves and the rules of D3a–D3d stay as they are; every confirmed transition stays readable (each
 * phase lists all of its transitions).
 *
 * Phases (display only; the experience that may weigh future actions is classified apart, in stage 3):
 *  - a transition is a boundary or an oscillation. Oscillations are the food supply crossing its threshold
 *    (supply-relapsed / supply-recovering) and the society's burden easing and returning (burden-eased /
 *    burden-returned). A trade route reopening or trade resuming is an actual change of the economic relation: a
 *    boundary. Every other transition is a boundary.
 *  - a phase runs from a boundary to the next (the end closes the last). Within it, spans run from each transition to
 *    the next, each labelled from the episode's confirmed state after the transition that opens it (the state the
 *    definition confirmed against the economy, the Society or the records, and that the re-checks re-derive):
 *      food      responding (a response runs) / recovering (5 years supplied at 0.90 or more, then held: the
 *                definition's confirmed state) / unrecovered (no response, and not those 5 years since the shortage
 *                or its relapse; it does not claim a shortage in every year: the audit measures how many were)
 *      trade     closed / open / trading (the route's state), with a response or not
 *      recovery  awaiting-repair (an object concerned is still damaged although another was restored or went out of
 *                use after its damage: the repairs passed it) / damage (otherwise: a damaged object and no restoration
 *                since its damage) / none damaged
 *      society   changing / easing (the burden absent since the phase's start), apart or not
 *    No label is given for the mere absence of transitions.
 *
 * Links (each through confirmed source ids only, shown from the year it can be known):
 *  - common-origin: episodes of different systems whose origins reach the same record through at most one step of
 *    `relatedIds` (a flood cited by a route closure and by a damage record);
 *  - common-response: the same record cited as a response by episodes of different systems (a granary taking root);
 *  - contemporaneous: a society split and the shortage record of the same district in force in the year of the split
 *    (the latest shortage record of that district up to that year: the split needs 8 years with supply under 0.85,
 *    during which the shortage is never cleared; shown from the year the society episode cites the split, which is a
 *    year later when the split waited in its queue). A situation at the same time, not a cause. With no shortage
 *    record of the district up to that year, no link (nothing is inferred);
 *  - later: an ended episode and a later record of what it left: the next record of an object left in ruin, when it
 *    restores it (reused, or a housing block repaired); the rejoining of a split the society episode cited but did not
 *    see rejoined.
 * Episodes are never merged, reopened or rewritten.
 */
import type {CivilizationState,RecordEntry} from './engine.js';
import {episodesAt,type EpisodeTransition,type EpisodeKind} from './episode-d2c-review.js';
import {siteNames} from './society.js';

export const OSCILLATIONS:Readonly<Partial<Record<EpisodeKind,readonly string[]>>>=Object.freeze({
 food:Object.freeze(['supply-relapsed','supply-recovering']),society:Object.freeze(['burden-eased','burden-returned'])});
export type TransitionRole='boundary'|'oscillation';
export const transitionRole=(t:Pick<EpisodeTransition,'episodeKind'|'reason'>):TransitionRole=>OSCILLATIONS[t.episodeKind]?.includes(t.reason??'')?'oscillation':'boundary';

export interface PhaseSpan {readonly from:number;readonly to:number|null;readonly label:string;readonly transition:string}
export interface EpisodePhase {
 readonly episodeId:string;readonly kind:EpisodeKind;readonly from:number;readonly to:number|null;
 /** The boundary transition that opens it, and every transition within it (the closing end included). */
 readonly opening:string;readonly transitions:readonly string[];
 readonly spans:readonly PhaseSpan[];readonly oscillations:number;
}
type Records=(id:string)=>RecordEntry|undefined;
type AnyState={readonly [k:string]:unknown};

/** The label of the span a transition opens, from the episode's state after it. */
function labelOf(kind:EpisodeKind,state:AnyState,record:Records):string {
 if(kind==='food')return state.response?'responding':state.phase==='recovering'?'recovering':'unrecovered';
 if(kind==='trade')return `${state.phase}${state.response?'+response':''}`;
 if(kind==='society'){const s=state as {splits?:string[];rejoined?:string[];phase?:string};
  const apart=(s.splits??[]).filter(id=>!(s.rejoined??[]).some(r=>record(r)?.relatedIds?.[0]===id)).length>0;
  return `${s.phase}${apart?'+apart':''}`;}
 const objects=Object.values((state.objects??{}) as {[k:string]:{status:string;damage:string;last:string}});
 const damaged=objects.filter(o=>o.status==='damaged');
 if(!damaged.length)return 'none-damaged';
 const year=(id:string)=>record(id)?.year??Infinity,since=Math.max(...damaged.map(o=>year(o.damage)));
 // another object restored or gone out of use after the damage of every object still damaged
 return objects.some(o=>o.status!=='damaged'&&year(o.last)>since)?'awaiting-repair':'damage';
}

/** The phases of every episode observed in `year` (only what is confirmed through that year). */
export function phasesAt(s:Readonly<CivilizationState>,year:number):readonly EpisodePhase[] {
 const byId=new Map(s.history.filter(r=>r.year<=year).map(r=>[r.id,r])),record:Records=id=>byId.get(id);
 const out:EpisodePhase[]=[];
 for(const e of episodesAt(s,year)){
  const ts=e.transitions,terminal=(t:EpisodeTransition)=>t.kind==='resolved'||t.kind==='abandoned';
  let current:{from:number;opening:string;transitions:string[];spans:PhaseSpan[];oscillations:number}|null=null;
  const close=(to:number|null)=>{if(!current)return;const spans=current.spans.map((sp,k)=>({...sp,to:current!.spans[k+1]?.from??to}));
   out.push(Object.freeze({episodeId:e.id,kind:e.kind,from:current.from,to,opening:current.opening,transitions:Object.freeze(current.transitions),spans:Object.freeze(spans),oscillations:current.oscillations}));current=null;};
  for(const t of ts){
   if(terminal(t)){current?.transitions.push(t.id);close(t.year);continue;}
   const span={from:t.year,to:null,label:labelOf(e.kind,t.state as AnyState,record),transition:t.id};
   if(transitionRole(t)==='boundary'||!current){close(t.year);current={from:t.year,opening:t.id,transitions:[t.id],spans:[span],oscillations:0};}
   else{current.transitions.push(t.id);current.oscillations++;current.spans.push(span);}
  }
  close(null);
 }
 return Object.freeze(out);
}

export type LinkKind='common-origin'|'common-response'|'contemporaneous'|'later';
export interface EpisodeLink {readonly kind:LinkKind;readonly year:number;readonly episodes:readonly string[];readonly records:readonly string[]}
const RESPONSE=(t:EpisodeTransition)=>t.kind==='response-started'||t.kind==='response-changed'||t.kind==='reassessed'&&/^more-/.test(t.reason??'');
const SPLIT=new RegExp(`^(${siteNames.join('|')})が別の寄り合いを持つ$`),REJOIN=/が再び共同の寄り合いに加わる$/;
const OBJECT_KIND:Readonly<Record<string,string>>={'building-damaged':'damage','housing-damaged':'damage','building-abandoned':'abandon','housing-ruined':'abandon',
 'building-repaired':'repair','housing-repaired':'repair','building-reused':'reuse'};

/** The links between episodes observed in `year` (each from its confirmed sources, through that year). */
export function linksAt(s:Readonly<CivilizationState>,year:number):readonly EpisodeLink[] {
 const history=s.history.filter(r=>r.year<=year),byId=new Map(history.map(r=>[r.id,r])),episodes=episodesAt(s,year),out:EpisodeLink[]=[];
 const cited=(t:EpisodeTransition)=>t.evidence.filter(x=>x.type==='record').map(x=>x.id);
 // common origin
 const reach=episodes.map(e=>{const ids=new Set<string>();for(const id of e.originRecordIds){ids.add(id);for(const x of byId.get(id)?.relatedIds??[])if(byId.has(x))ids.add(x);}return {e,ids};});
 for(let i=0;i<reach.length;i++)for(let j=i+1;j<reach.length;j++){const a=reach[i]!,b=reach[j]!;if(a.e.kind===b.e.kind)continue;
  const shared=[...a.ids].filter(id=>b.ids.has(id));
  if(shared.length)out.push({kind:'common-origin',year:Math.max(a.e.startedYear,b.e.startedYear),episodes:[a.e.id,b.e.id],records:shared.sort()});}
 // common response: per record, the first response citing it in each system
 const responders=new Map<string,Map<EpisodeKind,{episode:string;year:number}>>();
 for(const e of episodes)for(const t of e.transitions)if(RESPONSE(t))for(const id of cited(t)){
  const m=responders.get(id)??responders.set(id,new Map()).get(id)!;if(!m.has(e.kind))m.set(e.kind,{episode:e.id,year:t.year});}
 for(const [id,m] of responders)if(m.size>=2){const v=[...m.values()];out.push({kind:'common-response',year:Math.max(...v.map(x=>x.year)),episodes:v.map(x=>x.episode),records:[id]});}
 // contemporaneous: a split and the shortage record of its district in force that year
 // every split a society episode cites (in its year, or a later year when it waited in the queue), once
 // (shown from the year the episode cites it)
 const splits=new Map<string,{episode:string;year:number}>();
 for(const e of episodes)if(e.kind==='society')for(const t of e.transitions)for(const id of cited(t)){const r=byId.get(id);if(r&&r.tag==='地域'&&SPLIT.test(r.title)&&!splits.has(id))splits.set(id,{episode:e.id,year:t.year});}
 for(const [id,cite] of splits){
  const r=byId.get(id)!,m=SPLIT.exec(r.title)!,e={id:cite.episode};
  const shortage=history.filter(x=>x.year<=r.year&&x.title===`${m[1]}の食糧不足が続く`).at(-1);if(!shortage)continue;
  const food=episodes.find(f=>f.kind==='food'&&f.transitions.some(ft=>ft.year<=r.year&&cited(ft).includes(shortage.id)));
  out.push({kind:'contemporaneous',year:cite.year,episodes:food?[e.id,food.id]:[e.id],records:[r.id,shortage.id]});
 }
 // later: what an ended episode left, restored or rejoined afterwards
 const objectRecords=new Map<string,RecordEntry[]>();
 for(const r of history)if(r.kind&&r.buildingId&&OBJECT_KIND[r.kind]){const k=r.kind.split('-')[0]+':'+r.buildingId;(objectRecords.get(k)??objectRecords.set(k,[]).get(k)!).push(r);}
 for(const e of episodes){
  if(e.endedYear===null)continue;
  const last=e.transitions.at(-1)!.state as AnyState;
  if(e.kind==='recovery'&&e.status==='abandoned')for(const [k,o] of Object.entries((last.objects??{}) as {[k:string]:{status:string;last:string}})){
   if(o.status!=='ruined')continue;const rs=objectRecords.get(k)??[],i=rs.findIndex(r=>r.id===o.last),next=rs[i+1];
   if(i>=0&&next&&next.year>e.endedYear&&(next.kind==='building-reused'||next.kind==='housing-repaired'))out.push({kind:'later',year:next.year,episodes:[e.id],records:[o.last,next.id]});
  }
  if(e.kind==='society'){const st=last as {splits?:string[];rejoined?:string[]};
   for(const split of st.splits??[]){if((st.rejoined??[]).some(r=>byId.get(r)?.relatedIds?.[0]===split))continue;
    const rj=history.find(r=>r.year>e.endedYear!&&r.tag==='地域'&&REJOIN.test(r.title)&&r.relatedIds?.[0]===split);
    if(rj)out.push({kind:'later',year:rj.year,episodes:[e.id],records:[split,rj.id]});}}
 }
 return Object.freeze(out.sort((a,b)=>a.year-b.year||a.kind.localeCompare(b.kind)||a.records.join().localeCompare(b.records.join())).map(l=>Object.freeze({...l,episodes:Object.freeze([...l.episodes]),records:Object.freeze([...l.records])})));
}
