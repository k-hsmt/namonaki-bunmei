/**
 * Issue #40 D5-2b-2 (design §33, §34): 「この記録の背景」 on the production page. The worlds are made by the production path
 * and opened from a v11 file; the records are chosen by rule from E1 and reached by their ids (timeline data-record).
 * The page's world is compared through its own checked save (the export runs the production check of the live world
 * against its restored copy: state, RNG, history, pending choice, ledgers and rebuilt parts), before and after the panel.
 */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../dist/architecture/production-v1.js';
import {prepareWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {associationsE1,e1RoleOf} from '../../dist/story/association-e1.js';
import {seriesOfRecord,LIST_INITIAL,e1BackgroundView,E1_TEXT} from '../../dist/ui/e1-background-model.js';
import {architectureProductionSession} from '../../dist/story/world-view.js';
import {historicalSourceOf,historicalTargetsAt,historicalSiteIds} from '../../dist/story/historical-records.js';

const port=process.env.BROWSER_TEST_PORT??'5369',origin=`http://127.0.0.1:${port}`,SEED=3,END=1200;
let server,browser,state;const files={},pick={};
const fmt=v=>new Intl.NumberFormat('ja-JP').format(v);

test.before(async()=>{
 server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const dir=await mkdtemp(path.join(tmpdir(),'e1-'));
 const make=async(seed,years,name)=>{const w=await advanceArchitectureWorld((await createNewArchitectureWorld(seed)).architecture,years,'automatic');files[name]=path.join(dir,name+'.json');await writeFile(files[name],JSON.stringify(await prepareWorldSaveV11(w)));return w;};
 const w=await make(SEED,END,'main');state=w.terrain.review.state;await make(SEED+1,400,'other');
 const H=state.history,by=new Map(H.map(r=>[r.id,r])),cache=new Map(),at=Y=>{let v=cache.get(Y);if(!v){v=associationsE1(state,Y);cache.set(Y,v);}return v;};
 for(const r of H){if(r.year<200)continue;const rel=seriesOfRecord(at(r.year),r.id);
  if(!rel){if(!pick.unrelated&&r.year>300)pick.unrelated=r;continue;}const s=rel.series[0],kinds=new Set(s.citing.map(c=>c.kind)).size;
  if(!pick.citing&&rel.role==='citing'&&kinds>=2&&s.uncitedSamePeriod.length&&s.episodes.length)pick.citing=r;
  if(!pick.longList&&rel.role==='shortage'&&new Set(s.citing.map(c=>c.id)).size>LIST_INITIAL)pick.longList=r;
  if(!pick.twoSeries&&rel.role==='citing'&&new Set(rel.series.map(x=>x.district)).size>=2)pick.twoSeries=r;}
 // a related record and an unrelated one with the same year and title
 for(const r of H){const twin=H.find(q=>q!==r&&q.year===r.year&&q.title===r.title);if(twin&&e1RoleOf(r,r.year,id=>by.get(id))&&!e1RoleOf(twin,twin.year,id=>by.get(id))){pick.twin=[r,twin];break;}}
 // 「調べる」 at the present: a subject's change linked to an older citing record
 const source=historicalSourceOf(architectureProductionSession(w)),v=at(END);
 outer:for(const [site,siteId] of historicalSiteIds.entries())for(const subj of historicalTargetsAt(source,siteId,END))for(const c of subj.history)
  if(c.linkedChronicleId&&c.year<END-100&&seriesOfRecord(v,c.linkedChronicleId)?.role==='citing'){pick.inspect={site,subject:subj.title,sourceId:c.sourceId,id:c.linkedChronicleId,year:c.year};break outer;}
 for(const k of ['citing','longList','twoSeries','twin','inspect','unrelated'])assert.ok(pick[k],`a ${k} case in seed ${SEED} by ${END}`);
 // the world stopped at the citing record's year
 await make(SEED,pick.citing.year,'stopped');
});
test.after(async()=>{try{await browser?.close();}finally{server?.kill();}});

async function open(t,name,options={}){
 const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:900},...options});t.after(()=>page.close());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.goto(origin);await page.waitForFunction(()=>!document.getElementById('import').disabled,null,{timeout:120000});
 await importFile(page,name);return page;
}
async function importFile(page,name){
 await page.setInputFiles('#import-file',files[name]);
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('記録ファイルを開きました'),null,{timeout:120000});
 await page.evaluate(()=>{document.getElementById('feedback').textContent='';});
}
async function goTo(page,id){
 if(!await page.locator(`#timeline li[data-record="${id}"]`).count())await page.click('#toggle-all');
 await page.click(`#timeline li[data-record="${id}"]`);
 await page.waitForFunction(i=>document.querySelector('.paper')&&document.getElementById('event-number').textContent.trim()!=='',id);
}
const activeIndex=page=>page.evaluate(()=>Number(document.getElementById('event-number').textContent.replace(/\D/g,'')));
const observed=page=>page.evaluate(()=>Number(document.getElementById('rewind-label').textContent.split('/')[0].replace(/\D/g,'')));
const panel=page=>page.evaluate(()=>{const d=document.getElementById('e1-panel');return d&&d.open?{record:d.dataset.record,year:Number(d.dataset.year),text:d.innerText,
 records:[...d.querySelectorAll('[data-record]')].map(e=>e.dataset.record),hint:d.querySelector('.e1-hint')?.textContent??null}:null;});
