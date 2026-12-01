/**
 * Issue #40 D4b (before any design): how population, food, capacity, the regional economy and settlements work now.
 *
 *   npm run build && node scripts/audit-issue40-d4b0.mjs   →  artifacts/history40-d4b0/report.json
 *   Env: HISTORY40_D4B0_QUICK=1 (2 worlds to year 1500). HISTORY40_D4B0_SHARD=i/n and HISTORY40_D4B0_MERGE=n as D4a.
 *
 * Measurement only: no rule changes. The same 70 worlds to year 5000 with every branch left to the people, two runs:
 * base (the D3e world without the experience weights) and xkc (the D4a plan). Production's engine alone is measured
 * apart for the kinds production draws and the review policies hold back (decline, abandon, rebirth).
 * Read through the review-only observers (indicator receipts with the year's capacity, pressure and the parts of the food
 * drift; the economy capture) and the confirmed ledgers (population of each district, settlement scale).
 * Measured: the civilization-wide capacity and pressure against the land of the districts (the regional economy's own
 * limit: harvest = min(people, land) × yield × the year's factor), shortage and coverage, the parts of the food drift and
 * the growth, district populations and migration, settlement scale, and every change of cohesion by its source.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import * as production from '../dist/story/engine.js';
import {observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';

const out='artifacts/history40-d4b0',quick=process.env.HISTORY40_D4B0_QUICK==='1';
const [shard,shards]=(process.env.HISTORY40_D4B0_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4B0_MERGE??0);
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e',RUNS={base:BASE,xkc:`${BASE}+indicators-d4a-xkc`};
// the regional economy's places (story/regional-economy.ts; not exported): land in people fed, yield
const LAND=[55000,17500,38000],YIELD=[1.2,1.1,1.15],AT=[300,1000,2000,3000,5000].filter(y=>y<=HORIZON);
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));
const r3=v=>v===null||!Number.isFinite(v)?null:Math.round(v*1000)/1000,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const corr=(a,b)=>{const ma=mean(a),mb=mean(b);let sab=0,sa=0,sb=0;for(let i=0;i<a.length;i++){sab+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2;}return sa&&sb?sab/Math.sqrt(sa*sb):null;};

async function run(c,policy){
 const captures=[],receipts=[],o={economy:x=>captures.push(x),indicators:r=>receipts.push(r)};let w=await createReviewWorld(c.seed,policy);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',{economy:o.economy}):await advanceReviewWorld(w,Math.min(HORIZON,(Math.floor(s.year/500)+1)*500)-s.year,'automatic',o);}
 return {s:w.terrain.review.state,captures,receipts};
}

function measure(c,name,{s,captures,receipts}){
 const years=receipts.filter(r=>r.kind==='year');
 check(years.length===HORIZON&&years.every(r=>r.annual),`${c.id} ${name}: annual terms missing`);
 check(captures.length===HORIZON,`${c.id} ${name}: ${captures.length} captures`);
 const people=y=>observationAt(s.observation,y).residents.slice(0,3).map(r=>r.population);
 // --- capacity, pressure and land ---
 const pop=years.map(r=>r.annual.populationBefore),cap=years.map(r=>r.annual.carrying),pressure=years.map(r=>r.annual.pressure);
 const dist=Array.from({length:HORIZON},(_,k)=>people(k+1));// the districts at the end of each year
 for(let k=0;k<HORIZON;k+=997){const p=dist[k],t=p.reduce((a,b)=>a+b,0),o=observationAt(s.observation,k+1).population;check(t===o,`${c.id} ${name}@${k+1}: districts ${t} ≠ total ${o}`);}
 const aboveLand=[0,1,2].map(i=>r3(dist.filter(p=>p[i]>LAND[i]).length/HORIZON));
 const landFed=dist.map(p=>p.reduce((a,v,i)=>a+Math.min(v,LAND[i])*YIELD[i],0));// harvest at an average year (factor 1)
 const total=dist.map(p=>p[0]+p[1]+p[2]);
 const cov=captures.map(x=>mean(x.economy.districts.map(d=>d.coverage??1)));
 const shortYears=captures.map(x=>x.economy.districts.filter(d=>d.shortageYears>0).length/3);
 // --- the food drift and growth ---
 const part=k=>r3(mean(years.map(r=>r.annual[k])));
 const food=Array.from({length:HORIZON},(_,k)=>null);
 {let f=receipts.length?null:null;}// civ food at the end of each year: from the confirmed metric ledger
 const metrics=s.observation.metrics.values;for(let y=1;y<=HORIZON;y++)food[y-1]=metrics[y][0];
 const coh=Array.from({length:HORIZON},(_,k)=>metrics[k+1][1]);
 // --- cohesion by source ---
 const cohesion={};const add=(k,d)=>{const t=cohesion[k]??={gain:0,loss:0,n:0};if(d>0)t.gain+=d;else t.loss-=d;t.n++;};
 for(const r of receipts)for(const x of r.changes)if(x.dimension==='cohesion'){const d=x.after-x.before;
  const k=x.source==='annual'?(x.amount<0?'annual:food<30':x.amount>0?'annual:+0.035':'annual:0 (population over 50000)'):x.source.startsWith('event:')?x.source:'decision';add(k,d);}
 for(const t of Object.values(cohesion)){t.gain=r3(t.gain);t.loss=r3(t.loss);}
 // --- districts, migration, settlements ---
 const moves=captures.flatMap(x=>x.moves),moved=[0,1,2].map(i=>({out:moves.filter(m=>m.from===i).reduce((a,m)=>a+m.amount,0),in:moves.filter(m=>m.to===i).reduce((a,m)=>a+m.amount,0)}));
 const shares=Object.fromEntries(AT.map(y=>{const p=people(y),t=p.reduce((a,b)=>a+b,0);return [y,p.map(v=>r3(v/t))];}));
 const scale=Object.fromEntries(AT.map(y=>[y,[0,1,2].map(i=>siteAt(s.observation.sites,i,y)?.scale??null)]));
 const scaleChanges=[0,1,2].map(i=>{let up=0,down=0,prev=0;for(let y=0;y<=HORIZON;y+=1){const v=siteAt(s.observation.sites,i,y)?.scale??0;if(v>prev)up++;if(v<prev)down++;prev=v;}return {up,down};});
 const kinds={};for(const h of s.history)if(['building-abandoned','building-reused','building-built','housing-vacated','housing-reused','housing-ruined'].includes(h.kind))kinds[h.kind]=(kinds[h.kind]??0)+1;
 const minDistrict=[0,1,2].map(i=>Math.min(...dist.map(p=>p[i])));
 return {
  population:{mean:Math.round(mean(pop)),end:s.population},capacity:{mean:Math.round(mean(cap)),end:Math.round(cap.at(-1))},
  ratio:{mean:r3(mean(pop.map((p,i)=>p/cap[i]))),late:r3(mean(pop.slice(-2000).map((p,i)=>p/cap.slice(-2000)[i])))},pressureMean:r3(mean(pressure)),
  landFedRatio:{mean:r3(mean(total.map((t,i)=>t/landFed[i]))),late:r3(mean(total.slice(-2000).map((t,i)=>t/landFed.slice(-2000)[i])))},aboveLand,
  coverageMean:r3(mean(cov)),shortageShare:r3(mean(shortYears)),
  // does the civilization-wide food follow the districts' coverage? (year by year, Pearson)
  foodCoverageCorr:r3(corr(food,cov)),populationGrowthCoverageCorr:r3(corr(years.map(r=>r.annual.growth),cov)),
  drift:{rain:part('rain'),knowledge:part('knowledge'),pressureFood:part('pressureFood'),rest:part('rest'),growth:r3(mean(years.map(r=>r.annual.growth))*1000)},
  food:{mean:r3(mean(food)),below30:r3(food.filter(v=>v<30).length/HORIZON),at0:r3(food.filter(v=>v<=0).length/HORIZON),at100:r3(food.filter(v=>v>=100).length/HORIZON)},
  cohesion:{mean:r3(mean(coh)),below30:r3(coh.filter(v=>v<30).length/HORIZON),sources:cohesion},
  districts:{minPopulation:minDistrict,shares,moved},settlement:{scale,changes:scaleChanges,kinds}};
}

/** Production's engine: the kinds the review policies hold back, with the state they were drawn in. */
function productionHeld(c){
 const s=production.createCivilization(c.seed),held={decline:[],abandon:[],rebirth:[]};let last=0;
 while(s.year<HORIZON){const before={food:s.food,cohesion:s.cohesion,population:s.population};production.step(s);if(s.pending)production.chooseAutomatically(s);
  for(const h of s.history.slice(last))if(held[h.kind])held[h.kind].push({year:h.year,...before});last=s.history.length;}
 return Object.fromEntries(Object.entries(held).map(([k,v])=>[k,{count:v.length,food:r3(mean(v.map(x=>x.food))),cohesion:r3(mean(v.map(x=>x.cohesion))),population:Math.round(mean(v.map(x=>x.population))??0)}]));
}

