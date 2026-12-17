// Issue #40 D5-3c-0 (docs/issue40-d5-3c-performance-inventory.md): Node-side timings of the production world — the
// progression (areas G), the v11 save and open path step by step (area S), sizes, record counts and heap — for one seed at
// the checkpoint years. Read-only: the code under test is dist/ of this checkout (or DIST=<other dist>); nothing is written
// but the JSON result. Each step is repeated REPS times on the same immutable world (the first run is reported apart as the
// cold run; median/min/max over the warm runs).
//   node --expose-gc scripts/perf-issue40-d5-3c-node.mjs SEED [YEARS=0,1000,3000,5000,10000] [REPS=5] [PROFILE=10000]
// PROFILE=<year>: also records a CPU profile of the checked save and of the open at that year (summarised by function).
// Output: artifacts/issue40-d5-3c/node-<seed>.json
import {performance} from 'node:perf_hooks';import {writeFile,mkdir} from 'node:fs/promises';import {execSync} from 'node:child_process';
import {Session} from 'node:inspector/promises';import os from 'node:os';import path from 'node:path';
import {summarizeProfile} from './lib/perf-profile.mjs';
const DIST=path.resolve(process.env.DIST??'dist'),seed=Number(process.argv[2]??3);
const YEARS=(process.env.YEARS??'0,1000,3000,5000,10000').split(',').map(Number),REPS=Number(process.env.REPS??5),PROFILE=process.env.PROFILE?Number(process.env.PROFILE):null;
const imp=p=>import(path.join(DIST,p));
const {createCivilizationV2World,advanceCivilizationV2World}=await imp('story/civilization-rule-v2.js');
const V11=await imp('story/world-save-v11.js'),ENV=await imp('story/world-save-envelope.js'),ST=await imp('story/production-storage.js');
const {terrainProductionWireInternal}=await imp('terrain/terrain-production-wire-v1.js');
const {worldClimate,worldFlora}=await imp('climate/climate-world-v1.js');
const enc=new TextEncoder(),bytes=t=>enc.encode(t).length,gc=globalThis.gc??(()=>{});
const stats=a=>{const s=[...a].sort((x,y)=>x-y),q=p=>s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))];return {n:s.length,median:+q(.5).toFixed(1),min:+s[0].toFixed(1),max:+s.at(-1).toFixed(1),...(s.length>=10?{p95:+q(.95).toFixed(1)}:{})};};
async function repeat(f,reps=REPS){const t=[];let v;for(let i=0;i<reps;i++){const t0=performance.now();v=await f();t.push(performance.now()-t0);}return {cold:+t[0].toFixed(1),warm:stats(t.length>1?t.slice(1):t),value:v};}
const heapMiB=()=>{gc();return +(process.memoryUsage().heapUsed/1048576).toFixed(1);};
function counts(w){const s=w.terrain.review.state,ep=s.episodes??{};
 return {year:s.year,pending:!!s.pending,records:s.history.length,births:w.architecture.births.length,
  rebuiltBirths:w.architecture.births.filter(b=>b.rebuild).length,placements:w.terrain.review.placements?.length??null,
  housingBlocks:s.housing?.blocks?.length??null,housingEvents:s.housing?.events?.length??null,publicSpaces:Array.isArray(s.publicSpaces)?s.publicSpaces.length:Object.keys(s.publicSpaces??{}).length,
  memoryLog:s.memory?.log?.length??null,episodes:Object.fromEntries(Object.entries(ep).map(([k,v])=>[k,Array.isArray(v)?v.length:v&&typeof v==='object'?Object.keys(v).length:v])),
  interaction:Object.fromEntries(Object.entries(w.architecture.interaction??{}).map(([k,v])=>[k,Array.isArray(v)?v.length:typeof v]))};}
async function profiled(f){const s=new Session();s.connect();await s.post('Profiler.enable');await s.post('Profiler.setSamplingInterval',{interval:100});await s.post('Profiler.start');
 const t0=performance.now();await f();const ms=performance.now()-t0;const {profile}=await s.post('Profiler.stop');s.disconnect();return {ms:Math.round(ms),...summarizeProfile(profile,{top:30})};}