const focused=page=>page.evaluate(()=>({entry:document.activeElement?.dataset?.e1Entry??null,cls:document.activeElement?.className??''}));
const exported=async page=>{const [d]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('export').click())]);return readFile(await d.path(),'utf8');};
const sceneRGBA=page=>page.evaluate(()=>Array.from(document.getElementById('scene').getContext('2d').getImageData(0,0,320,180).data).join(','));
const index=id=>state.history.findIndex(r=>r.id===id)+1;
const yearOf=id=>state.history.find(r=>r.id===id).year;

test('entries: only records E1 relates at the observed year; none (no empty field) for others; same year and title told apart by id',async t=>{
 const page=await open(t,'main');
 for(const r of [pick.citing,pick.longList,pick.twoSeries,pick.unrelated,...pick.twin]){
  await goTo(page,r.id);assert.equal(await activeIndex(page),index(r.id));
  const expected=e1RoleOf(r,r.year,id=>state.history.find(q=>q.id===id))!==null;
  assert.equal(await page.locator(`#e1-entry [data-e1-entry="card:${r.id}"]`).count(),expected?1:0,r.id);
  assert.equal(await page.locator('#e1-entry').isHidden(),!expected);
  assert.equal(await page.locator('#e1-entry > *').count(),expected?1:0);
 }
 const [related]=pick.twin;await goTo(page,related.id);await page.click(`[data-e1-entry="card:${related.id}"]`);
 const p=await panel(page);assert.equal(p.record,related.id);assert.ok(p.text.includes('この記録'));
});

