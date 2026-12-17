import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createNewArchitectureWorld as createNewWorld} from '../../dist/story/new-world.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {createCivilization,step,chooseAutomatically} from '../../dist/story/engine.js';
const port=process.env.H2B_TEST_PORT??'5198',origin='http://127.0.0.1:'+port;
// D5-2a (§25): the current slot is v11; an earlier-version slot (here v3) is refused and kept as it is.
const KEY='namonaki-story-v11',OLD='namonaki-story-v3';
const nodeStored=async seed=>(await prepareCheckedWorldSave((await createNewWorld(seed)).architecture)).stored;
// D5-4 (Q9): starting a new civilization in a displayed world asks first; this answers it
const startNew=async(page,button)=>{await page.locator(button).click();await page.locator('#save-dialog-actions button',{hasText:'新しい文明を始める'}).click();};
const settled=page=>page.waitForFunction(()=>/保存された歴史を開きました|開けませんでした|以前の版/.test(document.getElementById('feedback').textContent));
let server,browser;
test.before(async()=>{
 server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
});
test.after(async()=>{try{await browser?.close();}finally{server?.kill();}});
const pageFor=async t=>{
 const page=await browser.newPage({reducedMotion:'reduce'});t.after(()=>page.close());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 t.after(()=>assert.deepEqual(errors,[]));
 await page.goto(origin);return page;
};
test('新規ゲームは v11（建築の記録と気候の hash つき）とknownの住宅記録を保存し、再読込でも同一',async t=>{
 const page=await pageFor(t);
 await page.locator('#save').click();
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
 const text=await page.evaluate(k=>localStorage.getItem(k),KEY),saved=await openWorldSaveText(text);
 assert.equal(saved.version,11);assert.equal(saved.world.initialTerrain.mode,'generated');assert.match(saved.derivedHashes.climate,/^[0-9a-f]{64}$/);
 assert.equal(text,await nodeStored(Number(await page.locator('#seed').inputValue())),'browser and Node produce the same complete seeded world');
 assert.deepEqual(restoreWorldSaveV11(saved).terrain.review.state.housing,{schemaVersion:1,introducedYear:0,legacyUntracked:false,events:[]});
 const pixels=await page.locator('#scene').evaluate(e=>e.toDataURL());
 await page.reload();
 await page.locator('#load').click();
 await settled(page);
 assert.match(await page.locator('#feedback').textContent(),/保存された歴史を開きました/);
 assert.equal(await page.locator('#scene').evaluate(e=>e.toDataURL()),pixels);
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),text);
});
// D5-2a (§25): formerly 'an old v3 load keeps its key and becomes legacy-fixed v5 on an explicit save'. Earlier versions are no
// longer opened or converted (§21, Human review Q2); what stays is that the old value is reported, kept and never rewritten.
test('旧v3の保存は開かず、理由を示し、元キーの値を変えない',async t=>{
 const page=await pageFor(t),old=createCivilization(42);
 for(let i=0;i<15;i++){step(old);if(old.pending)chooseAutomatically(old);}
 const raw=JSON.stringify(old);
 await page.waitForFunction(()=>!document.getElementById('load').disabled);
 const pixels=await page.locator('#scene').evaluate(e=>e.toDataURL());
 await page.evaluate(([key,value])=>localStorage.setItem(key,value),[OLD,raw]);
 await page.locator('#load').click();
 await settled(page);
 assert.match(await page.locator('#feedback').textContent(),/以前の版の保存データです.*この版では開けません.*保存データはそのまま残しています/);
 assert.equal(await page.locator('#scene').evaluate(e=>e.toDataURL()),pixels,'the shown world is kept');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),OLD),raw);
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),null);
});
test('破損現行キーは旧キーを選ばず、表示中の文明と保存値を維持',async t=>{
 const page=await pageFor(t);
 await page.locator('#save').click();
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
 const baseline=await page.locator('#scene').evaluate(e=>e.toDataURL());
 const old=JSON.stringify(createCivilization(82));
 await page.evaluate(([key,val,oldKey,oldVal])=>{
  localStorage.setItem(key,val);localStorage.setItem(oldKey,oldVal);
 },[KEY,'{ broken',OLD,old]);
 await page.locator('#load').click();
 await settled(page);
 assert.match(await page.locator('#feedback').textContent(),/保存された歴史を開けませんでした/);
 assert.equal(await page.locator('#scene').evaluate(e=>e.toDataURL()),baseline);
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),'{ broken');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),OLD),old);
});

