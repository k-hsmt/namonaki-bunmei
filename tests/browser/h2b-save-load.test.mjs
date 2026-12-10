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
 await page.locator('#random').click();await ready();assert.equal(await page.locator('#seed').inputValue(),'6');
 await page.locator('#seed').fill('42');await page.locator('#restart').click();await ready();assert.equal(await page.locator('#seed').inputValue(),'42','the explicitly labelled same-seed restart stays available');
 await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
 const saved=await page.evaluate(k=>localStorage.getItem(k),KEY);assert.equal(saved,await nodeStored(42));
 await page.reload();await ready();assert.equal(await page.locator('#seed').inputValue(),'42','a saved history takes priority over random creation');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),KEY),saved);
});
