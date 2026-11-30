/**
 * Issue #40 D3e stage 3 (A + B): the combined comparison trial of the experience weights (D3e design §12–§15).
 *
 *   npm run build && node scripts/audit-issue40-d3e3.mjs   →  artifacts/history40-d3e3/report.json
 *   Env: HISTORY40_D3E3_QUICK=1 (2 worlds to year 1500).
 *        HISTORY40_D3E3_SHARD=i/n runs every n-th world from i and writes rows-i.json; HISTORY40_D3E3_MERGE=n merges the
 *        n shards into the report (no world is run).
 *
 * The 70 worlds of D3a–D3e, each run to year 5000 with every branch left to the people, four times from the same seed:
 * no weights (all-d3e), A only, B only, A + B. On each weighted run:
 *  - the typed history is checked, the episodes of 2500 are read again in 5000, the four systems are re-checked, and
 *    the phases and links of 5000 are checked (stage 2);
 *  - every weighted draw (A) and every presented branch (B) is derived again from the finished world (experiences
 *    through the year before); for B the weights are the existing weights times the factors, the people's choice and the
 *    choice without the factors follow from the one recorded draw, and the decision taken is the one drawn;
 *  - the lowest probability of an action is at least the analytic minimum of the mapping (1/9, P1);
 *  - direct effect: a selection the weights changed (the same draw on the same pool, in the same order, without them).
 *    The chronicle is the one without weights before the first direct change; a run with no direct change is the world
 *    without weights (the whole state). What follows a direct change is the divergence of the course, reported apart;
 *  - in the first world of each biome, saves of B and A + B at a branch and in an ordinary year, restored and continued.
 * Exits 1 when a check fails.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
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
import {weightedIndex} from '../dist/story/decision-policy-d2b-review.js';
import {experiencesThrough,choiceExperiencesThrough,weightCandidates,EXPERIENCE_MAP_D3E_A,CHOICE_MAP_D3E_B,EXPERIENCE_WEIGHTS_D3E_A} from '../dist/story/experience-weights-d3e-review.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {recheckFoodEpisodes} from './lib/history40-food.mjs';
import {recheckTradeEpisodes} from './lib/history40-trade.mjs';
import {recheckRecoveryEpisodes} from './lib/history40-recovery.mjs';
import {recheckSocietyEpisodes} from './lib/history40-society.mjs';
import {checkObservation} from './lib/history40-observation.mjs';

const out='artifacts/history40-d3e3',quick=process.env.HISTORY40_D3E3_QUICK==='1';
const [shard,shards]=(process.env.HISTORY40_D3E3_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D3E3_MERGE??0);
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,OBSERVE=quick?500:2500,SAVE_AFTER=quick?500:2500,SAVE_CONTINUE=quick?700:3000;
const P='hardship-linked+decisions-d2b+episodes-all-d3e',RUNS={none:P,a:P+'+weights-d3e-a',b:P+'+weights-d3e-b',ab:P+'+weights-d3e-ab'};
const MAPPED_A=Object.keys(EXPERIENCE_MAP_D3E_A),MAPPED_B=Object.keys(CHOICE_MAP_D3E_B),C=EXPERIENCE_WEIGHTS_D3E_A,MIN_SHARE=1/9;
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));
const of=t=>Object.fromEntries(Object.entries(CHOICE_MAP_D3E_B).filter(([k])=>k.startsWith(t+'/')));

async function run(c,policy,each=()=>{}){
 const captures=[],draws=[],choices=[],o={economy:cap=>captures.push(cap),draw:r=>draws.push(r),choice:r=>choices.push(r)};let world=await createReviewWorld(c.seed,policy);
 while(world.terrain.review.state.year<HORIZON||world.terrain.review.state.pending){
  const s0=world.terrain.review.state;
  if(s0.pending){world=await chooseReviewWorld(world,'random',{economy:o.economy});if(!world.terrain.review.state.pending&&world.terrain.review.state.year%500===0)each(world.terrain.review.state);continue;}
  const to=Math.min(HORIZON,(Math.floor(s0.year/500)+1)*500);
  world=await advanceReviewWorld(world,to-s0.year,'stop',o);
  if(!world.terrain.review.state.pending)each(world.terrain.review.state);
 }
 return {world,captures,draws,choices};
}

/** The long-term figures compared between the runs. */
function longTerm(s,captures){
 const pop=populationTotalsBetween(s.observation,1,HORIZON).map(x=>x.population),m=s.observation.metrics.values.slice(1,HORIZON+1);
 const mean=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2):null;
 const events={};for(const r of s.history)if(r.kind)events[r.kind]=(events[r.kind]??0)+1;
 const episodes={};for(const e of episodesAt(s,HORIZON))episodes[e.kind]=(episodes[e.kind]??0)+1;
 const actions={};for(const d of s.decisions)if(d.actionId){const k=d.templateId+'/'+d.actionId;actions[k]=(actions[k]??0)+1;}
 return {populationFinal:s.population,populationMean:mean(pop),foodMean:mean(m.map(v=>v[0])),cohesionMean:mean(m.map(v=>v[1])),
  shortageDistrictYears:captures.reduce((a,c)=>a+c.economy.districts.filter(d=>d.shortageYears>0).length,0),
  legaciesAtEnd:Object.keys(s.memory?.legacies??{}).sort(),legacyEstablished:(s.memory?.log??[]).filter(l=>l.action==='established').length,
  events,episodes,actions,transitions:s.episodes.transitions.length,historyRecords:s.history.length};
}

