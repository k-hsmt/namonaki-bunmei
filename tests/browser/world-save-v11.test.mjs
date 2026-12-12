// Issue #40 D5-3a (docs/issue40-d5-design.md §21): the production UI's v11 browser persistence with real localStorage.
// An earlier-version slot is present throughout: it is refused, exported as stored, kept by a v11 save and deleted
// only after a confirmation; a corrupt v11 slot is never replaced silently; a refused write keeps everything.
// Set SAVE_SHOTS=<dir> to keep a screenshot of each message and dialog.
import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile,mkdir} from 'node:fs/promises';import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';import {advanceWorldSessionAsync,architectureProductionSession} from '../../dist/story/world-session.js';
import {prepareWorldSaveV11,readWorldSaveV11,restoreWorldSaveV11} from '../../dist/story/world-save-v11.js';import {encodeWorldSaveV11} from '../../dist/story/world-save-envelope.js';
import {WORLD_SAVE_V11_KEY} from '../../dist/story/production-storage.js';

const V10_KEY='namonaki-story-v10';
// A v10-shaped slot value (the version and envelope are what the UI looks at; it is never decompressed or parsed further).
const oldValue=JSON.stringify({format:'namonaki-world-save-gzip',version:10,schemaVersion:1,mode:'generated',encoding:'gzip-base64-v1',uncompressedBytes:12,data:'H4sIAAAAAAAAA6tWSixKUbJSMDIwVKoFAH2X9QsRAAAA'});
let world=await createNewArchitectureWorld(11);world=await advanceWorldSessionAsync(world,40);
const savedYear=new RegExp(`(^|\\D)${world.state.year}(\\D|$)`);
const packet=await prepareWorldSaveV11(world.architecture),stored=(await encodeWorldSaveV11(packet)).json,plain=JSON.stringify(packet);
const shots=process.env.SAVE_SHOTS;if(shots)await mkdir(shots,{recursive:true});
let server,browser,origin;
test.before(async()=>{server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5341'},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});origin='http://127.0.0.1:5341/';browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
test.after(async()=>{await browser?.close();server?.kill();});
async function pageFor(t,slots,{quota=false}={}){
 const context=await browser.newContext({reducedMotion:'reduce',acceptDownloads:true,viewport:{width:1100,height:900}});t.after(()=>context.close());
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.addInitScript(({slots,quota})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');for(const [k,v] of Object.entries(slots))localStorage.setItem(k,v);
  if(quota){const write=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='namonaki-story-v11')throw new DOMException('controlled quota','QuotaExceededError');return write.call(this,key,value);};}},{slots,quota});
 await page.goto(origin);await page.waitForFunction(()=>!document.getElementById('import').disabled);return page;
}
const feedback=(p,text)=>p.waitForFunction(text=>document.getElementById('feedback').textContent.includes(text),text,{timeout:120000});
const slot=(p,key)=>p.evaluate(key=>localStorage.getItem(key),key);
const shot=async(p,name)=>{if(shots)await p.locator('#feedback').evaluate(e=>e.scrollIntoView({block:'center'}));if(shots)await p.screenshot({path:`${shots}/${name}.png`});};
const dialogShown=p=>p.waitForFunction(()=>document.getElementById('save-dialog').open);
const answer=async(p,label)=>{await dialogShown(p);await p.locator('#save-dialog button',{hasText:label}).first().click();};
const downloaded=async(p,click)=>{const wait=p.waitForEvent('download');await click();const d=await wait;return {name:d.suggestedFilename(),text:await readFile(await d.path(),'utf8')};};

