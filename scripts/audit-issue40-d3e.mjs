/**
 * Issue #40 D3e (first step): integrated trial of the four systems on the episode frame (review-only), D0 §12 D3e.
 *
 *   npm run build && node scripts/audit-issue40-d3e.mjs   →  artifacts/history40-d3e/report.json
 *   Env: HISTORY40_D3E_QUICK=1 (2 worlds with early splits, to year 1500; no comparison with the stage reports).
 *        HISTORY40_D3E_BASELINES=<dir> (default artifacts): <dir>/history40-d3{a,b,c,d}/report.json, the single-system
 *        trials to compare with.
 *
 * The 70 tuning worlds of D3a–D3d (the same seeds) to year 5000 under hardship-linked + decisions-d2b + all four
 * systems (all-d3e: the D3a–D3d definitions unchanged), branch by branch, every branch left to the people. Nothing of
 * the rules, the world or the RNG changes. Per world:
 *  - the whole typed history is checked every 1000 years and at the end, and the episodes of 2500 are read again in 5000;
 *  - each system is re-checked by its own independent re-check (food, trade, recovery, society);
 *  - each system's figures (episodes, endings, transitions, first start, longest, active share) equal those of its
 *    single-system trial (the stage reports), world by world;
 *  - the first world of each biome is also run without episodes (the world must be the same) and with each system alone
 *    (each system's transitions must be the same as in the integrated run, but for their id and seq: the order of the
 *    year across systems);
 *  - saves: in the first world of each biome, at the first branch after 2500 with an episode active, and in the ordinary
 *    year after 2500 with the most systems active; then, until every system has been saved while active, in the first
 *    later world where it is active after 2500. Each save is restored and continued both ways for 500 years.
 * It then measures what D3e is to design (D3a–D3d §8): concurrency, records cited by several systems, transitions of
 * several systems in one year, origins while another system runs, state-flip transitions, the food response phases,
 * the recovery waits, later records linkable to ended episodes, and the record density and store size.
 * Exits 1 when a check fails.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {lastObservedYear} from '../dist/story/engine.js';
import {links} from '../dist/story/regional-economy.js';
import {checkEpisodeHistory,episodesAt,EPISODE_KINDS} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {recheckFoodEpisodes} from './lib/history40-food.mjs';
import {recheckTradeEpisodes} from './lib/history40-trade.mjs';
import {recheckRecoveryEpisodes} from './lib/history40-recovery.mjs';
import {recheckSocietyEpisodes} from './lib/history40-society.mjs';

const out='artifacts/history40-d3e',quick=process.env.HISTORY40_D3E_QUICK==='1',baselines=process.env.HISTORY40_D3E_BASELINES??'artifacts';
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,OBSERVE=quick?500:2500,SAVE_AFTER=quick?500:2500,SAVE_CONTINUE=quick?700:3000;
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e',WITHOUT='hardship-linked+decisions-d2b';
const SINGLE={food:'hardship-linked+decisions-d2b+episodes-food-d3a',trade:'hardship-linked+decisions-d2b+episodes-trade-d3b',
 recovery:'hardship-linked+decisions-d2b+episodes-recovery-d3c',society:'hardship-linked+decisions-d2b+episodes-society-d3d'};
const STAGE={food:'d3a',trade:'d3b',recovery:'d3c',society:'d3d'};
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));

// the single-system trials, world by world
const stage={};
if(!quick)for(const k of EPISODE_KINDS){
 try{const r=JSON.parse(await readFile(`${baselines}/history40-${STAGE[k]}/report.json`,'utf8'));stage[k]={sha:r.resultsSha256,commit:r.runtime.commit,worlds:new Map(r.results.worlds.map(w=>[w.id,w[STAGE[k]]]))};}
 catch(e){check(false,`baseline ${STAGE[k]}: ${e.message}`);}
}

async function run(c,policy,each=()=>{}){
 const captures=[];let world=await createReviewWorld(c.seed,policy);
 while(world.terrain.review.state.year<HORIZON||world.terrain.review.state.pending){
  const s0=world.terrain.review.state;
  if(s0.pending){world=await chooseReviewWorld(world,'random',{economy:cap=>captures.push(cap)});if(!world.terrain.review.state.pending&&world.terrain.review.state.year%500===0)each(world.terrain.review.state);continue;}
  const to=Math.min(HORIZON,(Math.floor(s0.year/500)+1)*500);
  world=await advanceReviewWorld(world,to-s0.year,'stop',{economy:cap=>captures.push(cap)});
  if(!world.terrain.review.state.pending)each(world.terrain.review.state);
 }
 return {world,captures};
}

function recheck(c,s,captures){
 const all={food:recheckFoodEpisodes(s,captures),trade:recheckTradeEpisodes(s,captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,captures)};
 for(const [k,ps] of Object.entries(all))for(const p of ps)check(false,`${c.id} ${k} ${p}`);
}

const ofKind=(s,k)=>episodesAt(s,s.episodes.committedThrough).filter(e=>e.kind===k);
/** The figures every stage report holds, for one system. */
function common(s,k){
 const episodes=ofKind(s,k),ended=episodes.filter(e=>e.endedYear!==null);
 const activeYears=episodes.reduce((a,e)=>a+((e.endedYear??HORIZON)-e.startedYear),0);
 return {episodes:episodes.length,resolved:episodes.filter(e=>e.status==='resolved').length,abandoned:episodes.filter(e=>e.status==='abandoned').length,
  activeAtHorizon:episodes.length-ended.length,transitions:s.episodes.transitions.filter(t=>t.episodeKind===k).length,firstStart:episodes[0]?.startedYear??null,
  longestActive:Math.max(0,...episodes.map(e=>(e.endedYear??HORIZON)-e.startedYear)),activeShare:+(activeYears/HORIZON).toFixed(3),
  durationMedian:distribution(ended.map(e=>e.endedYear-e.startedYear)).median};
}
const COMMON=['episodes','resolved','abandoned','activeAtHorizon','transitions','firstStart','longestActive','activeShare'];
const stripped=(s,k)=>JSON.stringify(s.episodes.transitions.filter(t=>t.episodeKind===k).map(({id,seq,...t})=>t));

