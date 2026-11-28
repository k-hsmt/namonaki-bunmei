/**
 * Issue #40 D3d: trial of the social-change system on the episode frame (review-only), D0 §4.2 / §12 D3d.
 *
 *   npm run build && node scripts/audit-issue40-d3d.mjs   →  artifacts/history40-d3d/report.json
 *   Env: HISTORY40_D3D_QUICK=1 (2 worlds with early splits, to year 1500).
 *
 * The 70 tuning worlds of D3a–D3c (the same seeds) to year 5000 under hardship-linked + decisions-d2b + the social
 * system (society-d3d), branch by branch, every branch left to the people (autonomous observation). Per world:
 *  - the whole typed history is rebuilt and checked every 1000 years and at the end (checkEpisodeHistory);
 *  - the episodes observed in year 2500 must be the same when read again in year 5000;
 *  - every transition is re-checked by scripts/lib/history40-society.mjs (written apart from the definition) against
 *    the chronicle, the economy captured each year, the confirmed cohesion and the settlement ledger, and nothing is
 *    missed (every split and lapse; every Society record of an episode's years);
 *  - the first world of each biome is also run without episodes (D2b): the civilization and the architecture ledger must
 *    be the same (the social system applies no effect);
 *  - in each biome, the first world with a society episode active after 2500 is saved twice, restored and continued
 *    both ways for 500 more years: at a branch while one is active (when there is such a branch), and in an ordinary
 *    year (no branch pending) while one is active. A biome where no world has one is reported, not failed.
 * Exits 1 when a check fails.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {lastObservedYear} from '../dist/story/engine.js';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {recheckSocietyEpisodes,SOCIETY_RECHECK} from './lib/history40-society.mjs';

const out='artifacts/history40-d3d',quick=process.env.HISTORY40_D3D_QUICK==='1';
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,OBSERVE=quick?500:2500,SAVE_AFTER=quick?500:2500,SAVE_CONTINUE=quick?700:3000;
const POLICY='hardship-linked+decisions-d2b+episodes-society-d3d',WITHOUT='hardship-linked+decisions-d2b';
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));

/** To HORIZON, branch by branch, every branch left to the people. */
async function run(c,policy,each=()=>{}){
 const captures=[];let world=await createReviewWorld(c.seed,policy);
 while(world.terrain.review.state.year<HORIZON||world.terrain.review.state.pending){
  const s0=world.terrain.review.state;
  // a branch pending in a year finishes that year when chosen: the year's checks run then
  if(s0.pending){world=await chooseReviewWorld(world,'random',{economy:cap=>captures.push(cap)});if(!world.terrain.review.state.pending&&world.terrain.review.state.year%500===0)each(world.terrain.review.state);continue;}
  const to=Math.min(HORIZON,(Math.floor(s0.year/500)+1)*500);
  world=await advanceReviewWorld(world,to-s0.year,'stop',{economy:cap=>captures.push(cap)});
  if(!world.terrain.review.state.pending)each(world.terrain.review.state);
 }
 return {world,captures};
}

function recheck(c,s,captures){for(const p of recheckSocietyEpisodes(s,captures))check(false,`${c.id} ${p}`);}

const SITES=['川辺','丘陵','入り江'],P='(共同備蓄|寄り合い|記録の慣習)';
const SOCIAL=[['split',/^(川辺|丘陵|入り江)が別の寄り合いを持つ$/],['inherit',new RegExp(`^(川辺|丘陵|入り江)が${P}を受け継ぐ$`)],
 ['lost',new RegExp(`^(川辺|丘陵|入り江)で${P}が途絶える$`)],['rooted',new RegExp(`^(川辺|丘陵|入り江)で${P}が根づく$`)],
 ['rejoined',/^(川辺|丘陵|入り江)が再び共同の寄り合いに加わる$/]];
