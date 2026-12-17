// Issue #40 D5-2a (docs/issue40-d5-design.md §25): the production-UI part of the economic tests, on v11 saves.
// Removed with the economic adoption button (Q3: it does nothing to a current world): 'existing v6 explicitly adopts
// economics…', 'a pending v6 choice must finish before adoption' (the adoption itself stays checked in Node:
// tests/irrigation-economic-session.test.mjs) and 'quota failure preserves v6 while exporting v7' (a refused browser write
// keeping every slot and offering the checked export: tests/browser/world-save-v11.test.mjs).
import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {chromium} from 'playwright';
import {V11_KEY,checkedWorld} from './helpers/v11-world.mjs';
const world=await checkedWorld(42,575),OLD_KEY='namonaki-story-v6',oldValue='{"format":"namonaki-world-save","version":6}',origin='http://127.0.0.1:5371';let server,browser;
test.before(async()=>{server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5371'},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});test.after(async()=>{await browser?.close();server?.kill();});
const feedback=(p,t)=>p.waitForFunction(t=>document.getElementById('feedback').textContent.includes(t),t,{timeout:120000}),png=p=>p.locator('#scene').evaluate(c=>c.toDataURL());
async function pageFor(t,{corrupt=false,motion=false}={}){
 const page=await browser.newPage({reducedMotion:motion?'no-preference':'reduce',viewport:{width:1280,height:900}});t.after(()=>page.close());const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.addInitScript(({stored,corrupt,V11_KEY,OLD_KEY,oldValue})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem(OLD_KEY,oldValue);localStorage.setItem(V11_KEY,corrupt?'broken-v11':stored);},{stored:world.stored,corrupt,V11_KEY,OLD_KEY,oldValue});
 await page.goto(origin);await feedback(page,corrupt?'保存された歴史を開けませんでした':'保存された歴史を開きました');return page;
}
test('a corrupt current slot stops fallback and a valid import recovers without the producers and without overwriting either stored key',async t=>{
 const p=await pageFor(t,{corrupt:true});assert.equal(await p.locator('#step').isDisabled(),true);const blocked=[];await p.route('**/*',r=>/world-prototype|new-world\.js|capture-terrain/.test(r.request().url())?(blocked.push(r.request().url()),r.abort()):r.continue());
 await p.locator('#import-file').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(world.file)});await feedback(p,'文明の記録を開きました');assert.equal(await p.locator('#step').isEnabled(),true);
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),V11_KEY),'broken-v11');assert.equal(await p.evaluate(k=>localStorage.getItem(k),OLD_KEY),oldValue);assert.deepEqual(blocked,[]);
});
test('recorded economic worlds retain moving scenery without advancing simulation',async t=>{
 const p=await pageFor(t,{motion:true}),beforeYear=await p.locator('#scene-year').textContent(),a=await png(p);await p.waitForTimeout(650);assert.notEqual(await png(p),a);assert.equal(await p.locator('#scene-year').textContent(),beforeYear);assert.equal(await p.evaluate(k=>localStorage.getItem(k),V11_KEY),world.stored);
});
