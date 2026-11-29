/**
 * Issue #40 D3e stage 3A: comparison trial of the experience weights on the event candidates (D3e design §10–§11).
 *
 *   npm run build && node scripts/audit-issue40-d3e3a.mjs   →  artifacts/history40-d3e3a/report.json
 *   Env: HISTORY40_D3E3A_QUICK=1 (2 worlds to year 1500).
 *
 * The 70 worlds of D3a–D3e, each run twice to year 5000 with every branch left to the people: without weights
 * (all-d3e: the world of stages 1 and 2) and with A (all-d3e + weights-d3e-a). Per world, on the A run:
 *  - the typed history is checked, the episodes of 2500 are read again in 5000, the four systems are re-checked, and
 *    the phases and links of 5000 are checked (stage 2);
 *  - every weighted draw is derived again from the finished world (the experiences through the year before) and must
 *    report the same experiences: a draw never reads its own year, and nothing of the weights is stored;
 *  - the chronicle is the one without weights up to the year of the first applied weight;
 *  - in the first world of each biome, a save at a branch and in an ordinary year, restored and continued 500 years.
 * Measures (the stage-3 Human review): the opportunities (draws with an experience in force) and the weights applied;
 * the exclusions (not eligible, weight 0, void under a standing institution); the share of each mapped candidate with
 * and without its weight; the years at or near the bounds; the long-term effect on population, shortage, cohesion,
 * institutions, events and episodes (A against none, world by world); the time spent deriving the weights.
 * Exits 1 when a check fails.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {lastObservedYear} from '../dist/story/engine.js';
import {links} from '../dist/story/regional-economy.js';
import {populationTotalsBetween} from '../dist/story/observations.js';
import {checkEpisodeHistory,episodesAt,EPISODE_KINDS} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {phasesAt,linksAt} from '../dist/story/episode-phases-d3e-review.js';
import {experiencesThrough,weightCandidates,EXPERIENCE_MAP_D3E_A,EXPERIENCE_WEIGHTS_D3E_A} from '../dist/story/experience-weights-d3e-review.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {recheckFoodEpisodes} from './lib/history40-food.mjs';
import {recheckTradeEpisodes} from './lib/history40-trade.mjs';
import {recheckRecoveryEpisodes} from './lib/history40-recovery.mjs';
import {recheckSocietyEpisodes} from './lib/history40-society.mjs';
import {checkObservation} from './lib/history40-observation.mjs';

const out='artifacts/history40-d3e3a',quick=process.env.HISTORY40_D3E3A_QUICK==='1';
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,OBSERVE=quick?500:2500,SAVE_AFTER=quick?500:2500,SAVE_CONTINUE=quick?700:3000;
const A='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a',NONE='hardship-linked+decisions-d2b+episodes-all-d3e';
const MAPPED=Object.keys(EXPERIENCE_MAP_D3E_A),C=EXPERIENCE_WEIGHTS_D3E_A;
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));

async function run(c,policy,each=()=>{}){
 const captures=[],draws=[],o={economy:cap=>captures.push(cap),draw:r=>draws.push(r)};let world=await createReviewWorld(c.seed,policy);
 while(world.terrain.review.state.year<HORIZON||world.terrain.review.state.pending){
  const s0=world.terrain.review.state;
  if(s0.pending){world=await chooseReviewWorld(world,'random',{economy:o.economy});if(!world.terrain.review.state.pending&&world.terrain.review.state.year%500===0)each(world.terrain.review.state);continue;}
  const to=Math.min(HORIZON,(Math.floor(s0.year/500)+1)*500);
  world=await advanceReviewWorld(world,to-s0.year,'stop',o);
  if(!world.terrain.review.state.pending)each(world.terrain.review.state);
 }
 return {world,captures,draws};
}

/** The long-term figures compared between the two runs. */
function longTerm(s,captures){
 const pop=populationTotalsBetween(s.observation,1,HORIZON).map(x=>x.population),m=s.observation.metrics.values.slice(1,HORIZON+1);
 const mean=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2):null;
 const events={};for(const r of s.history)if(r.kind)events[r.kind]=(events[r.kind]??0)+1;
 const episodes={};for(const e of episodesAt(s,HORIZON))episodes[e.kind]=(episodes[e.kind]??0)+1;
 return {populationFinal:s.population,populationMean:mean(pop),foodMean:mean(m.map(v=>v[0])),cohesionMean:mean(m.map(v=>v[1])),
  shortageDistrictYears:captures.reduce((a,c)=>a+c.economy.districts.filter(d=>d.shortageYears>0).length,0),
  legaciesAtEnd:Object.keys(s.memory?.legacies??{}).sort(),legacyEstablished:(s.memory?.log??[]).filter(l=>l.action==='established').length,
  events,episodes,transitions:s.episodes.transitions.length,historyRecords:s.history.length};
}

