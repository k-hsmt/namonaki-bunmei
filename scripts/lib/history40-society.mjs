/**
 * Issue #40 D3d: an independent re-check of the social-change episodes (review audit, tests).
 *
 * Written apart from story/episode-society-d3d-review: it reads the chronicle (the Society's records by their fixed
 * titles), the economy captured each year (InteractionCaptureInternal: each district's supply that year), the confirmed
 * cohesion (state.observation.metrics) and the settlement ledger (whether a site is inhabited). From the supply and the
 * cohesion it re-derives the Society's burden of every site and year (supply under 0.85 and cohesion under 52), and it
 * checks that every split it derives agrees with the Society (a split needs 8 burdened years). It then checks every
 * transition's claim and that nothing is missed: every split and lapse is cited by exactly one society episode; while an
 * episode runs, every Society record of its years (but a rejoining of a split it does not cite) is cited by it.
 * Returns the list of problems (empty when all hold).
 */
import {siteAt} from '../../dist/story/settlement-history.js';

const SITES=['川辺','丘陵','入り江'],P='(共同備蓄|寄り合い|記録の慣習)';
const PATTERNS=[['split',/^(川辺|丘陵|入り江)が別の寄り合いを持つ$/],['inherit',new RegExp(`^(川辺|丘陵|入り江)が${P}を受け継ぐ$`)],
 ['lost',new RegExp(`^(川辺|丘陵|入り江)で${P}が途絶える$`)],['rooted',new RegExp(`^(川辺|丘陵|入り江)で${P}が根づく$`)],
 ['rejoined',/^(川辺|丘陵|入り江)が再び共同の寄り合いに加わる$/]];
export const SOCIETY_RECHECK={coverage:.85,cohesion:52,splitStrain:8,eased:5,settled:20};
const RESPONSE={inherit:'inheritance',rooted:'institution',rejoined:'reunification'};