const FLIPS={food:['supply-relapsed','supply-recovering'],society:['burden-eased','burden-returned'],trade:['route-reopened','trade-resumed']};
function measures(s){
 const H=s.episodes.committedThrough,ts=s.episodes.transitions,all=episodesAt(s,H),byId=new Map(s.history.map(r=>[r.id,r]));
 const activeIn=(e,y)=>y>=e.startedYear&&y<(e.endedYear??H+1);
 // concurrency: years by the number of systems active, and by pair
 const years=[0,0,0,0,0],pairs={};
 const perYear=[];for(let y=1;y<=H;y++){const ks=[...new Set(all.filter(e=>activeIn(e,y)).map(e=>e.kind))];perYear[y]=ks;years[ks.length]++;
  for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){const p=[ks[i],ks[j]].sort().join('+');pairs[p]=(pairs[p]??0)+1;}}
 // records cited by several systems (any evidence), and of them, cited in the same year by both
 const citers=new Map();for(const t of ts)for(const x of t.evidence)if(x.type==='record'){const m=citers.get(x.id)??citers.set(x.id,new Map()).get(x.id);(m.get(t.episodeKind)??m.set(t.episodeKind,new Set()).get(t.episodeKind)).add(t.year);}
 const shared={},sharedSameYear={},sharedKinds={};
 for(const [id,m] of citers){if(m.size<2)continue;const ks=[...m.keys()].sort(),p=ks.join('+');shared[p]=(shared[p]??0)+1;
  const ys=[...m.values()],same=[...ys[0]].some(y=>ys.slice(1).every(o=>o.has(y)));if(same)sharedSameYear[p]=(sharedSameYear[p]??0)+1;
  const rk=byId.get(id)?.kind??byId.get(id)?.tag??'?';sharedKinds[rk]=(sharedKinds[rk]??0)+1;}
 // transitions of several systems in one year
 const byYear=new Map();for(const t of ts)(byYear.get(t.year)??byYear.set(t.year,[]).get(t.year)).push(t);
 let multiYears=0,multiYearsShared=0;const multiKinds={};
 for(const [,list] of byYear){const ks=[...new Set(list.map(t=>t.episodeKind))].sort();if(ks.length<2)continue;multiYears++;const p=ks.join('+');multiKinds[p]=(multiKinds[p]??0)+1;
  const ids=list.map(t=>new Set(t.evidence.filter(x=>x.type==='record').map(x=>x.id)));
  if(list.some((t,i)=>list.some((o,j)=>j>i&&o.episodeKind!==t.episodeKind&&[...ids[i]].some(id=>ids[j].has(id)))))multiYearsShared++;}
 // origins while another system runs
 const originsDuring={};for(const e of all){const others=[...new Set(all.filter(o=>o.kind!==e.kind&&activeIn(o,e.startedYear)).map(o=>o.kind))];
  for(const o of others){const k=`${e.kind}<-${o}`;originsDuring[k]=(originsDuring[k]??0)+1;}originsDuring[e.kind+':total']=(originsDuring[e.kind+':total']??0)+1;}
 // transitions that only flip a state back and forth
 const flips={},totals={};for(const t of ts){totals[t.episodeKind]=(totals[t.episodeKind]??0)+1;if(FLIPS[t.episodeKind]?.includes(t.reason))flips[t.episodeKind]=(flips[t.episodeKind]??0)+1;}
 // food: the share of active years with a response running, and in the recovering phase
 let foodYears=0,foodResponding=0,foodRecovering=0;
 for(const e of all.filter(e=>e.kind==='food')){const end=e.endedYear??H+1;foodYears+=end-e.startedYear;
  for(let k=0;k<e.transitions.length;k++){const t=e.transitions[k],to=e.transitions[k+1]?.year??end,st=t.state;
   if(st?.response)foodResponding+=to-t.year;if(st?.phase==='recovering')foodRecovering+=to-t.year;}}
 // recovery: the last wait (from the transition before the last to the end), and its share of the episode
 const recoveryWait=[],recoveryWaitShare=[];
 for(const e of all.filter(e=>e.kind==='recovery'&&e.endedYear!==null&&e.transitions.length>=2)){const w=e.endedYear-e.transitions.at(-2).year,d=e.endedYear-e.startedYear;recoveryWait.push(w);if(d>0)recoveryWaitShare.push(+(w/d).toFixed(3));}
 // later records linkable to an ended episode: a ruin restored after left-in-ruin; a rejoining after the society episode ended
 const links_={ruinRestored:0,ruinRestoredLinkable:0,rejoined:0,rejoinedLinkable:0};
 const ended=all.filter(e=>e.endedYear!==null);
 for(const r of s.history){
  if(/^(building-reused|housing-repaired)$/.test(r.kind??'')){
   const key=r.kind.split('-')[0]+':'+r.buildingId,e=ended.find(e=>e.kind==='recovery'&&e.status==='abandoned'&&e.endedYear<r.year&&e.transitions.at(-1).state.objects?.[key]?.status==='ruined');
   if(e){links_.ruinRestored++;if(e.transitions.at(-1).state.objects[key].last)links_.ruinRestoredLinkable++;}}
  if(/が再び共同の寄り合いに加わる$/.test(r.title)&&r.tag==='地域'){
   const split=r.relatedIds?.[0],cited=ts.some(t=>t.episodeKind==='society'&&t.evidence.some(x=>x.id===r.id));
   if(!cited){links_.rejoined++;if(ended.some(e=>e.kind==='society'&&e.endedYear<r.year&&e.transitions.some(t=>t.evidence.some(x=>x.id===split))))links_.rejoinedLinkable++;}}
 }
 const storeByKind={};for(const k of EPISODE_KINDS)storeByKind[k]=JSON.stringify(ts.filter(t=>t.episodeKind===k)).length;
 const activeYears=all.reduce((a,e)=>a+((e.endedYear??H)-e.startedYear),0);
 return {perKind:Object.fromEntries(EPISODE_KINDS.map(k=>[k,common(s,k)])),yearsByActiveSystems:years,pairYears:pairs,shared,sharedSameYear,sharedKinds,
  multiYears,multiYearsShared,multiKinds,originsDuring,flips,totals,
  food:{activeYears:foodYears,respondingShare:foodYears?+(foodResponding/foodYears).toFixed(3):null,recoveringShare:foodYears?+(foodRecovering/foodYears).toFixed(3):null},
  recoveryWait:distribution(recoveryWait),recoveryWaitShare:distribution(recoveryWaitShare),later:links_,
  transitions:ts.length,transitionsPerActiveCentury:activeYears?+(ts.length/activeYears*100).toFixed(2):null,storeBytes:JSON.stringify(s.episodes).length,storeByKind,
  historyRecords:s.history.length};
}

