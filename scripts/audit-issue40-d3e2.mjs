/**
 * Issue #40 D3e stage 2: trial of the read-only observation structure (phases and links), D3e design §4–§5.
 *
 *   npm run build && node scripts/audit-issue40-d3e2.mjs   →  artifacts/history40-d3e2/report.json
 *   Env: HISTORY40_D3E2_QUICK=1 (2 worlds to year 1500; no comparison with stage 1).
 *        HISTORY40_D3E2_STAGE1=<file> (default artifacts/history40-d3e/report.json): the stage-1 trial to compare with.
 *
 * The 70 worlds of D3a–D3e under the four systems together (all-d3e), as in stage 1. Per world:
 *  - every 500 years, the phases and links of that year are derived and checked by scripts/lib/history40-observation.mjs
 *    (written apart from the derivation; with the economy captured each year); at the end each of those years is
 *    derived again from the finished world and must be the same (past observation shows nothing of the future);
 *  - the derivation writes nothing: the civilization is the same before and after it, and in the first world of each
 *    biome the save is the same too; each system's figures equal those of stage 1, world by world;
 *  - measures: the phases and spans of each system, the food years unrecovered that were in shortage by the captured
 *    supply, the recovery spans awaiting repair (the reproducible measure of the repair wait), the links of each kind,
 *    the contemporaneous links found and held, and the later restorations counted three ways (this definition, D3c's
 *    and stage 1's) to reconcile them.
 * Exits 1 when a check fails.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {checkEpisodeHistory,episodesAt,EPISODE_KINDS} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave} from '../dist/story/review-save-d2b.js';
import {phasesAt,linksAt} from '../dist/story/episode-phases-d3e-review.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {checkObservation} from './lib/history40-observation.mjs';

const out='artifacts/history40-d3e2',quick=process.env.HISTORY40_D3E2_QUICK==='1',stage1File=process.env.HISTORY40_D3E2_STAGE1??'artifacts/history40-d3e/report.json';
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,EVERY=500;
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e';
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));
let stage1=null;
if(!quick){try{const r=JSON.parse(await readFile(stage1File,'utf8'));stage1={sha:r.resultsSha256,commit:r.runtime.commit,worlds:new Map(r.results.worlds.map(w=>[w.id,w.d3e]))};}catch(e){check(false,`stage 1: ${e.message}`);}}

const derive=(s,y)=>JSON.stringify({phases:phasesAt(s,y),links:linksAt(s,y)});

async function run(c){
 const captures=[],seen=new Map();let world=await createReviewWorld(c.seed,POLICY);
 const each=s=>{if(s.year%EVERY!==0||seen.has(s.year))return;const before=JSON.stringify(s),d=derive(s,s.year);
  check(JSON.stringify(s)===before,`${c.id}@${s.year}: the derivation wrote into the civilization`);
  const {phases,links}=JSON.parse(d);for(const p of checkObservation(s,s.year,phases,links,captures))check(false,`${c.id}@${s.year} ${p}`);
  seen.set(s.year,sha(d));};
 while(world.terrain.review.state.year<HORIZON||world.terrain.review.state.pending){
  const s0=world.terrain.review.state;
  if(s0.pending){world=await chooseReviewWorld(world,'random',{economy:cap=>captures.push(cap)});if(!world.terrain.review.state.pending)each(world.terrain.review.state);continue;}
  const to=Math.min(HORIZON,(Math.floor(s0.year/EVERY)+1)*EVERY);
  world=await advanceReviewWorld(world,to-s0.year,'stop',{economy:cap=>captures.push(cap)});
  if(!world.terrain.review.state.pending)each(world.terrain.review.state);
 }
 return {world,captures,seen};
}

const COMMON=['episodes','resolved','abandoned','activeAtHorizon','transitions','firstStart','longestActive','activeShare'];
function common(s,k){
 const episodes=episodesAt(s,HORIZON).filter(e=>e.kind===k),ended=episodes.filter(e=>e.endedYear!==null);
 const activeYears=episodes.reduce((a,e)=>a+((e.endedYear??HORIZON)-e.startedYear),0);
 return {episodes:episodes.length,resolved:episodes.filter(e=>e.status==='resolved').length,abandoned:episodes.filter(e=>e.status==='abandoned').length,
  activeAtHorizon:episodes.length-ended.length,transitions:s.episodes.transitions.filter(t=>t.episodeKind===k).length,firstStart:episodes[0]?.startedYear??null,
  longestActive:Math.max(0,...episodes.map(e=>(e.endedYear??HORIZON)-e.startedYear)),activeShare:+(activeYears/HORIZON).toFixed(3)};
}

function measures(s,captures){
 const phases=phasesAt(s,HORIZON),links=linksAt(s,HORIZON),tById=new Map(s.episodes.transitions.map(t=>[t.id,t]));
 const supply=new Map(captures.map(c=>[c.year,c.economy.districts]));
 const perKind={};
 for(const k of EPISODE_KINDS){
  const ps=phases.filter(p=>p.kind===k),years={},spanLen={};
  for(const p of ps)for(const sp of p.spans){const n=(sp.to??HORIZON)-sp.from;years[sp.label]=(years[sp.label]??0)+n;(spanLen[sp.label]??=[]).push(n);}
  perKind[k]={phases:ps.length,phaseYears:distribution(ps.map(p=>(p.to??HORIZON)-p.from)),oscillationsPerPhase:distribution(ps.map(p=>p.oscillations)),
   yearsByLabel:years,spanByLabel:Object.fromEntries(Object.entries(spanLen).map(([l,v])=>[l,distribution(v)]))};
 }
 // food: of the years labelled unrecovered, those with a district concerned under 0.90 by the captured supply
 let unrecovered=0,unrecoveredShort=0;
 for(const p of phases.filter(p=>p.kind==='food'))for(const sp of p.spans){if(sp.label!=='unrecovered')continue;const ds=tById.get(sp.transition).state.districts;
  for(let y=sp.from;y<(sp.to??HORIZON+1)&&y<=HORIZON;y++){unrecovered++;if(ds.some(i=>(supply.get(y)?.[i]?.coverage??1)<.9))unrecoveredShort++;}}
 // recovery: the spans awaiting repair (the repair wait), per episode the years in them
 const waits=phases.filter(p=>p.kind==='recovery').flatMap(p=>p.spans.filter(sp=>sp.label==='awaiting-repair').map(sp=>({e:p.episodeId,n:(sp.to??HORIZON)-sp.from})));
 const perEpisode=new Map();for(const w of waits)perEpisode.set(w.e,(perEpisode.get(w.e)??0)+w.n);
 const byId=new Map(s.history.map(r=>[r.id,r]));
 const linkKind=l=>l.kind==='later'?'later:'+(/が別の寄り合いを持つ$/.test(byId.get(l.records[0])?.title??'')?'rejoin':'restore'):l.kind==='contemporaneous'?'contemporaneous:'+(l.episodes.length>1?'with-food-episode':'shortage-only'):l.kind;
 const linkKinds={};for(const l of links)linkKinds[linkKind(l)]=(linkKinds[linkKind(l)]??0)+1;
 // contemporaneous: splits cited by society episodes, linked or held (no shortage record of the district up to then)
 const splits=new Set();for(const e of episodesAt(s,HORIZON).filter(e=>e.kind==='society'))for(const t of e.transitions)for(const x of t.evidence){const r=byId.get(x.id);if(r&&r.year===t.year&&/が別の寄り合いを持つ$/.test(r.title))splits.add(r.id);}
 const linkedSplits=new Set(links.filter(l=>l.kind==='contemporaneous').map(l=>l.records[0]));
 // later restorations three ways: this definition (the next record of the ruined object restores it); D3c (the first
 // restoring record of the object after the end); stage 1 (every restoring record after an end that left it in ruin)
 const objectRecords=new Map();for(const r of s.history)if(r.buildingId&&/^(building|housing)-(damaged|repaired|abandoned|ruined|reused)$/.test(r.kind??'')){const k=r.kind.split('-')[0]+':'+r.buildingId;(objectRecords.get(k)??objectRecords.set(k,[]).get(k)).push(r);}
 const ended=episodesAt(s,HORIZON).filter(e=>e.kind==='recovery'&&e.status==='abandoned');
 let d3c=0,d3cNever=0;for(const e of ended)for(const [k,o] of Object.entries(e.transitions.at(-1).state.objects)){if(o.status!=='ruined')continue;
  if((objectRecords.get(k)??[]).find(r=>r.year>e.endedYear&&/-(reused|repaired)$/.test(r.kind)))d3c++;else d3cNever++;}
 let stage1Way=0;for(const r of s.history)if(/^(building-reused|housing-repaired)$/.test(r.kind??'')){const key=r.kind.split('-')[0]+':'+r.buildingId;
  if(ended.find(e=>e.endedYear<r.year&&e.transitions.at(-1).state.objects?.[key]?.status==='ruined'))stage1Way++;}
 const restore=links.filter(l=>linkKind(l)==='later:restore').length;
 return {perKind,phases:phases.length,links:links.length,linkKinds,
  food:{unrecoveredYears:unrecovered,inShortageShare:unrecovered?+(unrecoveredShort/unrecovered).toFixed(3):null},
  recovery:{awaitingSpans:waits.length,awaitingSpan:distribution(waits.map(w=>w.n)),awaitingPerEpisode:distribution([...perEpisode.values()]),episodesWithAwaiting:perEpisode.size},
  contemporaneous:{splits:splits.size,linked:[...splits].filter(id=>linkedSplits.has(id)).length,held:[...splits].filter(id=>!linkedSplits.has(id)).length},
  laterRestorations:{thisDefinition:restore,d3cDefinition:d3c,d3cNever,stage1Definition:stage1Way}};
}

const worlds=[];
for(const c of cases){
 const row={id:c.id,biome:c.biome,seed:c.seed},t=performance.now();
 try{
  const {world,captures,seen}=await run(c),s=world.terrain.review.state;
  checkEpisodeHistory(s);
  check(captures.length===HORIZON,`${c.id}: economy not captured once per year`);
  check(seen.size===HORIZON/EVERY,`${c.id}: ${seen.size} observation years`);
  for(const [y,h] of seen)check(sha(derive(s,y))===h,`${c.id}: the observation of ${y} changed later`);
  const before=JSON.stringify(s);
  const fin=JSON.parse(derive(s,HORIZON));for(const p of checkObservation(s,HORIZON,fin.phases,fin.links,captures))check(false,`${c.id} ${p}`);
  row.d3e2={status:'ok',...measures(s,captures)};
  check(JSON.stringify(s)===before,`${c.id}: measuring wrote into the civilization`);
  if(stage1){const b=stage1.worlds.get(c.id);row.sameAsStage1=check(!!b&&EPISODE_KINDS.every(k=>COMMON.every(f=>JSON.stringify(common(s,k)[f])===JSON.stringify(b.perKind[k][f]))),`${c.id}: differs from stage 1`);}
  if(c.rank===0){const a=JSON.stringify(await prepareReviewSave(world));derive(s,HORIZON);row.sameSave=check(JSON.stringify(await prepareReviewSave(world))===a,`${c.id}: the derivation changed the save`);}
 }catch(e){check(false,`${c.id}: ${e.message}`);row.d3e2={status:'failed',error:String(e.message)};}
 worlds.push(row);console.log(c.id,'seed',c.seed,ms(t)+'ms','phases',row.d3e2.phases??'-','links',row.d3e2.links??'-',JSON.stringify(row.d3e2.laterRestorations??{}));
}

const ok=worlds.filter(w=>w.d3e2.status==='ok').map(w=>w.d3e2),pick=f=>distribution(ok.map(f).filter(x=>x!==null&&x!==undefined));
const sum=f=>{const o={};for(const m of ok)for(const [k,v] of Object.entries(f(m)))o[k]=(o[k]??0)+v;return Object.fromEntries(Object.entries(o).sort());};
const results={issue:40,stage:'D3e-2',measureId:MEASURE_ID,quick,horizon:HORIZON,policy:POLICY,every:EVERY,stage1:stage1?{resultsSha256:stage1.sha,commit:stage1.commit}:null,
 cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,
  perKind:Object.fromEntries(EPISODE_KINDS.map(k=>[k,{phases:pick(m=>m.perKind[k].phases),phaseYearsMedian:pick(m=>m.perKind[k].phaseYears.median),phaseYearsMax:pick(m=>m.perKind[k].phaseYears.max),
   oscillationsPerPhaseMax:pick(m=>m.perKind[k].oscillationsPerPhase.max),yearsByLabel:sum(m=>m.perKind[k].yearsByLabel)}])),
  foodUnrecoveredYears:sum(m=>({n:m.food.unrecoveredYears})).n,foodInShortageShare:pick(m=>m.food.inShortageShare),
  recoveryAwaitingSpans:sum(m=>({n:m.recovery.awaitingSpans})).n,recoveryAwaitingSpanMedian:pick(m=>m.recovery.awaitingSpan.median),recoveryAwaitingSpanMax:pick(m=>m.recovery.awaitingSpan.max),
  recoveryAwaitingPerEpisodeMax:pick(m=>m.recovery.awaitingPerEpisode.max),recoveryEpisodesWithAwaiting:sum(m=>({n:m.recovery.episodesWithAwaiting})).n,
  linkKinds:sum(m=>m.linkKinds),contemporaneous:sum(m=>m.contemporaneous),laterRestorations:sum(m=>m.laterRestorations),
  sameAsStage1:stage1?worlds.filter(w=>w.sameAsStage1).length:null,sameSave:worlds.filter(w=>'sameSave' in w).map(w=>({id:w.id,same:w.sameSave}))},
 worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d3e2',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