test('open from the card: modal panel, scope of Y, no record after Y, citation vs same period, episodes apart; Esc closes and gives the focus back; scroll kept',async t=>{
 const page=await open(t,'main'),r=pick.citing;await goTo(page,r.id);
 await page.evaluate(()=>document.querySelector('[data-e1-entry^="card:"]').scrollIntoView({block:'center'}));await page.waitForTimeout(300);
 const before={scroll:await page.evaluate(()=>scrollY),box:await page.locator('.paper').boundingBox(),pixels:await sceneRGBA(page),year:await observed(page)};
 await page.click(`[data-e1-entry="card:${r.id}"]`);
 const p=await panel(page);assert.ok(p,'the panel is open');assert.equal(p.year,r.year);assert.equal(before.year,r.year,'the chronicle entry observes the record year');
 assert.ok(p.text.includes(`世界暦${fmt(r.year)}年までの記録を表示しています。`));
 assert.equal(p.hint,'後の年を観測すると、その時点までの記録を辿ることができます。','a past year: the hint, once');
 assert.equal((p.text.match(/後の年を観測すると/g)??[]).length,1);
 for(const id of p.records)assert.ok(yearOf(id)<=r.year,`${id} is not after Y`);
 for(const h of ['この記録が引用している記録','この不足を引用する記録','同じ時期・同じ地区の記録（引用なし）','エピソード（別の記録）'])assert.ok(p.text.includes(h),h);
 // D5-2c-2 (§37 Q8): the notes once at the top; 「この後の記録」 only when the model has a period or records after the last shortage
 for(const n of [E1_TEXT.groupingNote,E1_TEXT.relationNote])assert.equal(p.text.split(n).length-1,1,n);
 const model=e1BackgroundView(associationsE1(state,r.year),r.id,state.history,END);
 assert.equal(p.text.includes('この後の記録'),model.series.some(x=>x.later.sentence!==null||x.later.list!==null),'the later part follows the model');
 assert.doesNotMatch(p.text.replace(/\n.*(続く|戻る|再利用).*$/gm,''),/回復|成功|失敗|解決/);
 assert.equal(await page.evaluate(()=>document.getElementById('e1-panel').matches(':modal')),true);
 assert.equal((await focused(page)).cls.includes('e1-close'),true,'the focus is in the panel');
 assert.equal(await page.evaluate(()=>document.querySelectorAll('dialog.e1-panel').length),1,'one panel');
 // the same-period list carries no direction
 assert.equal(await page.evaluate(()=>{const h=[...document.querySelectorAll('#e1-panel h4')].find(x=>x.textContent==='同じ時期・同じ地区の記録（引用なし）');let n=h?.nextElementSibling,t='';while(n&&n.tagName!=='H4'){t+=n.textContent;n=n.nextElementSibling;}return /の不足を引用(?!していません)/.test(t);}),false);
 await page.keyboard.press('Escape');
 assert.equal(await panel(page),null);
 assert.equal((await focused(page)).entry,`card:${r.id}`,'the focus is back on the entry');
 assert.equal(await page.evaluate(()=>scrollY),before.scroll,'the scroll position is kept');
 assert.deepEqual(await page.locator('.paper').boundingBox(),before.box,'the layout did not move');
 assert.equal(await sceneRGBA(page),before.pixels,'the scene is not drawn on');
 assert.equal(await observed(page),before.year);
 // the close button, and a press outside
 await page.click(`[data-e1-entry="card:${r.id}"]`);await page.click('#e1-panel .e1-close');assert.equal(await panel(page),null);assert.equal((await focused(page)).entry,`card:${r.id}`);
 await page.click(`[data-e1-entry="card:${r.id}"]`);await page.mouse.click(100,450);assert.equal(await panel(page),null);
});