function weightMeasures(s,draws){
 const weighted=draws.filter(r=>r.weights?.length),per={};
 for(const k of MAPPED)per[k]={opportunities:0,applied:0,status:{},shareWithout:[],shareWith:[],factor:[],selected:0,selectedWhenApplied:0};
 for(const r of weighted)for(const w of r.weights){const p=per[w.kind];p.opportunities++;p.status[w.status]=(p.status[w.status]??0)+1;
  if(w.status==='applied'){p.applied++;p.shareWithout.push(w.shareWithout);p.shareWith.push(w.shareWith);p.factor.push(w.factor);if(r.selected===w.kind)p.selectedWhenApplied++;}}
 for(const r of draws)if(MAPPED.includes(r.selected))per[r.selected].selected++;
 // the years at or near the bounds: the factor of every year from the experiences (before eligibility and the
 // institution), and the longest run of applied draws at a bound
 const ex=experiencesThrough(s,HORIZON),bounds={};
 for(const k of MAPPED){let atBound=0,near=0,run=0,longest=0;
  for(let y=1;y<=HORIZON;y++){const f=weightCandidates(ex.filter(e=>e.year<y),y,new Set(),[{kind:k,weight:1}],()=>true).factors[0];
   if(f===C.max||f===C.min){atBound++;run++;longest=Math.max(longest,run);}else run=0;if(f>=1.9||f<=.55)near++;}
  let drawRun=0,drawLongest=0;for(const r of weighted){const w=r.weights.find(w=>w.kind===k&&w.status==='applied');if(w&&(w.factor===C.max||w.factor===C.min)){drawRun++;drawLongest=Math.max(drawLongest,drawRun);}else if(w)drawRun=0;}
  bounds[k]={yearsAtBound:atBound,yearsNearBound:near,longestRunYears:longest,longestRunAppliedDraws:drawLongest};}
 const msAll=weighted.map(r=>r.weightMs);
 return {drawsWithExperience:weighted.length,draws:draws.filter(r=>r.drawn).length,experiences:ex.length,experienceTypes:ex.reduce((o,e)=>({...o,[e.type]:(o[e.type]??0)+1}),{}),
  perCandidate:Object.fromEntries(Object.entries(per).map(([k,p])=>[k,{opportunities:p.opportunities,applied:p.applied,status:p.status,selected:p.selected,selectedWhenApplied:p.selectedWhenApplied,
   shareWithout:distribution(p.shareWithout),shareWith:distribution(p.shareWith),factor:distribution(p.factor)}])),
  bounds,ms:{total:+msAll.reduce((a,b)=>a+b,0).toFixed(1),perCall:distribution(msAll.map(x=>+x.toFixed(3)))}};
}

