import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {associationsE1,e1RoleOf,isE1ShortageRecord} from '../dist/story/association-e1.js';
import {e1BackgroundView,seriesOfRecord,LIST_INITIAL,E1_TEXT,EPISODE_KIND_LABELS,EPISODE_STATUS_LABELS,EPISODE_STEP_LABELS} from '../dist/ui/e1-background-model.js';
import {createRuleWorld,advanceRuleWorld} from './helpers/rule-world.mjs';

// Issue #40 D5-2b-2 b2-1 (design §33): the entry of 「この記録の背景」 and what it shows, from E1 at the observed year.
let n=0;
const rec=(year,title,extra={})=>({id:`${year}-${n++}`,year,tag:'地域',title,body:extra.body??'',causes:[],...extra});
const short=(year,site)=>rec(year,`${site}の食糧不足が続く`);
const state=(history,transitions=[],committedThrough=10000)=>({history,episodes:{committedThrough,transitions}});
const lookup=s=>{const m=new Map(s.history.map(r=>[r.id,r]));return id=>m.get(id);};
const role=(s,r,Y)=>e1RoleOf(r,Y,lookup(s));
const relation=(s,r,Y)=>seriesOfRecord(associationsE1(s,Y),r.id)?.role??null;
/** Every string the model itself writes (record titles excluded). */
const ownText=v=>{const out=[v.title,v.scope,v.hint??'',...v.notes,...(v.cited?v.cited.items.map(i=>i.note):[])];
 for(const s of v.series){out.push(s.heading,s.basic,s.bare??'',s.later.sentence??'');
  for(const l of [s.citing,s.samePeriod,s.later.list])if(l)out.push(l.empty,...l.items.map(i=>i.note));
  for(const e of s.episodes)out.push(e.heading,...e.steps.map(t=>t.label));}
 return out.join('\n');};
const NO_VERDICT=/回復|成功|失敗|解決|改善|克服|乗り越/;

test('the shortage record is identified by one shared definition', () => {
 assert.equal(isE1ShortageRecord({title:'川辺の食糧不足が続く'}),true);
 assert.equal(isE1ShortageRecord({title:'丘陵の食糧不足が続く'}),true);
 assert.equal(isE1ShortageRecord({title:'川辺の食糧不足が続く。'}),false);
 assert.equal(isE1ShortageRecord({title:'食糧不足が続く'}),false);
});

