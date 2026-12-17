/**
 * Issue #40 D5-2c-2 (docs/issue40-d5-2c-text-design.md §12; instructions §6.6, §6.8): the display wording on the page.
 *  - Consistency: the same record reads the same in the chronicle, the card, a citation row, the E1 background and
 *    「調べる」, and again after the world is written out and opened.
 *  - The card keeps the causes and the cited records in two parts with their own headings.
 *  - Non-interference: reading all of it (and a pending branch) leaves the checked export of the page's world and the
 *    browser slot as they were.
 * The worlds are the v11 saves recorded before the change (tests/fixtures/issue40-d5-2c-v11).
 */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {chromium} from 'playwright';
import {HistoryText,presentPending,HISTORY_TEXT} from '../../dist/ui/history-text.js';
import {readText} from '../helpers/world-save-v11.mjs';

const PORT='5392',origin=`http://127.0.0.1:${PORT}/`;
const fixture=name=>readFile(new URL(`../fixtures/issue40-d5-2c-v11/${name}.txt`,import.meta.url),'utf8');
let server,browser;const worlds={};
test.before(async()=>{
 server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 for(const name of ['seed3-3000','seed3-pending']){const text=await fixture(name),w=await readText(text),s=w.state??w.terrain.review.state;worlds[name]={text,s,T:new HistoryText(s.history,s.housing?.events)};}
});
test.after(async()=>{try{await browser?.close();}finally{server?.kill();}});

async function open(t,name,viewport={width:1280,height:900}){
 const page=await browser.newPage({reducedMotion:'reduce',viewport});t.after(()=>page.close());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.addInitScript(text=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('namonaki-story-v11',text);}},worlds[name].text);
 await page.goto(origin);await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});return page;
}
const exported=async page=>{const [d]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('export').click())]);return {text:await readFile(await d.path(),'utf8'),path:await d.path()};};
async function goTo(page,id){
 if(!await page.locator(`#timeline li[data-record="${id}"]`).count())await page.click('#toggle-all');
 await page.click(`#timeline li[data-record="${id}"]`);
}
const card=page=>page.evaluate(()=>({headline:document.getElementById('headline').textContent,story:document.getElementById('story').textContent,
 parts:[...document.querySelectorAll('#causes .cause-part')].map(p=>({part:p.dataset.part,heading:p.querySelector('h4').textContent,
  causes:[...p.querySelectorAll('.cause')].map(x=>x.textContent),relations:[...p.querySelectorAll('li')].map(li=>({kind:li.querySelector('.relation-kind').textContent,record:li.querySelector('button').dataset.record,text:li.querySelector('button').textContent}))}))}));
const expected=(w,id)=>{const r=w.s.history.find(x=>x.id===id),t=w.T.text(r);return {r,t,relations:w.T.relations(r)};};
const fmt=v=>new Intl.NumberFormat('ja-JP').format(v);
const IDS=['363-111','320-89','347-103','407-148','742-314','1081-460'];// shortage, migration, use increase, vacant reuse, scale, choice

test('the card: display title, body and causes; causes and citations are two headed parts; the chronicle line matches',async t=>{
 const page=await open(t,'seed3-3000'),w=worlds['seed3-3000'];
 for(const id of IDS){await goTo(page,id);const c=await card(page),{r,t:x,relations}=expected(w,id);
  assert.equal(x.converted,id!=='320-89',id+': converted kinds (a migration keeps its text; its citation gets a kind)');
  assert.equal(c.headline,x.title,id);assert.equal(c.story,x.body,id);
  const causes=c.parts.find(p=>p.part==='causes'),cited=c.parts.find(p=>p.part==='relations');
  assert.equal(causes.heading,HISTORY_TEXT.causesHeading);assert.deepEqual(causes.causes,[...x.causes]);
  if(relations.length){assert.equal(cited.heading,HISTORY_TEXT.relationsHeading);
   assert.deepEqual(cited.relations,relations.map(q=>{const rq=w.s.history.find(h=>h.id===q.recordId);return {kind:q.label,record:q.recordId,text:`${fmt(rq.year)}年 · ${w.T.text(rq).title}`};}));}
  else assert.equal(cited,undefined,'no empty citation part');
  assert.equal(c.parts[0].part,'causes','causes first, then the citations, never on one line');
  const line=await page.locator(`#timeline li[data-record="${id}"]`).evaluate(li=>li.lastChild.textContent);assert.equal(line,x.title,id+' chronicle');
  if(id!=='320-89')assert.notEqual(x.title+x.body,r.title+r.body);}
});

