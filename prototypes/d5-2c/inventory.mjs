// D5-2c-0 survey (not production): the records the production path actually writes, grouped by template.
// Worlds: the reference C cases (one per biome), each created by createNewArchitectureWorld and advanced 'automatic' in one
// go by advanceArchitectureWorld (as the page does), to YEARS (default 3000). Optional extra cases "seed:years" as args.
// For every template (title with the district names, the names of the building kinds, scales, practices and institutions,
// and the numbers replaced by placeholders): count per world, tags, kinds, body and cause variants, how often it cites and
// is cited, its E1 role, and the first example. Choices: every choice record with its template, action, chooser, the
// records it cites, and what the model wrote afterwards about what the choice's text states.
// Output: artifacts/d5-2c/inventory.json and inventory.md. Read only: nothing is written into any world.
import {writeFile,mkdir,readFile} from 'node:fs/promises';
process.chdir(new URL('../..',import.meta.url).pathname);
const {createNewArchitectureWorld}=await import('../../dist/story/new-world.js');
const {advanceArchitectureWorld}=await import('../../dist/architecture/production-v1.js');
const {e1RoleOf}=await import('../../dist/story/association-e1.js');
const {DECISION_CATALOG}=await import('../../dist/story/civilization-decision-catalog.js');
const {decisionTemplatesV1}=await import('../../dist/story/decision-templates-v1.js');
const YEARS=Number(process.env.INVENTORY_YEARS??3000);
const ref=JSON.parse(await readFile('tests/fixtures/issue40-d5-reference/C.json','utf8'));
const cases=[...ref.conditions.cases.map(c=>({id:c.id,seed:c.seed,years:YEARS})),...process.argv.slice(2).map(a=>{const [s,y]=a.split(':').map(Number);return {id:`seed${s}-${y}`,seed:s,years:y};})];
const NAMES={site:['川辺','丘陵','入り江'],kind:['家屋','畑','集会所','仕事場','市','橋','穀物庫'],scale:['集落','村','町','都市'],
 practice:['共同の穀物庫','水路の管理','交易路の管理','記録の習慣','寄り合い','看病の知恵','移住者の受け入れ','分かれた共同体の記憶'],
 legacy:['共同の穀物庫','水路と堤の管理','継続した交易網','記録の習慣','寄り合いの制度','看病と衛生の知恵','移住者との共生','分かれた共同体の記憶']};
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const alt=list=>new RegExp(list.slice().sort((a,b)=>b.length-a.length).map(esc).join('|'),'g');
const RX={site:alt(NAMES.site),kind:alt(NAMES.kind),scale:alt(NAMES.scale),legacy:alt([...new Set([...NAMES.legacy,...NAMES.practice])])};
const norm=t=>t.replace(RX.legacy,'〈制度〉').replace(RX.site,'〈地区〉').replace(RX.kind,'〈建物〉').replace(RX.scale,'〈規模〉').replace(/[0-9０-９,]+/g,'〈数〉');
const templates=new Map(),choices=[],worlds=[];
for(const c of cases){
 const t0=Date.now();const w=await advanceArchitectureWorld((await createNewArchitectureWorld(c.seed)).architecture,c.years,'automatic');
 const s=w.terrain.review.state,H=s.history,by=new Map(H.map(r=>[r.id,r])),cited=new Map();
 for(const r of H)for(const id of r.relatedIds??[])cited.set(id,(cited.get(id)??0)+1);
 worlds.push({id:c.id,seed:c.seed,years:c.years,records:H.length,decisions:s.decisions.length,pending:s.pending?{year:s.pending.year,question:s.pending.question}:null,ms:Date.now()-t0});
 for(const r of H){
  const key=`${r.tag}｜${norm(r.title)}`;let t=templates.get(key);
  if(!t){t={tag:r.tag,title:norm(r.title),kinds:{},bodies:{},causes:{},perWorld:{},n:0,cites:0,citedBy:0,e1:{shortage:0,citing:0,none:0},first:null,titles:new Set()};templates.set(key,t);}
  t.n++;t.perWorld[c.id]=(t.perWorld[c.id]??0)+1;t.kinds[r.kind??'(なし)']=(t.kinds[r.kind??'(なし)']??0)+1;
  const b=norm(r.body);t.bodies[b]=(t.bodies[b]??0)+1;const cs=r.causes.map(norm).join(' / ');t.causes[cs]=(t.causes[cs]??0)+1;
  if(r.relatedIds?.length)t.cites++;if(cited.has(r.id))t.citedBy++;t.titles.add(r.title);
  const role=e1RoleOf(r,c.years,id=>by.get(id));t.e1[role??'none']++;
  t.first??={world:c.id,seed:c.seed,id:r.id,year:r.year,title:r.title,body:r.body,causes:r.causes,relatedIds:r.relatedIds??[],relatedTitles:(r.relatedIds??[]).map(id=>by.get(id)?.title??'?')};
 }
 // choices: the decision ledger and the choice records are in the same order
 const recs=H.filter(r=>r.tag==='選択');
 s.decisions.forEach((d,i)=>{const r=recs[i];const ti=DECISION_CATALOG.findIndex(e=>e.templateId===d.templateId);const tpl=decisionTemplatesV1[ti];
  const opt=tpl?.options.find(o=>o.label===d.label);
  const sources=(r?.relatedIds??[]).map(id=>by.get(id)).filter(Boolean);
  // what the model wrote afterwards about the subjects of the choice (the buildings its sources name), for 30 years
  const buildings=new Set(sources.map(x=>x.buildingId).filter(Boolean));
  const after=H.filter(x=>x.year>d.year&&x.year<=d.year+30&&x.buildingId&&buildings.has(x.buildingId)).map(x=>({id:x.id,year:x.year,title:x.title,kind:x.kind}));
  choices.push({world:c.id,seed:c.seed,year:d.year,templateId:d.templateId,actionId:d.actionId,chooser:d.chooser,label:d.label,question:tpl?.question,description:opt?.description,impacts:opt?.impacts,
   recordId:r?.id,consequence:r?.body,causes:r?.causes,sources:sources.map(x=>({id:x.id,year:x.year,title:x.title,kind:x.kind,buildingId:x.buildingId})),afterSameBuilding:after});});
 console.log(c.id,'records',H.length,'decisions',s.decisions.length,'ms',Date.now()-t0);
}
const rows=[...templates.values()].map(t=>({...t,titles:[...t.titles].slice(0,6),titleVariants:t.titles.size})).sort((a,b)=>b.n-a.n);
await mkdir('artifacts/d5-2c',{recursive:true});
await writeFile('artifacts/d5-2c/inventory.json',JSON.stringify({years:YEARS,worlds,templates:rows,choices},null,1));
const md=['# 記録の型（実際の世界）',`世界：${worlds.map(w=>`${w.id}（seed ${w.seed}、${w.years}年、記録${w.records}件、選択${w.decisions}件）`).join('、')}`,'',
 '| タグ | 題の型 | 件数 | 世界数 | kind | 本文の型（件数） | 原因（件数） | 引用する | 引用される | E1 |','|---|---|---|---|---|---|---|---|---|---|',
 ...rows.map(t=>`| ${t.tag} | ${t.title} | ${t.n} | ${Object.keys(t.perWorld).length} | ${Object.entries(t.kinds).map(([k,v])=>`${k}(${v})`).join(' ')} | ${Object.entries(t.bodies).slice(0,3).map(([k,v])=>`${k}（${v}）`).join('<br>')}${Object.keys(t.bodies).length>3?`<br>ほか${Object.keys(t.bodies).length-3}種`:''} | ${Object.entries(t.causes).slice(0,2).map(([k,v])=>`${k}（${v}）`).join('<br>')} | ${t.cites} | ${t.citedBy} | ${t.e1.shortage?'不足'+t.e1.shortage:''}${t.e1.citing?' 引用'+t.e1.citing:''} |`),
 '','# 選択','| 世界 | 年 | 型 | 行為 | 選んだ | 題（選択肢） | 本文（結果の記録） | 引く記録 | 同じ建物のその後（30年） |','|---|---|---|---|---|---|---|---|---|',
 ...choices.map(c=>`| ${c.world} | ${c.year} | ${c.templateId} | ${c.actionId} | ${c.chooser} | ${c.label} | ${c.consequence} | ${c.sources.map(x=>`${x.year} ${x.title}`).join('<br>')} | ${c.afterSameBuilding.map(x=>`${x.year} ${x.title}`).join('<br>')||'—'} |`)];
await writeFile('artifacts/d5-2c/inventory.md',md.join('\n'));
console.log('templates',rows.length,'choices',choices.length);
process.exit(0);
