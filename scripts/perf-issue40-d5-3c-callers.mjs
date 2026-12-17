// Issue #40 D5-3c-0 (docs/issue40-d5-3c-performance-inventory.md), area S: through which callers the open of a v11 slot
// string reaches the expensive validators (sampled CPU profile, 50 µs; the time of each caller path, not a call count —
// perf-issue40-d5-3c-calls.mjs gives the counts). Read-only.
//   node scripts/perf-issue40-d5-3c-callers.mjs FILE [OP=open|checked]  -> artifacts/issue40-d5-3c/callers-<basename>-<op>.json
import {Session} from 'node:inspector/promises';import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';
const D=path.resolve('dist'),imp=p=>import(path.join(D,p)),file=process.argv[2],OP=process.argv[3]??'open';
const ST=await imp('story/production-storage.js'),V11=await imp('story/world-save-v11.js');
const stored=await readFile(file,'utf8');
const TARGETS=['validateRiverReaches','rasterizeRecordShapes','validateTerrainRecord','validateGeneratedBridgeLedger','validateGeneratedSaveDraft','validateDecodedReviewPartsInternal','reviewFromParts','validateEconomicProductionSave','verifyTerrainEvolutionInternal','restoreArchitectureWorldInternal','derivedHashesOf','compareRestoredWorldInternal','verifyRecordedEconomyInternal','replayHistory','parseProductionV6Async','productionCandidate','reviewBaseHash','terrainRevisionHash','validateCoupledVegetation','decodeReviewPartsInternal'];
// warm up once (module caches, JIT)
const world=V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored));
const s=new Session();s.connect();await s.post('Profiler.enable');await s.post('Profiler.setSamplingInterval',{interval:50});await s.post('Profiler.start');
if(OP==='open')V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored));else await ST.prepareCheckedWorldSave(world);
const {profile}=await s.post('Profiler.stop');s.disconnect();
const byId=new Map(profile.nodes.map(n=>[n.id,n])),parent=new Map();for(const n of profile.nodes)for(const c of n.children??[])parent.set(c,n.id);
const dt=new Map();profile.samples.forEach((id,i)=>dt.set(id,(dt.get(id)??0)+(profile.timeDeltas[i]??0)/1000));
const label=n=>{const f=n.callFrame;return `${f.functionName||'(anonymous)'} ${f.url.split('/dist/')[1]??f.url.split('/').pop()}:${f.lineNumber+1}`;};
// inclusive time of each node
const incl=new Map();const visit=id=>{const n=byId.get(id);let t=dt.get(id)??0;for(const c of n.children??[])t+=visit(c);incl.set(id,t);return t;};visit(profile.nodes[0].id);
const out={file,op:OP,totalMs:+[...dt.values()].reduce((a,b)=>a+b,0).toFixed(1),targets:{}};
for(const t of TARGETS){const paths=new Map();
 for(const n of profile.nodes){if(n.callFrame.functionName!==t)continue;
  // skip nested recursion: count a node only if no ancestor is the same function
  let p=parent.get(n.id),nested=false;const chain=[];while(p!==undefined){const pn=byId.get(p);if(pn.callFrame.functionName===t)nested=true;if(chain.length<6&&pn.callFrame.functionName)chain.push(label(pn));p=parent.get(p);}
  if(nested)continue;const key=chain.join(' < ');paths.set(key,(paths.get(key)??0)+incl.get(n.id));}
 const list=[...paths].map(([path,ms])=>({ms:+ms.toFixed(1),path})).sort((a,b)=>b.ms-a.ms);
 out.targets[t]={ms:+list.reduce((a,x)=>a+x.ms,0).toFixed(1),paths:list};}
await mkdir('artifacts/issue40-d5-3c',{recursive:true});const dest=`artifacts/issue40-d5-3c/callers-${path.basename(file,'.txt')}-${OP}.json`;await writeFile(dest,JSON.stringify(out,null,1));
console.error(OP,out.totalMs,'ms');for(const [t,v] of Object.entries(out.targets))console.error(t.padEnd(36),String(v.ms).padStart(8),'ms',v.paths.length,'paths');
