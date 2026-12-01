/**
 * Issue #40 D4a: the comparison of the indicator supports (D4a design; Human review GO on the design).
 *
 *   npm run build && node scripts/audit-issue40-d4a.mjs   →  artifacts/history40-d4a/report.json
 *   Env: HISTORY40_D4A_QUICK=1 (2 worlds to year 1500).
 *        HISTORY40_D4A_SHARD=i/n runs every n-th world from i and writes rows-i.json; HISTORY40_D4A_MERGE=n merges.
 *
 * The 70 worlds of D1b–D3e, to year 5000 with every branch left to the people. The base is the D3e world without the
 * experience weights (hardship-linked + decisions + all four episode systems); each setting changes one thing or a
 * combination (story/indicator-support-d4a-review). The production model's own measurement is apart
 * (scripts/audit-issue40-d4a0.mjs): this report never mixes them.
 *
 * Why not engine only: the base reads facts confirmed by the land side (standing buildings: market, granary, hall) for
 * the eligibility of events, so the D2/D3 base runs only on the full path. Each setting is run there, as the base.
 *
 * Per run: the four systems re-checked, the stage-2 observation checked, the episodes of 2500 read again in 5000; the
 * support read again from each year's recorded inputs; every fall is r × (value − support), at most once a year per
 * indicator; before the first year a setting can act, the chronicle is the base's. Measured: the fixed measures of D1b
 * (population CV over the worlds, the share of years at or above 95, the dispersion of events per 100 years, uninhabited
 * districts and resettlement, the share of shortage years), each indicator's gains, falls and the part cut at 0/100 by
 * source (annual, events, choices, the support), the years at the population floor apart from small populations that last,
 * the institutions and the practices of the settlements (each alone, both, neither), the mismatch of indicators and the
 * actual state, and the record kinds a setting shows that the base never shows. Determinism: the first world twice.
 * Saves: the first world of each biome with setting `all`, in an ordinary year and at a branch, restored and continued.
 * Final check (HISTORY40_D4A_FINAL=1, D4a Human review of the comparison: plan xkc adopted) → artifacts/history40-d4a-final:
 * base, xkc, A + B on the base (ab) and A + B on xkc (xkc-ab). The plan is compared with the base; A + B is reported apart
 * (ab against base, xkc-ab against xkc). Saves of xkc and xkc-ab; determinism of base and xkc in the first world. The
 * provisional measure of small populations that last (D4a Human review Q4; re-evaluated in D4b):
 *  - from year 1000, a run of at least 500 years under 20000 never at the floor 60, and in a 500-year window its five
 *    100-year medians within a ratio of 1.5; overlapping or adjacent qualifying windows are one period (one civilization);
 *  - classes: small from the start (never 20000 or more before the period); stable after a decline (before the period, at
 *    least 100 consecutive years at twice the period's median or more); other;
 *  - with the mean food coverage of the districts and the fewest inhabited districts over the period.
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
import {checkEpisodeHistory,episodesAt} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {phasesAt,linksAt} from '../dist/story/episode-phases-d3e-review.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {INDICATOR_SETTINGS_D4A,supportsOf} from '../dist/story/indicator-support-d4a-review.js';
import {MEASURE_ID,allocateSeeds,distribution,economyMeasures} from './lib/history40-measures.mjs';
import {measureCivilization} from './lib/history40-civilization.mjs';
import {recheckFoodEpisodes} from './lib/history40-food.mjs';
import {recheckTradeEpisodes} from './lib/history40-trade.mjs';
import {recheckRecoveryEpisodes} from './lib/history40-recovery.mjs';
import {recheckSocietyEpisodes} from './lib/history40-society.mjs';
import {checkObservation} from './lib/history40-observation.mjs';

const final=process.env.HISTORY40_D4A_FINAL==='1',out=final?'artifacts/history40-d4a-final':'artifacts/history40-d4a',quick=process.env.HISTORY40_D4A_QUICK==='1';
const [shard,shards]=(process.env.HISTORY40_D4A_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4A_MERGE??0);
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,OBSERVE=quick?500:2500,SAVE_AFTER=quick?500:2500,SAVE_CONTINUE=quick?700:3000;
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e',SETTINGS=Object.keys(INDICATOR_SETTINGS_D4A);
const RUNS=final?{base:BASE,xkc:`${BASE}+indicators-d4a-xkc`,ab:`${BASE}+weights-d3e-ab`,'xkc-ab':`${BASE}+weights-d3e-ab+indicators-d4a-xkc`}:{base:BASE,...Object.fromEntries(SETTINGS.map(k=>[k,`${BASE}+indicators-d4a-${k}`]))};
// the setting of a run and the run it is compared with (the world it equals until the setting can first act)
const SETTING_OF=name=>INDICATOR_SETTINGS_D4A[name==='xkc-ab'?'xkc':name],COMPARE={'xkc-ab':'ab'},SAVED=final?['xkc','xkc-ab']:['all'];
const WEIGHTED=new Set(['ab','xkc-ab']);
const DIMS=['food','cohesion','knowledge','exchange','culture'],GROUPS=['annual','event','decision','support'],LEGACIES=['granary','waterworks','trade_network','archive','council','care','migration','fracture'];
const SAMPLE_YEARS=[300,1000,2000,3000,5000].filter(y=>y<=HORIZON),CV_YEARS=[100,300,500,1000,2000,3000,4000,5000].filter(y=>y<=HORIZON);
const FLOOR=60,SMALL=20000,SMALL_SPAN=500;
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));
const r3=v=>Math.round(v*1000)/1000;

async function run(c,policy,each=()=>{}){
 const captures=[],receipts=[],draws=[],choices=[],o={economy:cap=>captures.push(cap),indicators:r=>receipts.push(r),draw:r=>{if(r.weights?.length)draws.push(r);},choice:r=>choices.push(r)};let world=await createReviewWorld(c.seed,policy);
 const start={...Object.fromEntries(DIMS.map(d=>[d,world.terrain.review.state[d]]))};
 while(world.terrain.review.state.year<HORIZON||world.terrain.review.state.pending){
  const s0=world.terrain.review.state;
  if(s0.pending){world=await chooseReviewWorld(world,'random',{economy:o.economy});continue;}
  const to=Math.min(HORIZON,(Math.floor(s0.year/500)+1)*500);
  world=await advanceReviewWorld(world,to-s0.year,'automatic',o);
  if(!world.terrain.review.state.pending)each(world.terrain.review.state);
 }
 return {world,captures,receipts,start,draws,choices};
}

/** The yearly series of the five indicators at the end of each year, rebuilt from the recorded changes (and checked). */
function series(r){
 const s=r.world.terrain.review.state,v={...r.start},out=Object.fromEntries(DIMS.map(d=>[d,[{year:0,value:v[d]}]]));
 let y=0;
 const close=to=>{while(y<to){y++;for(const d of DIMS)out[d].push({year:y,value:v[d]});}};
 for(const rec of r.receipts){
  // a year's receipt, then the choice of that year if any: the values of the years before are final
  if(rec.kind==='year')close(rec.year-1);
  for(const ch of rec.changes){check(Math.abs(ch.before-v[ch.dimension])<1e-9,`${s.seed}@${rec.year}: a change of ${ch.dimension} does not follow the one before`);v[ch.dimension]=ch.after;}
 }
 close(HORIZON);
 for(const d of DIMS)check(Math.abs(v[d]-s[d])<1e-9,`${s.seed}: ${d} rebuilt from the changes differs from the state`);
 return out;
}