test('fresh starts choose a new random seed, while explicit seeds and saved worlds remain reproducible',async t=>{
 const page=await browser.newPage({reducedMotion:'reduce'});t.after(()=>page.close());
 await page.addInitScript(()=>{Math.random=()=>{const n=Number(sessionStorage.getItem('test-seed-draws')??0);sessionStorage.setItem('test-seed-draws',String(n+1));return [0,2,5][n%3]/4294967295;};});
 const ready=()=>page.waitForFunction(()=>!document.getElementById('save').disabled);
 await page.goto(origin);await ready();assert.equal(await page.locator('#seed').inputValue(),'1');
 await page.reload();await ready();assert.equal(await page.locator('#seed').inputValue(),'3','an unsaved fresh start must draw a seed again');
 await startNew(page,'#random');await ready();assert.equal(await page.locator('#seed').inputValue(),'6');
 await page.locator('#seed').fill('42');await startNew(page,'#restart');await ready();assert.equal(await page.locator('#seed').inputValue(),'42','the explicitly labelled same-seed restart stays available');
 await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
 const saved=await page.evaluate(k=>localStorage.getItem(k),KEY);assert.equal(saved,await nodeStored(42));
 await page.reload();await ready();assert.equal(await page.locator('#seed').inputValue(),'42','a saved history takes priority over random creation');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),saved);
});

test('D5-4: a new civilization is started only after confirming; cancelling keeps the world, and the save is never touched',async t=>{
 const page=await pageFor(t),ready=()=>page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
 await ready();await page.locator('#seed').fill('42');await startNew(page,'#restart');await ready();
 await page.locator('#step').click();await ready();
 await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
 const saved=await page.evaluate(k=>localStorage.getItem(k),KEY);
 const view=()=>page.evaluate(()=>({year:document.getElementById('year').textContent,seed:document.getElementById('seed').value,pixels:document.getElementById('scene').toDataURL()}));
 await page.locator('#step').click();await ready();const before=await view();
 for(const button of ['#restart','#random']){
  // the question, with both answers; cancelling (the button, or Esc) keeps the world, its view and the slot
  await page.locator(button).click();const dialog=page.locator('#save-dialog');assert.equal(await dialog.isVisible(),true);
  assert.equal(await page.locator('#save-dialog-title').textContent(),'新しい文明を始めますか？');
  assert.match(await page.locator('#save-dialog-body').textContent(),/未保存の進行は失われます.*先に歴史を保存してください/);
  assert.deepEqual(await page.locator('#save-dialog-actions button').allTextContents(),['取り消す','新しい文明を始める']);
  await page.locator('#save-dialog-actions button',{hasText:'取り消す'}).click();assert.equal(await dialog.isVisible(),false);
  await page.locator(button).click();await page.keyboard.press('Escape');assert.equal(await dialog.isVisible(),false);
  await page.waitForTimeout(300);assert.deepEqual(await view(),before,'cancelled: the same world');
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),saved,'cancelled: the slot is untouched');
 }
 // automatic progress stops when it asks; after cancelling the world stays where it was stopped
 await page.locator('#play').click();
 // pressed between two steps (checked and clicked in one task, so no step starts in between)
 await page.waitForFunction(()=>{if(document.getElementById('save').disabled)return false;document.getElementById('restart').click();return true;},null,{timeout:30000});
 assert.equal(await page.locator('#save-dialog').isVisible(),true);assert.match(await page.locator('#play').textContent(),/自動で見守る/,'asking stops automatic progress');const stopped=await view();
 await page.locator('#save-dialog-actions button',{hasText:'取り消す'}).click();await ready();await page.waitForTimeout(1200);
 assert.equal((await view()).year,stopped.year,'no progress after the question');
 // confirming starts the new world; the saved one stays in the slot and opens again
 await page.locator('#seed').fill('7');await startNew(page,'#restart');
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('新しい文明が生まれました'),null,{timeout:120000});
 assert.equal(await page.locator('#seed').inputValue(),'7');assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),saved,'confirmed: the slot is untouched');
 await page.reload();await ready();assert.equal(await page.locator('#seed').inputValue(),'42','the saved world opens again');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),saved);
});