const identity=w=>{const {episodes,...rest}=w.terrain.review.state;return sha(JSON.stringify({state:rest,architecture:w.architecture}));};

async function saveAndContinue(c,world,mode){
 const s=world.terrain.review.state;check(s.episodes.committedThrough===(s.pending?s.year-1:s.year),`${c.id}: the committed year is wrong`);
 check(mode==='branch'?!!s.pending:!s.pending,`${c.id}: the ${mode} save is not in a ${mode} year`);
 let t=performance.now();const json=JSON.stringify(await prepareReviewSave(world));const saveMs=ms(t);
 t=performance.now();const restored=await restoreReviewSave(JSON.parse(json));const loadMs=ms(t);
 check(JSON.stringify(restored.terrain.review.state)===JSON.stringify(s),`${c.id} ${mode}: the restored world differs`);
 const to=s.year+SAVE_CONTINUE-SAVE_AFTER,go=async w=>{if(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');return advanceReviewWorld(w,to-w.terrain.review.state.year,'automatic');};
 const a=(await go(world)).terrain.review.state,b=(await go(restored)).terrain.review.state;
 check(JSON.stringify(a)===JSON.stringify(b),`${c.id} ${mode}: continuing from the restored world differs`);
 return {status:'ok',mode,year:s.year,pending:!!s.pending,active:Object.keys(s.episodes.active).sort(),saveBytes:json.length,saveMs,loadMs};
}
const activeAt=(finished,y)=>[...new Set(episodesAt(finished,HORIZON).filter(e=>y>=e.startedYear&&y<(e.endedYear??HORIZON+1)).map(e=>e.kind))];
/** The ordinary year after SAVE_AFTER with the most systems active (or with `kind` active), the earliest of them. */
function ordinaryYear(finished,kind){
 let best=null;for(let y=SAVE_AFTER+1;y<HORIZON-1;y++){const ks=activeAt(finished,y);if(kind?ks.includes(kind):ks.length&&(!best||ks.length>best.n))best={y,n:ks.length};if(kind&&ks.includes(kind))return y;}
 return kind?null:best?.y??null;
}
async function ordinarySave(c,year){
 const base=await advanceReviewWorld(await createReviewWorld(c.seed,POLICY),SAVE_AFTER,'automatic');
 const world=await advanceReviewWorld(base,year-SAVE_AFTER,'automatic');
 return world.terrain.review.state.pending?{status:'none',mode:'ordinary',year}:saveAndContinue(c,world,'ordinary');
}
async function branchSave(c){
 let world=await advanceReviewWorld(await createReviewWorld(c.seed,POLICY),SAVE_AFTER,'automatic');
 for(;;){
  if(world.terrain.review.state.year<HORIZON)world=await advanceReviewWorld(world,HORIZON-world.terrain.review.state.year,'stop');
  const s=world.terrain.review.state;if(!s.pending)return {status:'none',mode:'branch'};
  if(Object.keys(s.episodes.active).length)return saveAndContinue(c,world,'branch');
  world=await chooseReviewWorld(world,'random');
 }
}

const worlds=[],savedKinds=new Set();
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
  row.d3e={status:'ok',historyChecks:checks,...measures(s)};
  // each system as in its single-system trial
  if(!quick){row.sameAsStages={};for(const k of EPISODE_KINDS){const b=stage[k]?.worlds.get(c.id);if(!b){row.sameAsStages[k]=null;continue;}
   const now=row.d3e.perKind[k],diff=COMMON.filter(f=>JSON.stringify(now[f])!==JSON.stringify(b[f]));
   row.sameAsStages[k]=check(!diff.length,`${c.id} ${k}: differs from ${STAGE[k]} in ${diff.map(f=>`${f} ${now[f]}≠${b[f]}`).join(', ')}`);}}
  if(c.rank===0){
   const without=(await run(c,WITHOUT)).world;
   row.sameWorldWithoutEpisodes=check(identity(world)===identity(without),`${c.id}: episodes changed the world`);
   row.sameTransitionsAlone={};
   for(const k of EPISODE_KINDS){const alone=(await run(c,SINGLE[k])).world.terrain.review.state;
    row.sameTransitionsAlone[k]=check(stripped(alone,k)===stripped(s,k)&&JSON.stringify(alone.episodes.active[k]??null)===JSON.stringify(s.episodes.active[k]??null),`${c.id} ${k}: the transitions differ from the system alone`);}
   row.saves=[];
   try{
    row.saves.push(await branchSave(c));
    const y=ordinaryYear(s);if(y!==null)row.saves.push(await ordinarySave(c,y));
   }catch(e){check(false,`${c.id} save: ${e.message}`);row.saves.push({status:'failed',error:String(e.message)});}
  }else{
   // a system not yet saved while active: save in the first ordinary year it is active
   for(const k of EPISODE_KINDS.filter(k=>!savedKinds.has(k))){const y=ordinaryYear(s,k);if(y===null)continue;
    try{(row.saves??=[]).push(await ordinarySave(c,y));}catch(e){check(false,`${c.id} save: ${e.message}`);(row.saves??=[]).push({status:'failed',error:String(e.message)});}
    break;}
  }
  for(const r of row.saves??[])if(r.status==='ok')for(const k of r.active)savedKinds.add(k);
 }catch(e){check(false,`${c.id}: ${e.message}`);row.d3e={status:'failed',error:String(e.message)};}
 worlds.push(row);console.log(c.id,'seed',c.seed,ms(t)+'ms','episodes',row.d3e.perKind?EPISODE_KINDS.map(k=>row.d3e.perKind[k].episodes).join('/'):'-',row.saves?JSON.stringify(row.saves.map(r=>({mode:r.mode,status:r.status,year:r.year,active:r.active}))):'');
}
for(const k of EPISODE_KINDS)check(savedKinds.has(k),`no save while a ${k} episode is active`);

