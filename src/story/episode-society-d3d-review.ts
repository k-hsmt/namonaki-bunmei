/**
 * Issue #40 D3d: the social-change system on the D2c episode frame (review-only; definition set `society-d3d`).
 *
 * D0 §4.2 society. The canonical facts are the Society (its communities, splits and practices, and its own burden
 * counter `strain`: a year with supply under 0.85 and cohesion under 52), its chronicle records, and the settlement
 * ledger (whether a site is inhabited). The episode copies none of them and applies no effect: the Society's annual
 * update is the only writer. A split is a change of the community, not a failure: an episode may end with the
 * communities apart.
 *
 * The Society's own records (fixed titles in story/society.ts; the site is the title's first word):
 *   split    「<site>が別の寄り合いを持つ」            the site forms its own community
 *   inherit  「<site>が<practice>を受け継ぐ」          the new community carries on a practice (cites the split)
 *   lost     「<site>で<practice>が途絶える」          a practice lapses (cites the practice's record)
 *   rooted   「<site>で<practice>が根づく」            a practice takes root
 *   rejoined 「<site>が再び共同の寄り合いに加わる」    the community rejoins (cites the split)
 *
 *  - started: a split or a lapsed practice was recorded this year (a change of the community or of its institutions).
 *    A taking root alone does not start one (no burden; D0: 継続的な負担、実際の共同体・制度の変化).
 *  - reassessed: further-split (another site split); practice-lost (a practice lapsed, not one the running response
 *    carried); burden-eased (every site concerned had 5 burden-free years); burden-returned (while easing, a site
 *    concerned is under the burden again, in any year since it eased).
 *  - response-started / response-changed, from the records of an actual change during the episode:
 *      inheritance    the new community carried on a practice (inherit);
 *      institution    a practice took root at a site (rooted);
 *      reunification  a site whose split the episode cites rejoined (rejoined).
 *    More of the running kind is reassessed (more-inheritance / more-institution / more-reunification).
 *  - response-failed: practice-lost, when the practice that lapsed is one the episode cited as a response record
 *    (an inherited or rooted practice did not hold).
 *  - resolved: reunified (every site whose split the episode cites has rejoined); stable-apart (20 burden-free years
 *    at every site concerned, at least one still apart); settled (the same, none apart and none split in the episode).
 *  - abandoned: depopulated (every site concerned is uninhabited: no community is left to carry the change).
 * The 5 and 20 years are the Society's own spans read as confirmed states, not a clock that ends anything: 20 is the
 * span after which the Society itself lets a community rejoin; a burden in any year starts the count again.
 * One transition per year; records that cannot be announced in their year wait in the queue (earliest year first;
 * within a year: split, inherit, lost, rooted, rejoined). A rejoining of a split the episode does not cite is no part
 * of it (it is measured, like a ruin reused after a recovery episode ended).
 */
import {defineEpisodeSet,type EpisodeDefinition,type EpisodeYear,type EvidenceRef,type ActiveEpisode,type EpisodeProposal} from './episode-d2c-review.js';
import type {RecordEntry} from './engine.js';
import {siteNames,practiceNames} from './society.js';
import {siteAt} from './settlement-history.js';

export const SOCIETY_EPISODE_D3D=Object.freeze({coverage:.85,cohesion:52,easedYears:5,settledYears:20});
export type SocietyResponse='inheritance'|'institution'|'reunification';
type Category='split'|'inherit'|'lost'|'rooted'|'rejoined';
interface SocietyState {
 /** Site indices concerned. */
 readonly sites:readonly number[];
 /** Split records cited, and the rejoin records cited for them. */
 readonly splits:readonly string[];readonly rejoined:readonly string[];
 /** Practice records cited as response records (inherit / rooted). */
 readonly carried:readonly string[];
 readonly pending:readonly string[];
 readonly response:SocietyResponse|null;
 readonly phase:'changing'|'easing';readonly since:number;
}
const C=SOCIETY_EPISODE_D3D;
const ORDER:readonly Category[]=['split','inherit','lost','rooted','rejoined'];
const SITE=`(${siteNames.join('|')})`,PRACTICE=`(${Object.values(practiceNames).join('|')})`;
const PATTERNS:readonly [Category,RegExp][]=[
 ['split',new RegExp(`^${SITE}が別の寄り合いを持つ$`)],['inherit',new RegExp(`^${SITE}が${PRACTICE}を受け継ぐ$`)],
 ['lost',new RegExp(`^${SITE}で${PRACTICE}が途絶える$`)],['rooted',new RegExp(`^${SITE}で${PRACTICE}が根づく$`)],
 ['rejoined',new RegExp(`^${SITE}が再び共同の寄り合いに加わる$`)]];
