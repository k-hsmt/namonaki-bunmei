/**
 * Issue #40 D5-2a (docs/issue40-d5-design.md §25): the production-UI terrain tests, on v11 saves of current worlds.
 *
 * Removed, with where the property is checked now:
 * - 'old v7 opts in from its confirmed year…' and 'v7 at the observation limit cannot adopt terrain': the terrain opt-in
 *   button was removed (Q3: it does nothing to a current world). The adoption stays checked in Node (terrain-session).
 * - 'quota failure keeps both stored keys and permits complete older JSON export': a refused write keeping every slot and
 *   offering the checked export is tests/browser/world-save-v11.test.mjs.
 * - 'corrupt v8 stops old fallback; native import recovers with producers unavailable…': the same property on the v11 slot
 *   is tests/browser/irrigation-economic-ui.test.mjs.
 * - the second half of 'invalid normal/trial import…' (a valid older import switches the slot priority after a save):
 *   earlier versions are no longer opened (§21); refusing an earlier-version file is checked below.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../dist/architecture/production-v1.js';
import {prepareWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../../dist/story/production-storage.js';
import {architectureProductionSession} from '../../dist/story/world-view.js';
import {advanceWorldSessionAsync,chooseWorldSessionAsync} from '../../dist/story/world-session.js';

const created=(await createNewArchitectureWorld(42)).architecture;
const normal=await advanceArchitectureWorld(created,700,'automatic'),pending=architectureProductionSession(await advanceArchitectureWorld(created,1000,'stop'));
const normalWire=(await prepareCheckedWorldSave(normal)).stored,pendingWire=(await prepareCheckedWorldSave(pending.architecture)).stored;
const KEY='namonaki-story-v11',port='5372',origin='http://127.0.0.1:'+port;
// an earlier-version file (its declared version is what the reader looks at; it is never opened)
const olderFile=JSON.stringify({format:'namonaki-world-save',version:8,schemaVersion:1});
let server,browser;
test.before(async()=>{server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
test.after(async()=>{await browser?.close();server?.kill();});
const feedback=(p,text)=>p.waitForFunction(text=>document.getElementById('feedback').textContent.includes(text),text,{timeout:120000}),pixels=p=>p.locator('#scene').evaluate(c=>c.toDataURL());
const ready=p=>p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
async function pageFor(t,{raw,beforeNavigate=null}){
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await p.addInitScript(({raw,KEY})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem(KEY,raw);},{raw,KEY});
 if(beforeNavigate)await beforeNavigate(p);await p.goto(origin);await feedback(p,'保存された歴史を開きました');return p;
}
async function exported(p){const waiting=p.waitForEvent('download');await p.locator('#export').click();const file=await waiting;await ready(p);return openWorldSaveText(await readFile(await file.path(),'utf8'));}
async function rewind(p,year){await p.locator('#rewind-year').evaluate((e,y)=>{e.value=String(y);e.dispatchEvent(new Event('input',{bubbles:true}));},year);}
async function imported(p,raw){await p.locator('#import-file').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(raw)});await feedback(p,'記録ファイルを開きました');}
const hashOf=async session=>(await prepareWorldSaveV11(session.architecture)).payloadHash;

// Seed 42 under civilization-rule-v2: the hill-side flat is approved in 100, usable from 101, and a second one from 601.
test('normal year-filtered ground status and motion preserve the stored world',async t=>{
 const p=await pageFor(t,{raw:normalWire});await p.locator('#site-select').selectOption('1');
 for(const [year,pattern]of [[99,/整地 0件/],[100,/翌年から使える平場 1件/],[101,/整地 1件/],[700,/整地 2件/]]){await rewind(p,year);assert.match(await p.locator('#site-terrain').textContent(),pattern);}
 await p.locator('#site-select').selectOption('0');assert.equal(await p.locator('#site-terrain').isVisible(),false);await p.locator('#site-select').selectOption('1');await rewind(p,101);
 await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForFunction(()=>{const c=document.getElementById('scene-motion');return !c.disabled&&c.checked;});const before=await pixels(p),year=await p.locator('#scene-year').textContent();await p.waitForTimeout(600);assert.notEqual(await pixels(p),before);assert.equal(await p.locator('#scene-year').textContent(),year);assert.equal(await p.evaluate(k=>localStorage.getItem(k),KEY),normalWire);
 await mkdir('artifacts/environment34-terrain-ui-tests',{recursive:true});await p.screenshot({path:'artifacts/environment34-terrain-ui-tests/mobile-v11.png',fullPage:true});
});
test('manual and automatic choice share one async commit; busy operations cannot start a second writer',async t=>{
 const p=await pageFor(t,{raw:pendingWire,beforeNavigate:async p=>{
  await p.route('**/architecture/production-v1.js',async route=>{const response=await route.fetch(),source=await response.text(),changed=source.replace(/export async function chooseArchitectureWorld\([^\n]+\) \{/,'$& window.choiceCalls=(window.choiceCalls??0)+1; await new Promise(r=>setTimeout(r,200));');assert.notEqual(changed,source,'async guard must be installed');await route.fulfill({response,body:changed});});
 }});
 const chosen=await chooseWorldSessionAsync(pending,0);await p.locator('#options .option').first().click();
 await p.evaluate(()=>{document.querySelector('#options .option')?.dispatchEvent(new MouseEvent('click'));document.getElementById('step').dispatchEvent(new MouseEvent('click'));document.getElementById('random').dispatchEvent(new MouseEvent('click'));});await ready(p);
 assert.equal(await p.evaluate(()=>window.choiceCalls),1);assert.equal((await exported(p)).payloadHash,await hashOf(chosen));
 await p.locator('#step').click();await ready(p);assert.equal((await exported(p)).payloadHash,await hashOf(await advanceWorldSessionAsync(chosen)));
 // Automatic choice uses the same guarded path, then pauses before another year.
 await imported(p,pendingWire);await p.locator('#auto-choice').check();await p.locator('#auto-delay').selectOption('2');await p.locator('#speed').selectOption('slow');await p.locator('#play').click();await p.waitForFunction(()=>window.choiceCalls===2);await ready(p);await p.locator('#play').click();
 assert.equal((await exported(p)).payloadHash,await hashOf(await chooseWorldSessionAsync(pending,'random')));
});
test('an invalid or earlier-version import preserves the displayed and saved worlds',async t=>{
 const p=await pageFor(t,{raw:normalWire}),before=await pixels(p);
 for(const [raw,note] of [['{broken','この記録ファイルを開けませんでした'],[olderFile,'以前の版の記録ファイルです']]){await p.locator('#import-file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(raw)});await feedback(p,note);assert.equal(await pixels(p),before);assert.equal(await p.evaluate(k=>localStorage.getItem(k),KEY),normalWire);}
});