const ok=worlds.filter(w=>w.d3e.status==='ok').map(w=>w.d3e),pick=f=>distribution(ok.map(f).filter(x=>x!==null&&x!==undefined));
const sum=f=>{const o={};for(const m of ok)for(const [k,v] of Object.entries(f(m)))o[k]=(o[k]??0)+v;return Object.fromEntries(Object.entries(o).sort());};
const results={issue:40,stage:'D3e-integrated',measureId:MEASURE_ID,quick,horizon:HORIZON,policy:POLICY,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 stages:Object.fromEntries(Object.entries(stage).map(([k,v])=>[k,{report:STAGE[k],resultsSha256:v.sha,commit:v.commit}])),
 summary:{worlds:worlds.length,
  perKind:Object.fromEntries(EPISODE_KINDS.map(k=>[k,{episodes:pick(m=>m.perKind[k].episodes),activeShare:pick(m=>m.perKind[k].activeShare),durationMedian:pick(m=>m.perKind[k].durationMedian),
   longestActive:pick(m=>m.perKind[k].longestActive),transitions:pick(m=>m.perKind[k].transitions),storeBytes:pick(m=>m.storeByKind[k])}])),
  yearsByActiveSystems:[0,1,2,3,4].map(n=>pick(m=>+(m.yearsByActiveSystems[n]/HORIZON).toFixed(3))),pairYears:sum(m=>m.pairYears),
  shared:sum(m=>m.shared),sharedSameYear:sum(m=>m.sharedSameYear),sharedKinds:sum(m=>m.sharedKinds),
  multiYears:pick(m=>m.multiYears),multiYearsShared:pick(m=>m.multiYearsShared),multiKinds:sum(m=>m.multiKinds),originsDuring:sum(m=>m.originsDuring),
  flips:sum(m=>m.flips),totals:sum(m=>m.totals),
  foodRespondingShare:pick(m=>m.food.respondingShare),foodRecoveringShare:pick(m=>m.food.recoveringShare),
  recoveryWaitMedian:pick(m=>m.recoveryWait.median),recoveryWaitMax:pick(m=>m.recoveryWait.max),recoveryWaitShareMedian:pick(m=>m.recoveryWaitShare.median),
  later:sum(m=>m.later),transitions:pick(m=>m.transitions),transitionsPerActiveCentury:pick(m=>m.transitionsPerActiveCentury),storeBytes:pick(m=>m.storeBytes),historyRecords:pick(m=>m.historyRecords),
  sameAsStages:quick?null:Object.fromEntries(EPISODE_KINDS.map(k=>[k,worlds.filter(w=>w.sameAsStages?.[k]===true).length])),
  sameWorldWithoutEpisodes:worlds.filter(w=>'sameWorldWithoutEpisodes' in w).map(w=>({id:w.id,same:w.sameWorldWithoutEpisodes})),
  sameTransitionsAlone:worlds.filter(w=>w.sameTransitionsAlone).map(w=>({id:w.id,...w.sameTransitionsAlone})),
  saves:worlds.filter(w=>w.saves).flatMap(w=>w.saves.map(r=>({id:w.id,...r}))),savedKinds:[...savedKinds].sort()},
 worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results,(k,v)=>k==='loadMs'||k==='saveMs'?undefined:v);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d3e',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