const rec=(id:string):EvidenceRef=>({type:'record',id});
const led=(key:string,year:number):EvidenceRef=>({type:'ledger',key,year});
/** The Society record's category and site, or null for any other record. */
export function societyRecord(r:RecordEntry):{category:Category;site:number}|null {
 if(r.tag!=='地域')return null;
 for(const [category,p] of PATTERNS){const m=p.exec(r.title);if(m)return {category,site:siteNames.indexOf(m[1] as typeof siteNames[number])};}
 return null;
}
const categoryOf=(r:RecordEntry)=>societyRecord(r)?.category??null;
/**
 * The first year in [from, this year] in which site i was under the Society's burden (supply under 0.85 and cohesion
 * under 52), read from the supply window (the last 5 years) and the confirmed cohesion; a year the window no longer
 * holds counts as burdened (never assumed free).
 */
function burdenYear(y:EpisodeYear,i:number,from:number):number|null {
 const window=y.state.economy?.districts[i]?.coverage??[],cohesion=y.state.observation?.metrics?.values;
 for(let year=from;year<=y.year;year++){
  const k=y.year-year,cov=window[window.length-1-k],coh=cohesion?.[year]?.[1];
  if(cov===undefined||coh===undefined||cov<C.coverage&&coh<C.cohesion)return year;
 }
 return null;
}
const burdenFree=(y:EpisodeYear,i:number,n:number)=>burdenYear(y,i,y.year-n+1)===null;
const inhabited=(y:EpisodeYear,i:number)=>!!siteAt(y.state.observation!.sites!,i,y.year)?.inhabited;
const addSite=(sites:readonly number[],i:number)=>sites.includes(i)?sites:[...sites,i].sort((a,b)=>a-b);
const unique=(evidence:readonly EvidenceRef[])=>evidence.filter((x,k)=>evidence.findIndex(o=>JSON.stringify(o)===JSON.stringify(x))===k);

