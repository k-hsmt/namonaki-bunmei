// Issue #40 D5-2c-2 (design §37, §6.4 of the instructions): the E1 derivation itself, before and after the display-only
// text change. For each of the 7 worlds of reference C (3000 years, automatic) and every distinct record year Y (and
// 3000), associationsE1(state, Y) is derived from the canonical records and written as canonical JSON. The whole view
// is compared: series ids, districts, shortage ids and years, first/last, G, citing / cited records and their
// direction, same-period and later records, the next series, open, multi-series links, episodes, order and counts.
// The digest of each (world, Y) is kept per century in the fixture; the fixture is recorded once, on the commit before
// the D5-2c-2 implementation (23d8a55), and only checked afterwards.
// Usage: node scripts/audit-issue40-d5-2c-e1-series.mjs record|check [caseIndex]
//        (no case index: all 7, one process each)
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {spawn} from 'node:child_process';
const FIXTURE='tests/fixtures/issue40-d5-2c-e1-series.json',OUT='artifacts/issue40-d5-2c-e1-series';
const [mode,one]=process.argv.slice(2);
if(mode!=='record'&&mode!=='check')throw Error('usage: record|check [caseIndex]');
const C=JSON.parse(await readFile('tests/fixtures/issue40-d5-reference/C.json','utf8')).conditions.cases;
if(one===undefined){
 await mkdir(OUT,{recursive:true});
 const runs=C.map((_,i)=>new Promise((ok,fail)=>{const p=spawn(process.execPath,[new URL(import.meta.url).pathname,mode,String(i)],{stdio:['ignore','inherit','inherit']});p.on('exit',c=>c===0?ok():fail(Error(`case ${i} exited ${c}`)));}));
 const res=await Promise.allSettled(runs);
 const rows=[];for(let i=0;i<C.length;i++)rows.push(JSON.parse(await readFile(`${OUT}/case-${i}.json`,'utf8')));
 if(mode==='record'){
  const {execSync}=await import('node:child_process');
  await writeFile(FIXTURE,JSON.stringify({recordedAt:execSync('git rev-parse --short HEAD').toString().trim(),
   what:'sha256 of JSON.stringify(associationsE1(state,Y)) for every distinct record year Y and 3000, per century',rows},null,1)+'\n');
  console.log('recorded',rows.map(r=>`${r.case}:${r.years}`).join(' '));
 }else{
  const fixture=JSON.parse(await readFile(FIXTURE,'utf8'));let ok=res.every(r=>r.status==='fulfilled');const report=[];
  for(const r of rows){const f=fixture.rows.find(x=>x.case===r.case);
   const diff=Object.keys({...f.centuries,...r.centuries}).filter(k=>f.centuries[k]!==r.centuries[k]);
   const same=diff.length===0&&f.years===r.years&&f.views===r.views&&r.stateUnchanged;ok&&=same;report.push({case:r.case,years:r.years,views:r.views,seriesTotal:r.seriesTotal,same,differingCenturies:diff,stateUnchanged:r.stateUnchanged});}
  await writeFile(`${OUT}/summary.json`,JSON.stringify({ok,baseline:fixture.recordedAt,report},null,1));
  console.log(ok?'PASSED':'FAILED',JSON.stringify(report.map(r=>({case:r.case,views:r.views,series:r.seriesTotal,same:r.same}))));process.exitCode=ok?0:1;
 }
}else{
 const i=Number(one),c=C[i],t0=Date.now();
 const {createCivilizationV2World,advanceCivilizationV2World}=await import('../dist/story/civilization-rule-v2.js');
 const {associationsE1}=await import('../dist/story/association-e1.js');
 const w=await advanceCivilizationV2World(await createCivilizationV2World(c.seed),3000,'automatic'),s=w.terrain.review.state;
 const H=()=>createHash('sha256').update(JSON.stringify(s)).digest('hex'),before=H();
 const years=[...new Set([...s.history.map(r=>r.year),3000])].sort((a,b)=>a-b);
 const acc=new Map();let seriesTotal=0;
 for(const Y of years){const v=associationsE1(s,Y);seriesTotal+=v.series.length;const k=String(Math.floor(Y/100));
  const h=acc.get(k)??createHash('sha256');h.update(Y+':'+JSON.stringify(v)+'\n');acc.set(k,h);}
 const centuries=Object.fromEntries([...acc].map(([k,h])=>[k,h.digest('hex')]));
 const row={case:c.id,seed:c.seed,records:s.history.length,years:years.length,views:years.length,seriesTotal,centuries,stateUnchanged:H()===before,ms:Date.now()-t0};
 await mkdir(OUT,{recursive:true});await writeFile(`${OUT}/case-${i}.json`,JSON.stringify(row,null,1));
 console.log(c.id,'years',years.length,'series',seriesTotal,'ms',row.ms);
}
