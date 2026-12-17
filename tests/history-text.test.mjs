/**
 * Issue #40 D5-2c-2 (docs/issue40-d5-2c-text-design.md §12): the display wording against the conditions that produce
 * each record. Natural records come from a v11 save of the production world (seed 3, 10,000 years; recorded before the
 * change); the kinds with no natural example are built as synthetic inputs and named so.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {HistoryText,relationKind,effectsOf,presentPending,housingChangeLabel,HISTORY_TEXT,ACTION_KEYS,INDICATOR_NAMES} from '../dist/ui/history-text.js';
import {decisionTemplatesV1} from '../dist/story/decision-templates-v1.js';
import {DECISION_CATALOG} from '../dist/story/civilization-decision-catalog.js';
import {readText} from './helpers/world-save-v11.mjs';

const open=async name=>{const w=await readText(await readFile(new URL(`./fixtures/issue40-d5-2c-v11/${name}.txt`,import.meta.url),'utf8'));return w.state??w.terrain.review.state;};
const s=await open('seed3-10000'),H=s.history,E=s.housing.events;
const before=JSON.stringify([H,E]);
const T=new HistoryText(H,E);
const SHORT=/^(川辺|丘陵|入り江)の食糧不足が続く$/;
const of=kind=>H.filter(r=>r.kind===kind);

test('shortage: three years, below 90 %, no continuation claimed; the cause is kept',()=>{
 const rs=H.filter(r=>SHORT.test(r.title));assert.ok(rs.length>20);
 for(const r of rs){const t=T.text(r);
  assert.equal(t.title,r.title.replace(/の食糧不足が続く$/,'で食糧不足が3年続く'));
  assert.equal(t.body,'収穫と蓄え、ほかの土地から届く荷を合わせても、必要な食糧の9割に届かない年が3年続いた。');
  assert.deepEqual(t.causes,r.causes);assert.ok(t.converted);
  assert.doesNotMatch(t.title+t.body,/続いている|賄えない|今も/);}
 // near misses keep the canon
 for(const title of ['川辺の食糧不足が続く。','山麓の食糧不足が続く','川辺の食糧不足が続く '])
  assert.equal(T.text({...rs[0],id:'x-'+title,title}).title,title);
 assert.equal(T.text({...rs[0],id:'x-body',body:'別の本文'}).title,rs[0].title,'a different body is not the generated form');
 assert.equal(T.text({...rs[0],id:'x-kind',kind:'famine'}).title,rs[0].title,'a kind is not the shortage record');
});

const CAUSES={
 underused:'食糧が必要量の9割に届かない年が5年以上続いた',
 vacated:'利用が減ってから8年以上が経ち、食糧が必要量の9割に届かない年が9年以上続いた',
 damaged:'災害',
 ruined:'損傷から15年以上修繕されず、食糧が必要量の9割に届かない年が8年以上続いた',
 reused:'空き家になってから3年以上が経ち、食糧事情と人口が住まいを支えられる状態になった',
 reoccupied:'利用が減ってから8年以上が経ち、食糧事情と住宅の需要が再び利用を支えられる状態になった',
 built:'地区の人口と、街区を建てられる敷地',
};
test('housing: use change, not return; elapsed years and consecutive shortage years as the transitions read them',()=>{
 const seen={};
 for(const r of H.filter(r=>r.kind?.startsWith('housing-'))){const k=r.kind.slice(8),t=T.text(r);seen[k]=(seen[k]??0)+1;
  assert.ok(t.converted,r.id);assert.doesNotMatch(t.title+t.body+t.causes.join(''),/戻る|戻っ|回復|改善|確定した敷地/,r.id);
  if(CAUSES[k])assert.deepEqual(t.causes,[CAUSES[k]],r.id);
  if(k==='reoccupied'){assert.equal(t.title,r.title.replace('に人が戻る','の利用が増える'));assert.match(t.title,/^(川辺|丘陵|入り江)で住宅街区の利用が増える$/);}
  else if(k==='reused')assert.match(t.title,/^(川辺|丘陵|入り江)で空き家だった住宅街区に人が住む$/);
  else assert.equal(t.title,r.title);
  if(k==='built'){const e=E.find(e=>e.causeRecordId===r.id);assert.equal(t.body,`${e.after.housingCount}軒の家からなる街区が築かれた。`);}
  if(k==='repaired'){const e=E.find(e=>e.causeRecordId===r.id),prior=E.filter(x=>x.blockId===e.blockId&&(x.year<e.year||x.year===e.year&&x.seq<e.seq)).at(-1);
   assert.equal(t.causes[0].startsWith(prior.after.condition==='damaged'?'損傷から4年':'廃墟になってから12年'),true,r.id);}
 }
 for(const k of ['built','underused','vacated','damaged','repaired','reused','reoccupied'])assert.ok(seen[k]>0,'natural example of '+k);
 assert.equal(seen.ruined,undefined,'no natural ruin in this world (tested with a synthetic input below)');
});

test('housing (synthetic): ruin, repair after a ruin, and a record the ledger does not confirm',()=>{
 const rec=(id,year,kind,title)=>({id,year,tag:'地域',kind,buildingId:'b1',title,body:'確定した敷地と、それまでの住宅履歴を保ったまま暮らしが変わった。',causes:['地域の住宅の必要性と維持条件'],important:true});
 const ev=(year,seq,kind,condition,cause)=>({year,seq,kind,blockId:'b1',after:{condition,housingCount:3},causeRecordId:cause});
 const h=[rec('1','100','housing-built','丘陵に住宅街区が築かれる'),rec('2',150,'housing-damaged','丘陵で住宅街区が損傷する'),rec('3',170,'housing-ruined','丘陵で住宅街区が廃墟となる'),rec('4',190,'housing-repaired','丘陵で住宅街区が修繕される')];
 h[0].year=100;
 const e=[ev(100,0,'built','sound','1'),ev(150,0,'damaged','damaged','2'),ev(170,0,'ruined','ruined','3'),ev(190,0,'repaired','sound','4')];
 const t=new HistoryText(h,e);
 assert.equal(t.text(h[0]).body,'3軒の家からなる街区が築かれた。');
 assert.deepEqual(t.text(h[2]).causes,[CAUSES.ruined]);assert.equal(t.text(h[2]).body,'傷んだ街区は修繕されないまま、廃墟になった。住む人はいない。');
 assert.equal(t.text(h[3]).body,'廃墟になっていた街区の建物が修繕された。修繕の時点では、住む人はいない。');
 // without its ledger event (or with another block's event) the record keeps its canonical text: nothing is guessed
 const bare=new HistoryText(h,[]);for(const r of h){const x=bare.text(r);assert.equal(x.converted,false);assert.equal(x.body,r.body);}
 const other=new HistoryText(h,e.map(x=>({...x,blockId:'b2'})));assert.equal(other.text(h[3]).converted,false);
});

test('buildings: the recovery causes name the counted years (consecutive, ≥ 0.92 read as 9割以上)',()=>{
 for(const r of of('building-repaired'))assert.deepEqual(T.text(r).causes,['人が住み、食糧が必要量の9割以上に達する年が3年以上続いた']);
 for(const r of of('building-reused'))assert.deepEqual(T.text(r).causes,['人が住み、食糧が必要量の9割以上に達する年が12年以上続いた']);
 for(const r of [...of('building-repaired'),...of('building-reused')]){const t=T.text(r);assert.equal(t.title,r.title);assert.equal(t.body,r.body);}
 for(const r of [...of('building-abandoned'),...of('building-built'),...of('building-damaged')])assert.equal(T.text(r).converted,false);
});

test('scale: the direction from the exact body; an unknown body is not read as a shrink; no area is claimed',()=>{
 const rs=H.filter(r=>/と呼ばれるようになる$/.test(r.title));assert.ok(rs.length>0);
 for(const r of rs){const t=T.text(r),grow=r.body.startsWith('建物の使い方');
  assert.match(t.title,grow?/の暮らしの規模が(集落|村|町|都市)へと広がる$/:/の暮らしの規模が(集落|村|町|都市)へと縮む$/);assert.equal(t.body,r.body);}
 const r=rs[0];assert.equal(T.text({...r,id:'x',body:'不明な本文'}).title,r.title);
 assert.doesNotMatch(rs.map(r=>T.text(r).title).join(),/面積|広さ/);
});

test('resettled / emptied (synthetic): a move into an uninhabited district is not a return; its citations',()=>{
 const shortage={id:'1',year:200,tag:'地域',title:'丘陵の食糧不足が続く',body:'収穫と蓄え、ほかの土地から届く荷を合わせても、暮らしに必要な食糧を賄えない年が続いた。',causes:['交易後も残る食糧不足'],important:true};
 const emptied={id:'2',year:205,tag:'地域',title:'入り江に人が住まなくなる',body:'入り江に残っていた40人が、丘陵へ移った。',causes:['住む人の減少','隣の地区への移住'],important:true,relatedIds:['0']};
 const resettled={id:'3',year:260,tag:'地域',title:'入り江に再び人が住む',body:'丘陵から30人が移り住んだ。',causes:['移住元の食糧事情','移住先の土地と収穫'],important:true,relatedIds:['2','1']};
 const t=new HistoryText([shortage,emptied,resettled],[]);
 assert.equal(t.text(resettled).title,'無人だった入り江に人が移り住む');assert.equal(t.text(emptied).converted,false);
 assert.deepEqual(t.relations(resettled).map(x=>x.kind),['同じ対象の前の記録','不足の期間中の記録']);
 assert.equal(relationKind(emptied,shortage),'不足の期間中の記録');
 assert.equal(t.text({...resettled,id:'4',causes:['ほか']}).converted,false,'other causes: not the generated form');
});

test('citations: a whitelist by producer; the cited shortage is the one under way when the citing record was made',()=>{
 const byId=new Map(H.map(r=>[r.id,r])),count={};
 const shortages=H.filter(r=>SHORT.test(r.title));
 for(const r of H)for(const x of T.relations(r)){count[x.kind]=(count[x.kind]??0)+1;const q=byId.get(x.recordId);
  assert.ok(q.year<=r.year,'a citation never points forward');assert.equal(x.label,`〔${x.kind}〕`);
  if(x.kind==='不足の期間中の記録'){
   const site=SHORT.exec(q.title)[1];
   // no other shortage record of that district between the cited one and the citing record (one spell, not two)
   assert.ok(!shortages.some(o=>o.id!==q.id&&SHORT.exec(o.title)[1]===site&&o.year>q.year&&o.year<=r.year&&H.indexOf(o)<H.indexOf(r)),r.id);}
  if(x.kind==='災害')assert.ok(['flood','fire','earthquake','storm','landslide','eruption'].includes(q.kind));
  if(x.kind==='契機')assert.equal(r.tag,'選択');
  if(x.kind==='同じ制度の前の喪失')assert.match(q.title,/が失われる$/);
 }
 for(const k of ['契機','災害','不足の期間中の記録','同じ対象の前の記録','同じ制度の前の喪失'])assert.ok(count[k]>0,'natural '+k);
 assert.equal(count['その年の食糧不足'],undefined);
 // undetermined pairs stay neutral
 const q=H.find(r=>r.kind==='flood');assert.equal(relationKind({id:'z',year:q.year,tag:'暮らし',kind:'harvest',title:'x',body:'',causes:[]},q),'前の記録');
 assert.equal(relationKind({id:'z',year:9,tag:'地域',kind:'building-built',title:'丘陵に畑が造られる',body:'',causes:[]},shortages[0]),'前の記録','citing a shortage alone is not a spell citation');
});

test('choices: the act and the direction of every option come from its own impacts; ids and order are kept',()=>{
 let presented=0;
 DECISION_CATALOG.forEach((e,i)=>{if(e.issue==='suspended')return;
  decisionTemplatesV1[i].options.forEach((o,j)=>{presented++;assert.ok(ACTION_KEYS.includes(e.templateId+'/'+e.actionIds[j]),e.actionIds[j]);
   const fx=effectsOf(o.impacts);
   for(const [k,v] of Object.entries(o.impacts)){const f=fx.find(x=>x.indicator===k);
    if(v===0)assert.equal(f,undefined);else{assert.equal(f.direction,v>0?'up':'down');assert.equal(f.mark,v>0?'↑':'↓');assert.equal(f.name,INDICATOR_NAMES[k]);}}
   assert.equal(fx.length,Object.values(o.impacts).filter(v=>v!==0).length);});});
 assert.equal(presented,ACTION_KEYS.length);
 assert.deepEqual(effectsOf({food:0,culture:2,population:-.01}).map(f=>f.name+f.mark),['人口↓','文化↑']);
 assert.equal(effectsOf({}).length,0);
 assert.doesNotMatch(HISTORY_TEXT.effectNote+HISTORY_TEXT.pendingBody,/考え|議論|語られ/);
 assert.equal(HISTORY_TEXT.effectNote,'示されているのは、選択が指標に与える作用の方向です。その後の歴史や最終的な値を約束するものではありません。');
});

const decisionOf=(templateId,sources)=>{const i=DECISION_CATALOG.findIndex(e=>e.templateId===templateId),t=decisionTemplatesV1[i];
 return {id:'choice-9',year:9,question:t.question,context:'c',options:t.options,review:{ruleId:'civilization-decisions-d2b-review',templateId,actionIds:DECISION_CATALOG[i].actionIds,sources,evidence:[],weights:[1,1,1],autonomousIndex:0}};};
test('pending: the question from its trigger records (every district), the options by index (synthetic bridge case)',async()=>{
 const p=await open('seed3-pending'),t=new HistoryText(p.history,p.housing?.events);
 const v=presentPending(p.pending,t);assert.equal(v.options.length,p.pending.options.length);
 v.options.forEach((o,i)=>{assert.equal(o.index,i);assert.equal(o.label,p.pending.options[i].label);assert.doesNotMatch(o.action,/\d/);});
 const sites=p.pending.review.sources.map(id=>/^(川辺|丘陵|入り江)/.exec(p.history.find(r=>r.id===id).title)[1]);
 assert.ok(v.converted);for(const site of sites)assert.ok(v.question.includes(site),site);
 assert.match(v.question,/食糧不足が3年続いた。蓄えをどう扱うか。$/);
 // synthetic: the bridge lost to a flood (no natural example in the recorded worlds)
 const flood={id:'f',year:8,tag:'自然',kind:'flood',title:'大河が堤を越える',body:'',causes:[]};
 const damage={id:'d',year:8,tag:'地域',kind:'building-damaged',buildingId:'x-0',title:'川辺の橋が損傷する',body:'',causes:[],relatedIds:['f']};
 const b=presentPending(decisionOf('bridge-lost',['d','f']),new HistoryText([flood,damage],[]));
 assert.equal(b.question,'大河が堤を越え、川辺の橋が損傷した。両岸の行き来をどうするか。');
 assert.deepEqual(b.options.map(o=>o.action+' '+o.effects.map(f=>f.name+f.mark).join(' ')),['人手を集めて、橋を共同で架け直す。 食料↓ 結束↑','渡し舟で両岸を行き来する。 知識↑ 往来↑']);
 // an unknown trigger keeps the stored question
 const odd=presentPending(decisionOf('bridge-lost',['d']),new HistoryText([damage],[]));assert.equal(odd.question,decisionOf('bridge-lost',[]).question);
 const plenty=presentPending(decisionOf('surplus',[]),new HistoryText([],[]));assert.match(plenty.question,/9割以上に達する年が5年続いた/);
});

test('choice records: the body is the policy taken; the chooser (people / observer) is kept',()=>{
 const rs=H.filter(r=>r.tag==='選択');assert.ok(rs.length>0);
 for(const r of rs){const t=T.text(r);assert.equal(t.title,r.title);assert.deepEqual(t.causes,r.causes);
  assert.match(t.body,/方針がとられた。$/,r.title);}
 assert.equal(T.text({...rs[0],id:'q',body:'別の結果'}).converted,false);
});

test('past observation: a record reads the same from any later year (truncated history and ledger)',()=>{
 const years=[...new Set(H.map(r=>r.year))];
 for(const Y of years.filter((_,i)=>i%7===0)){
  const past=new HistoryText(H.filter(r=>r.year<=Y),E.filter(e=>e.year<=Y));
  for(const r of H.filter(r=>r.year===Y)){assert.deepEqual(past.text(r),T.text(r),r.id);assert.deepEqual(past.relations(r),T.relations(r),r.id);}
 }
});

test('display types are not records; nothing is written',()=>{
 const t=T.text(H[0]);assert.deepEqual(Object.keys(t).sort(),['body','causes','converted','recordId','title']);
 assert.ok(Object.isFrozen(t)&&Object.isFrozen(t.causes));
 assert.equal(JSON.stringify([H,E]),before);
 assert.equal(housingChangeLabel('reoccupied','人が戻る'),'利用が増える');assert.equal(housingChangeLabel('reused','再利用（建て直し・第2世代）'),'空き家に人が住む（建て直し・第2世代）');
 assert.equal(housingChangeLabel('built','建設'),'建設');
});
