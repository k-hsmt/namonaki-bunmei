// Issue #40 D5-2b-2 (design §33, §34): the entry of 「この記録の背景」 against E1 itself, on the 7 worlds of reference C
// (3000 years, automatic). For every distinct record year Y of a world, E1 is derived once at Y and every record of year
// ≤ Y is checked: e1RoleOf (the entry, without E1) equals the relation in E1, and each background built for an entry
// holds no record after Y. Also: the state is unchanged. Read-only; writes only its own report.
// Usage: node scripts/audit-issue40-d5-2b-e1.mjs [caseIndex…]   (no argument: all 7, one process each)
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
const OUT=process.env.E1_AUDIT_OUT??'artifacts/issue40-d5-2b-e1-audit';
const C=JSON.parse(await readFile('tests/fixtures/issue40-d5-reference/C.json','utf8')).conditions.cases;
const args=process.argv.slice(2).map(Number);
if(!args.length){
 await mkdir(OUT,{recursive:true});
 const runs=C.map((_,i)=>new Promise((ok,fail)=>{const p=spawn(process.execPath,[new URL(import.meta.url).pathname,String(i)],{stdio:['ignore','inherit','inherit']});p.on('exit',c=>c===0?ok():fail(Error(`case ${i} exited ${c}`)));}));
 const res=await Promise.allSettled(runs);
 const rows=[];for(let i=0;i<C.length;i++){try{rows.push(JSON.parse(await readFile(`${OUT}/case-${i}.json`,'utf8')));}catch{rows.push({case:C[i].id,missing:true});}}
 const ok=res.every(r=>r.status==='fulfilled')&&rows.every(r=>r.ok);
 await writeFile(`${OUT}/summary.json`,JSON.stringify({ok,rows},null,1));
 console.log(ok?'PASSED':'FAILED',JSON.stringify(rows.map(r=>({case:r.case,checks:r.checks,entries:r.entries,years:r.years,bad:r.bad,ms:r.ms}))));
 process.exitCode=ok?0:1;
}else{
 const {createCivilizationV2World,advanceCivilizationV2World}=await import('../dist/story/civilization-rule-v2.js');
 const {associationsE1,e1RoleOf}=await import('../dist/story/association-e1.js');
 const {e1BackgroundView,seriesOfRecord}=await import('../dist/ui/e1-background-model.js');
 for(const i of args){
  const c=C[i],t0=Date.now();
  const w=await advanceCivilizationV2World(await createCivilizationV2World(c.seed),3000,'automatic'),s=w.terrain.review.state;
  const hash=()=>createHash('sha256').update(JSON.stringify(s)).digest('hex');const before=hash();
  const m=new Map(s.history.map(r=>[r.id,r])),by=id=>m.get(id);
  const years=[...new Set([...s.history.map(r=>r.year),3000])].sort((a,b)=>a-b);
  let checks=0,entries=0;const bad=[];
  for(const Y of years){const v=associationsE1(s,Y);
   for(const r of s.history){if(r.year>Y)break;checks++;
    const a=e1RoleOf(r,Y,by),b=seriesOfRecord(v,r.id)?.role??null;
    if(a!==b){bad.push({id:r.id,Y,entry:a,e1:b});continue;}
    if(a){entries++;const bg=e1BackgroundView(v,r.id,s.history,3000);
     const ids=[...(bg.cited?.items??[]),...bg.series.flatMap(x=>[...(x.citing?.items??[]),...(x.samePeriod?.items??[]),...(x.later.list?.items??[])])];
     if(ids.some(q=>q.year>Y)||bg.series.some(x=>x.shortages.some(q=>q.year>Y)||x.episodes.some(e=>e.steps.some(t=>t.year>Y))))bad.push({id:r.id,Y,after:true});}}}
  const row={case:c.id,seed:c.seed,records:s.history.length,years:years.length,checks,entries,bad:bad.length,firstBad:bad.slice(0,5),stateUnchanged:hash()===before,ms:Date.now()-t0};
  row.ok=row.bad===0&&row.stateUnchanged;
  await mkdir(OUT,{recursive:true});await writeFile(`${OUT}/case-${i}.json`,JSON.stringify(row,null,1));
  console.log(row.ok?'ok  ':'FAIL',JSON.stringify(row));if(!row.ok)process.exitCode=1;
 }
}