async function runWorld(c){
 const row={id:c.id,biome:c.biome,seed:c.seed,runs:{}},t=performance.now();
 try{for(const [name,policy] of Object.entries(RUNS))row.runs[name]=measure(c,name,await run(c,policy));row.production=productionHeld(c);row.status='ok';}
 catch(e){check(false,`${c.id}: ${e.message}`);row.status='failed';row.error=String(e.message);}
 console.log(c.id,'seed',c.seed,ms(t)+'ms',Object.entries(row.runs).map(([k,v])=>`${k}:pop ${v.population.end} cap ${v.capacity.end} land ${v.landFedRatio.late} short ${v.shortageShare} coh ${v.cohesion.mean}`).join(' '));
 return row;
}

let worlds=[];
if(merge){for(let i=0;i<merge;i++){const part=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));worlds.push(...part.worlds);failures.push(...part.failures);}
 const order=new Map(cases.map((c,i)=>[c.id,i]));worlds.sort((x,y)=>order.get(x.id)-order.get(y.id));}
else{for(const [i,c] of cases.entries())if(i%shards===shard)worlds.push(await runWorld(c));
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({worlds,failures}));
  console.log(JSON.stringify({type:'issue40-d4b0-shard',shard,failures:failures.length,worlds:worlds.length}));if(failures.length)process.exitCode=1;process.exit();}}

