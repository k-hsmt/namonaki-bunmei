// Issue #40 D5-3a (docs/issue40-d5-design.md §20.7, §21.9): size and time of the v11 save in Node. Read-only: nothing is
// written to a browser. Usage (after npm run build):
//   node scripts/measure-issue40-d5-3a-save.mjs select [FROM] [TO]   reference A's 70 worlds at 5000 years: plain v11 size
//   node scripts/measure-issue40-d5-3a-save.mjs measure SEED [YEARS...]   default years 5000 10000
// select prints one JSON line per world; measure prints one per year: the plain packet, the stored string (gzip envelope,
// CompressionStream as in the browser), and the times of preparing, the pre-write check (prepareCheckedWorldSave: encode,
// decode the stored string, read, restore, compare) and of opening the stored string (decode, read, restore).
import {performance} from 'node:perf_hooks';
const D=new URL('../dist',import.meta.url).href;
const {createCivilizationV2World,advanceCivilizationV2World}=await import(D+'/story/civilization-rule-v2.js');
const {prepareWorldSaveV11,restoreWorldSaveV11}=await import(D+'/story/world-save-v11.js');
const {prepareCheckedWorldSave,openWorldSaveText}=await import(D+'/story/production-storage.js');
const {BIOME_KINDS}=await import(D+'/climate/initial-climate-v1.js');
const enc=new TextEncoder(),bytes=t=>enc.encode(t).length;
const [mode,...args]=process.argv.slice(2);
const time=async f=>{const t=performance.now();const v=await f();return [v,Math.round(performance.now()-t)];};

if(mode==='select'){
 // Reference A's cases, exactly as scripts/audit-issue40-d5-reference.mjs builds them (acceptance 1..10 per biome).
 const {allocateSeeds}=await import('./lib/history40-measures.mjs'),allocation=allocateSeeds({tuning:10,acceptance:20});
 const cases=BIOME_KINDS.flatMap(b=>allocation.biomes[b].acceptance.slice(0,10).map((seed,rank)=>({id:`${b}-${rank+1}`,seed})));
 const from=Number(args[0]??0),to=Number(args[1]??cases.length);
 for(const c of cases.slice(from,to)){
  const [w,genMs]=await time(async()=>advanceCivilizationV2World(await createCivilizationV2World(c.seed),5000,'automatic'));
  const packet=await prepareWorldSaveV11(w);
  console.log(JSON.stringify({...c,year:w.terrain.review.state.year,plainBytes:bytes(JSON.stringify(packet)),genMs}));
 }
}else if(mode==='measure'){
 const seed=Number(args[0]),years=(args.length>1?args.slice(1):['5000','10000']).map(Number);
 let w=await createCivilizationV2World(seed);
 for(const year of years){
  w=await advanceCivilizationV2World(w,year-w.terrain.review.state.year,'automatic');
  const [packet,prepareMs]=await time(()=>prepareWorldSaveV11(w));
  const [checked,checkedMs]=await time(()=>prepareCheckedWorldSave(w));
  const text=checked.stored??checked.file;
  const [restored,openMs]=await time(async()=>restoreWorldSaveV11(await openWorldSaveText(text)));
  const s=w.terrain.review.state;
  console.log(JSON.stringify({seed,year:s.year,pending:!!s.pending,records:s.history.length,
   plainBytes:bytes(checked.file),storedBytes:checked.stored===null?null:bytes(checked.stored),
   prepareMs,saveWithCheckMs:checkedMs,openMs,sameYear:restored.terrain.review.state.year===s.year,
   heapMiB:Math.round(process.memoryUsage().heapUsed/1048576),packetKeys:Object.keys(packet).length}));
 }
}else{console.error('usage: select [FROM] [TO] | measure SEED [YEARS...]');process.exit(2);}