/** A: the draws, and the direct changes (the same draw without the weights). */
function aMeasures(draws){
 const weighted=draws.filter(r=>r.weights?.length),per={};
 for(const k of MAPPED_A)per[k]={opportunities:0,applied:0,status:{},shareWithout:[],shareWith:[],factor:[],direct:0};
 for(const r of weighted){for(const w of r.weights){const p=per[w.kind];if(!p)continue;p.opportunities++;p.status[w.status]=(p.status[w.status]??0)+1;
  if(w.status==='applied'){p.applied++;p.shareWithout.push(w.shareWithout);p.shareWith.push(w.shareWith);p.factor.push(w.factor);}}
  if(r.selected!==r.selectedWithout)for(const k of MAPPED_A)if(r.selected===k||r.selectedWithout===k)per[k].direct++;}
 const changed=weighted.filter(r=>r.selected!==r.selectedWithout);
 return {drawsWithExperience:weighted.length,direct:changed.length,firstDirect:changed[0]?.year??null,firstApplied:weighted.find(r=>r.weights.some(w=>w.status==='applied'))?.year??null,
  directPairs:changed.map(r=>r.selectedWithout+'→'+r.selected),
  perCandidate:Object.fromEntries(Object.entries(per).map(([k,p])=>[k,{opportunities:p.opportunities,applied:p.applied,status:p.status,direct:p.direct,
   shareWithout:distribution(p.shareWithout),shareWith:distribution(p.shareWith),factor:distribution(p.factor)}])),
  ms:+weighted.reduce((a,r)=>a+r.weightMs,0).toFixed(1)};
}
/** B: the presented branches, by mapped action. */
function bMeasures(choices,s){
 const per={};for(const k of MAPPED_B)per[k]={opportunities:0,applied:0,status:{},shareWithout:[],shareWith:[],factor:[],direct:0,chosen:0,chosenWithout:0};
 const presented={};let minShare=1;
 for(const r of choices){presented[r.templateId]=(presented[r.templateId]??0)+1;
  const sum=r.weights.reduce((a,b)=>a+b,0),sumBase=r.base.reduce((a,b)=>a+b,0);minShare=Math.min(minShare,Math.min(...r.weights)/sum);
  for(const w of r.report){const p=per[w.kind];p.opportunities++;p.status[w.status]=(p.status[w.status]??0)+1;
   if(w.status==='applied'){const i=r.actionIds.indexOf(w.kind.split('/')[1]);p.applied++;p.shareWithout.push(+(r.base[i]/sumBase).toFixed(5));p.shareWith.push(+(r.weights[i]/sum).toFixed(5));p.factor.push(w.factor);
    if(r.autonomousIndex===i)p.chosen++;if(r.indexWithout===i)p.chosenWithout++;
    if(r.autonomousIndex!==r.indexWithout&&(r.autonomousIndex===i||r.indexWithout===i))p.direct++;}}}
 const changed=choices.filter(r=>r.autonomousIndex!==r.indexWithout);
 const ex=choiceExperiencesThrough(s,HORIZON);
 return {presented,withExperience:choices.filter(r=>r.report.length).length,direct:changed.length,firstDirect:changed[0]?.year??null,
  firstApplied:choices.find(r=>r.report.some(w=>w.status==='applied'))?.year??null,minShare:+minShare.toFixed(4),
  directPairs:changed.map(r=>r.templateId+':'+r.actionIds[r.indexWithout]+'→'+r.actionIds[r.autonomousIndex]),
  experiences:ex.reduce((o,e)=>({...o,[e.type]:(o[e.type]??0)+1}),{}),
  perAction:Object.fromEntries(Object.entries(per).map(([k,p])=>[k,{opportunities:p.opportunities,applied:p.applied,status:p.status,direct:p.direct,chosen:p.chosen,chosenWithout:p.chosenWithout,
   shareWithout:distribution(p.shareWithout),shareWith:distribution(p.shareWith),factor:distribution(p.factor)}])),
  ms:+choices.reduce((a,r)=>a+r.ms,0).toFixed(1)};
}