async function saveAndContinue(c,world,mode){
 const s=world.terrain.review.state;check(s.episodes.committedThrough===(s.pending?s.year-1:s.year),`${c.id}: the committed year is wrong`);
 const json=JSON.stringify(await prepareReviewSave(world)),restored=await restoreReviewSave(JSON.parse(json));
 check(JSON.stringify(restored.terrain.review.state)===JSON.stringify(s),`${c.id} ${mode}: the restored world differs`);
 const to=s.year+SAVE_CONTINUE-SAVE_AFTER,go=async w=>{const d=[];if(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
  const y=(await advanceReviewWorld(w,to-w.terrain.review.state.year,'automatic',{draw:r=>d.push(r.weights??null)})).terrain.review.state;return JSON.stringify({y,d});};
 check(await go(world)===await go(restored),`${c.id} ${mode}: continuing from the restored world differs (world or weights)`);
 return {status:'ok',mode,year:s.year,pending:!!s.pending,saveBytes:json.length};
}
async function saves(c){
 const out=[];let world=await advanceReviewWorld(await createReviewWorld(c.seed,A),SAVE_AFTER,'automatic');
 if(!world.terrain.review.state.pending)out.push(await saveAndContinue(c,world,'ordinary'));
 world=await advanceReviewWorld(world,HORIZON-world.terrain.review.state.year,'stop');
 out.push(world.terrain.review.state.pending?await saveAndContinue(c,world,'branch'):{status:'none',mode:'branch'});
 return out;
}

const worlds=[];
for(const c of cases){
 const row={id:c.id,biome:c.biome,seed:c.seed},t=performance.now();
 try{
  let observed=null;
  const a=await run(c,A,s=>{if(s.year%1000===0)checkEpisodeHistory(s);if(s.year===OBSERVE)observed=JSON.stringify(episodesAt(s,OBSERVE));});
  const n=await run(c,NONE),s=a.world.terrain.review.state,sn=n.world.terrain.review.state;
  check(lastObservedYear(s)===HORIZON&&!s.pending&&s.episodes.committedThrough===HORIZON,`${c.id}: not committed to ${HORIZON}`);
  check(observed!==null&&JSON.stringify(episodesAt(s,OBSERVE))===observed,`${c.id}: the episodes of ${OBSERVE} changed later`);
  const rechecks={food:recheckFoodEpisodes(s,a.captures),trade:recheckTradeEpisodes(s,a.captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,a.captures)};
  for(const [k,ps] of Object.entries(rechecks))for(const p of ps)check(false,`${c.id} ${k} ${p}`);
  for(const p of checkObservation(s,HORIZON,phasesAt(s,HORIZON),linksAt(s,HORIZON),a.captures))check(false,`${c.id} observation ${p}`);
  // every weighted draw again from the finished world
  for(const r of a.draws.filter(r=>r.weights?.length)){const ex=experiencesThrough(s,r.year-1);
   check(ex.every(e=>e.year<r.year),`${c.id}@${r.year}: an experience of the draw's own year`);
   const again=weightCandidates(ex,r.year,new Set(),[],()=>true).report;
   for(const w of r.weights)check(again.some(x=>x.kind===w.kind&&x.experiences===w.experiences&&x.strength===w.strength),`${c.id}@${r.year} ${w.kind}: the weight differs when read again`);}
  const first=a.draws.find(r=>r.weights?.some(w=>w.status==='applied'))?.year??null;
  if(first!==null){const before=x=>JSON.stringify(x.history.filter(r=>r.year<first));check(before(s)===before(sn),`${c.id}: the chronicle differs before the first applied weight (${first})`);}
  else check(JSON.stringify(s.history)===JSON.stringify(sn.history),`${c.id}: no weight applied, yet the chronicle differs`);
  row.firstApplied=first;
  row.weights=weightMeasures(s,a.draws);
  row.a=longTerm(s,a.captures);row.none=longTerm(sn,n.captures);
  if(c.rank===0)try{row.saves=await saves(c);}catch(e){check(false,`${c.id} save: ${e.message}`);row.saves=[{status:'failed',error:String(e.message)}];}
  row.status='ok';
 }catch(e){check(false,`${c.id}: ${e.message}`);row.status='failed';row.error=String(e.message);}
 worlds.push(row);console.log(c.id,'seed',c.seed,ms(t)+'ms','first applied',row.firstApplied,'dike applied',row.weights?.perCandidate.dike.applied,'of',row.weights?.perCandidate.dike.opportunities,'granary',JSON.stringify(row.weights?.perCandidate.first_granary.status??{}));
}

const ok=worlds.filter(w=>w.status==='ok'),pick=f=>distribution(ok.map(f).filter(x=>x!==null&&x!==undefined));
const sum=f=>{const o={};for(const w of ok)for(const [k,v] of Object.entries(f(w)))o[k]=(o[k]??0)+v;return Object.fromEntries(Object.entries(o).sort());};
const diff=(f)=>pick(w=>{const x=f(w.a),y=f(w.none);return x===null||y===null?null:+(x-y).toFixed(3);});
const rel=(f)=>pick(w=>{const x=f(w.a),y=f(w.none);return !y?null:+((x-y)/y).toFixed(4);});
const eventDiff={};for(const w of ok){const ks=new Set([...Object.keys(w.a.events),...Object.keys(w.none.events)]);for(const k of ks){const d=(w.a.events[k]??0)-(w.none.events[k]??0);(eventDiff[k]??=[]).push(d);}}
const results={issue:40,stage:'D3e-3A',measureId:MEASURE_ID,quick,horizon:HORIZON,policy:A,baseline:NONE,constants:C,mapping:EXPERIENCE_MAP_D3E_A,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,worldsWithAppliedWeight:ok.filter(w=>w.firstApplied!==null).length,firstApplied:pick(w=>w.firstApplied),
  perCandidate:Object.fromEntries(MAPPED.map(k=>[k,{opportunities:sum(w=>({n:w.weights.perCandidate[k].opportunities})).n??0,applied:sum(w=>({n:w.weights.perCandidate[k].applied})).n??0,
   status:sum(w=>w.weights.perCandidate[k].status),selectedA:sum(w=>({n:w.weights.perCandidate[k].selected})).n??0,selectedNone:sum(w=>({n:w.none.events[k]??0})).n??0,eventsA:sum(w=>({n:w.a.events[k]??0})).n??0,
   selectedWhenApplied:sum(w=>({n:w.weights.perCandidate[k].selectedWhenApplied})).n??0,
   shareWithoutMedian:pick(w=>w.weights.perCandidate[k].shareWithout.median),shareWithMedian:pick(w=>w.weights.perCandidate[k].shareWith.median),shareWithMax:pick(w=>w.weights.perCandidate[k].shareWith.max),
   factorMax:pick(w=>w.weights.perCandidate[k].factor.max),factorMin:pick(w=>w.weights.perCandidate[k].factor.min),
   yearsAtBound:pick(w=>w.weights.bounds[k].yearsAtBound),yearsNearBound:pick(w=>w.weights.bounds[k].yearsNearBound),longestRunYears:pick(w=>w.weights.bounds[k].longestRunYears),longestRunAppliedDraws:pick(w=>w.weights.bounds[k].longestRunAppliedDraws)}])),
  experiences:pick(w=>w.weights.experiences),experienceTypes:sum(w=>w.weights.experienceTypes),drawsWithExperienceShare:pick(w=>w.weights.draws?+(w.weights.drawsWithExperience/w.weights.draws).toFixed(3):null),
  longTerm:{populationFinalRel:rel(x=>x.populationFinal),populationMeanRel:rel(x=>x.populationMean),foodMeanDiff:diff(x=>x.foodMean),cohesionMeanDiff:diff(x=>x.cohesionMean),
   shortageDistrictYearsRel:rel(x=>x.shortageDistrictYears),legacyEstablishedDiff:diff(x=>x.legacyEstablished),transitionsRel:rel(x=>x.transitions),
   episodesDiff:Object.fromEntries(EPISODE_KINDS.map(k=>[k,diff(x=>x.episodes[k]??0)])),
   legaciesAtEndChanged:ok.filter(w=>JSON.stringify(w.a.legaciesAtEnd)!==JSON.stringify(w.none.legaciesAtEnd)).length,
   eventKindsChanged:Object.fromEntries(Object.entries(eventDiff).map(([k,v])=>[k,distribution(v)]).filter(([,d])=>d.min!==0||d.max!==0))},
  msTotal:pick(w=>w.weights.ms.total),msPerCallMax:pick(w=>w.weights.ms.perCall.max),
  saves:worlds.filter(w=>w.saves).flatMap(w=>w.saves.map(r=>({id:w.id,...r})))},
 worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results,(k,v)=>k==='ms'||k==='msTotal'||k==='msPerCallMax'?undefined:v);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d3e3a',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
