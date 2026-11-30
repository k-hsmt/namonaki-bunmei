/**
 * Issue #40 D4a (design, before any change): where the six civilization indicators gain and lose, in production.
 *
 *   npm run build && node scripts/audit-issue40-d4a0.mjs   →  artifacts/history40-d4a0/report.json
 *   Env: HISTORY40_D4A0_QUICK=1 (2 worlds to year 1000).
 *
 * Measurement only: no rule is changed. A copy of story/engine (generated from dist/story/engine.js, never in src/, never
 * loaded by the game; scripts/lib/history40-engine-variant.mjs) inserts read-only probes; it must reproduce production
 * exactly (faithfulness, checked per world). The same 70 D1b worlds, engine only (the full world and the engine agree
 * civilization-wide: D1b §2), automatic choices, 5000 years.
 *
 * Every change of food, cohesion, knowledge, exchange and culture is attributed to one source:
 *  - annual: the yearly drift in step() (food drift, cohesion drift, the chance of +0.55 knowledge / +0.4 exchange);
 *  - event:<kind>: the drawn event (its apply, the moderation by institutions, the culture bonus of trade/arrival);
 *  - decision: the impacts of the chosen action;
 *  - other: anything else in the year (nothing is expected: checked as a residual).
 * Gains and losses are kept apart, and so is the part of an increase cut off at 100 (or a decrease at 0) by the clamp.
 * Population: the relative change of each source. Institutions (legacies): the years present, formed and lost.
 * Candidate inputs of a support from the actual state (for the design; read only): at fixed years, the share of years with
 * trade on the routes (the economy's 20-year window), the active practices of the sites, the food coverage of the
 * districts (last year), the institutions present and the strength of the archive.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import * as production from '../dist/story/engine.js';
import {MEASURE_ID,allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {loadEngineVariant} from './lib/history40-engine-variant.mjs';

const out='artifacts/history40-d4a0',quick=process.env.HISTORY40_D4A0_QUICK==='1';
const HORIZON=quick?1000:5000,PER_BIOME=quick?1:10,BIOMES=quick?['temperate_forest','tundra']:BIOME_KINDS;
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const SAMPLE_YEARS=[300,1000,2000,3000,5000].filter(y=>y<=HORIZON);
const DIMS=['food','cohesion','knowledge','exchange','culture'],LEGACIES=['granary','waterworks','trade_network','archive','council','care','migration','fracture'];

// read-only probes: each find must occur exactly once in dist/story/engine.js
const PATCHES=[
 {find:'        s[k] = clamp(s[k] + amount, 0, 100);\n};\nconst rules',replace:'        { const __a = s[k]; s[k] = clamp(s[k] + amount, 0, 100); __history40.bump?.(k, amount, __a, s[k]); }\n};\nconst rules'},
 {find:'const carrying = 14000 + s.knowledge * 560',replace:'__history40.snap?.(\'annual-start\', s); const carrying = 14000 + s.knowledge * 560'},
 {find:'s.knowledge = clamp(s.knowledge + .55, 0, 100);',replace:'{ __history40.natural?.(\'knowledge\', .55, s.knowledge); s.knowledge = clamp(s.knowledge + .55, 0, 100); }'},
 {find:'s.exchange = clamp(s.exchange + .4, 0, 100);',replace:'{ __history40.natural?.(\'exchange\', .4, s.exchange); s.exchange = clamp(s.exchange + .4, 0, 100); }'},
 {find:'    // A hazard is sampled conditionally',replace:'    __history40.snap?.(\'annual-end\', s);\n    // A hazard is sampled conditionally'},
 {find:'const [title, body, causes] = selected.apply(s, rng);',replace:'__history40.snap?.(\'event-start\', s, selected.kind); const [title, body, causes] = selected.apply(s, rng);'},
 {find:'recordLegacy(s, selected.kind, title);',replace:'recordLegacy(s, selected.kind, title); __history40.snap?.(\'event-end\', s, selected.kind);'},
 {find:'    for (const [key, val] of Object.entries(option.impacts))\n        bump(s, key, val);',replace:'    __history40.snap?.(\'decision-start\', s, option.label);\n    for (const [key, val] of Object.entries(option.impacts))\n        bump(s, key, val);\n    __history40.snap?.(\'decision-end\', s, option.label);'},
];
const vals=s=>({population:s.population,food:s.food,cohesion:s.cohesion,knowledge:s.knowledge,exchange:s.exchange,culture:s.culture});

function probe(){
 const acc={},bySource=k=>acc[k]??=Object.fromEntries([...DIMS.map(d=>[d,{gain:0,loss:0,cutHigh:0,cutLow:0,events:0}]),['population',{logChange:0}]]);
 let ctx=null,at=null;
 const add=(source,a,b)=>{const t=bySource(source);for(const d of DIMS){const x=b[d]-a[d];if(x>0)t[d].gain+=x;else t[d].loss-=x;}t.population.logChange+=Math.log(b.population/a.population);};
 const h={
  snap:(label,s,kind)=>{const v=vals(s);
   if(label==='annual-start'||label==='event-start'||label==='decision-start'){at=v;ctx=label==='annual-start'?'annual':label==='event-start'?'event:'+kind:'decision';return;}
   add(ctx,at,v);if(ctx.startsWith('event:'))for(const d of DIMS)bySource(ctx)[d].events++;ctx=null;at=null;},
  bump:(k,amount,before,after)=>{if(!ctx||k==='population')return;const t=bySource(ctx)[k],cut=(before+amount)-after;if(cut>1e-12)t.cutHigh+=cut;else if(cut<-1e-12)t.cutLow-=cut;},
  natural:(k,amount,before)=>{const cut=before+amount-Math.min(100,before+amount);if(cut>0)bySource('annual')[k].cutHigh+=cut;},
 };
 return {h,acc};
}

function run(engine,seed,hooks){
 const s=engine.createCivilization(seed),years=[];
 let first=Object.fromEntries(DIMS.map(d=>[d,null])),high=Object.fromEntries(DIMS.map(d=>[d,0])),down=Object.fromEntries(DIMS.map(d=>[d,0]));
 const legacy=Object.fromEntries(LEGACIES.map(k=>[k,{years:0,formed:0,lost:0}]));let inputs={},prev=vals(s),other={population:0,...Object.fromEntries(DIMS.map(d=>[d,0]))};
 while(s.year<HORIZON){
  const before=vals(s),mark=hooks?Object.fromEntries(Object.entries(hooks.acc).map(([k,t])=>[k,structuredClone(t)])):null;
  engine.step(s);if(s.pending)engine.chooseAutomatically(s);
  const v=vals(s);
  if(hooks){// residual: the year's change not attributed to a source
   const sum=Object.fromEntries(DIMS.map(d=>[d,0]));let pop=0;
   for(const [k,t] of Object.entries(hooks.acc)){const m=mark[k];for(const d of DIMS)sum[d]+=(t[d].gain-(m?.[d].gain??0))-(t[d].loss-(m?.[d].loss??0));pop+=t.population.logChange-(m?.population.logChange??0);}
   for(const d of DIMS)other[d]+=Math.abs(v[d]-before[d]-sum[d]);other.population+=Math.abs(Math.log(v.population/before.population)-pop);}
  for(const d of DIMS){if(v[d]>=99.5){high[d]++;if(first[d]===null)first[d]=s.year;}if(v[d]<prev[d])down[d]++;}
  for(const k of LEGACIES)if(s.memory.legacies[k])legacy[k].years++;
  if(SAMPLE_YEARS.includes(s.year))inputs[s.year]={tradeShare:s.economy.routes.reduce((a,r)=>a+(r.tradeYears.length?r.tradeYears.filter(Boolean).length/r.tradeYears.length:0),0)/s.economy.routes.length,
   practicesActive:s.society.sites.flatMap(x=>x.practices).filter(x=>x.active).length,coverage:s.economy.districts.reduce((a,d)=>a+(d.coverage.at(-1)??1),0)/s.economy.districts.length,
   legacies:Object.keys(s.memory.legacies).length,archive:s.memory.legacies.archive?.strength??0,...vals(s)};
  prev=v;
 }
 for(const e of s.memory.log)if(legacy[e.kind]){if(e.action==='formed')legacy[e.kind].formed++;if(e.action==='lost')legacy[e.kind].lost++;}
 return {s,first,high,down,legacy,other,inputs};
}

const copy=await loadEngineVariant(`${out}/tmp`,PATCHES,'engine-d4a0');
const worlds=[];
for(const c of cases){
 const t=performance.now(),row={...c};
 try{
  const p=production.createCivilization(c.seed);while(p.year<HORIZON){production.step(p);if(p.pending)production.chooseAutomatically(p);}
  const pr=probe();copy.setHistory40Hooks(pr.h);const r=run(copy,c.seed,pr);
  check(JSON.stringify(r.s)===JSON.stringify(p),`${c.id}: the probed copy differs from production`);
  for(const d of [...DIMS,'population'])check(r.other[d]<1e-6,`${c.id}: ${d} has an unattributed change ${r.other[d]}`);
  const sources=Object.fromEntries(Object.entries(pr.acc).map(([k,t])=>[k,Object.fromEntries(Object.entries(t).map(([d,x])=>[d,Object.fromEntries(Object.entries(x).map(([q,v])=>[q,Math.round(v*1000)/1000]))]))]));
  Object.assign(row,{status:'ok',final:vals(r.s),firstAt100:r.first,yearsAt100:r.high,yearsDown:r.down,legacy:r.legacy,sources,decisions:r.s.decisions.length,inputs:r.inputs});
 }catch(e){check(false,`${c.id}: ${e.message}`);row.status='failed';row.error=String(e.message);}
 row.ms=ms(t);worlds.push(row);console.log(c.id,'seed',c.seed,row.ms+'ms');
}

// ---- across worlds ----
const ok=worlds.filter(w=>w.status==='ok');
const group=k=>k==='annual'||k==='decision'?k:'event';
const summary={worlds:ok.length,
 firstAt100:Object.fromEntries(DIMS.map(d=>[d,{reached:ok.filter(w=>w.firstAt100[d]!==null).length,year:distribution(ok.map(w=>w.firstAt100[d]).filter(x=>x!==null))}])),
 yearsAt100Share:Object.fromEntries(DIMS.map(d=>[d,distribution(ok.map(w=>w.yearsAt100[d]/HORIZON))])),
 yearsDownShare:Object.fromEntries(DIMS.map(d=>[d,distribution(ok.map(w=>w.yearsDown[d]/HORIZON))])),
 // per world: the totals of each group (annual / event / decision), then their distribution over worlds
 byGroup:Object.fromEntries(DIMS.map(d=>[d,Object.fromEntries(['annual','event','decision'].map(g=>{
  const of=w=>Object.entries(w.sources).filter(([k])=>group(k)===g).reduce((a,[,t])=>({gain:a.gain+t[d].gain,loss:a.loss+t[d].loss,cutHigh:a.cutHigh+t[d].cutHigh,cutLow:a.cutLow+t[d].cutLow}),{gain:0,loss:0,cutHigh:0,cutLow:0});
  return [g,{gain:distribution(ok.map(w=>of(w).gain)),loss:distribution(ok.map(w=>of(w).loss)),cutHigh:distribution(ok.map(w=>of(w).cutHigh)),cutLow:distribution(ok.map(w=>of(w).cutLow))}];}))])),
 populationLog:Object.fromEntries(['annual','event','decision'].map(g=>[g,distribution(ok.map(w=>Object.entries(w.sources).filter(([k])=>group(k)===g).reduce((a,[,t])=>a+t.population.logChange,0)))])),
 // the event kinds that move each indicator (sum over worlds), largest first
 eventKinds:Object.fromEntries(DIMS.map(d=>{const t={};for(const w of ok)for(const [k,x] of Object.entries(w.sources))if(k.startsWith('event:')){const e=t[k.slice(6)]??={gain:0,loss:0,cutHigh:0};e.gain+=x[d].gain;e.loss+=x[d].loss;e.cutHigh+=x[d].cutHigh;}
  return [d,Object.fromEntries(Object.entries(t).filter(([,e])=>e.gain||e.loss).sort((a,b)=>(b[1].gain+b[1].loss)-(a[1].gain+a[1].loss)).map(([k,e])=>[k,{gain:Math.round(e.gain),loss:Math.round(e.loss),cutHigh:Math.round(e.cutHigh)}]))];})),
 legacy:Object.fromEntries(LEGACIES.map(k=>[k,{yearsShare:distribution(ok.map(w=>w.legacy[k].years/HORIZON)),formed:distribution(ok.map(w=>w.legacy[k].formed)),lost:distribution(ok.map(w=>w.legacy[k].lost))}])),
 inputs:Object.fromEntries(SAMPLE_YEARS.map(y=>[y,Object.fromEntries(['tradeShare','practicesActive','coverage','legacies','archive','knowledge','exchange','culture'].map(k=>[k,distribution(ok.map(w=>w.inputs[y][k]))]))])),
 final:Object.fromEntries(['population',...DIMS].map(d=>[d,distribution(ok.map(w=>w.final[d]))])),
};
const results={issue:40,stage:'D4a-0',measureId:MEASURE_ID,quick,horizon:HORIZON,patches:PATCHES.map(p=>p.find),cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),summary,
 worlds:worlds.map(({ms,...w})=>w),failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,
 platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4a0',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