const out={script:'perf-issue40-d5-3c-node',commit:execSync('git rev-parse --short HEAD').toString().trim(),dist:DIST,
 srcIdentity:execSync('git rev-parse HEAD:src').toString().trim(),seed,reps:REPS,
 env:{node:process.version,os:`${os.type()} ${os.release()}`,cpu:os.cpus()[0]?.model,cores:os.cpus().length,memGiB:Math.round(os.totalmem()/2**30),gcExposed:Boolean(globalThis.gc)},rows:[]};
let w=await createCivilizationV2World(seed),at=0;
for(const year of YEARS){
 // The world ends at year 10000 (advanceTerrainProductionWorld refuses to go past it), so at the last year the progression
 // is measured from year-10 instead (advanceFromYear says which world the advance timings start from).
 let reachMs=0;const base=Math.min(year,10000-10),reach=async to=>{const t0=performance.now();w=await advanceCivilizationV2World(w,to-at,'automatic');at=to;reachMs+=Math.round(performance.now()-t0);};
 if(base>at)await reach(base);
 // G: one more year and ten more years from this world (the world is immutable; each run starts from it)
 const advance1=(await repeat(()=>advanceCivilizationV2World(w,1,'automatic'),Math.max(REPS,10))).warm;
 const advance10=(await repeat(()=>advanceCivilizationV2World(w,10,'automatic'),3)).warm;
 if(year>at)await reach(year);
 const row={...counts(w),reachFromPreviousMs:reachMs,heapWithWorldMiB:heapMiB(),advanceFromYear:base,advance1,advance10};
 // S: the save path step by step (what prepareCheckedWorldSave and openWorldSaveText do, in the same order)
 const wireR=await repeat(()=>terrainProductionWireInternal(w.terrain));
 const climateR=await repeat(()=>worldClimate(w)),floraR=await repeat(()=>worldFlora(w));
 const derivedR=await repeat(()=>V11.derivedHashesOf(w));
 const prepR=await repeat(()=>V11.prepareWorldSaveV11(w)),packet=prepR.value;
 const plain=JSON.stringify(packet);
 const stringifyR=await repeat(()=>JSON.stringify(packet));
 const encR=await repeat(()=>ENV.encodeWorldSaveV11(packet)),encoded=encR.value;
 const stored=encoded.json;
 const decR=await repeat(()=>ENV.decodeWorldSaveText(stored));
 const parseR=await repeat(()=>JSON.parse(decR.value.text));
 const readR=await repeat(()=>V11.readWorldSaveV11(JSON.parse(decR.value.text)));
 const restored=V11.restoreWorldSaveV11(readR.value);
 const cmpR=await repeat(()=>V11.compareRestoredWorldInternal(w,restored));
 const checkedR=await repeat(()=>ST.prepareCheckedWorldSave(w));
 const openR=await repeat(async()=>V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored)));
 row.save={plainBytes:bytes(plain),storedBytes:bytes(stored),storedMode:decR.value.mode,
  wire:wireR.warm,climate:climateR.warm,flora:floraR.warm,derivedHashes:derivedR.warm,prepare:prepR.warm,stringify:stringifyR.warm,
  encode:encR.warm,decode:decR.warm,parse:parseR.warm,read:readR.warm,compare:cmpR.warm,checkedSaveTotal:{cold:checkedR.cold,...checkedR.warm},
  openTotal:{cold:openR.cold,...openR.warm}};
 row.heapAfterSaveMiB=heapMiB();
 if(PROFILE===year){row.profile={checkedSave:await profiled(()=>ST.prepareCheckedWorldSave(w)),open:await profiled(async()=>V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored)))};}
 out.rows.push(row);await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile(`artifacts/issue40-d5-3c/node-${seed}${process.env.TAG?'-'+process.env.TAG:''}.json`,JSON.stringify(out,null,1));console.error(seed,year,JSON.stringify({records:row.records,births:row.births,advance1:row.advance1.median,checked:row.save.checkedSaveTotal.median,open:row.save.openTotal.median,read:row.save.read.median,kib:Math.round(row.save.storedBytes/1024)}));
}
await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile(`artifacts/issue40-d5-3c/node-${seed}${process.env.TAG?'-'+process.env.TAG:''}.json`,JSON.stringify(out,null,1));
