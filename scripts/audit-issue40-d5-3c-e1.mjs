// Issue #40 D5-3c-2 (P4, docs/issue40-d5-3c-design.md §13.1): E1 of the build before the change and of the current build,
// compared at EVERY integer year from 0 to the latest confirmed year of each save (deep equality of the JSON).
//   node scripts/audit-issue40-d5-3c-e1.mjs BEFORE_DIST SAVE.txt ... [OUT=artifacts/issue40-d5-3c/e1-all-years-<name>.json]
// The state of both is the same object (read once with the current build); E1 reads it only.
import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {performance} from 'node:perf_hooks';
const [beforeDir,...files]=process.argv.slice(2);if(!beforeDir||!files.length)throw Error('usage: BEFORE_DIST SAVE.txt ...');
const before=await import(path.join(path.resolve(beforeDir),'story/association-e1.js'));
const after=await import(path.resolve('dist/story/association-e1.js'));
const {openWorldSaveText}=await import(path.resolve('dist/story/production-storage.js')),{restoreWorldSaveV11}=await import(path.resolve('dist/story/world-save-v11.js')),{architectureProductionSession}=await import(path.resolve('dist/story/world-view.js'));
for(const file of files){
 const s=architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(await readFile(file,'utf8')))).state,latest=s.observation?.confirmedThrough??s.year,history=JSON.stringify(s.history);
 const mismatches=[];let tb=0,ta=0,series=0;
 for(let y=0;y<=latest;y++){let t=performance.now();const b=JSON.stringify(before.associationsE1(s,y));tb+=performance.now()-t;t=performance.now();const a=JSON.stringify(after.associationsE1(s,y));ta+=performance.now()-t;if(a!==b)mismatches.push(y);series=Math.max(series,JSON.parse(a).series.length);}
 const row={file:path.basename(file),latest,yearsCompared:latest+1,records:s.history.length,maxSeries:series,mismatches,beforeTotalMs:Math.round(tb),afterTotalMs:Math.round(ta),historyUnchanged:JSON.stringify(s.history)===history};
 console.log(JSON.stringify(row));
 await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile(`artifacts/issue40-d5-3c/e1-all-years-${path.basename(file,'.txt')}.json`,JSON.stringify(row,null,1));
 if(mismatches.length||!row.historyUnchanged)process.exitCode=1;
}