function measures(c,name,r,base){
 const s=r.world.terrain.review.state,setting=SETTING_OF(name);
 const sr=series(r),years=r.receipts.filter(x=>x.kind==='year');
 // --- checks of the rule ---
 check(years.length===HORIZON,`${c.id} ${name}: ${years.length} yearly receipts`);
 for(const y of years){
  if(setting&&y.inputs)check(JSON.stringify(y.supports)===JSON.stringify(supportsOf(y.inputs,setting)),`${c.id} ${name}@${y.year}: the support differs when read again`);
  if(!setting)check(Object.keys(y.supports).length===0,`${c.id} base@${y.year}: a support in the base`);
  for(const d of ['exchange','knowledge','culture']){const f=y.changes.filter(x=>x.source==='support'&&x.dimension===d);
   check(f.length<=(setting?.[d]?1:0),`${c.id} ${name}@${y.year}: ${f.length} falls of ${d}`);
   for(const x of f)check(Math.abs(-x.amount-setting.rate*(x.before-y.supports[d]))<1e-9&&x.before>y.supports[d],`${c.id} ${name}@${y.year}: the fall of ${d} is not r × (value − support)`);}
 }
 // --- gains, falls and cuts by source ---
 const flows=Object.fromEntries(DIMS.map(d=>[d,Object.fromEntries(GROUPS.map(g=>[g,{gain:0,loss:0,cutHigh:0,cutLow:0}]))]));
 for(const rec of r.receipts)for(const x of rec.changes){const g=x.source.startsWith('event:')?'event':x.source,f=flows[x.dimension][g],d=x.after-x.before,cut=x.before+x.amount-x.after;
  if(d>0)f.gain+=d;else f.loss-=d;if(cut>1e-12)f.cutHigh+=cut;else if(cut<-1e-12)f.cutLow-=cut;}
 for(const d of DIMS)for(const g of GROUPS)for(const k of Object.keys(flows[d][g]))flows[d][g][k]=r3(flows[d][g][k]);
 // --- the D1b measures (exchange from the rebuilt yearly series) ---
 const m=measureCivilization(s,HORIZON,sr.exchange,{exchangeSampling:'every year (rebuilt from the recorded changes)',exchangeTrajectoryEvery:10,check:(ok,msg)=>check(ok,`${c.id} ${name}: ${msg}`)});
 for(const d of ['food','cohesion','knowledge','culture'])check(m.trajectory[d].every((v,i)=>Math.abs(v-+sr[d][i*10].value.toFixed(2))<.006),`${c.id} ${name}: the rebuilt ${d} differs from the confirmed ledger`);
 const econ=economyMeasures(r.captures);
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 // the floor apart from small populations that last: a run of years below SMALL never at the floor, at least SMALL_SPAN long
 let smallRuns=0,smallYears=0,run=0,floorRuns=0,longestFloor=0,cur=0;
 for(const p of [...pop,Infinity]){if(p<SMALL&&p>FLOOR)run++;else{if(run>=SMALL_SPAN){smallRuns++;smallYears+=run;}run=0;}
  if(p<=FLOOR)cur++;else{if(cur>0){floorRuns++;longestFloor=Math.max(longestFloor,cur);}cur=0;}}
 // --- institutions and practices, from the recorded inputs and the memory log (each read at the end of the year before) ---
 const present=k=>{const on=new Array(HORIZON+1).fill(false);let state=false,i=0;const log=s.memory.log.filter(l=>l.kind===k);
  for(let y=0;y<=HORIZON;y++){while(i<log.length&&log[i].year<=y){state=log[i].action!=='lost';i++;}on[y]=state;}return on;};
 const legacy=Object.fromEntries(LEGACIES.map(k=>{const on=present(k);return [k,{years:on.filter(Boolean).length,formed:s.memory.log.filter(l=>l.kind===k&&l.action==='formed').length,lost:s.memory.log.filter(l=>l.kind===k&&l.action==='lost').length,on}];}));
 const pairs=Object.fromEntries(['granary','council','archive'].map(k=>{const t={both:0,institutionOnly:0,practiceOnly:0,neither:0};
  for(const y of years){if(!y.inputs)continue;const inst=legacy[k].on[y.year-1],prac=y.inputs.practiceSites[k]>0;t[inst&&prac?'both':inst?'institutionOnly':prac?'practiceOnly':'neither']++;}return [k,t];}));
 const at=y=>years.find(x=>x.year===y);
 const sampled=Object.fromEntries(SAMPLE_YEARS.map(Y=>{const y=at(Y),val=d=>sr[d][Y-1].value;return [Y,y?.inputs?{...y.inputs,practiceSites:undefined,
  knowledge:val('knowledge'),culture:val('culture'),exchange:val('exchange'),supports:y.supports}:null];}));
 const kinds={};for(const h of s.history){const k=h.kind??('tag:'+h.tag);kinds[k]=(kinds[k]??0)+1;}
 // --- the indirect circle (knowledge below 35 turns the food drift negative): how long and with what ---
 const k35=sr.knowledge.filter(p=>p.year>0&&p.value<35).length;
 const firstEffect=firstEffectYear(name,r,years);
 if(base&&firstEffect!==null){const before=x=>JSON.stringify(x.history.filter(h=>h.year<firstEffect));check(before(s)===before(base),`${c.id} ${name}: the chronicle differs from the base before the first year the setting can act (${firstEffect})`);}
 if(base&&firstEffect===null)check(JSON.stringify(s)===JSON.stringify(base),`${c.id} ${name}: never acted, yet the world differs from the base`);
 const cov=[null,...r.captures.map(c=>c.economy.districts.reduce((a,d)=>a+(d.coverage??1),0)/c.economy.districts.length)];
 const inhabited=y=>[0,1,2].filter(i=>siteAt(s.observation.sites,i,y)?.inhabited).length;
 const weights=WEIGHTED.has(name)?{drawsWeighted:r.draws.length,drawsChanged:r.draws.filter(d=>d.selected!==d.selectedWithout).length,
  choices:r.choices.length,choicesChanged:r.choices.filter(x=>x.autonomousIndex!==x.indexWithout).length}:null;
 return {firstEffect,flows,weights,smallStable:smallStable(pop,cov,inhabited),
  metrics:Object.fromEntries([...DIMS].map(d=>[d,{nearHighShare:m.metrics[d].nearHighShare,at100Share:r3(sr[d].filter(p=>p.year>0&&p.value>=99.5).length/HORIZON),
   downShare:r3(sr[d].filter((p,i)=>i>0&&p.value<sr[d][i-1].value).length/HORIZON),mean:m.metrics[d].mean,end:r3(sr[d][HORIZON].value)}])),
  population:{end:s.population,mean:Math.round(pop.reduce((a,b)=>a+b,0)/pop.length),at:Object.fromEntries(CV_YEARS.map(y=>[y,pop[y]])),floorYears:m.population.floorYears,floorRuns,longestFloor,smallRuns,smallYears},
  knowledgeBelow35Years:k35,
  dispersion:m.chronicle.civilizationWindowDispersion,uninhabitedYears:m.sites.reduce((a,x)=>a+x.uninhabitedYears,0),resettled:m.sites.reduce((a,x)=>a+x.resettled,0),
  shortageShare:r3(econ.districts.reduce((a,d)=>a+d.shortageYears,0)/econ.districts.length/econ.years),
  legacy:Object.fromEntries(Object.entries(legacy).map(([k,v])=>[k,{years:v.years,formed:v.formed,lost:v.lost}])),pairs,sampled,kinds,
  episodes:episodesAt(s,HORIZON).reduce((o,e)=>({...o,[e.kind]:(o[e.kind]??0)+1}),{}),records:s.history.length};
}
const median=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2;};
/** The periods of a small population that lasts (provisional measure, D4a Human review Q4). */
function smallStable(pop,cov,inhabited){
 const N=pop.length-1,okYear=y=>y>=1000&&pop[y]<SMALL&&pop[y]>FLOOR,bad=[0];for(let y=0;y<=N;y++)bad.push(bad[y]+(okYear(y)?0:1));
 const periods=[];
 for(let st=1000;st+SMALL_SPAN-1<=N;st++){
  if(bad[st+SMALL_SPAN]-bad[st]>0)continue;
  const meds=[0,1,2,3,4].map(k=>median(pop.slice(st+100*k,st+100*k+100)));
  if(Math.max(...meds)/Math.min(...meds)>1.5)continue;
  const end=st+SMALL_SPAN-1,last=periods.at(-1);
  if(last&&st<=last.end+1)last.end=end;else periods.push({start:st,end});
 }
 return periods.map(p=>{
  const span=pop.slice(p.start,p.end+1),med=median(span),past=pop.slice(0,p.start);
  let run=0,declined=false;for(const v of past){run=v>=2*med?run+1:0;if(run>=100){declined=true;break;}}
  const kind=past.every(v=>v<SMALL)?'small-from-start':declined?'after-decline':'other';
  const c=cov.slice(p.start,p.end+1).filter(x=>x!==null&&x!==undefined);
  let fewest=3;for(let y=p.start;y<=p.end;y+=10)fewest=Math.min(fewest,inhabited(y));
  return {start:p.start,end:p.end,years:p.end-p.start+1,continuing:p.end===N,kind,median:Math.round(med),coverage:r3(c.reduce((a,b)=>a+b,0)/c.length),fewestInhabited:fewest};
 });
}
/** The first year a setting can change the world (null: never). */
function firstEffectYear(name,r,years){
 const setting=SETTING_OF(name);if(!setting)return null;
 const s=r.world.terrain.review.state,cand=[];
 const fall=years.find(y=>y.changes.some(x=>x.source==='support'));if(fall)cand.push(fall.year);
 const archive=s.memory.log.find(l=>l.kind==='archive');if(!setting.archiveBonus&&archive)cand.push(archive.year+1);
 if(setting.legacies){const l=s.memory.log.find(l=>['granary','archive','council','trade_network'].includes(l.kind));if(l)cand.push(l.year+1);}
 return cand.length?Math.min(...cand):null;
}