const socialOf=r=>{if(r.tag!=='地域')return null;for(const [c,p] of SOCIAL){const m=p.exec(r.title);if(m)return {c,site:SITES.indexOf(m[1])};}return null;};
// the chronicle's own social events (kinds of the event table): not read by the episodes; counted inside and outside them
const SOCIAL_EVENTS=['dispute','reconciliation','split','first_fragment','council','first_confederation'];
function measures(s,captures){
 const episodes=episodesAt(s,s.episodes.committedThrough),ts=s.episodes.transitions,ended=episodes.filter(e=>e.endedYear!==null);
 const count=f=>ts.filter(f).length,responded=episodes.filter(e=>e.transitions.some(t=>t.kind==='response-started'));
 const recurrences=episodes.slice(1).map((e,i)=>episodes[i].endedYear===null?null:e.startedYear-episodes[i].endedYear).filter(x=>x!==null);
 const activeYears=episodes.reduce((a,e)=>a+((e.endedYear??HORIZON)-e.startedYear),0);
 const tally=f=>{const o={};for(const t of ts){const k=f(t);if(k)o[k]=(o[k]??0)+1;}return o;};
 const social=s.history.filter(r=>socialOf(r)),records={};for(const r of social){const c=socialOf(r).c;records[c]=(records[c]??0)+1;}
 const inside=y=>episodes.some(e=>y>=e.startedYear&&y<=(e.endedYear??HORIZON));
 const originKinds={};for(const e of episodes){const c=socialOf(s.history.find(r=>r.id===e.originRecordIds[0])).c;originKinds[c]=(originKinds[c]??0)+1;}
 // splits: rejoined inside the episode that cites it, after its episode ended (with the lag), or not by the horizon
 const splits={rejoinedInEpisode:0,rejoinedAfterEnd:0,apartAtHorizon:0},rejoinLag=[],cited=new Set(ts.flatMap(t=>t.evidence.filter(x=>x.type==='record').map(x=>x.id)));
 for(const r of social.filter(r=>socialOf(r).c==='split')){
  const rj=social.find(x=>socialOf(x).c==='rejoined'&&x.relatedIds?.[0]===r.id),e=episodes.find(e=>e.originRecordIds.includes(r.id)||e.transitions.some(t=>t.evidence.some(x=>x.id===r.id)));
  if(!rj)splits.apartAtHorizon++;else if(cited.has(rj.id))splits.rejoinedInEpisode++;else{splits.rejoinedAfterEnd++;if(e?.endedYear!=null)rejoinLag.push(rj.year-e.endedYear);}
 }
 // the burden, re-derived (as in the re-check): splits in a district shortage; lapses under a long burden or not
 const supply=new Map(captures.map(c=>[c.year,c.economy.districts])),cohesion=s.observation.metrics.values;
 const strain=SITES.map(()=>[]);for(let y=1;y<=HORIZON;y++)for(let i=0;i<3;i++){const cov=supply.get(y)?.[i]?.coverage??1,b=cov<SOCIETY_RECHECK.coverage&&cohesion[y][1]<SOCIETY_RECHECK.cohesion;strain[i][y]=b?(strain[i][y-1]??0)+1:0;}
 const lapses={underBurden:0,other:0};let splitsInShortage=0;
 for(const r of social){const {c,site}=socialOf(r);
  if(c==='lost'){if(strain[site][r.year]>=15)lapses.underBurden++;else lapses.other++;}
  if(c==='split'&&(supply.get(r.year)?.[site]?.shortageYears??0)>0)splitsInShortage++;}
 const events={};for(const r of s.history)if(SOCIAL_EVENTS.includes(r.kind)){const k=r.kind+(inside(r.year)?':inside':':outside');events[k]=(events[k]??0)+1;}
 const firstResponse=episodes.map(e=>{const r=e.transitions.find(t=>t.kind==='response-started');return r?r.year-e.startedYear:null;}).filter(x=>x!==null);
 // the wait of a transition's newest Society record (older ones are what it cites)
 const yearOf=new Map(social.map(r=>[r.id,r.year]));
 const queueDelay=ts.filter(t=>t.kind!=='started'&&t.kind!=='resolved'&&t.kind!=='abandoned').map(t=>{const ys=t.evidence.filter(x=>x.type==='record'&&yearOf.has(x.id)).map(x=>yearOf.get(x.id));return ys.length?t.year-Math.max(...ys):null;}).filter(x=>x!==null);
 const burdenCycles=episodes.map(e=>e.transitions.filter(t=>t.reason==='burden-returned').length);
 return {episodes:episodes.length,resolved:episodes.filter(e=>e.status==='resolved').length,abandoned:episodes.filter(e=>e.status==='abandoned').length,activeAtHorizon:episodes.length-ended.length,
  ends:tally(t=>t.kind==='resolved'||t.kind==='abandoned'?t.kind+':'+t.reason:null),
  withResponse:responded.length,endedWithoutResponse:ended.filter(e=>!e.transitions.some(t=>t.kind.startsWith('response'))).length,
  responses:tally(t=>t.kind==='response-started'?t.reason:t.kind==='response-changed'?t.reason.replace(/^to-/,''):null),
  failures:tally(t=>t.kind==='response-failed'?t.reason:null),changes:count(t=>t.kind==='response-changed'),
  reassessed:tally(t=>t.kind==='reassessed'?t.reason:null),
  records,originKinds,splits,rejoinAfterEnd:distribution(rejoinLag),lapses,splitsInShortage,events,
  firstResponse:distribution(firstResponse),queueDelay:distribution(queueDelay),burdenCycles:distribution(burdenCycles),
  transitions:ts.length,transitionsPerActiveCentury:activeYears?+(ts.length/activeYears*100).toFixed(2):null,firstStart:episodes[0]?.startedYear??null,durations:distribution(ended.map(e=>e.endedYear-e.startedYear)),
  longestActive:Math.max(0,...episodes.map(e=>(e.endedYear??HORIZON)-e.startedYear)),quietBeforeRecurrence:distribution(recurrences),
  activeShare:+(activeYears/HORIZON).toFixed(3),storeBytes:JSON.stringify(s.episodes).length};
}

