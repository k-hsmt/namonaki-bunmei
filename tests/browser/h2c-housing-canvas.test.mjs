import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createCivilization,step,chooseAutomatically} from '../../dist/story/engine.js';
import {createHousingCivilization} from '../../dist/story/housing-persistence.js';
import {housingAt} from '../../dist/story/housing-history.js';
import {composeScene} from '../../dist/scene/composition.js';
import {checkedWorld,V11_KEY} from './helpers/v11-world.mjs';
import {openWorldSaveText} from '../../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {snapshotAt} from '../../dist/scene/model.js';

const port=process.env.H2C_TEST_PORT??'5202';
const origin='http://127.0.0.1:'+port,KEY='namonaki-story-v4';
let server,browser;
test.before(async()=>{
 server=spawn(process.execPath,['scripts/serve.mjs'],{
  env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
});
test.after(async()=>{try{await browser?.close();}finally{server?.kill();}});
const open=async t=>{
 const page=await browser.newPage({reducedMotion:'reduce'});
 t.after(()=>page.close());
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 t.after(()=>assert.deepEqual(errors,[]));
 await page.goto(origin);
 return page;
};
const image=page=>page.locator('#scene').evaluate(e=>e.toDataURL('image/png'));
const rewind=async(page,year)=>page.locator('#rewind-year').evaluate((el,y)=>{
 el.value=String(y);
 el.dispatchEvent(new Event('input',{bubbles:true}));
},year);
const block=(blockId,year)=>({
 blockId,siteId:'river-bank',
 footprint:{x:15,y:145,width:20,depth:8},
 builtYear:year,housingCount:5,condition:'sound',use:'occupied',
 styleId:'terraced',styleSeed:42,
});
const event=(year,seq,kind,after)=>({year,seq,kind,blockId:after.blockId,after});

// D5-2a (§25): the world is a v11 save of a current world (seed 42, 300 years; the first houses are built in year 60 at
// the river bank). Formerly a hand-made v4 state with one inserted block; a v11 world cannot carry an inserted record
// (its history is checked), so the same property is checked on the recorded houses.
test('確定住宅の描画は年・地点・巻戻し・再読込で決定的に再現',async t=>{
 const world=await checkedWorld(42,300),packet=await openWorldSaveText(world.stored),housing=restoreWorldSaveV11(packet).terrain.review.state.housing;
 const first=Math.min(...housing.events.filter(e=>e.kind==='built'&&e.after.siteId==='river-bank').map(e=>e.year));
 assert.equal(housingAt(housing,first-1).blocks.filter(b=>b.siteId==='river-bank').length,0);
 assert.ok(housingAt(housing,first).blocks.filter(b=>b.siteId==='river-bank').length>0);
 const page=await open(t);
 await page.waitForFunction(()=>!document.getElementById('load').disabled);
 await page.evaluate(([key,val])=>localStorage.setItem(key,val),[V11_KEY,world.stored]);
 await page.locator('#load').click();
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'));
 const current=await image(page),last=300;
 await rewind(page,first-1);
 const before=await image(page);
 await rewind(page,first);
 const firstYear=await image(page);
 assert.notEqual(firstYear,before,'建設年より前には街区屋根を描かない');
 await rewind(page,last);
 assert.equal(await image(page),current);
 await page.locator('#site-select').selectOption('1');
 const hills=await image(page);
 assert.notEqual(hills,current);
 await page.locator('#site-select').selectOption('0');
 assert.equal(await image(page),current);
 await page.locator('#save').click();
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),V11_KEY),world.stored,'the same world is saved');
 await page.reload();
 await page.locator('#load').click();
 // wait for the load to finish before reading the canvas (a slow runner drew the previous frame; PR #123)
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'));
 assert.equal(await image(page),current);
 await rewind(page,first-1);
 assert.equal(await image(page),before);
 await rewind(page,first);
 assert.equal(await image(page),firstYear);
});
// D5-2a (§25): 'an old v3 save's untracked housing period draws as before' is removed with the v3 reader: earlier versions
// are not opened (refusal: h2b-save-load, world-save-v11). The untracked/partial housing status stays checked in Node
// (generated-housing-review, h3-housing-lifecycle).