function checkRun(c,name,r,observed){
 const s=r.world.terrain.review.state;
 check(lastObservedYear(s)===HORIZON&&!s.pending&&s.episodes.committedThrough===HORIZON,`${c.id} ${name}: not committed to ${HORIZON}`);
 check(observed!==null&&JSON.stringify(episodesAt(s,OBSERVE))===observed,`${c.id} ${name}: the episodes of ${OBSERVE} changed later`);
 const rechecks={food:recheckFoodEpisodes(s,r.captures),trade:recheckTradeEpisodes(s,r.captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,r.captures)};
 for(const [k,ps] of Object.entries(rechecks))for(const p of ps)check(false,`${c.id} ${name} ${k} ${p}`);
 for(const p of checkObservation(s,HORIZON,phasesAt(s,HORIZON),linksAt(s,HORIZON),r.captures))check(false,`${c.id} ${name} observation ${p}`);
}

async function saveAndContinue(c,policy,world,mode){
 const s=world.terrain.review.state;
 const json=JSON.stringify(await prepareReviewSave(world)),restored=await restoreReviewSave(JSON.parse(json));
 check(JSON.stringify(restored.terrain.review.state)===JSON.stringify(s),`${c.id} ${policy} ${mode}: the restored world differs`);
 const to=s.year+SAVE_CONTINUE-SAVE_AFTER,go=async w=>{const d=[];if(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
  const y=(await advanceReviewWorld(w,to-w.terrain.review.state.year,'automatic',{indicators:r=>d.push(r)})).terrain.review.state;return JSON.stringify({y,d});};
 check(await go(world)===await go(restored),`${c.id} ${policy} ${mode}: continuing from the restored world differs (world or support)`);
 return {status:'ok',policy,mode,year:s.year,pending:!!s.pending,saveBytes:json.length};
}
async function saves(c,policy){
 const out=[];let world=await advanceReviewWorld(await createReviewWorld(c.seed,policy),SAVE_AFTER,'automatic');
 if(!world.terrain.review.state.pending)out.push(await saveAndContinue(c,policy,world,'ordinary'));
 world=await advanceReviewWorld(world,HORIZON-world.terrain.review.state.year,'stop');
 out.push(world.terrain.review.state.pending?await saveAndContinue(c,policy,world,'branch'):{status:'none',policy,mode:'branch'});
 return out;
}

async function runWorld(c,i){
 const row={id:c.id,biome:c.biome,seed:c.seed,runs:{}},t=performance.now();
 try{
  let base=null;const states={};
  for(const [name,policy] of Object.entries(RUNS)){let observed=null,last=0;const t1=performance.now();
   // a run that cannot finish (a failure of the full path) is a failure of that run only: the other settings still run
   try{
    const r=await run(c,policy,s=>{last=s.year;if(s.year%1000===0)checkEpisodeHistory(s);if(s.year===OBSERVE)observed=JSON.stringify(episodesAt(s,OBSERVE));});
    checkRun(c,name,r,observed);
    const s=r.world.terrain.review.state;states[name]=s;if(name==='base')base=s;
    const against=name==='base'||name==='ab'?null:states[COMPARE[name]??'base']??null;
    row.runs[name]={status:'ok',...measures(c,name,r,against),ms:ms(t1)};
    if(i===0&&(name==='base'||name===(final?'xkc':'all'))){const again=(await run(c,policy)).world.terrain.review.state;check(JSON.stringify(again)===JSON.stringify(s),`${c.id} ${name}: not deterministic`);}
   }catch(e){check(false,`${c.id} ${name} (after ${last}): ${e.message}`);row.runs[name]={status:'failed',after:last,error:String(e.message)};if(name==='base')throw e;}
  }
  if(c.rank===0)try{row.saves=[];for(const k of SAVED)row.saves.push(...await saves(c,RUNS[k]));}catch(e){check(false,`${c.id} save: ${e.message}`);row.saves=[{status:'failed',error:String(e.message)}];}
  row.status='ok';
 }catch(e){check(false,`${c.id}: ${e.message}`);row.status='failed';row.error=String(e.message);}
 console.log(c.id,'seed',c.seed,ms(t)+'ms',Object.entries(row.runs).map(([k,v])=>v.status!=='ok'?`${k}:FAILED`:`${k}:${v.population.end}/${v.metrics.knowledge.end}/${v.metrics.culture.end}/${v.metrics.exchange.end}`).join(' '));
 return row;
}

let worlds=[];
if(merge){for(let i=0;i<merge;i++){const part=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));worlds.push(...part.worlds);failures.push(...part.failures);}
 const order=new Map(cases.map((c,i)=>[c.id,i]));worlds.sort((x,y)=>order.get(x.id)-order.get(y.id));}