test('an earlier-version slot is refused, exported as stored, kept by a v11 save and deleted only after confirmation',{timeout:600000},async t=>{
 const p=await pageFor(t,{[V10_KEY]:oldValue});
 await feedback(p,'以前の版の保存データです');assert.equal(await p.locator('#step').isDisabled(),true);assert.equal(await p.locator('#old-saves').isHidden(),false);await shot(p,'01-boot-old-slot');
 await p.locator('#old-saves').click();await dialogShown(p);await shot(p,'02-old-slot-dialog');
 const raw=await downloaded(p,()=>p.locator('#save-dialog li button',{hasText:'書き出す'}).click());assert.equal(raw.text,oldValue);assert.equal(raw.name,`namonaki-raw-${V10_KEY}.json`);
 await answer(p,'閉じる');
 // A file of an earlier version is refused too.
 await p.locator('#import-file').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(oldValue)});await feedback(p,'以前の版の記録ファイルです');await shot(p,'03-import-old-file');
 // A valid v11 file opens; the old slot stays.
 await p.locator('#import-file').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(plain)});await feedback(p,'文明の記録を開きました');
 assert.equal(await p.locator('#step').isDisabled(),false);assert.equal(await slot(p,WORLD_SAVE_V11_KEY),null);
 await p.locator('#save').click();await feedback(p,'以前の版の保存データは消さずに残しています');await shot(p,'04-saved-old-kept');
 assert.equal(await slot(p,V10_KEY),oldValue);const saved=await slot(p,WORLD_SAVE_V11_KEY);assert.equal(saved,stored);
 // The old slot is still exportable while a v11 save exists.
 await p.locator('#old-saves').click();const again=await downloaded(p,()=>p.locator('#save-dialog li button',{hasText:'書き出す'}).click());assert.equal(again.text,oldValue);
 // Delete: cancel keeps it, confirm removes only it.
 await p.locator('#save-dialog li button',{hasText:'削除'}).click();await dialogShown(p);await shot(p,'05-delete-confirm');await answer(p,'キャンセル');
 assert.equal(await slot(p,V10_KEY),oldValue);await dialogShown(p);
 await p.locator('#save-dialog li button',{hasText:'削除'}).click();await answer(p,'削除する');await feedback(p,'を削除しました');
 assert.equal(await slot(p,V10_KEY),null);assert.equal(await slot(p,WORLD_SAVE_V11_KEY),saved);
 await p.waitForFunction(()=>!document.getElementById('save-dialog').open);assert.equal(await p.locator('#old-saves').isHidden(),true);
 // The saved v11 world opens after a reload.
 await p.reload();await feedback(p,'保存された歴史を開きました');assert.match(await p.locator('#year').textContent(),savedYear);
});

test('a corrupt v11 slot never falls back, is exported as stored and is replaced only after explicit confirmation',{timeout:600000},async t=>{
 const corrupt=stored.slice(0,-40)+'A'.repeat(20)+stored.slice(-20);
 const p=await pageFor(t,{[V10_KEY]:oldValue,[WORLD_SAVE_V11_KEY]:corrupt});
 await feedback(p,'保存された歴史を開けませんでした');assert.equal(await p.locator('#step').isDisabled(),true);await shot(p,'06-boot-corrupt');
 await p.locator('#old-saves').click();await dialogShown(p);assert.equal(await p.locator('#save-dialog li').count(),2);await shot(p,'07-corrupt-dialog');
 const raw=await downloaded(p,()=>p.locator('#save-dialog li').first().locator('button',{hasText:'書き出す'}).click());assert.equal(raw.text,corrupt);await answer(p,'閉じる');
 await p.locator('#import-file').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(plain)});await feedback(p,'文明の記録を開きました');
 await p.locator('#save').click();await dialogShown(p);await shot(p,'08-overwrite-confirm');
 const exported=await downloaded(p,()=>p.locator('#save-dialog button',{hasText:'書き出す'}).click());assert.equal(exported.text,corrupt);
 await answer(p,'キャンセル');await feedback(p,'保存を取りやめました');await shot(p,'09-overwrite-cancelled');assert.equal(await slot(p,WORLD_SAVE_V11_KEY),corrupt);
 await p.locator('#save').click();await answer(p,'上書きして保存');await feedback(p,'ブラウザに保存しました');
 assert.equal(await slot(p,WORLD_SAVE_V11_KEY),stored);assert.equal(await slot(p,V10_KEY),oldValue);
 // A second save of the same world does not ask again.
 await p.locator('#save').click();await feedback(p,'ブラウザに保存しました');assert.equal(await p.evaluate(()=>document.getElementById('save-dialog').open),false);
});

test('a refused browser write keeps the world and every slot and points to the checked JSON export',{timeout:600000},async t=>{
 const p=await pageFor(t,{[V10_KEY]:oldValue,[WORLD_SAVE_V11_KEY]:stored},{quota:true});
 await feedback(p,'保存された歴史を開きました');
 await p.locator('#save').click();await feedback(p,'ブラウザに保存できませんでした');await shot(p,'10-quota-failed');
 assert.equal(await slot(p,WORLD_SAVE_V11_KEY),stored);assert.equal(await slot(p,V10_KEY),oldValue);
 const file=await downloaded(p,()=>p.locator('#export').click());await feedback(p,'歴史のJSONを書き出しました');
 const reread=restoreWorldSaveV11(await readWorldSaveV11(JSON.parse(file.text)));assert.equal(reread.terrain.review.state.year,world.state.year);
});
