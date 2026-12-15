// Issue #40 D5-3c-1: identity and time of prototype P4 (e1-indexed.mjs) against the production associationsE1 (dist/).
//   node prototypes/d5-3c/compare-e1.mjs SAVE.txt ...   [STEP=37]
// Identity: JSON of the derived view equal at every STEP-th year from 0 to the latest, at the latest year, and at each
// series boundary year ±1 of the latest view. Time: median of 7 runs at the latest year, production and prototype alternating.
// Output: artifacts/issue40-d5-3c/proto-e1.json
import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {performance} from 'node:perf_hooks';
import {makeIndexedE1} from './e1-indexed.mjs';
const D=path.resolve('dist'),imp=p=>import(path.join(D,p)),STEP=Number(process.env.STEP??37);
const E=await imp('story/association-e1.js'),{episodesAt}=await imp('story/episodes.js');
const {openWorldSaveText}=await imp('story/production-storage.js'),{restoreWorldSaveV11}=await imp('story/world-save-v11.js'),V=await imp('story/world-view.js');
const indexed=makeIndexedE1({episodesAt,E1_GROUPING_YEARS:E.E1_GROUPING_YEARS,E1_SITE_NAMES:E.E1_SITE_NAMES});
const rows=[];
for(const file of process.argv.slice(2)){const s=V.architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(await readFile(file,'utf8')))).state;
 const latest=s.observation?.confirmedThrough??s.year,base=E.associationsE1(s,latest);
 const years=new Set([latest]);for(let y=0;y<=latest;y+=STEP)years.add(y);for(const x of base.series)for(const y of [x.first-1,x.first,x.last,x.last+1,x.last+E.E1_GROUPING_YEARS,x.last+E.E1_GROUPING_YEARS+1])if(y>=0&&y<=latest)years.add(y);
 const mismatches=[];for(const y of years)if(JSON.stringify(E.associationsE1(s,y))!==JSON.stringify(indexed(s,y)))mismatches.push(y);
 const a=[],b=[];for(let i=0;i<7;i++){let t=performance.now();E.associationsE1(s,latest);a.push(performance.now()-t);t=performance.now();indexed(s,latest);b.push(performance.now()-t);}
 const med=x=>+[...x].sort((p,q)=>p-q)[3].toFixed(1);
 rows.push({file:path.basename(file),latest,records:s.history.length,series:base.series.length,yearsCompared:years.size,mismatches,productionMs:med(a),prototypeMs:med(b),productionMax:+Math.max(...a).toFixed(1),prototypeMax:+Math.max(...b).toFixed(1)});
 console.error(JSON.stringify(rows.at(-1)));}
await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile('artifacts/issue40-d5-3c/proto-e1.json',JSON.stringify(rows,null,1));
