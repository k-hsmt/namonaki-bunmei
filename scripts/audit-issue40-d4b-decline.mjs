/**
 * Issue #40 D4b (comparison review §14, Q6 and the additional checks): read-only measurement, 70 worlds × 5000 years,
 * full path, automatic choices; runs base, xkc, p1 and p134 (the next comparison's base: P1 + P3 + P4).
 *
 *  1. the existing decline conditions of buildings, housing, practices and scale against the districts' coverage:
 *     coverage distribution, consecutive shortage years (coverage < 0.90; the economy's shortageYears), the years that
 *     meet each condition, the years from a shortage back to coverage ≥ 0.95, and the records that followed;
 *  2. #34 on the harvest: the irrigation's yearly modifier of the river district (gain and cost in bp, from the
 *     economic coupling's receipts), drought's cut of the harvest factor, and the long-term climate (humidity);
 *  3. the land ratio again: people over what the land feeds in the late years' actual mean harvest factor
 *     (Σ land × yield × factor), next to the earlier measure (people over the harvest of the people at factor 1);
 *  4. the inputs of the D4a supports (trade share, trade network, archive, practices) behind knowledge and exchange;
 *  5. the population series: fall years, the largest fall within 100 years, recovery from it, the yearly CV within a
 *     world (development, decline and recovery of each world, not only the differences between worlds).
 * Nothing here changes a world. Shards: HISTORY40_D4BD_SHARD=i/n, then HISTORY40_D4BD_MERGE=n.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {regionalHarvestFactors} from '../dist/story/regional-economy.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {MEASURE_ID,allocateSeeds,distribution,recordClass} from './lib/history40-measures.mjs';

const out='artifacts/history40-d4b-decline',quick=process.env.HISTORY40_D4BD_QUICK==='1';
const [shard,shards]=(process.env.HISTORY40_D4BD_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4BD_MERGE??0);
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,LATE=quick?500:2000;
const D3E='hardship-linked+decisions-d2b+episodes-all-d3e';
const RUNS={base:D3E,xkc:`${D3E}+indicators-d4a-xkc`,p1:`${D3E}+population-d4b-p1`,p134:`${D3E}+population-d4b-p134`};
const LAND=[55000,17500,38000],YIELD=[1.2,1.1,1.15];
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex');
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const sd=a=>{const m=mean(a);return a.length?Math.sqrt(mean(a.map(v=>(v-m)**2))):null;};
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));

async function run(c,policy){
 const caps=[],receipts=[];let w=await createReviewWorld(c.seed,policy);
 const o={economy:x=>caps.push(x),indicators:r=>receipts.push(r)};
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',{economy:o.economy}):await advanceReviewWorld(w,HORIZON-s.year,'automatic',o);}
 return {w,s:w.terrain.review.state,caps,receipts};
}

/** the longest run and the count of years of a condition */
const runs=flags=>{let best=0,cur=0,n=0;for(const f of flags){cur=f?cur+1:0;if(f)n++;best=Math.max(best,cur);}return {years:n,longest:best};};