function checkRun(c,name,r,observed){
 const s=r.world.terrain.review.state;
 check(lastObservedYear(s)===HORIZON&&!s.pending&&s.episodes.committedThrough===HORIZON,`${c.id} ${name}: not committed to ${HORIZON}`);
 check(observed!==null&&JSON.stringify(episodesAt(s,OBSERVE))===observed,`${c.id} ${name}: the episodes of ${OBSERVE} changed later`);
 const rechecks={food:recheckFoodEpisodes(s,r.captures),trade:recheckTradeEpisodes(s,r.captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,r.captures)};
 for(const [k,ps] of Object.entries(rechecks))for(const p of ps)check(false,`${c.id} ${name} ${k} ${p}`);
 for(const p of checkObservation(s,HORIZON,phasesAt(s,HORIZON),linksAt(s,HORIZON),r.captures))check(false,`${c.id} ${name} observation ${p}`);
 for(const d of r.draws.filter(d=>d.weights?.length)){const ex=experiencesThrough(s,d.year-1);
  check(ex.every(e=>e.year<d.year),`${c.id} ${name}@${d.year}: an experience of the draw's own year`);
  const again=weightCandidates(ex,d.year,new Set(),[],()=>true).report;
  for(const w of d.weights)check(again.some(x=>x.kind===w.kind&&x.experiences===w.experiences&&x.strength===w.strength),`${c.id} ${name}@${d.year} ${w.kind}: the weight differs when read again`);
  if(!d.weights.some(w=>w.status==='applied'))check(d.selected===d.selectedWithout,`${c.id} ${name}@${d.year}: no weight applied, yet the selection changed`);}
 for(const b of r.choices){const ex=choiceExperiencesThrough(s,b.year-1);
  check(ex.every(e=>e.year<b.year),`${c.id} ${name}@${b.year}: a choice experience of its own year`);
  const again=weightCandidates(ex,b.year,new Set(),[],()=>true,of(b.templateId)).report;
  for(const w of b.report)check(again.some(x=>x.kind===w.kind&&x.experiences===w.experiences&&x.strength===w.strength),`${c.id} ${name}@${b.year} ${w.kind}: the choice weight differs when read again`);
  check(b.weights.every((w,i)=>w===b.base[i]*b.factors[i]),`${c.id} ${name}@${b.year}: the weights are not the existing weights times the factors`);
  check(b.autonomousIndex===weightedIndex(b.draw,b.weights)&&b.indexWithout===weightedIndex(b.draw,b.base),`${c.id} ${name}@${b.year}: the choice does not follow from the draw`);
  const d=s.decisions.find(d=>d.year===b.year);check(d?.templateId===b.templateId&&d.actionId===b.actionIds[b.autonomousIndex]&&d.chooser==='people',`${c.id} ${name}@${b.year}: the decision taken is not the one drawn`);
  check(Math.min(...b.weights)/b.weights.reduce((x,y)=>x+y,0)>=MIN_SHARE-1e-12,`${c.id} ${name}@${b.year}: an action below the analytic minimum`);
  if(!b.report.some(w=>w.status==='applied'))check(b.autonomousIndex===b.indexWithout,`${c.id} ${name}@${b.year}: no weight applied, yet the choice changed`);}
}