else{for(const [i,c] of cases.entries())if(i%shards===shard)worlds.push(await runWorld(c,i));
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({worlds,failures}));
  console.log(JSON.stringify({type:'issue40-d4a-shard',shard,failures:failures.length,worlds:worlds.length}));if(failures.length)process.exitCode=1;process.exit();}}

// ---- across worlds, per run ----
const okWorlds=worlds.filter(w=>w.status==='ok'),pick=(name,f)=>distribution(okWorlds.filter(w=>w.runs[name]?.status==='ok').map(w=>f(w.runs[name],w)).filter(x=>x!==null&&x!==undefined&&Number.isFinite(x)));
const cv=a=>{const m=a.reduce((x,v)=>x+v,0)/a.length;return m?r3(Math.sqrt(a.reduce((x,v)=>x+(v-m)**2,0)/a.length)/m):null;};
const baseKinds=new Set(okWorlds.flatMap(w=>Object.keys(w.runs.base.kinds)));
function summaryOf(name){
 const R=w=>w.runs[name],ok=okWorlds.filter(w=>R(w)?.status==='ok');
 return {worlds:ok.length,failedRuns:okWorlds.filter(w=>R(w)?.status==='failed').map(w=>({id:w.id,after:R(w).after,error:R(w).error})),
  fixed:{populationCv:Object.fromEntries(CV_YEARS.map(y=>[y,cv(ok.map(w=>R(w).population.at[y]))])),
   nearHighShare:Object.fromEntries(DIMS.map(d=>[d,pick(name,r=>r.metrics[d].nearHighShare)])),
   eventWindowDispersion:pick(name,r=>r.dispersion),uninhabitedYears:pick(name,r=>r.uninhabitedYears),resettled:pick(name,r=>r.resettled),shortageShare:pick(name,r=>r.shortageShare)},
  indicators:Object.fromEntries(DIMS.map(d=>[d,{at100Share:pick(name,r=>r.metrics[d].at100Share),downShare:pick(name,r=>r.metrics[d].downShare),mean:pick(name,r=>r.metrics[d].mean),end:pick(name,r=>r.metrics[d].end),
   flows:Object.fromEntries(GROUPS.map(g=>[g,Object.fromEntries(['gain','loss','cutHigh','cutLow'].map(k=>[k,pick(name,r=>r.flows[d][g][k])]))]))}])),
  population:{end:pick(name,r=>r.population.end),mean:pick(name,r=>r.population.mean),floorWorlds:ok.filter(w=>R(w).population.floorYears>0).length,floorYears:pick(name,r=>r.population.floorYears),
   longestFloor:pick(name,r=>r.population.longestFloor),smallWorlds:ok.filter(w=>R(w).population.smallRuns>0).length,smallYears:pick(name,r=>r.population.smallYears),
   knowledgeBelow35Worlds:ok.filter(w=>R(w).knowledgeBelow35Years>0).length,knowledgeBelow35Years:pick(name,r=>r.knowledgeBelow35Years),
   floorWithKnowledgeBelow35:ok.filter(w=>R(w).population.floorYears>0&&R(w).knowledgeBelow35Years>0).length},
  legacy:Object.fromEntries(LEGACIES.map(k=>[k,{yearsShare:pick(name,r=>r3(r.legacy[k].years/HORIZON)),formed:pick(name,r=>r.legacy[k].formed),lost:pick(name,r=>r.legacy[k].lost)}])),
  institutionsAndPractices:Object.fromEntries(['granary','council','archive'].map(k=>[k,Object.fromEntries(['both','institutionOnly','practiceOnly','neither'].map(q=>[q,pick(name,r=>r3(r.pairs[k][q]/HORIZON))]))])),
  mismatch:Object.fromEntries(SAMPLE_YEARS.map(Y=>{const a=ok.map(w=>R(w).sampled[Y]).filter(Boolean);
   return [Y,{noTradeExchange90:a.filter(x=>x.tradeShare===0&&x.exchange>=90).length,noTrade:a.filter(x=>x.tradeShare===0).length,
    noArchiveKnowledge100:a.filter(x=>x.archive===0&&x.knowledge>=99.5).length,noPracticeCulture100:a.filter(x=>x.practicesActive===0&&x.culture>=99.5).length,
    knowledge:distribution(a.map(x=>x.knowledge)),culture:distribution(a.map(x=>x.culture)),exchange:distribution(a.map(x=>x.exchange)),
    tradeShare:distribution(a.map(x=>x.tradeShare)),practicesActive:distribution(a.map(x=>x.practicesActive))}];})),
  firstEffect:pick(name,r=>r.firstEffect),
  smallStable:Object.fromEntries(['small-from-start','after-decline','other'].map(k=>{const ps=ok.flatMap(w=>R(w).smallStable.filter(p=>p.kind===k));
   return [k,{worlds:ok.filter(w=>R(w).smallStable.some(p=>p.kind===k)).length,periods:ps.length,years:distribution(ps.map(p=>p.years)),
    continuingAt5000:ps.filter(p=>p.continuing).length,median:distribution(ps.map(p=>p.median)),coverage:distribution(ps.map(p=>p.coverage)),fewestInhabited:distribution(ps.map(p=>p.fewestInhabited))}];})),
  weights:WEIGHTED.has(name)?Object.fromEntries(['drawsWeighted','drawsChanged','choices','choicesChanged'].map(k=>[k,ok.reduce((a,w)=>a+R(w).weights[k],0)])):null,
  // record kinds the setting shows that the base never shows in any world (a new kind of record would be a finding)
  kindsNotInBase:[...new Set(ok.flatMap(w=>Object.keys(R(w).kinds).filter(k=>!baseKinds.has(k))))].sort(),
  episodes:Object.fromEntries(['food','trade','recovery','society'].map(k=>[k,pick(name,r=>r.episodes[k]??0)])),
  ms:pick(name,r=>r.ms)};
}
const results={issue:40,stage:'D4a',measureId:MEASURE_ID,quick,horizon:HORIZON,runs:RUNS,settings:INDICATOR_SETTINGS_D4A,small:{below:SMALL,span:SMALL_SPAN,floor:FLOOR},
 cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,...Object.fromEntries(Object.keys(RUNS).map(k=>[k,summaryOf(k)])),
  // per world, a run against the run it is compared with (final: the plan against the base; A + B apart)
  pairs:final?Object.fromEntries([['xkc','base'],['ab','base'],['xkc-ab','xkc'],['xkc-ab','ab']].map(([a,b])=>{const both=okWorlds.filter(w=>w.runs[a]?.status==='ok'&&w.runs[b]?.status==='ok');
   const rel=f=>distribution(both.map(w=>{const x=f(w.runs[a]),y=f(w.runs[b]);return y?r3((x-y)/y):null;}).filter(v=>v!==null)),diff=f=>distribution(both.map(w=>r3(f(w.runs[a])-f(w.runs[b]))));
   return [a+' vs '+b,{worlds:both.length,populationEndRel:rel(r=>r.population.end),populationMeanRel:rel(r=>r.population.mean),shortageShareDiff:diff(r=>r.shortageShare),
    knowledgeMeanDiff:diff(r=>r.metrics.knowledge.mean),cultureMeanDiff:diff(r=>r.metrics.culture.mean),exchangeMeanDiff:diff(r=>r.metrics.exchange.mean),
    cohesionMeanDiff:diff(r=>r.metrics.cohesion.mean),foodMeanDiff:diff(r=>r.metrics.food.mean),
    episodesDiff:Object.fromEntries(['food','trade','recovery','society'].map(k=>[k,diff(r=>r.episodes[k]??0)])),
    identical:both.filter(w=>w.runs[a].population.end===w.runs[b].population.end&&w.runs[a].records===w.runs[b].records).length}];})):null,saves:worlds.filter(w=>w.saves).flatMap(w=>w.saves.map(r=>({id:w.id,...r})))},
 worlds:worlds.map(w=>({...w,runs:Object.fromEntries(Object.entries(w.runs??{}).map(([k,v])=>[k,{...v,kinds:undefined}]))})),failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results,(k,v)=>k==='ms'?undefined:v);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:final?'issue40-d4a-final':'issue40-d4a',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