test('lists: 6 plus the opened record, the exact number left out, expand shows all in year order, fold again',async t=>{
 const page=await open(t,'main'),r=pick.longList;await goTo(page,r.id);await page.click(`[data-e1-entry="card:${r.id}"]`);
 const read=()=>page.evaluate(()=>{const w=document.querySelector('#e1-panel .e1-more').parentElement,lis=[...w.querySelectorAll('li')];
  return {all:lis.length,shown:lis.filter(l=>!l.hidden).length,years:lis.filter(l=>!l.hidden).map(l=>l.querySelector('[data-record]').dataset.record),label:w.querySelector('.e1-more').textContent,expanded:w.querySelector('.e1-more').getAttribute('aria-expanded')};});
 const a=await read();assert.equal(a.shown,LIST_INITIAL);assert.equal(a.label,`ほか ${a.all-a.shown}件を表示`);
 await page.click('#e1-panel .e1-more');const b=await read();assert.equal(b.shown,b.all);assert.equal(b.expanded,'true');assert.equal(b.label,'折りたたむ');
 const ys=b.years.map(yearOf);assert.deepEqual(ys,[...ys].sort((x,y)=>x-y),'year order');
 await page.click('#e1-panel .e1-more');assert.equal((await read()).shown,LIST_INITIAL);
 // the opened record lies past the sixth citing record: it is shown before expanding
 const v=associationsE1(state,END),s=seriesOfRecord(v,r.id).series[0],late=[...new Map(s.citing.map(c=>[c.id,c])).values()].filter(c=>c.year<=END)[LIST_INITIAL+1];
 if(late){await page.keyboard.press('Escape');await goTo(page,late.id);await page.click(`[data-e1-entry="card:${late.id}"]`);
  assert.equal(await page.evaluate(id=>{const e=document.querySelector(`#e1-panel .e1-self[data-record="${id}"]`);return e&&!e.closest('li').hidden;},late.id),true);}
});

test('follow a record: the panel closes and the page observes that record by id; several series across districts',async t=>{
 const page=await open(t,'main'),r=pick.twoSeries;await goTo(page,r.id);await page.click(`[data-e1-entry="card:${r.id}"]`);
 const p=await panel(page);assert.ok(await page.locator('#e1-panel .e1-series').count()>=2);
 const v=associationsE1(state,r.year),rel=seriesOfRecord(v,r.id);assert.equal(await page.locator('#e1-panel .e1-series').count(),rel.series.length);
 const target=p.records.find(id=>id!==r.id&&yearOf(id)<r.year);
 await page.click(`#e1-panel button[data-record="${target}"]`);
 assert.equal(await panel(page),null);assert.equal(await activeIndex(page),index(target));assert.equal(await observed(page),yearOf(target));
});

test('「調べる」 at the present: the observed year stays; a change of year, world or automatic progress leaves no old background',async t=>{
 const page=await open(t,'main'),c=pick.inspect,entry=`[data-e1-entry="inspector:${c.sourceId}"]`;
 const exportBefore=await exported(page),slotBefore=await page.evaluate(()=>localStorage.getItem('namonaki-story-v11'));
 const subject=async()=>{if(await page.locator('#inspector').isHidden())await page.click('#inspect-toggle');await page.selectOption('#site-select',String(c.site));
  await page.evaluate(()=>{document.getElementById('inspector-records').open=true;});
  await page.locator('#inspector-visible button, #inspector-hidden button',{hasText:c.subject}).first().click();};
 await subject();
 const year=await observed(page);assert.equal(year,END);
 await page.click(entry);let p=await panel(page);assert.equal(p.record,c.id);assert.equal(p.year,END,'the observed year is kept');assert.equal(p.hint,null,'the present: no hint');
 assert.ok(p.text.includes('この後の記録'));
 await page.keyboard.press('Escape');assert.equal((await focused(page)).entry,`inspector:${c.sourceId}`);
 // reading, expanding, following, site changes, past and present, closing: the world and its save are unchanged
 await goTo(page,pick.longList.id);await page.click(`[data-e1-entry="card:${pick.longList.id}"]`);await page.click('#e1-panel .e1-more');
 const follow=(await panel(page)).records.find(id=>id!==pick.longList.id);await page.click(`#e1-panel button[data-record="${follow}"]`);
 assert.equal(await activeIndex(page),index(follow));
 await page.selectOption('#site-select','2');await page.selectOption('#site-select','0');
 await goTo(page,pick.twoSeries.id);await page.click(`[data-e1-entry="card:${pick.twoSeries.id}"]`);await page.click('#e1-panel .e1-close');
 await page.evaluate(()=>document.getElementById('return-now').click());
 assert.equal(await exported(page),exportBefore,'the checked save of the live world is the same');
 assert.equal(await page.evaluate(()=>localStorage.getItem('namonaki-story-v11')),slotBefore,'the slot is untouched');
 // a change of the observed year closes an open background (the page redraws for the new year)
 await subject();await page.click(entry);assert.ok(await panel(page));
 await page.evaluate(y=>{const s=document.getElementById('rewind-year');s.value=String(y);s.dispatchEvent(new Event('input'));},year-50);
 assert.equal(await panel(page),null,'a new observed year closes it');
 await page.evaluate(()=>document.getElementById('return-now').click());
 // automatic progress: opening stops it (as inspect() does), so the year cannot move under an open background
 await page.click('#play');assert.match(await page.locator('#play').textContent(),/停止/);
 await page.waitForFunction(y=>Number(document.getElementById('rewind-label').textContent.split('/')[1].replace(/\D/g,''))>y,year,{timeout:60000});
 await page.click(entry);assert.ok(await panel(page));assert.match(await page.locator('#play').textContent(),/自動で見守る/,'opening stops automatic progress');
 const shown=(await panel(page)).year;assert.equal(shown,await observed(page),'the background is of the year now observed');
 await page.waitForTimeout(1500);assert.equal((await panel(page))?.year,shown,'no progress while it is open');
 await page.keyboard.press('Escape');
 // another world: the open background goes with the old one
 await goTo(page,pick.citing.id);await page.click(`[data-e1-entry="card:${pick.citing.id}"]`);
 await importFile(page,'other');assert.equal(await panel(page),null);
});