const ok=worlds.filter(w=>w.status==='ok'),pick=(name,f)=>distribution(ok.map(w=>f(w.runs[name])).filter(x=>x!==null&&x!==undefined&&Number.isFinite(x)));
function summaryOf(name){
 const R=w=>w.runs[name],sum={};
 for(const w of ok)for(const [k,t] of Object.entries(R(w).cohesion.sources)){const o=sum[k]??={gain:0,loss:0};o.gain+=t.gain;o.loss+=t.loss;}
 return {population:{mean:pick(name,r=>r.population.mean),end:pick(name,r=>r.population.end)},capacity:{mean:pick(name,r=>r.capacity.mean),end:pick(name,r=>r.capacity.end)},
  ratio:pick(name,r=>r.ratio.late),pressure:pick(name,r=>r.pressureMean),landFedRatio:pick(name,r=>r.landFedRatio.late),
  aboveLand:[0,1,2].map(i=>pick(name,r=>r.aboveLand[i])),coverage:pick(name,r=>r.coverageMean),shortage:pick(name,r=>r.shortageShare),
  foodCoverageCorr:pick(name,r=>r.foodCoverageCorr),growthCoverageCorr:pick(name,r=>r.populationGrowthCoverageCorr),
  drift:Object.fromEntries(['rain','knowledge','pressureFood','rest','growth'].map(k=>[k,pick(name,r=>r.drift[k])])),
  food:Object.fromEntries(['mean','below30','at0','at100'].map(k=>[k,pick(name,r=>r.food[k])])),
  cohesion:{mean:pick(name,r=>r.cohesion.mean),below30:pick(name,r=>r.cohesion.below30),
   // the sources summed over the worlds, per world (÷ worlds), largest net first
   sources:Object.fromEntries(Object.entries(sum).map(([k,o])=>[k,{gain:Math.round(o.gain/ok.length),loss:Math.round(o.loss/ok.length),net:Math.round((o.gain-o.loss)/ok.length)}]).sort((a,b)=>Math.abs(b[1].net)-Math.abs(a[1].net)))},
  districts:{minPopulation:[0,1,2].map(i=>pick(name,r=>r.districts.minPopulation[i])),shares:Object.fromEntries(AT.map(y=>[y,[0,1,2].map(i=>pick(name,r=>r.districts.shares[y][i]))])),
   movedOut:[0,1,2].map(i=>pick(name,r=>r.districts.moved[i].out))},
  settlement:{scale:Object.fromEntries(AT.map(y=>[y,[0,1,2].map(i=>pick(name,r=>r.settlement.scale[y][i]))])),up:pick(name,r=>r.settlement.changes.reduce((a,x)=>a+x.up,0)),down:pick(name,r=>r.settlement.changes.reduce((a,x)=>a+x.down,0)),
   kinds:Object.fromEntries(['building-built','building-abandoned','building-reused','housing-vacated','housing-reused','housing-ruined'].map(k=>[k,pick(name,r=>r.settlement.kinds[k]??0)]))}};
}
const results={issue:40,stage:'D4b-0',measureId:MEASURE_ID,quick,horizon:HORIZON,runs:RUNS,land:LAND,yield:YIELD,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,...Object.fromEntries(Object.keys(RUNS).map(k=>[k,summaryOf(k)])),
  productionHeld:Object.fromEntries(['decline','abandon','rebirth'].map(k=>[k,{count:distribution(ok.map(w=>w.production[k].count)),food:distribution(ok.map(w=>w.production[k].food).filter(x=>x!==null)),
   cohesion:distribution(ok.map(w=>w.production[k].cohesion).filter(x=>x!==null)),population:distribution(ok.map(w=>w.production[k].population).filter(x=>x))}]))},
 worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4b0',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