test('E1, 「調べる」 and a reopened file use the same display text',async t=>{
 const page=await open(t,'seed3-3000'),w=worlds['seed3-3000'];
 const before=await exported(page),slot=await page.evaluate(()=>localStorage.getItem('namonaki-story-v11'));
 // E1 from a migration that cites a shortage under way
 await goTo(page,'320-89');await page.click('[data-e1-entry="card:320-89"]');
 const items=await page.evaluate(()=>[...document.querySelectorAll('#e1-panel .e1-rec')].map(e=>({id:e.dataset.record,text:e.textContent})));
 assert.ok(items.length>1);
 for(const i of items){const r=w.s.history.find(x=>x.id===i.id);assert.ok(i.text.includes(w.T.text(r).title),i.id);if(w.T.text(r).converted)assert.ok(!i.text.includes(r.title),i.id+' not the canonical title');}
 assert.ok((await page.locator('#e1-panel .e1-of').textContent()).endsWith(w.T.text(w.s.history.find(x=>x.id==='320-89')).title));
 await page.keyboard.press('Escape');
 // 「調べる」: the housing blocks of the hill site
 await page.evaluate(()=>document.getElementById('return-now').click());// the present: every change of the blocks
 await page.click('#inspect-toggle');await page.selectOption('#site-select','1');await page.evaluate(()=>{document.getElementById('inspector-records').open=true;});
 const blocks=await page.locator('#inspector-visible button, #inspector-hidden button',{hasText:'住宅街区'}).allTextContents();assert.ok(blocks.length>0);
 const rows=[];
 for(const name of blocks){await page.locator('#inspector-visible button, #inspector-hidden button',{hasText:name}).first().click();
  rows.push(...await page.evaluate(()=>[...document.querySelectorAll('#inspector-history li')].map(li=>li.querySelector('div').textContent)));}
assert.ok(rows.some(x=>x.includes('利用が増える')),'the use increase is named as in the chronicle');
 assert.ok(!rows.some(x=>/人が戻る|年代記：.*に人が戻る|· 再利用 ·|^世界暦 [\d,]+年再利用/.test(x)),'no return, no bare reuse');
 for(const x of rows){const m=/年代記：(.*)$/.exec(x);if(m)assert.ok(w.s.history.some(r=>w.T.text(r).title===m[1]),m[1]);}
 await page.click('#inspect-toggle');
 await page.evaluate(()=>document.getElementById('return-now')?.click());
 // the page's world: its checked export and the slot are unchanged by reading
 const after=await exported(page);assert.equal(after.text,before.text,'the checked export of the page world is the same');
 assert.equal(await page.evaluate(()=>localStorage.getItem('namonaki-story-v11')),slot,'the slot is untouched');
 // written out and opened again: the same display
 const again=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:900}});t.after(()=>again.close());
 await again.goto(origin);await again.waitForFunction(()=>!document.getElementById('import').disabled,null,{timeout:300000});
 await again.setInputFiles('#import-file',after.path);await again.waitForFunction(()=>document.getElementById('feedback').textContent.includes('記録ファイルを開きました'),null,{timeout:300000});
 for(const id of IDS){await goTo(page,id);await goTo(again,id);assert.deepEqual(await card(again),await card(page),id);}
});

test('the pending branch: question, act, direction note and directions; reading it changes nothing; phone width fits',async t=>{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await open(t,'seed3-pending',viewport),w=worlds['seed3-pending'];
  const before=await exported(page),slot=await page.evaluate(()=>localStorage.getItem('namonaki-story-v11'));
  const v=presentPending(w.s.pending,w.T);
  assert.equal(await page.locator('#headline').textContent(),HISTORY_TEXT.pendingHeadline);
  assert.equal(await page.locator('#story').textContent(),HISTORY_TEXT.pendingBody);
  assert.equal(await page.locator('#question').textContent(),v.question);
  assert.equal(await page.locator('#context').textContent(),w.s.pending.context,'the stored context is shown as it is');
  assert.equal(await page.locator('#options .effect-note').textContent(),HISTORY_TEXT.effectNote);
  const shown=await page.evaluate(()=>[...document.querySelectorAll('#options .option')].map(b=>[...b.children].map(c=>c.textContent)));
  assert.deepEqual(shown,v.options.map(o=>[o.label,o.action,o.effects.map(f=>`${f.name} ${f.mark}`).join('　')]));
  assert.deepEqual(shown.map(x=>x[0]),w.s.pending.options.map(o=>o.label),'the stored order');
  assert.doesNotMatch(JSON.stringify(shown),/\d/,'no numbers');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow');
  assert.equal((await exported(page)).text,before.text);assert.equal(await page.evaluate(()=>localStorage.getItem('namonaki-story-v11')),slot);
 }
});