async function saveAndContinue(c,policy,world,mode){
 const s=world.terrain.review.state;check(s.episodes.committedThrough===(s.pending?s.year-1:s.year),`${c.id}: the committed year is wrong`);
 const json=JSON.stringify(await prepareReviewSave(world)),restored=await restoreReviewSave(JSON.parse(json));
 check(JSON.stringify(restored.terrain.review.state)===JSON.stringify(s),`${c.id} ${policy} ${mode}: the restored world differs`);
 const to=s.year+SAVE_CONTINUE-SAVE_AFTER,go=async w=>{const d=[];if(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
  const y=(await advanceReviewWorld(w,to-w.terrain.review.state.year,'automatic',{draw:r=>d.push(r.weights??null),choice:({ms,...r})=>d.push(r)})).terrain.review.state;return JSON.stringify({y,d});};
 check(await go(world)===await go(restored),`${c.id} ${policy} ${mode}: continuing from the restored world differs (world or weights)`);
 return {status:'ok',policy,mode,year:s.year,pending:!!s.pending,saveBytes:json.length};
}
async function saves(c,policy){
 const out=[];let world=await advanceReviewWorld(await createReviewWorld(c.seed,policy),SAVE_AFTER,'automatic');
 if(!world.terrain.review.state.pending)out.push(await saveAndContinue(c,policy,world,'ordinary'));
 world=await advanceReviewWorld(world,HORIZON-world.terrain.review.state.year,'stop');
 out.push(world.terrain.review.state.pending?await saveAndContinue(c,policy,world,'branch'):{status:'none',policy,mode:'branch'});
 return out;
}

async function runWorld(c){
 const row={id:c.id,biome:c.biome,seed:c.seed},t=performance.now();
 try{
  const runs={};
  for(const [name,policy] of Object.entries(RUNS)){let observed=null;
   runs[name]=await run(c,policy,s=>{if(name!=='none'&&s.year%1000===0)checkEpisodeHistory(s);if(s.year===OBSERVE)observed=JSON.stringify(episodesAt(s,OBSERVE));});
   if(name!=='none')checkRun(c,name,runs[name],observed);}
  const sn=runs.none.world.terrain.review.state;
  row.none=longTerm(sn,runs.none.captures);
  for(const name of ['a','b','ab']){const r=runs[name],s=r.world.terrain.review.state;
   const a=name!=='b'?aMeasures(r.draws):null,b=name!=='a'?bMeasures(r.choices,s):null;
   check(name==='b'?r.draws.every(d=>d.weights===undefined):r.choices.length===0||name==='ab',`${c.id} ${name}: weights of the other kind`);
   const firstDirect=Math.min(a?.firstDirect??Infinity,b?.firstDirect??Infinity);
   if(firstDirect<Infinity){const before=x=>JSON.stringify(x.history.filter(h=>h.year<firstDirect));check(before(s)===before(sn),`${c.id} ${name}: the chronicle differs before the first direct change (${firstDirect})`);}
   else check(JSON.stringify({...s,pending:null})===JSON.stringify({...sn,pending:null}),`${c.id} ${name}: no direct change, yet the world differs`);
   row[name]={a,b,firstDirect:firstDirect<Infinity?firstDirect:null,longTerm:longTerm(s,r.captures)};}
  // A alone is the run of stage 3A (the same policy): its course is the one of §12.4
  if(!quick)check(JSON.stringify(row.a.longTerm.events)===JSON.stringify(aRows.get(c.id)?.a?.events??row.a.longTerm.events),`${c.id}: A differs from the stage-3A run`);
  if(c.rank===0)try{row.saves=[...await saves(c,RUNS.b),...await saves(c,RUNS.ab)];}catch(e){check(false,`${c.id} save: ${e.message}`);row.saves=[{status:'failed',error:String(e.message)}];}
  row.status='ok';
 }catch(e){check(false,`${c.id}: ${e.message}`);row.status='failed';row.error=String(e.message);}
 console.log(c.id,'seed',c.seed,ms(t)+'ms','direct A',row.a?.a?.direct,'B',row.b?.b?.direct,'AB',row.ab?.a?.direct,'+',row.ab?.b?.direct,'B applied',MAPPED_B.map(k=>row.b?.b?.perAction[k].applied).join('/'));
 return row;
}

// the stage-3A report, when present, for the A-alone comparison (events of each world)
const aRows=new Map();
try{for(const w of JSON.parse(await readFile('artifacts/history40-d3e3a/report.json','utf8')).results.worlds)aRows.set(w.id,w);}catch{}

let worlds=[];
if(merge){for(let i=0;i<merge;i++){const part=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));worlds.push(...part.worlds);failures.push(...part.failures);}
 const order=new Map(cases.map((c,i)=>[c.id,i]));worlds.sort((x,y)=>order.get(x.id)-order.get(y.id));}