function measure(c,name,r){
 const {s,caps,receipts,w}=r,years=receipts.filter(x=>x.kind==='year');
 check(caps.length===HORIZON,`${c.id} ${name}: ${caps.length} economy captures`);
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const dist=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population));
 const coh=Array.from({length:HORIZON+1},(_,y)=>s.observation.metrics.values[y]?.[1]);
 // --- 1. decline conditions (the economy's coverage and shortageYears after each year) ---
 const district=[0,1,2].map(i=>{
  const cov=caps.map(x=>x.economy.districts[i].coverage??1),sy=caps.map(x=>x.economy.districts[i].shortageYears),Y=caps.map(x=>x.year);
  const rec=[];for(let k=0;k<cov.length;k++)if(cov[k]<.90){let j=k;while(j<cov.length&&cov[j]<.95)j++;rec.push(j-k);k=j;}
  return {mean:r3(mean(cov)),sd:r3(sd(cov)),below90:r3(cov.filter(v=>v<.90).length/cov.length),below85:r3(cov.filter(v=>v<.85).length/cov.length),below76:r3(cov.filter(v=>v<.76).length/cov.length),
   shortageLongest:Math.max(0,...sy),
   // settlement: building abandoned (every 8 years at most); housing occupied → underused: coverage < .85 and shortageYears ≥ 5
   abandonOrUnderused:runs(cov.map((v,k)=>v<.85&&sy[k]>=5)).years,
   // housing underused → vacated: coverage < .76 and shortageYears ≥ 9; damaged → ruined: < .78 and ≥ 8
   vacated:runs(cov.map((v,k)=>v<.76&&sy[k]>=9)).years,
   // scale: contraction is coverage < .75 (or people under the scale's floor) for 18 years
   contraction75:runs(cov.map(v=>v<.75)).longest,
   // practices: strain grows while coverage < .85 and cohesion < 52; a practice ends at strain 15 (or people < 60)
   strainLongest:runs(cov.map((v,k)=>v<.85&&(coh[Y[k]]??100)<52)).longest,
   recovery:{episodes:rec.length,years:r3(mean(rec)),max:rec.length?Math.max(...rec):null},
   peopleOverLand:r3(mean(dist.slice(-LATE).map(p=>p[i]/LAND[i])))};
 });
 const kinds={};for(const h of s.history){const k=recordClass(h);kinds[k]=(kinds[k]??0)+1;}
 const scaleDown=s.history.filter(h=>/と呼ばれるようになる$/.test(h.title)&&(h.causes??[]).includes('人口減少または食糧不足の長期化')).length;
 // --- 2. #34: irrigation's modifier on the river district, drought, climate ---
 const ec=w.terrain.economicCoupling,rs=ec?.receipts??[];
 const net=rs.map(x=>x.gainBp-x.costBp),drought=rs.map(x=>x.input[1]);
 const env=w.terrain.environment;
 const irrigation={years:rs.length,introducedYear:ec?.introducedYear??null,gainYears:r3(rs.filter(x=>x.gainBp>0).length/Math.max(1,rs.length)),costYears:r3(rs.filter(x=>x.costBp>0).length/Math.max(1,rs.length)),
  meanGainBp:r3(mean(rs.map(x=>x.gainBp))),meanCostBp:r3(mean(rs.map(x=>x.costBp))),meanNetBp:r3(mean(net)),minNetBp:rs.length?Math.min(...net):null,maxNetBp:rs.length?Math.max(...net):null,
  droughtYears:r3(drought.filter(d=>d>0).length/Math.max(1,drought.length)),droughtCut:r3(mean(drought.map(d=>Math.min(d,.5)*.2))),
  humidity:env?{targets:env.targets.length,min:Math.min(...env.targets.map(t=>t.humidity)),max:Math.max(...env.targets.map(t=>t.humidity)),mean:r3(mean(env.targets.map(t=>t.humidity))),
   temperatureMin:Math.min(...env.targets.map(t=>t.temperature)),temperatureMax:Math.max(...env.targets.map(t=>t.temperature)),climateStart:env.climateStart??null}:null};
 // the year's actual harvest factors (the hash, drought, the irrigation on the river district); P2 is not in these runs
 const byYear=new Map(rs.map(x=>[x.year,x]));
 const factors=Array.from({length:HORIZON},(_,k)=>{const y=k+1,x=byYear.get(y);check(!!x,`${c.id} ${name}: no economic receipt in ${y}`);const f=regionalHarvestFactors(y,s.seed,x?.input[1]??0);f[0]=f[0]*(1+((x?.gainBp??0)-(x?.costBp??0))/10000);return f;});
 const lateF=[0,1,2].map(i=>mean(factors.slice(-LATE).map(f=>f[i])));
 const landCapacity=[0,1,2].reduce((a,i)=>a+LAND[i]*YIELD[i]*lateF[i],0);
 const landFed1=dist.map(p=>p.reduce((a,v,i)=>a+Math.min(v,LAND[i])*YIELD[i],0));
 // --- 4. supports' inputs (with a D4a setting) ---
 const inputs=years.map(y=>y.inputs).filter(Boolean),late=a=>a.slice(-LATE);
 const supportInputs=inputs.length?{tradeShare:r3(mean(late(inputs).map(i=>i.tradeShare))),tradeNetwork:r3(mean(late(inputs).map(i=>i.tradeNetwork))),archive:r3(mean(late(inputs).map(i=>i.archive))),practicesActive:r3(mean(late(inputs).map(i=>i.practicesActive))),
  exchange:r3(mean(late(years).map(y=>y.supports.exchange).filter(v=>v!==undefined))),knowledge:r3(mean(late(years).map(y=>y.supports.knowledge).filter(v=>v!==undefined)))}:null;
 const tradedYears=r3(mean([0,1].map(j=>late(caps).filter(x=>x.traded[j]>0).length/LATE))),imports=r3(mean(late(caps).map(x=>x.economy.imports.reduce((a,b)=>a+b,0))));
 // --- 5. the population of the world over time ---
 let maxFall=0,maxFallAt=null;for(let y=1100;y<=HORIZON;y++){const peak=Math.max(...pop.slice(y-100,y));const f=1-pop[y]/peak;if(f>maxFall){maxFall=f;maxFallAt=y;}}
 let recoverIn=null;if(maxFallAt!==null){const peak=Math.max(...pop.slice(maxFallAt-100,maxFallAt));const j=pop.slice(maxFallAt).findIndex(v=>v>=.95*peak);recoverIn=j<0?null:j;}
 const falls10=[];for(let y=1010;y<=HORIZON;y+=10)falls10.push(pop[y]<pop[y-10]);
 const food=Array.from({length:HORIZON},(_,k)=>s.observation.metrics.values[k+1][0]);
 const lateMean=mean(late(pop)),conv=pop.findIndex(v=>Math.abs(v-lateMean)/lateMean<.05);
 const series={late:Math.round(lateMean),withinCv:r3(sd(pop.slice(1000))/mean(pop.slice(1000))),convergence:conv,fallYears:r3(pop.slice(1001).filter((v,k)=>v<pop[1000+k]).length/(HORIZON-1000)),
  decadeFalls:r3(falls10.filter(Boolean).length/falls10.length),maxFall100:r3(maxFall),maxFallAt,recoverIn,
  food:{sd:r3(sd(food.slice(1000))),p10:r3([...food.slice(1000)].sort((a,b)=>a-b)[Math.floor(.1*(HORIZON-1000))]),p90:r3([...food.slice(1000)].sort((a,b)=>a-b)[Math.floor(.9*(HORIZON-1000))])}};
 return {district,records:{abandoned:kinds['building-abandoned']??0,reused:kinds['building-reused']??0,housingVacated:kinds['housing-vacated']??0,housingRuined:kinds['housing-ruined']??0,practiceLost:kinds['society-practice-lost']??0,scaleDown,shortageRecords:s.history.filter(h=>/の食糧不足が続く$/.test(h.title)).length},
  irrigation,land:{lateFactor:lateF.map(r3),capacity:Math.round(landCapacity),ratioActual:r3(lateMean/landCapacity),ratioEarlier:r3(mean(late(pop).map((v,k)=>v/late(landFed1)[k])))},
  supportInputs,trade:{tradedYears,imports},series};
}

