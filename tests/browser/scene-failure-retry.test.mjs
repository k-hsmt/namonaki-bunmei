/**
 * Issue #40 D5-3c-2d (docs/issue40-d5-3c-design.md §15.4): failures injected into the moving scene (R1) and into the final
 * drawing of an opened world (R2).
 * - A failure while the layers are prepared, or while the first frame is drawn, is followed by a retry with the same world,
 *   year and site; the retry prepares and draws that year (it is not skipped as "already shown").
 * - Opening a save or a file whose final drawing fails after the candidate was verified keeps the displayed world, its
 *   display, the controls and the stored slot.
 * The failures are injected into the served scene module (prepareSceneMotion / drawSceneMotion for the page's canvas); the
 * verification drawings of a candidate do not use it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../dist/architecture/production-v1.js';
import {prepareWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../../dist/story/production-storage.js';
import {architectureProductionSession} from '../../dist/story/world-view.js';

const created=(await createNewArchitectureWorld(42)).architecture;
const normal=architectureProductionSession(await advanceArchitectureWorld(created,700,'automatic'));
const other=architectureProductionSession(await advanceArchitectureWorld((await createNewArchitectureWorld(7)).architecture,300,'automatic'));
const wire=async s=>(await prepareCheckedWorldSave(s.architecture)).stored,hashOf=async s=>(await prepareWorldSaveV11(s.architecture)).payloadHash;
const KEY='namonaki-story-v11',port='5382',origin='http://127.0.0.1:'+port;
const year=y=>`世界暦 ${new Intl.NumberFormat('ja-JP').format(y)}年`;
let server,browser;
test.before(async()=>{server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
test.after(async()=>{await browser?.close();server?.kill();});
const feedback=(p,text)=>p.waitForFunction(text=>document.getElementById('feedback').textContent.includes(text),text,{timeout:120000});
const ready=p=>p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
async function pageFor(t,raw){
 // the moving view is used (no reduced motion): the scene is prepared and drawn by the motion module
 const p=await browser.newPage({viewport:{width:1280,height:900}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({raw,KEY})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem(KEY,raw);localStorage.removeItem('namonaki-scene-motion-v1');},{raw,KEY});
 // window.failPrepare / window.failDraw: the next n preparations / drawings of the page's scene throw. Every prepared layer set
 // carries the year it was prepared for; window.drawn lists the years of the frames drawn on the page's scene.
 await p.route('**/scene/motion-frame.js',async route=>{const response=await route.fetch(),source=await response.text();
  const changed=source.replace('export function prepareSceneMotion(o, painter) {','export function prepareSceneMotion(o, painter) { if(window.failPrepare>0){window.failPrepare--;throw Error("injected prepare failure");} const made=preparedFor(o, painter); made.year=o.snapshot.year; window.prepared=(window.prepared??0)+1; return made; }\nfunction preparedFor(o, painter) {')
   .replace('export function drawSceneMotion(canvas, prepared, seconds) {','$& if(canvas.id==="scene"){ if(window.failDraw>0){window.failDraw--;throw Error("injected draw failure");} (window.drawn??=[]).push(prepared.year); }');
  assert.equal((changed.match(/injected/g)??[]).length,2,'both hooks must be installed');await route.fulfill({response,body:changed});});
 await p.goto(origin);await feedback(p,'保存された歴史を開きました');await ready(p);
 return {p,errors};
}
async function exported(p){const waiting=p.waitForEvent('download');await p.locator('#export').click();const file=await waiting;await ready(p);return openWorldSaveText(await readFile(await file.path(),'utf8'));}
const lastDrawn=p=>p.evaluate(()=>window.drawn?.at(-1));
let firstRecord;// the first record listed on the timeline (an earlier year than the latest)
// the failure is set in the same task as the click: the moving view's own frames (requestAnimationFrame) cannot take it first
async function openRecord(p,fail=null){
 const target=p.locator('#timeline li[data-record]').first();const id=await target.getAttribute('data-record');
 firstRecord=normal.state.history.find(r=>r.id===id);assert.ok(firstRecord.year<normal.state.year);
 await target.evaluate((e,fail)=>{if(fail==='prepare')window.failPrepare=1;else if(fail==='draw')window.failDraw=1;e.click();},fail);
}

for(const kind of ['prepare','draw'])
 test(`a failure while the scene is ${kind==='prepare'?'prepared':'drawn'} is retried with the same world, year and site`,async t=>{
  const {p,errors}=await pageFor(t,await wire(normal));
  assert.equal(await p.locator('#scene-motion').isChecked(),true,'the moving view is used');
  await p.waitForFunction(y=>window.drawn?.at(-1)===y,normal.state.year,{timeout:10000});
  await openRecord(p,kind);
  assert.deepEqual(errors,[`injected ${kind} failure`]);
  assert.notEqual(await lastDrawn(p),firstRecord.year,'the failed year has not been drawn');
  // the same record again: the same world, year and site
  const before=await p.evaluate(()=>({prepared:window.prepared,drawn:window.drawn.length}));
  await openRecord(p);
  await p.waitForFunction(y=>window.drawn.at(-1)===y,firstRecord.year,{timeout:10000});
  const after=await p.evaluate(()=>({prepared:window.prepared,drawn:window.drawn.length}));
  if(kind==='prepare')assert.equal(after.prepared,before.prepared+1,'the layers are prepared on the retry');
  else assert.equal(after.prepared,before.prepared,'the layers prepared before the failed drawing are used');
  assert.ok(after.drawn>before.drawn);
  assert.equal(await p.locator('#scene-year').textContent().then(t=>t.includes(year(firstRecord.year))),true);
  assert.deepEqual(errors,[`injected ${kind} failure`],'no further failure');
 });

for(const how of ['save','file'])
 test(`opening a ${how==='save'?'save':'file'} whose final drawing fails keeps the displayed world, its display, the controls and the slot`,async t=>{
  // the slot holds the world as it was opened; the displayed world has advanced one step since (not saved)
  const {p,errors}=await pageFor(t,await wire(normal));
  await p.locator('#step').click();await ready(p);
  const shown=await p.locator('#year').textContent();assert.notEqual(shown,year(normal.state.year));
  const stored=await p.evaluate(KEY=>localStorage.getItem(KEY),KEY);
  const preparedBefore=await p.evaluate(()=>window.prepared);
  await p.evaluate(()=>{window.failPrepare=1;});
  if(how==='save'){await p.locator('#load').click();}
  else{const chooser=p.waitForEvent('filechooser');await p.locator('#import').click();await (await chooser).setFiles({name:'other.json',mimeType:'application/json',buffer:Buffer.from((await prepareCheckedWorldSave(other.architecture)).file)});}
  await p.waitForFunction(()=>window.failPrepare===0,null,{timeout:120000});await ready(p);
  assert.deepEqual(errors,[],'the failure is handled (not left to the page)');
  assert.equal(await p.evaluate(()=>window.prepared),preparedBefore+1,'the displayed world was drawn again after the failure');
  assert.equal(await p.locator('#year').textContent(),shown,'the displayed world is kept');
  for(const id of ['save','load','export','import','step','play','random'])assert.equal(await p.locator('#'+id).isDisabled(),false,`#${id} is available`);
  assert.equal(await p.evaluate(KEY=>localStorage.getItem(KEY),KEY),stored,'the stored slot is unchanged');
  const kept=await exported(p);
  assert.notEqual(kept.payloadHash,await hashOf(normal),'the advanced world, not the slot, is still displayed');
  assert.equal(await p.locator('#year').textContent(),shown);
  assert.ok(await p.evaluate(()=>window.drawn.length>0));
 });