else{for(const [i,c] of cases.entries())if(i%shards===shard)worlds.push(await runWorld(c));
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({worlds,failures}));
  console.log(JSON.stringify({type:'issue40-d3e3-shard',shard,failures:failures.length,worlds:worlds.length}));if(failures.length)process.exitCode=1;process.exit();}}

const ok=worlds.filter(w=>w.status==='ok'),pick=f=>distribution(ok.map(f).filter(x=>x!==null&&x!==undefined));
const sum=f=>{const o={};for(const w of ok)for(const [k,v] of Object.entries(f(w)??{}))o[k]=(o[k]??0)+v;return Object.fromEntries(Object.entries(o).sort());};
const n=f=>ok.reduce((a,w)=>a+(f(w)??0),0);
function longTermOf(name){
 const diff=f=>pick(w=>{const x=f(w[name].longTerm),y=f(w.none);return x===null||y===null?null:+(x-y).toFixed(3);});
 const rel=f=>pick(w=>{const x=f(w[name].longTerm),y=f(w.none);return !y?null:+((x-y)/y).toFixed(4);});
 const direct=w=>w[name].firstDirect!==null;
 return {worldsWithDirectChange:ok.filter(direct).length,worldsUnchanged:ok.filter(w=>!direct(w)).length,
  populationFinalRel:rel(x=>x.populationFinal),populationMeanRel:rel(x=>x.populationMean),foodMeanDiff:diff(x=>x.foodMean),cohesionMeanDiff:diff(x=>x.cohesionMean),
  shortageDistrictYearsRel:rel(x=>x.shortageDistrictYears),legacyEstablishedDiff:diff(x=>x.legacyEstablished),transitionsRel:rel(x=>x.transitions),
  episodesDiff:Object.fromEntries(EPISODE_KINDS.map(k=>[k,diff(x=>x.episodes[k]??0)])),
  legaciesAtEndChanged:ok.filter(w=>JSON.stringify(w[name].longTerm.legaciesAtEnd)!==JSON.stringify(w.none.legaciesAtEnd)).length,
  // the divergence of the course: only the worlds with a direct change differ at all
  populationFinalRelChangedWorlds:pick(w=>direct(w)?+((w[name].longTerm.populationFinal-w.none.populationFinal)/w.none.populationFinal).toFixed(4):null)};
}
const aSummary=name=>({direct:n(w=>w[name].a.direct),firstApplied:pick(w=>w[name].a.firstApplied),firstDirect:pick(w=>w[name].a.firstDirect),
 directPairs:sum(w=>w[name].a.directPairs.reduce((o,k)=>({...o,[k]:(o[k]??0)+1}),{})),
 perCandidate:Object.fromEntries(MAPPED_A.map(k=>[k,{opportunities:n(w=>w[name].a.perCandidate[k].opportunities),applied:n(w=>w[name].a.perCandidate[k].applied),status:sum(w=>w[name].a.perCandidate[k].status),direct:n(w=>w[name].a.perCandidate[k].direct),
  shareWithoutMedian:pick(w=>w[name].a.perCandidate[k].shareWithout.median),shareWithMedian:pick(w=>w[name].a.perCandidate[k].shareWith.median),factorMax:pick(w=>w[name].a.perCandidate[k].factor.max)}])),
 msTotal:pick(w=>w[name].a.ms)});