async function runWorld(c){
 const row={id:c.id,biome:c.biome,seed:c.seed,runs:{}},t=performance.now();
 for(const [name,policy] of Object.entries(RUNS)){
  try{row.runs[name]={status:'ok',...measure(c,name,await run(c,policy))};}catch(e){check(false,`${c.id} ${name}: ${e.message}`);row.runs[name]={status:'failed',error:String(e.message)};}
 }
 console.log(c.id,'seed',c.seed,Math.round(performance.now()-t)+'ms',Object.entries(row.runs).map(([k,v])=>v.status!=='ok'?`${k}:FAILED`:`${k}:${v.series.late}/${v.land.ratioActual}`).join(' '));
 return row;
}

let worlds=[];
if(merge){for(let i=0;i<merge;i++){const part=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));worlds.push(...part.worlds);failures.push(...part.failures);}
 const order=new Map(cases.map((c,i)=>[c.id,i]));worlds.sort((x,y)=>order.get(x.id)-order.get(y.id));}
else{const mine=cases.filter((_,i)=>i%shards===shard);for(const c of mine)worlds.push(await runWorld(c));
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({worlds,failures}));
  console.log(JSON.stringify({type:'issue40-d4b-decline-shard',shard,failures:failures.length,worlds:worlds.length}));process.exit(failures.length?1:0);}}

