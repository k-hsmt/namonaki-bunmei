// Issue #40 D5-2a (docs/issue40-d5-design.md §25): the production UI on a v11 save of a current world (seed 6, 2000 years),
// with an earlier-version slot (v4) beside it that must be left as it is.
// Removed, with where the property is checked now:
// - 'a corrupt cold-start v5 stops fallback and a valid file recovers without a generator or storage write': the same
//   property on the v11 slot is tests/browser/irrigation-economic-ui.test.mjs.
// - 'saved organic v2 can opt into cross-river growth…': the growth opt-in button was removed (Q3: it does nothing to a
//   current world); the adoption (improveWorldGrowth) stays checked in Node (cross-river-growth, irrigation-coupled).
import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
import {V11_KEY,checkedWorld} from './helpers/v11-world.mjs';
const world=await checkedWorld(6,2000),old=JSON.stringify({format:'namonaki-housing-save',version:4}),OLD_KEY='namonaki-story-v4',origin='http://127.0.0.1:5307';let server,browser;
test.before(async()=>{server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5307'},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
test.after(async()=>{await browser?.close();server?.kill();});
async function pageFor(t,{quota=false,block=false}={}){
 const page=await browser.newPage({reducedMotion:'reduce'});t.after(()=>page.close());const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.addInitScript(({stored,old,quota,V11_KEY,OLD_KEY})=>{const write=Storage.prototype.setItem;if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');write.call(localStorage,V11_KEY,stored);write.call(localStorage,OLD_KEY,old);}
  if(quota)Storage.prototype.setItem=function(key,value){if(key===V11_KEY)throw new DOMException('controlled quota','QuotaExceededError');return write.call(this,key,value);};
 },{stored:world.stored,old,quota,V11_KEY,OLD_KEY});
 if(block)await page.route('**/*',r=>{const p=new URL(r.request().url()).pathname;return p.includes('prototype')||p.includes('/capture-terrain')||p.endsWith('/new-world.js')?r.abort():r.continue();});
 await page.goto(origin);await page.waitForFunction(()=>!document.getElementById('load').disabled,null,{timeout:120000});return page;
}
const png=p=>p.locator('#scene').evaluate(c=>c.toDataURL());
const feedback=async(p,text)=>p.waitForFunction(text=>document.getElementById('feedback').textContent.includes(text),text,{timeout:120000});
const rewind=(p,year)=>p.locator('#rewind-year').evaluate((e,y)=>{e.value=String(y);e.dispatchEvent(new Event('input',{bubbles:true}));},year);
test('production UI cold-loads saved terrain without generators, preserves past scenes and exports complete JSON',async t=>{
 const p=await pageFor(t,{block:true});await feedback(p,'保存された歴史を開きました');const current=await png(p);
 await rewind(p,755);const past=await png(p);assert.notEqual(past,current);await p.locator('#site-select').selectOption('1');const hill=await png(p);assert.notEqual(hill,past);
 await p.locator('#save').click();await feedback(p,'ブラウザに保存しました');assert.equal(await p.evaluate(k=>localStorage.getItem(k),V11_KEY),world.stored);
 const download=p.waitForEvent('download');await p.locator('#export').click();const file=await download;assert.equal(await readFile(await file.path(),'utf8'),world.file);
 await p.reload();await feedback(p,'保存された歴史を開きました');await p.locator('#site-select').selectOption('1');await rewind(p,755);assert.equal(await png(p),hill);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),OLD_KEY),old);
});
test('failed generation and invalid import keep the displayed world and both save values',async t=>{
 const p=await pageFor(t,{block:true});await feedback(p,'保存された歴史を開きました');const before=await png(p);
 await p.locator('#seed').fill('7');await p.locator('#restart').click();await p.locator('#save-dialog-actions button',{hasText:'新しい文明を始める'}).click();// D5-4 (Q9): confirmed
 await feedback(p,'新しい文明を作れませんでした');assert.equal(await png(p),before);
 await p.locator('#import-file').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('broken')});await feedback(p,'記録ファイルを開けませんでした');assert.equal(await png(p),before);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),V11_KEY),world.stored);assert.equal(await p.evaluate(k=>localStorage.getItem(k),OLD_KEY),old);
});
test('native quota failure retains values and the complete current world remains exportable',async t=>{
 const p=await pageFor(t,{quota:true});await feedback(p,'保存された歴史を開きました');const before=await png(p);
 await p.locator('#save').click();await feedback(p,'保存できませんでした');assert.equal(await png(p),before);assert.equal(await p.evaluate(k=>localStorage.getItem(k),V11_KEY),world.stored);assert.equal(await p.evaluate(k=>localStorage.getItem(k),OLD_KEY),old);
 const wait=p.waitForEvent('download');await p.locator('#export').click();const file=await wait;assert.equal(await readFile(await file.path(),'utf8'),world.file);
});