test('entry: a shortage record, a record citing a shortage of year ≤ Y; nothing for the same period or later records', () => {
 const a=short(100,'川辺');
 const cite=rec(105,'川辺で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'river-residential-00001',relatedIds:[a.id]});
 const same=rec(110,'川辺で住宅街区の利用が減る',{kind:'housing-underused',buildingId:'river-residential-00002'});
 const later=rec(200,'川辺の家屋が修繕される',{kind:'building-repaired',buildingId:'river-bank-3'});
 const other=rec(120,'祭りが開かれる',{relatedIds:['missing-id']});
 const s=state([a,cite,same,later,other]);
 for(const [r,expected] of [[a,'shortage'],[cite,'citing'],[same,null],[later,null],[other,null]])
  for(const Y of [r.year,300]){assert.equal(role(s,r,Y),expected,`${r.title} at ${Y}`);assert.equal(relation(s,r,Y),expected,`E1 ${r.title} at ${Y}`);}
 assert.equal(role(s,cite,99),null,'a record after Y has no entry');
});

test('records with the same year and title are told apart by their ids', () => {
 const a=short(100,'入り江');
 const m1=rec(101,'川辺へ住まいを移す人々',{body:'入り江から、受け入れ余力のある川辺へ、この年は3人が移った。',relatedIds:[a.id]});
 const m2=rec(101,'川辺へ住まいを移す人々',{body:'入り江から、受け入れ余力のある川辺へ、この年は5人が移った。'});
 const a2=short(102,'入り江');// the series spans 100–102, so the uncited twin of 101 is of the same period
 const s=state([a,m1,m2,a2]),v=associationsE1(s,150);
 assert.equal(role(s,m1,150),'citing');assert.equal(role(s,m2,150),null);
 const b=e1BackgroundView(v,m1.id,s.history,150);
 assert.equal(b.recordId,m1.id);
 const items=b.series[0].citing.items;assert.deepEqual(items.map(i=>i.id),[m1.id]);assert.equal(items[0].self,true);
 assert.deepEqual(b.series[0].samePeriod.items.map(i=>i.id),[m2.id],'the uncited twin is a record of the same period');
 assert.equal(e1BackgroundView(v,m2.id,s.history,150),null);
});

test('directions, separation, the series of each citation, and no claim in the model\'s own text', () => {
 const a=short(100,'川辺'),c=short(105,'入り江');
 const cross=rec(106,'蓄えを共同で分かち合う',{tag:'選択',relatedIds:[a.id,c.id]});
 const same=rec(103,'入り江に住宅街区が築かれる',{kind:'housing-built',buildingId:'coast-residential-00001'});
 const s=state([a,same,c,cross]),v=associationsE1(s,300);
 const b=e1BackgroundView(v,cross.id,s.history,300);
 assert.equal(b.role,'citing');
 assert.deepEqual(b.cited.items.map(i=>i.id),[a.id,c.id],'what this record cites, in record order');
 assert.deepEqual(b.series.map(x=>x.heading),['川辺の食糧不足の記録の連なり','入り江の食糧不足の記録の連なり'],'every series it cites, across districts');
 for(const x of b.series){const self=x.citing.items.find(i=>i.id===cross.id);assert.equal(self.note,E1_TEXT.self);}
 const fromShortage=e1BackgroundView(v,c.id,s.history,300).series[0];
 assert.match(fromShortage.citing.items[0].note,/^選択 · 105年の不足を引用$/);
 assert.equal(fromShortage.samePeriod,null,'D5-2c-2 (§37 Q8): an empty list is left out with its heading');
 const fromA=e1BackgroundView(v,a.id,s.history,300);
 assert.equal(fromA.series[0].shortages[0].self,true);
 assert.doesNotMatch(ownText(b)+ownText(fromA),NO_VERDICT);
 assert.doesNotMatch(fromA.series[0].samePeriod?.items.map(i=>i.note).join('')??'',/引用/,'no direction on the same period');
});

test('nothing after Y: a later citation and a later series are absent at Y; the hint only in a past view', () => {
 const a=short(100,'丘陵'),b=short(160,'丘陵');
 const cite=rec(150,'丘陵へ住まいを移す人々',{body:'丘陵から、受け入れ余力のある川辺へ、この年は4人が移った。',relatedIds:[a.id]});
 const s=state([a,cite,b]);
 const v=associationsE1(s,120),bg=e1BackgroundView(v,a.id,s.history,200);
 const all=JSON.stringify(bg);
 for(const id of [cite.id,b.id])assert.equal(all.includes(id),false);
 assert.match(bg.series[0].later.sentence,/世界暦 120年の時点では、この連なりは区切られていません|世界暦 120年まで/);
 assert.equal(bg.hint,E1_TEXT.hint,'a past view gets the hint once');
 assert.equal(e1BackgroundView(associationsE1(s,200),a.id,s.history,200).hint,null,'the present gets no hint');
});

test('a bare series is one quiet line; lists show 6 and the opened record, the rest counted exactly', () => {
 const lone=short(100,'川辺'),s0=state([lone]);
 const bare=e1BackgroundView(associationsE1(s0,100),lone.id,s0.history,100).series[0];
 assert.equal(bare.citing,null);assert.equal(bare.samePeriod,null);assert.ok(bare.bare);
 assert.equal(bare.later.list,null,'no "none" list when the last shortage is the observed year');
 const a=short(100,'入り江');
 const many=Array.from({length:10},(_,i)=>rec(101+i,'川辺へ住まいを移す人々',{body:'入り江から、受け入れ余力のある川辺へ、この年は1人が移った。',relatedIds:[a.id]}));
 const s=state([a,...many]),v=associationsE1(s,300);
 const first=e1BackgroundView(v,a.id,s.history,300).series[0].citing;
 assert.equal(first.items.length,10);assert.equal(first.initial.size,LIST_INITIAL);assert.equal(first.hidden,4);
 assert.deepEqual(first.items.map(i=>i.year),[101,102,103,104,105,106,107,108,109,110],'year order');
 const ninth=e1BackgroundView(v,many[8].id,s.history,300).series[0].citing;
 assert.equal(ninth.initial.has(many[8].id),true,'the opened record is shown before expanding');
 assert.equal(ninth.initial.size,LIST_INITIAL+1);assert.equal(ninth.hidden,3);
 assert.deepEqual(ninth.items.filter(i=>ninth.initial.has(i.id)).map(i=>i.year),[101,102,103,104,105,106,109],'year order kept');
});

test('the approved episode names (display only)', () => {
 assert.deepEqual(EPISODE_KIND_LABELS,{food:'食糧',trade:'交易',recovery:'被害と修繕',society:'共同体の変化'});
 assert.deepEqual(EPISODE_STATUS_LABELS,{active:'継続中',resolved:'終結',abandoned:'打ち切り'});
 assert.deepEqual(EPISODE_STEP_LABELS,{started:'始まり',reassessed:'見直し','response-started':'対応の開始','response-failed':'対応の途絶','response-changed':'対応の変更',resolved:'終結',abandoned:'打ち切り'});
});

test('a real world (seed 3): the entry decision equals the E1 relation for every record at several years; the state is untouched', async () => {
 const w=await advanceRuleWorld(await createRuleWorld(3),1200),s=w.terrain.review.state;
 const before=createHash('sha256').update(JSON.stringify(s)).digest('hex');
 const by=lookup(s),years=[...new Set(s.history.map(r=>r.year))].filter((_,i)=>i%9===0).concat(1200);
 let checked=0,entries=0;
 for(const Y of years){const v=associationsE1(s,Y);
  for(const r of s.history){if(r.year>Y)break;const a=e1RoleOf(r,Y,by),b=seriesOfRecord(v,r.id)?.role??null;assert.equal(a,b,`${r.id} at ${Y}`);checked++;
   if(a){entries++;const bg=e1BackgroundView(v,r.id,s.history,1200);assert.ok(bg);
    for(const x of bg.series)for(const l of [x.citing,x.samePeriod,x.later.list])if(l)for(const i of l.items)assert.ok(i.year<=Y);}}}
 assert.ok(checked>5000&&entries>1000,`checked ${checked}, entries ${entries}`);
 assert.equal(createHash('sha256').update(JSON.stringify(s)).digest('hex'),before);
});

test('D5-2c-2 (§37 Q2, Q8): the notes once at the top; an observed-year sentence is left out; display titles from the page', () => {
 const a=short(100,'川辺'),cite=rec(104,'川辺へ住まいを移す人々',{body:'丘陵から、受け入れ余力のある川辺へ、この年は4人が移った。',relatedIds:[a.id]});
 const s=state([a,cite]),v=associationsE1(s,100),before=JSON.stringify(v);
 const bg=e1BackgroundView(v,a.id,s.history,300,r=>'表示:'+r.title);
 assert.deepEqual(bg.notes,[E1_TEXT.groupingNote,E1_TEXT.relationNote]);
 assert.match(E1_TEXT.groupingNote,/連なりは、不足が続いた期間を表すものではありません。/);
 assert.match(E1_TEXT.groupingNote,/同じ地区に不足の記録が二つある場合、その間には食糧が必要量の9割以上に達した年があります。/);
 assert.match(E1_TEXT.groupingNote,/記録の間が空いていても、不足がなかったとは限りません。/);
 assert.doesNotMatch(E1_TEXT.groupingNote,/不足のない年/);
 assert.equal(bg.series[0].later.sentence,null,'the last shortage is the observed year: nothing but the year again');
 assert.equal(bg.subtitle,'世界暦 100年 · 表示:川辺の食糧不足が続く');
 const later=e1BackgroundView(associationsE1(s,300),a.id,s.history,300,r=>'表示:'+r.title);
 assert.match(later.series[0].later.sentence,/最後の不足の記録から200年/,'a period is kept');
 assert.equal(JSON.stringify(v),before,'E1 itself is read, not changed');
 assert.equal(JSON.stringify(associationsE1(s,100)),before,'E1 reads the canonical records');
});