test('past observation and save/restore: the same record and year give the same background',async t=>{
 const r=pick.citing;
 const read=async(page)=>{await goTo(page,r.id);await page.click(`[data-e1-entry="card:${r.id}"]`);const p=await panel(page);await page.keyboard.press('Escape');return p;};
 const later=await open(t,'main'),a=await read(later);
 const stopped=await open(t,'stopped'),b=await read(stopped);
 const strip=p=>p.text.replace('後の年を観測すると、その時点までの記録を辿ることができます。','').replace(/\n{2,}/g,'\n');
 assert.equal(b.year,r.year);assert.equal(b.hint,null,'the stopped world observes its last year');
 assert.equal(strip(b),strip(a),'the world stopped at Y shows what the later world shows at Y');assert.deepEqual(b.records,a.records);
 // save to a file and open it again
 const text=await exported(later),dir=await mkdtemp(path.join(tmpdir(),'e1-re-'));files.re=path.join(dir,'re.json');await writeFile(files.re,text);
 await importFile(later,'re');const c=await read(later);assert.equal(c.text,a.text);assert.deepEqual(c.records,a.records);
});

test('phone: a sheet from the bottom inside the screen, no sideways overflow; touch opens and closes',async t=>{
 const page=await open(t,'main',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}),r=pick.twoSeries;await goTo(page,r.id);
 const e=page.locator(`[data-e1-entry="card:${r.id}"]`);await e.scrollIntoViewIfNeeded();await e.tap();
 const g=await page.evaluate(()=>{const d=document.getElementById('e1-panel'),b=d.getBoundingClientRect();return {left:b.left,right:b.right,bottom:b.bottom,top:b.top,w:innerWidth,h:innerHeight,overflow:d.scrollWidth>d.clientWidth,page:document.documentElement.scrollWidth>innerWidth};});
 assert.equal(g.left,0);assert.equal(Math.round(g.right),g.w);assert.equal(Math.round(g.bottom),g.h);assert.ok(g.top>0&&g.top<g.h*0.35,'about 72% of the height');
 assert.equal(g.overflow,false);assert.equal(g.page,false);
 await page.evaluate(()=>{const d=document.getElementById('e1-panel');d.scrollTop=d.scrollHeight;});assert.ok(await page.evaluate(()=>document.getElementById('e1-panel').scrollTop>0),'the panel scrolls');
 await page.locator('#e1-panel .e1-close').tap();assert.equal(await panel(page),null);
});