const bSummary=name=>({presented:sum(w=>w[name].b.presented),withExperience:n(w=>w[name].b.withExperience),direct:n(w=>w[name].b.direct),
 firstApplied:pick(w=>w[name].b.firstApplied),firstDirect:pick(w=>w[name].b.firstDirect),minShare:pick(w=>w[name].b.minShare),analyticMinShare:+MIN_SHARE.toFixed(4),
 directPairs:sum(w=>w[name].b.directPairs.reduce((o,k)=>({...o,[k]:(o[k]??0)+1}),{})),experiences:sum(w=>w[name].b.experiences),
 perAction:Object.fromEntries(MAPPED_B.map(k=>[k,{opportunities:n(w=>w[name].b.perAction[k].opportunities),applied:n(w=>w[name].b.perAction[k].applied),status:sum(w=>w[name].b.perAction[k].status),
  direct:n(w=>w[name].b.perAction[k].direct),chosen:n(w=>w[name].b.perAction[k].chosen),chosenWithout:n(w=>w[name].b.perAction[k].chosenWithout),
  shareWithout:distribution(ok.flatMap(w=>w[name].b.perAction[k].applied?[w[name].b.perAction[k].shareWithout.median]:[])),
  shareWith:distribution(ok.flatMap(w=>w[name].b.perAction[k].applied?[w[name].b.perAction[k].shareWith.median]:[])),
  factorMin:pick(w=>w[name].b.perAction[k].factor.min),factorMax:pick(w=>w[name].b.perAction[k].factor.max)}])),
 msTotal:pick(w=>w[name].b.ms)});
const results={issue:40,stage:'D3e-3',measureId:MEASURE_ID,quick,horizon:HORIZON,runs:RUNS,constants:C,mappingA:EXPERIENCE_MAP_D3E_A,mappingB:CHOICE_MAP_D3E_B,
 cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,a:{a:aSummary('a'),longTerm:longTermOf('a')},b:{b:bSummary('b'),longTerm:longTermOf('b')},ab:{a:aSummary('ab'),b:bSummary('ab'),longTerm:longTermOf('ab')},
  saves:worlds.filter(w=>w.saves).flatMap(w=>w.saves.map(r=>({id:w.id,...r})))},
 worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results,(k,v)=>k==='ms'||k==='msTotal'?undefined:v);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d3e3',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
