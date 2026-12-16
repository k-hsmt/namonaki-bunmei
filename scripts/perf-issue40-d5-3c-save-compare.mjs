// Issue #40 D5-3c-2: time and identity of builds (before / after the performance changes) on v11 slot strings.
//   node scripts/perf-issue40-d5-3c-save-compare.mjs ROUNDS NAME=DIST ... -- SAVE.txt ...   [REPS=2] [OUT=...]
// Each round runs every variant once, in turn (before/after alternate), each in a fresh process: one warm-up open, then
// open (decode + read + restore) and checked save (prepareCheckedWorldSave) REPS times. Identity: the checked save of the
// opened world must be byte-identical to the slot string it was opened from (the save is deterministic), and the canonical
// wire of the restored world (prepareWorldSaveV11, without derived hashes) must be the same in every variant.
// Output: OUT (default artifacts/issue40-d5-3c/save-compare.json)
import {execFileSync} from 'node:child_process';import {writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';
const args=process.argv.slice(2),sep=args.indexOf('--'),ROUNDS=Number(args[0]),variants=args.slice(1,sep).map(a=>a.split('=')),saves=args.slice(sep+1),REPS=Number(process.env.REPS??2);
const child=`import {readFile} from 'node:fs/promises';import path from 'node:path';import {performance} from 'node:perf_hooks';import {createHash} from 'node:crypto';
const [D,file,reps]=process.argv.slice(1);const imp=p=>import('file://'+path.join(path.resolve(D),p));
const ST=await imp('story/production-storage.js'),V11=await imp('story/world-save-v11.js');const stored=await readFile(file,'utf8');
let w=V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored));const open=[],checked=[];let same=true;
for(let i=0;i<Number(reps);i++){let t0=performance.now();w=V11.restoreWorldSaveV11(await ST.openWorldSaveText(stored));open.push(performance.now()-t0);
 t0=performance.now();const c=await ST.prepareCheckedWorldSave(w);checked.push(performance.now()-t0);const text=c.stored;if(typeof text!=='string'||text!==stored)same=false;}
const wire=JSON.stringify(await V11.prepareWorldSaveV11(w));
console.log(JSON.stringify({open,checked,checkedEqualsInput:same,wireHash:createHash('sha256').update(wire).digest('hex').slice(0,16)}));`;
const rows=[];
for(const file of saves)for(let r=0;r<ROUNDS;r++)for(const [name,dist] of variants){
 const out=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',child,dist,file,String(REPS)],{maxBuffer:1<<26}).toString().trim().split('\n').at(-1));
 rows.push({file,round:r,variant:name,...out});console.error(file.split('/').pop(),r,name,out.open.map(Math.round),out.checked.map(Math.round),out.checkedEqualsInput,out.wireHash);}
const med=a=>{const s=[...a].sort((x,y)=>x-y);return +s[Math.floor(s.length/2)].toFixed(0);};
const summary={};for(const file of saves){summary[file]={};for(const [name] of variants){const rs=rows.filter(x=>x.file===file&&x.variant===name);
 summary[file][name]={openMedian:med(rs.flatMap(x=>x.open)),openMin:Math.round(Math.min(...rs.flatMap(x=>x.open))),openMax:Math.round(Math.max(...rs.flatMap(x=>x.open))),checkedMedian:med(rs.flatMap(x=>x.checked)),checkedMin:Math.round(Math.min(...rs.flatMap(x=>x.checked))),checkedMax:Math.round(Math.max(...rs.flatMap(x=>x.checked))),n:rs.flatMap(x=>x.open).length,
  checkedEqualsInput:rs.every(x=>x.checkedEqualsInput),wireHashes:[...new Set(rs.map(x=>x.wireHash))]};}}
await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile(process.env.OUT??'artifacts/issue40-d5-3c/save-compare.json',JSON.stringify({rounds:ROUNDS,reps:REPS,variants,summary,rows},null,1));console.log(JSON.stringify(summary,null,1));
