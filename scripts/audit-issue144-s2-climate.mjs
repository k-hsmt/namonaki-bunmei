/**
 * Issue #144 stage 2 (investigation, read-only): #34's long-term climate of the worlds, as the full path runs it.
 *
 *  - The worlds of the comparisons use environment-coupled-v2 from year 0 ("calm" controls): a control per century,
 *    calmClimateTarget (near 0, ±4; once per 500-year era, at its third century, one excursion: dry, wet, cold or hot of
 *    32..56), and the humidity and temperature move by 1 toward the control every second year. They are a pure function
 *    of the seed (they never read the land, the people or the civilization's RNG).
 *  - This script derives the series from the seed alone, checks it against the environment the full path confirmed (one
 *    world per biome, to year 2000: every year of the reconstruction against environmentStateAt), and measures the
 *    excursions: kinds, strengths, durations, rates (the check reads the world's own checkpoints, every 100 years, and its
 *    confirmed current state: the environment is environment-irrigated-v1 over the calm rule); the effective climate with the world's initial climate; and what a
 *    time-varying κ (§ design, a = 1 and a = 0.5) would read.
 * Output: artifacts/issue144-s2-climate/report.json. Nothing here changes a world.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BIOME_KINDS,generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {calmClimateTarget} from '../dist/environment/progression-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {climateProductivity,nearWaterOf} from '../dist/story/land-productivity-d4b2-review.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const out='artifacts/issue144-s2-climate',H=5000,CHECK=2000;
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOME_KINDS.flatMap(b=>allocation.biomes[b].tuning.slice(0,10).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);console.error('FAIL',m);}return ok;};
const r3=v=>v===null||!Number.isFinite(v)?null:Math.round(v*1000)/1000,mean=a=>a.reduce((x,y)=>x+y,0)/a.length;

/** #34's climate (calm controls from year 0), year by year, from the seed alone. */
export function climateSeries(seed,horizon){
 const targets=[calmClimateTarget(seed,0,0)],h=[0],t=[0];let hu=0,te=0;
 for(let y=1;y<=horizon;y++){if(y%100===0)targets.push(calmClimateTarget(seed,y,0));const g=targets[Math.floor(y/100)];
  if(y%2===0){hu+=Math.sign(g.humidity-hu);te+=Math.sign(g.temperature-te);}h.push(hu);t.push(te);}
 return {humidity:h,temperature:t,targets};
}
const runs=(flags)=>{const ps=[];let st=null;flags.forEach((f,y)=>{if(f&&st===null)st=y;if(!f&&st!==null){ps.push(y-st);st=null;}});if(st!==null)ps.push(flags.length-st);return ps;};