function summaryOf(name){
 const ok=worlds.filter(w=>w.runs[name]?.status==='ok').map(w=>w.runs[name]),pick=f=>distribution(ok.map(f).filter(x=>x!==null&&x!==undefined&&Number.isFinite(x)));
 return {worlds:ok.length,
  district:[0,1,2].map(i=>Object.fromEntries(['mean','sd','below90','below85','below76','shortageLongest','abandonOrUnderused','vacated','contraction75','strainLongest','peopleOverLand'].map(k=>[k,pick(r=>r.district[i][k])]).concat([['recoveryYears',pick(r=>r.district[i].recovery.years)],['recoveryEpisodes',pick(r=>r.district[i].recovery.episodes)]]))),
  records:Object.fromEntries(Object.keys(ok[0]?.records??{}).map(k=>[k,pick(r=>r.records[k])])),
  irrigation:Object.fromEntries(['introducedYear','gainYears','costYears','meanGainBp','meanCostBp','meanNetBp','minNetBp','maxNetBp','droughtYears','droughtCut'].map(k=>[k,pick(r=>r.irrigation[k])]).concat([['humidityMin',pick(r=>r.irrigation.humidity?.min)],['humidityMax',pick(r=>r.irrigation.humidity?.max)],['humidityMean',pick(r=>r.irrigation.humidity?.mean)]])),
  land:{capacity:pick(r=>r.land.capacity),ratioActual:pick(r=>r.land.ratioActual),ratioEarlier:pick(r=>r.land.ratioEarlier),lateFactor:[0,1,2].map(i=>pick(r=>r.land.lateFactor[i]))},
  supportInputs:Object.fromEntries(['tradeShare','tradeNetwork','archive','practicesActive','exchange','knowledge'].map(k=>[k,pick(r=>r.supportInputs?.[k])])),
  trade:{tradedYears:pick(r=>r.trade.tradedYears),imports:pick(r=>r.trade.imports)},
  series:{late:pick(r=>r.series.late),withinCv:pick(r=>r.series.withinCv),convergence:pick(r=>r.series.convergence),fallYears:pick(r=>r.series.fallYears),decadeFalls:pick(r=>r.series.decadeFalls),maxFall100:pick(r=>r.series.maxFall100),
   recoverIn:pick(r=>r.series.recoverIn),unrecovered:ok.filter(r=>r.series.maxFallAt!==null&&r.series.recoverIn===null).length,foodSd:pick(r=>r.series.food.sd),foodP10:pick(r=>r.series.food.p10),foodP90:pick(r=>r.series.food.p90)}};
}
const results={issue:40,stage:'D4b-decline',measureId:MEASURE_ID,quick,horizon:HORIZON,late:LATE,runs:RUNS,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:Object.fromEntries(Object.keys(RUNS).map(k=>[k,summaryOf(k)])),worlds,failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results);
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime:{finishedAt:new Date().toISOString(),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`},results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4b-decline',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),out}));
if(failures.length)process.exitCode=1;