const identity=w=>{const {episodes,...rest}=w.terrain.review.state;return sha(JSON.stringify({state:rest,architecture:w.architecture}));};

async function saveAndContinue(c,world,mode){
 const s=world.terrain.review.state;check(s.episodes.committedThrough===(s.pending?s.year-1:s.year),`${c.id}: the committed year is wrong`);
 check(mode==='branch'?!!s.pending:!s.pending,`${c.id}: the ${mode} save is not in a ${mode} year`);
 let t=performance.now();const save=await prepareReviewSave(world),json=JSON.stringify(save);const saveMs=ms(t);
 t=performance.now();const restored=await restoreReviewSave(JSON.parse(json));const loadMs=ms(t);
 check(JSON.stringify(restored.terrain.review.state)===JSON.stringify(s),`${c.id} ${mode}: the restored world differs`);
 const to=s.year+SAVE_CONTINUE-SAVE_AFTER,go=async w=>{if(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');return advanceReviewWorld(w,to-w.terrain.review.state.year,'automatic');};
 const a=(await go(world)).terrain.review.state,b=(await go(restored)).terrain.review.state;
 check(JSON.stringify(a)===JSON.stringify(b),`${c.id} ${mode}: continuing from the restored world differs`);
 return {status:'ok',mode,year:s.year,pending:!!s.pending,activeEpisode:s.episodes.active.society.id,activeSince:s.episodes.active.society.startedYear,saveBytes:json.length,saveMs,loadMs};
}
/** The two saves of a world with a society episode active after SAVE_AFTER, or null when it has none. */
async function roundTrips(c,finished){
 const e=episodesAt(finished,HORIZON).find(e=>(e.endedYear??HORIZON+1)>SAVE_AFTER+1&&e.startedYear<HORIZON-1);
 if(!e)return null;
 const out=[];
 // a branch while one is active
 let world=await advanceReviewWorld(await createReviewWorld(c.seed,POLICY),SAVE_AFTER,'automatic');
 for(;;){
  if(world.terrain.review.state.year<HORIZON)world=await advanceReviewWorld(world,HORIZON-world.terrain.review.state.year,'stop');
  const s=world.terrain.review.state;if(!s.pending){world=null;break;}
  if(s.episodes.active.society)break;
  world=await chooseReviewWorld(world,'random');
 }
 out.push(world?await saveAndContinue(c,world,'branch'):{status:'none',mode:'branch'});
 // an ordinary year while one is active (the year after it started, or after SAVE_AFTER)
 const base=await advanceReviewWorld(await createReviewWorld(c.seed,POLICY),SAVE_AFTER,'automatic');
 const year=Math.max(SAVE_AFTER,e.startedYear)+1;
 world=await advanceReviewWorld(base,year-SAVE_AFTER,'automatic');
 out.push(world.terrain.review.state.episodes.active.society&&!world.terrain.review.state.pending?await saveAndContinue(c,world,'ordinary'):{status:'none',mode:'ordinary',year});
 return out;
}

const worlds=[],needsRoundTrip=new Set(BIOMES);
for(const c of cases){
 const row={id:c.id,biome:c.biome,seed:c.seed},t=performance.now();
 try{
  let observed=null,checks=0;
  const {world,captures}=await run(c,POLICY,s=>{
   if(s.year%1000===0||s.year===HORIZON){checkEpisodeHistory(s);checks++;}
   if(s.year===OBSERVE)observed=JSON.stringify(episodesAt(s,OBSERVE));
  });
  const s=world.terrain.review.state;
  check(lastObservedYear(s)===HORIZON&&!s.pending&&s.episodes.committedThrough===HORIZON,`${c.id}: not committed to ${HORIZON}`);
  check(captures.length===HORIZON,`${c.id}: economy not captured once per year`);
  check(observed!==null&&JSON.stringify(episodesAt(s,OBSERVE))===observed,`${c.id}: the episodes of ${OBSERVE} changed later`);
  recheck(c,s,captures);
  row.d3d={status:'ok',historyChecks:checks,...measures(s,captures)};
  if(c.rank===0){
   const without=(await run(c,WITHOUT)).world;
   row.sameWorldWithoutEpisodes=check(identity(world)===identity(without),`${c.id}: episodes changed the world`);
  }
  if(needsRoundTrip.has(c.biome)){
   try{const rt=await roundTrips(c,s);if(rt){row.roundTrips=rt;needsRoundTrip.delete(c.biome);}}
   catch(e){check(false,`${c.id} round trip: ${e.message}`);row.roundTrips=[{status:'failed',error:String(e.message)}];needsRoundTrip.delete(c.biome);}
  }
 }catch(e){check(false,`${c.id}: ${e.message}`);row.d3d={status:'failed',error:String(e.message)};}
 worlds.push(row);console.log(c.id,'seed',c.seed,ms(t)+'ms','episodes',row.d3d.episodes??'-','active',row.d3d.activeAtHorizon??'-',row.roundTrips?JSON.stringify(row.roundTrips):'');
}

const ok=worlds.filter(w=>w.d3d.status==='ok').map(w=>w.d3d),pick=f=>distribution(ok.map(f));
const sum=f=>{const o={};for(const m of ok)for(const [k,v] of Object.entries(f(m)))o[k]=(o[k]??0)+v;return Object.fromEntries(Object.entries(o).sort());};
const results={issue:40,stage:'D3d',measureId:MEASURE_ID,quick,horizon:HORIZON,policy:POLICY,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,worldsWithEpisodes:ok.filter(m=>m.episodes).length,episodes:pick(m=>m.episodes),resolved:pick(m=>m.resolved),abandoned:pick(m=>m.abandoned),activeAtHorizon:pick(m=>m.activeAtHorizon),
  withResponse:pick(m=>m.withResponse),endedWithoutResponse:pick(m=>m.endedWithoutResponse),changes:pick(m=>m.changes),
  transitions:pick(m=>m.transitions),transitionsPerActiveCentury:distribution(ok.map(m=>m.transitionsPerActiveCentury).filter(x=>x!==null)),firstStart:distribution(ok.map(m=>m.firstStart).filter(x=>x!==null)),
  durationMedian:distribution(ok.map(m=>m.durations.median).filter(x=>x!==undefined&&x!==null)),longestActive:pick(m=>m.longestActive),
  firstResponseMax:distribution(ok.map(m=>m.firstResponse.max).filter(x=>x!==undefined&&x!==null)),queueDelayMax:distribution(ok.map(m=>m.queueDelay.max).filter(x=>x!==undefined&&x!==null)),
  burdenCyclesMax:distribution(ok.map(m=>m.burdenCycles.max).filter(x=>x!==undefined&&x!==null)),
  ends:sum(m=>m.ends),responses:sum(m=>m.responses),failures:sum(m=>m.failures),reassessed:sum(m=>m.reassessed),
  records:sum(m=>m.records),originKinds:sum(m=>m.originKinds),splits:sum(m=>m.splits),rejoinAfterEndMedian:distribution(ok.map(m=>m.rejoinAfterEnd.median).filter(x=>x!==undefined&&x!==null)),
  lapses:sum(m=>m.lapses),splitsInShortage:sum(m=>({n:m.splitsInShortage})).n??0,events:sum(m=>m.events),
  worldsWith:{failure:ok.filter(m=>Object.keys(m.failures).length).length,response:ok.filter(m=>m.withResponse).length,abandoned:ok.filter(m=>m.abandoned).length,change:ok.filter(m=>m.changes).length},
  quietBeforeRecurrenceMedian:distribution(ok.map(m=>m.quietBeforeRecurrence.median).filter(x=>x!==undefined&&x!==null)),activeShare:pick(m=>m.activeShare),storeBytes:pick(m=>m.storeBytes),
  sameWorldWithoutEpisodes:worlds.filter(w=>'sameWorldWithoutEpisodes' in w).map(w=>({id:w.id,same:w.sameWorldWithoutEpisodes})),
  roundTrips:worlds.filter(w=>w.roundTrips).flatMap(w=>w.roundTrips.map(r=>({id:w.id,...r}))),biomesWithoutRoundTrip:[...needsRoundTrip]},
 worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results,(k,v)=>k==='loadMs'||k==='saveMs'?undefined:v);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d3d',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
