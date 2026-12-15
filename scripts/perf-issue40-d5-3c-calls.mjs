// Issue #40 D5-3c-0: how many times each function of dist/ runs in one operation (V8 precise coverage with call counts),
// to find repeated work in the save, the open and the year step. Counting changes V8's optimisation, so the times printed
// here are not performance measurements (use perf-issue40-d5-3c-node.mjs for those). For an async function V8 counts each
// resumption after an await as well, so its count is an upper bound, not the number of calls; counts of sync functions are exact.
//   node scripts/perf-issue40-d5-3c-calls.mjs SEED YEAR   -> artifacts/issue40-d5-3c/calls-<seed>-<year>.json
import {Session} from 'node:inspector/promises';import {writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {execSync} from 'node:child_process';
const seed=Number(process.argv[2]??3),year=Number(process.argv[3]??1000);
const D=path.resolve('dist');const imp=p=>import(path.join(D,p));
const {createCivilizationV2World,advanceCivilizationV2World}=await imp('story/civilization-rule-v2.js');
const V11=await imp('story/world-save-v11.js'),ST=await imp('story/production-storage.js');
const s=new Session();s.connect();await s.post('Profiler.enable');await s.post('Profiler.startPreciseCoverage',{callCount:true,detailed:false});
const snapshot=async()=>{const {result}=await s.post('Profiler.takePreciseCoverage');const m=new Map();
 for(const sc of result){if(!sc.url.includes('/dist/'))continue;const file=sc.url.split('/dist/')[1];
  for(const f of sc.functions){const c=f.ranges[0]?.count??0;if(!c)continue;const k=`${f.functionName||'(anonymous)'} ${file}@${f.ranges[0].startOffset}`;m.set(k,(m.get(k)??0)+c);}}return m;};
// takePreciseCoverage resets the counters, so each operation is counted alone
const counted=async f=>{await snapshot();await f();const m=await snapshot();return [...m].sort((a,b)=>b[1]-a[1]);};
let w=await createCivilizationV2World(seed);w=await advanceCivilizationV2World(w,year,'automatic');
const stored=(await ST.prepareCheckedWorldSave(w)).stored;
const ops={
 prepare:await counted(()=>V11.prepareWorldSaveV11(w)),
 checkedSave:await counted(()=>ST.prepareCheckedWorldSave(w)),
 open:await counted(async()=>V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored))),
 advance1:await counted(()=>advanceCivilizationV2World(w,1,'automatic')),
};
const KEY=/^(verifyTerrainEvolutionInternal|validateRiverReaches|rasterizeRecordShapes|validateTerrainRecord|validateGeneratedBridgeLedger|terrainHash|terrainRevisionHash|terrainRevisionCanonical|validateGeneratedSaveDraft|restoreGeneratedSaveDraft|parseProductionV6Async|productionCandidate|validateEconomicProductionSave|validateCivilizationV2State|restoreArchitectureWorldInternal|derivedHashesOf|worldClimate|worldFlora|birthsFor|mergeBirths|terrainProductionWireInternal|compareRestoredWorldInternal|readWorldSaveV11|prepareWorldSaveV11|ownTerrainProductionWorldInternal|validateDecodedReviewPartsInternal|reviewFromParts|runAnnualTerrainKernelInternal|advanceArchitectureWorld|groundReachParents|deepFreeze|own|validatePlans) /;
const out={commit:execSync('git rev-parse --short HEAD').toString().trim(),seed,year,records:w.terrain.review.state.history.length,ops:{}};
for(const [k,list] of Object.entries(ops))out.ops[k]={key:list.filter(([n])=>KEY.test(n)).map(([n,c])=>({fn:n,calls:c})),top:list.slice(0,25).map(([n,c])=>({fn:n,calls:c}))};
await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile(`artifacts/issue40-d5-3c/calls-${seed}-${year}.json`,JSON.stringify(out,null,1));
for(const [k,v] of Object.entries(out.ops)){console.log('==',k);for(const x of v.key)console.log(String(x.calls).padStart(9),x.fn);}