const society:EpisodeDefinition={kind:'society',definitionId:'society-d3d',
 start:y=>{
  const rs=y.records.filter(r=>{const c=categoryOf(r);return c==='split'||c==='lost';});if(!rs.length)return null;
  const first=rs.some(r=>categoryOf(r)==='split')?'split':'lost',taken=rs.filter(r=>categoryOf(r)===first),rest=y.records.filter(r=>categoryOf(r)&&!taken.includes(r));
  const sites=[...new Set(taken.map(r=>societyRecord(r)!.site))].sort((a,b)=>a-b);
  const state:SocietyState={sites,splits:first==='split'?taken.map(r=>r.id):[],rejoined:[],carried:[],pending:rest.map(r=>r.id),
   response:null,phase:'changing',since:y.year};
  const evidence=[...taken.map(r=>rec(r.id)),...taken.flatMap(r=>first==='lost'?(r.relatedIds??[]).map(rec):[led(`society.sites.${societyRecord(r)!.site}.strain`,y.year)])];
  return {evidence,state:state as never};
 },
 advance:(y,e:ActiveEpisode)=>{
  const s=e.state as unknown as SocietyState,running=e.response==='running';
  const next=(kind:EpisodeProposal['kind'],evidence:EvidenceRef[],state:SocietyState,reason:string):EpisodeProposal=>({kind,evidence:unique(evidence),state:state as never,reason});
  const queued=new Set(s.pending);
  let queue=[...s.pending.map(id=>y.record(id)!),...y.records.filter(r=>categoryOf(r)&&!queued.has(r.id))];
  while(queue.length){
   const year=Math.min(...queue.map(r=>r.year)),c=ORDER.find(c=>queue.some(r=>r.year===year&&categoryOf(r)===c))!;
   let taken=queue.filter(r=>r.year===year&&categoryOf(r)===c);queue=queue.filter(r=>!taken.includes(r));
   // a rejoining belongs to the episode only for a split it cites
   if(c==='rejoined')taken=taken.filter(r=>s.splits.includes(r.relatedIds?.[0]??''));
   if(!taken.length)continue;
   const pending=queue.map(r=>r.id);
   let sites=s.sites;for(const r of taken)sites=addSite(sites,societyRecord(r)!.site);
   const evidence=[...taken.map(r=>rec(r.id)),...taken.flatMap(r=>(r.relatedIds??[]).map(rec))];
   // a site newly concerned while easing: its burden-free years are not known, so the count starts again
   const base:SocietyState=sites.length!==s.sites.length&&s.phase==='easing'?{...s,sites,pending,phase:'changing',since:y.year}:{...s,sites,pending};
   if(c==='split')return next('reassessed',[...taken.map(r=>rec(r.id)),...taken.map(r=>led(`society.sites.${societyRecord(r)!.site}.strain`,r.year))],
    {...base,splits:[...s.splits,...taken.map(r=>r.id)]},'further-split');
   if(c==='lost'){
    const carriedLost=taken.some(r=>s.carried.includes(r.relatedIds?.[0]??''));
    return running&&carriedLost?next('response-failed',evidence,{...base,response:null},'practice-lost'):next('reassessed',evidence,base,'practice-lost');
   }
   const kind:SocietyResponse=c==='inherit'?'inheritance':c==='rooted'?'institution':'reunification';
   const state:SocietyState={...base,carried:c==='rejoined'?s.carried:[...s.carried,...taken.map(r=>r.id)],
    rejoined:c==='rejoined'?[...s.rejoined,...taken.map(r=>r.id)]:s.rejoined,response:kind};
   if(running&&s.response===kind)return next('reassessed',evidence,state,'more-'+kind);
   return next(running?'response-changed':'response-started',evidence,state,running?'to-'+kind:kind);
  }
  // nothing waits: the endings, then the burden
  const apart=s.splits.filter(id=>!s.rejoined.some(r=>y.record(r)?.relatedIds?.[0]===id));
  if(s.splits.length&&!apart.length)return next('resolved',s.rejoined.map(rec),s,'reunified');
  if(s.sites.every(i=>!inhabited(y,i)))return next('abandoned',s.sites.map(i=>led(`settlement.sites.${i}.inhabited=false`,y.year)),s,'depopulated');
  if(s.phase==='easing'){
   // any burden year the episode has not yet answered (the window covers the years a record transition took)
   const from=Math.max(s.since,y.year-C.easedYears+1),back=s.sites.map(i=>({i,year:burdenYear(y,i,from)})).find(b=>b.year!==null);
   if(back)return next('reassessed',[led(`society.sites.${back.i}.burden`,back.year!)],{...s,phase:'changing',since:y.year},'burden-returned');
   if(y.year-s.since+1>=C.settledYears)return next('resolved',[...s.sites.map(i=>led(`society.sites.${i}.burden-free`,y.year)),led('episode.society.easing',s.since),...apart.map(rec)],s,apart.length?'stable-apart':'settled');
   return null;
  }
  if(s.sites.every(i=>burdenFree(y,i,C.easedYears)))
   return next('reassessed',s.sites.map(i=>led(`society.sites.${i}.burden-free x${C.easedYears}`,y.year)),{...s,phase:'easing',since:y.year-C.easedYears+1},'burden-eased');
  return null;
 }};
export const EPISODE_SOCIETY_D3D=defineEpisodeSet('society-d3d',[society]);