const rows=[];
for(const c of cases){
 const series=climateSeries(c.seed,H),climate=generateClimateBaseline(c.seed);
 // the excursions: the third century of each era
 const excursions=series.targets.filter(g=>g.year%500===200).map(g=>({year:g.year,kind:Math.abs(g.humidity)>=32?(g.humidity<0?'dry':'wet'):Math.abs(g.temperature)>=32?(g.temperature<0?'cold':'hot'):'none',strength:Math.max(Math.abs(g.humidity),Math.abs(g.temperature))}));
 const dryRuns=runs(series.humidity.map(v=>v<=-30)),coldRuns=runs(series.temperature.map(v=>v<=-20));
 const row={id:c.id,biome:c.biome,seed:c.seed,climate:{T:climate.effectiveTemperature,M:climate.effectiveMoisture},
  humidity:{min:Math.min(...series.humidity),max:Math.max(...series.humidity),mean:r3(mean(series.humidity))},temperature:{min:Math.min(...series.temperature),max:Math.max(...series.temperature),mean:r3(mean(series.temperature))},
  excursions,kinds:Object.fromEntries(['dry','wet','cold','hot','none'].map(k=>[k,excursions.filter(e=>e.kind===k).length])),
  dryYears:series.humidity.filter(v=>v<=-30).length,dryRuns,coldYears:series.temperature.filter(v=>v<=-20).length,coldRuns,
  maxYearChange:Math.max(...series.humidity.slice(1).map((v,i)=>Math.abs(v-series.humidity[i])),...series.temperature.slice(1).map((v,i)=>Math.abs(v-series.temperature[i])))};
 // the effective climate and a time-varying κ (the river's fresh water as in stage 1, with the median of 232 patches
 // within reach and 0 for the hills): what the design would read, for a = 1 and a = 0.5
 for(const a of [1,.5]){const k=y=>climateProductivity(climate.effectiveTemperature+a*series.temperature[y],climate.effectiveMoisture+a*series.humidity[y],[232,0]).map(x=>x.kappa);
  const k0=k(0),ks=series.humidity.map((_,y)=>k(y));
  row[`kappa${a===1?'':'Half'}`]={fixed:k0.map(r3),mean:[0,1].map(i=>r3(mean(ks.map(x=>x[i])))),min:[0,1].map(i=>r3(Math.min(...ks.map(x=>x[i])))),
   below90:[0,1].map(i=>ks.filter(x=>x[i]<.9*k0[i]).length),below70:[0,1].map(i=>ks.filter(x=>x[i]<.7*k0[i]).length)};}
 rows.push(row);
}
// the reconstruction against the environment the full path confirmed (one world per biome, every year to CHECK)
const verified=[];
for(const c of cases.filter(c=>c.rank===0)){
 let w=await createReviewWorld(c.seed,'hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C1');
 while(w.terrain.review.state.year<CHECK||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,CHECK-s.year,'automatic');}
 const e=w.terrain.environment,v=w.terrain.vegetation,series=climateSeries(c.seed,CHECK);
 // the full path's environment is environment-irrigated-v1 over the calm climate rule (climateRule v2) from year 0
 check(e.ruleId==='environment-irrigated-v1'&&e.climateRule==='environment-coupled-v2'&&e.climateStart===0,`${c.id}: environment ${e.ruleId}/${e.climateRule} from ${e.climateStart}`);
 // its own record: the checkpoints (every 100 years) and the confirmed current state
 const points=[...e.checkpoints.map(p=>({year:p.year,humidity:p.humidity,temperature:p.temperature})),{year:e.current.year,humidity:e.current.humidity,temperature:e.current.temperature}];
 let bad=0;for(const p of points)if(p.humidity!==series.humidity[p.year]||p.temperature!==series.temperature[p.year])bad++;
 check(bad===0&&points.length>=CHECK/100,`${c.id}: ${bad} of ${points.length} recorded states differ from the reconstruction`);
 check(JSON.stringify(e.targets.slice(0,CHECK/100+1))===JSON.stringify(series.targets.slice(0,CHECK/100+1)),`${c.id}: the controls differ`);
 verified.push({id:c.id,seed:c.seed,points:points.length,differences:bad});console.log('verified',c.id,bad);
}
const pick=f=>distribution(rows.map(f));
const summary={worlds:rows.length,verified,
 humidity:{min:pick(r=>r.humidity.min),max:pick(r=>r.humidity.max),mean:pick(r=>r.humidity.mean)},temperature:{min:pick(r=>r.temperature.min),max:pick(r=>r.temperature.max)},
 kinds:Object.fromEntries(['dry','wet','cold','hot','none'].map(k=>[k,rows.reduce((a,r)=>a+r.kinds[k],0)])),strength:distribution(rows.flatMap(r=>r.excursions.filter(e=>e.kind!=='none').map(e=>e.strength))),
 dryYears:pick(r=>r.dryYears),dryRun:distribution(rows.flatMap(r=>r.dryRuns)),coldYears:pick(r=>r.coldYears),coldRun:distribution(rows.flatMap(r=>r.coldRuns)),maxYearChange:Math.max(...rows.map(r=>r.maxYearChange)),
 byBiome:Object.fromEntries(BIOME_KINDS.map(b=>{const rs=rows.filter(r=>r.biome===b);return [b,Object.fromEntries(['kappa','kappaHalf'].map(k=>[k,{fixed:[0,1].map(i=>r3(mean(rs.map(r=>r[k].fixed[i])))),mean:[0,1].map(i=>r3(mean(rs.map(r=>r[k].mean[i])))),
  min:[0,1].map(i=>r3(Math.min(...rs.map(r=>r[k].min[i])))),below90:[0,1].map(i=>r3(mean(rs.map(r=>r[k].below90[i])))),below70:[0,1].map(i=>r3(mean(rs.map(r=>r[k].below70[i]))))}]))];}))};
const results={issue:144,stage:'s2-climate-survey',horizon:H,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),summary,worlds:rows,failures};
const json=JSON.stringify(results);await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:createHash('sha256').update(json).digest('hex'),results},null,1)+'\n');
console.log(JSON.stringify({type:'issue144-s2-climate',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:rows.length,out}));
if(failures.length)process.exitCode=1;
