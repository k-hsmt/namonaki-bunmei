// Issue #40 D5-2c-2 (design §37): v11 saves written by the production code BEFORE the display-only text change are
// opened by the current code. `record` (run once, on the commit before the implementation) writes the saves and their
// facts; `check` opens them through the production reader and confirms:
//  - the integrity check passes (openWorldSaveText);
//  - the state and history equal the recorded ones (sha256 of the state JSON, of the history JSON);
//  - E1 at the last year equals the recorded derivation;
//  - a pending branch keeps its question, context, options (labels, descriptions, impacts, consequences) and review;
//  - re-saving the opened world (prepareCheckedWorldSave) keeps every canonical record text (the history JSON is the same).
// Fixtures: tests/fixtures/issue40-d5-2c-v11/<name>.txt (the browser slot strings) and manifest.json.
// Usage: node scripts/audit-issue40-d5-2c-restore.mjs record|check
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {execSync} from 'node:child_process';
const DIR='tests/fixtures/issue40-d5-2c-v11';
const mode=process.argv[2];if(mode!=='record'&&mode!=='check')throw Error('usage: record|check');
const {createCivilizationV2World,advanceCivilizationV2World}=await import('../dist/story/civilization-rule-v2.js');
const {prepareCheckedWorldSave,openWorldSaveText}=await import('../dist/story/production-storage.js');
const {restoreWorldSaveV11}=await import('../dist/story/world-save-v11.js');
const {associationsE1}=await import('../dist/story/association-e1.js');
const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const facts=s=>({year:s.year,records:s.history.length,state:sha(s),history:sha(s.history),e1:sha(associationsE1(s,s.year)),
 pending:s.pending?sha({question:s.pending.question,context:s.pending.context,options:s.pending.options,review:s.pending.review,id:s.pending.id}):null});
const stateOf=w=>w.state??w.terrain.review.state;
const CASES=[
 {name:'seed3-3000',note:'通常の確定した世界（参照 C desert-1）',make:async()=>advanceCivilizationV2World(await createCivilizationV2World(3),3000,'automatic')},
 {name:'seed3-10000',note:'長期の歴史を持つ世界',make:async()=>advanceCivilizationV2World(await createCivilizationV2World(3),10000,'automatic')},
 {name:'seed3-pending',note:'選択待ちの世界（2600年まで自動、その後の最初の分かれ道で停止）',make:async()=>advanceCivilizationV2World(await advanceCivilizationV2World(await createCivilizationV2World(3),2600,'automatic'),1000,'stop')},
];
if(mode==='record'){
 await mkdir(DIR,{recursive:true});const rows=[];
 for(const c of CASES){const w=await c.make(),saved=await prepareCheckedWorldSave(w);
  const text=saved.stored??saved.file;await writeFile(`${DIR}/${c.name}.txt`,text);
  rows.push({name:c.name,note:c.note,form:saved.stored?'slot':'file',bytes:text.length,textSha:sha(text),...facts(stateOf(w))});console.log(c.name,text.length);}
 await writeFile(`${DIR}/manifest.json`,JSON.stringify({recordedAt:execSync('git rev-parse --short HEAD').toString().trim(),rows},null,1)+'\n');
}else{
 const m=JSON.parse(await readFile(`${DIR}/manifest.json`,'utf8'));let ok=true;const report=[];
 for(const r of m.rows){const text=await readFile(`${DIR}/${r.name}.txt`,'utf8');const row={name:r.name};
  try{
   if(sha(text)!==r.textSha)throw Error('fixture text changed');
   const world=restoreWorldSaveV11(await openWorldSaveText(text));row.opened=true;
   const s=stateOf(world),f=facts(s);
   for(const k of ['year','records','state','history','e1','pending'])row[k]=f[k]===r[k];
   const again=await prepareCheckedWorldSave(world);row.resaved=true;
   const s2=stateOf(restoreWorldSaveV11(await openWorldSaveText(again.stored??again.file)));
   row.historyKeptAfterResave=sha(s2.history)===r.history;row.stateKeptAfterResave=sha(s2)===r.state;
   row.ok=['year','records','state','history','e1','pending','historyKeptAfterResave','stateKeptAfterResave'].every(k=>row[k]);
  }catch(e){row.ok=false;row.error=String(e?.message??e);}
  ok&&=row.ok;report.push(row);}
 await mkdir('artifacts/issue40-d5-2c-restore',{recursive:true});await writeFile('artifacts/issue40-d5-2c-restore/summary.json',JSON.stringify({ok,baseline:m.recordedAt,report},null,1));
 console.log(ok?'PASSED':'FAILED',JSON.stringify(report));process.exitCode=ok?0:1;
}