export function recheckSocietyEpisodes(state,captures){
 const C=SOCIETY_RECHECK,problems=[],fail=(t,m)=>problems.push(`${t.id} ${t.kind}${t.reason?':'+t.reason:''}@${t.year}: ${m}`);
 const records=new Map(state.history.map(r=>[r.id,r])),horizon=state.episodes?.committedThrough??state.year;
 const parse=r=>{if(r?.tag!=='地域')return null;for(const [c,p] of PATTERNS){const m=p.exec(r.title);if(m)return {c,site:SITES.indexOf(m[1])};}return null;};
 const social=state.history.filter(r=>parse(r));
 // the burden, re-derived per site and year
 const supply=new Map(captures.map(c=>[c.year,c.economy.districts.map(d=>d.coverage??1)])),cohesion=state.observation?.metrics?.values??[];
 const inhabited=(i,y)=>!!siteAt(state.observation.sites,i,y)?.inhabited;
 // Issue #40 D4b-2 (P4): a district nobody lives in carries no burden (its count starts again); production never empties one
 const burden=(i,y)=>{const cov=supply.get(y)?.[i],coh=cohesion[y]?.[1];if(cov===undefined||coh===undefined)return null;if(!inhabited(i,y))return false;return cov<C.coverage&&coh<C.cohesion;};
 const strain=SITES.map(()=>[]);for(let y=1;y<=horizon;y++)for(let i=0;i<3;i++){const b=burden(i,y);strain[i][y]=b?(strain[i][y-1]??0)+1:0;}
 for(const r of social){const p=parse(r);if(p.c==='split'&&!(strain[p.site][r.year]>=C.splitStrain))problems.push(`split ${r.id}: derived strain ${strain[p.site][r.year]} under ${C.splitStrain}`);}
 // nothing of a community is decided in a district nobody lives in (a rejoining, a practice taking root, an inheritance)
 for(const r of social){const p=parse(r);if(['rejoined','rooted','inherit'].includes(p.c)&&!inhabited(p.site,r.year))problems.push(`${p.c} ${r.id}: in ${SITES[p.site]}, uninhabited in ${r.year}`);}
 const free=(i,from,to)=>{for(let y=from;y<=to;y++)if(burden(i,y)!==false)return false;return true;};

 const cites=new Map(),episodes=new Map();
 for(const t of state.episodes?.transitions??[]){
  if(t.episodeKind!=='society')continue;
  const cited=t.evidence.filter(x=>x.type==='record').map(x=>records.get(x.id));
  if(cited.some(r=>!r||r.year>t.year)){fail(t,'cites an unknown or later record');continue;}
  const own=cited.filter(r=>parse(r)),cats=new Set(own.map(r=>parse(r).c));
  const count=rs=>{for(const r of rs)cites.set(r.id,(cites.get(r.id)??0)+1);};
  let e=episodes.get(t.episodeId);
  // the main records of a transition: those of one category; others cited are what they cite (relatedIds). A record
  // cited as what a main record cites is not a main record even when it is of the same category (Issue #40 D4a: a
  // practice inherited at an earlier split, carried on by a site that rejoined, is inherited again at a later split:
  // the new inherit record cites the earlier inherit record as the practice it carries on)
  const main=c=>{const same=own.filter(r=>parse(r).c===c),sources=new Set(same.flatMap(r=>r.relatedIds??[])),rs=same.filter(r=>!sources.has(r.id)),related=new Set(rs.flatMap(r=>r.relatedIds??[]));
   if(!rs.length)fail(t,`cites no ${c} record`);
   for(const r of cited)if(!rs.includes(r)&&!related.has(r.id))fail(t,`${r.id} is neither a ${c} record nor cited by one`);
   if(new Set(rs.map(r=>r.year)).size>1)fail(t,'main records of different years');
   for(const r of rs){const i=parse(r).site;if(!e.sites.has(i)){e.sites.add(i);if(e.phase==='easing'){e.phase='changing';e.since=t.year;}}}
   count(rs);return rs;};
  if(t.kind==='started'){
   e={sites:new Set(),splits:new Set(),rejoined:new Set(),carried:new Set(),running:null,phase:'changing',since:t.year,start:t.year,end:null};episodes.set(t.episodeId,e);
   const year=social.filter(r=>r.year===t.year),c=year.some(r=>parse(r).c==='split')?'split':'lost';
   const rs=main(c);if(rs.some(r=>r.year!==t.year))fail(t,'starts from records of another year');
   const all=year.filter(r=>parse(r).c===c);if(all.length!==rs.length)fail(t,`does not start from every ${c} record of the year`);
   if(c==='split')for(const r of rs)e.splits.add(r.id);
   continue;
  }
  if(!e){fail(t,'no episode');continue;}
  if(e.end!==null)fail(t,'after the end');
  const r0=t.reason??'',kind=r0.replace(/^(more-|to-)/,'');
  switch(r0){
   case 'further-split':for(const r of main('split'))e.splits.add(r.id);break;
   case 'practice-lost':{const rs=main('lost'),carried=rs.some(r=>e.carried.has(r.relatedIds?.[0]));
    if(t.kind==='response-failed'?!(e.running&&carried):e.running&&carried)fail(t,'a failure is a carried practice lapsing during a response, a reassessment otherwise');
    for(const r of rs)if(!(r.relatedIds??[]).every(id=>cited.some(x=>x.id===id)))fail(t,`${r.id}: the practice it cites is not cited`);
    if(t.kind==='response-failed')e.running=null;break;}
   case 'inheritance':case 'institution':case 'reunification':case 'more-inheritance':case 'more-institution':case 'more-reunification':
   case 'to-inheritance':case 'to-institution':case 'to-reunification':{
    const c=Object.keys(RESPONSE).find(k=>RESPONSE[k]===kind),rs=main(c);
    if(r0.startsWith('more-')?e.running!==kind:r0.startsWith('to-')?t.kind!=='response-changed'||!e.running||e.running===kind:t.kind!=='response-started'||e.running)fail(t,'response bookkeeping');
    if(c==='rejoined'){for(const r of rs){if(!e.splits.has(r.relatedIds?.[0]))fail(t,`${r.id} rejoins a split the episode does not cite`);e.rejoined.add(r.relatedIds?.[0]);}}
    else for(const r of rs)e.carried.add(r.id);
    if(c==='inherit')for(const r of rs)if(!e.splits.has(r.relatedIds?.[0]))fail(t,`${r.id} inherits for a split the episode does not cite`);
    e.running=kind;break;}
   case 'burden-eased':
    if(e.phase!=='changing')fail(t,'not changing');
    for(const i of e.sites)if(!free(i,t.year-C.eased+1,t.year))fail(t,`site ${i} is not burden-free for ${C.eased} years`);
    e.phase='easing';e.since=t.year-C.eased+1;break;
   case 'burden-returned':
    if(e.phase!=='easing')fail(t,'not easing');
    if(![...e.sites].some(i=>!free(i,e.since,t.year)))fail(t,'no site concerned is under the burden');
    e.phase='changing';e.since=t.year;break;
   case 'stable-apart':case 'settled':{
    if(e.phase!=='easing'||t.year-e.since+1<C.settled)fail(t,`not ${C.settled} years easing`);
    for(const i of e.sites)if(!free(i,e.since,t.year))fail(t,`site ${i} was under the burden while easing`);
    const apart=[...e.splits].filter(id=>!e.rejoined.has(id));
    if(r0==='stable-apart'?!apart.length:e.splits.size)fail(t,r0==='stable-apart'?'no community is apart':'a split is cited');
    e.end=t.year;break;}
   case 'reunified':if(!e.splits.size||[...e.splits].some(id=>!e.rejoined.has(id)))fail(t,'a split has not rejoined');e.end=t.year;break;
   case 'depopulated':for(const i of e.sites)if(inhabited(i,t.year))fail(t,`site ${i} is inhabited`);e.end=t.year;break;
   default:fail(t,'unknown transition');
  }
 }
 // nothing missed
 for(const r of social){const c=parse(r).c;if(r.year>horizon)continue;
  if((c==='split'||c==='lost')&&cites.get(r.id)!==1)problems.push(`${c} ${r.id}@${r.year} is cited ${cites.get(r.id)??0} times`);}
 const pending=new Set();for(const a of Object.values(state.episodes?.active??{}))if(a.kind==='society')for(const id of a.state.pending??[])pending.add(id);
 for(const [id,e] of episodes)for(const r of social){
  const c=parse(r).c,inside=r.year>=e.start&&r.year<=(e.end??horizon);
  if(!inside||c==='split'||c==='lost')continue;
  if(c==='rejoined'&&!e.splits.has(r.relatedIds?.[0]))continue;
  if(cites.get(r.id)!==1&&!(e.end===null&&pending.has(r.id)))problems.push(`${id}: ${r.id}@${r.year} (${c}) is not cited`);
 }
 return problems;
}
