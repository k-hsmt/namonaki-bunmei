/** Issue #35 D2-d/D3 release: the normal UI draws v9 worlds with their recorded birth styles.
 * Issue #40 D5-2a (§25): the worlds are given as v11 saves (the production slot); the v8 comparisons are removed, since a
 * v8 save is no longer opened (refusing earlier slots is checked in world-save-v11 and in the B2a test below). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../dist/architecture/production-v1.js';
import {prepareCheckedWorldSave} from '../../dist/story/production-storage.js';

const port=process.env.ARCH_RELEASE_TEST_PORT??'5233',origin='http://127.0.0.1:'+port;
const V11='namonaki-story-v11',stored=async world=>(await prepareCheckedWorldSave(world)).stored;
let server,browser,v9json,preClimateJson;
test.before(async()=>{
 const v9=await advanceArchitectureWorld((await createNewArchitectureWorld(24)).architecture,1100,'automatic');
 v9json=await stored(v9);
 // Issue #47 B2a: a v9 packet (no climate record) as an older version of the game would have stored it. The v9 writer no
 // longer runs (D5-1b); the slot is refused by its declared version alone, so a v9-shaped value stands for it.
 preClimateJson=JSON.stringify({format:'namonaki-world-save',version:9,schemaVersion:1,world:{},architecture:{}});
 server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
});
test.after(async()=>{try{await browser?.close();}finally{server?.kill();}});

const open=async(t,key,value,motion=false)=>{
 const page=await browser.newPage({reducedMotion:motion?'no-preference':'reduce'});t.after(()=>page.close());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.addInitScript(([k,v])=>{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem(k,v);sessionStorage.setItem('seeded','1');}},[key,value]);
 await page.goto(origin);await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
 return page;
};
const pixels=page=>page.locator('#scene').evaluate(e=>e.toDataURL());

test('release UI: 現行の世界は記録された様式で描き、再読込でも同じ',async t=>{
 const v9=await open(t,V11,v9json);
 assert.match(await v9.locator('#year').textContent(),/1,100年/);
 const a=await pixels(v9);
 await v9.reload();await v9.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
 assert.equal(await pixels(v9),a,'same pixels after reload');
 // switching sites and back keeps the same view
 await v9.selectOption('#site-select','2');await v9.selectOption('#site-select','0');assert.equal(await pixels(v9),a);
});

test('release UI: 動きのある表示の建物の層も、記録された様式で描く',async t=>{
 const page=await open(t,V11,v9json);
 const result=await page.evaluate(async()=>{
  const {openWorldSaveText}=await import('/story/production-storage.js');
  const {restoreWorldSaveV11}=await import('/story/world-save-v11.js');
  const {architectureProductionSession,observeGeneratedWorldSession,worldStructurePainter}=await import('/story/world-view.js');
  const {prepareSceneMotion}=await import('/scene/motion-frame.js');
  const session=architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(localStorage.getItem('namonaki-story-v11'))));
  const o=observeGeneratedWorldSession(session,session.state.year,0),painter=worldStructurePainter(session);
  const layer=p=>prepareSceneMotion(o,p).structures.toDataURL();
  return {hasPainter:!!painter,withPainter:layer(painter),again:layer(painter),without:layer(undefined)};
 });
 assert.ok(result.hasPainter);
 assert.notEqual(result.withPainter,result.without,'the moving structures layer uses the recorded styles');
 assert.equal(result.withPainter,result.again,'deterministic');
});

test('release UI (D4-c): 年代記に「建て直される」を、元の記録の上に表示する',async t=>{
 // seed 24 has no rebuild by 1100; seed 7 has 8 by 3000 under civilization-rule-v2 (D5-2a: checked, the same seed kept)
 const rebuilt=await advanceArchitectureWorld((await createNewArchitectureWorld(7)).architecture,3000,'automatic');
 const page=await open(t,V11,await stored(rebuilt));
 await page.locator('#toggle-all').click();
 const items=await page.locator('#timeline li').evaluateAll(ls=>ls.map(l=>({note:l.classList.contains('architecture-note'),text:l.textContent})));
 const notes=items.filter(i=>i.note);
 assert.ok(notes.length>0,'rebuild lines shown');
 for(const [i,item] of items.entries())if(item.note){
  assert.match(item.text,/建築.*が建て直される（/);
  const next=items.slice(i+1).find(x=>!x.note);assert.match(next.text,/が(再利用|修繕)される/,'the v8 record follows (older below)');
 }
});

test('release UI (D5): 観測地点に街並みの型を表示する',async t=>{
 const v9=await open(t,V11,v9json);
 // Issue #122: the river bank (the first site) names the townscape's stage and size, e.g. 「街並み：木造の村・37軒」
 assert.match(await v9.locator('#site-streetscape').textContent(),/^街並み：(草葺きの村|木造の村|煉瓦の町|石の町|成熟した都市)(・街区\d+)?・\d+軒(・空き家・廃墟\d+軒)?$/);
 assert.equal(await v9.locator('#site-streetscape').isHidden(),false);
});

test('B2a UI: 気候の記録がない以前の版（v9）の保存は開かず、理由を示し、保存値はそのまま残す',async t=>{
 const page=await browser.newPage({reducedMotion:'reduce'});t.after(()=>page.close());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('namonaki-story-v9',v);sessionStorage.setItem('seeded','1');}},preClimateJson);
 await page.goto(origin);
 await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('以前の版'),null,{timeout:120000});
 // D5-3a/D5-2a: the current wording for an earlier-version slot (§21.8)
 assert.match(await page.locator('#feedback').textContent(),/以前の版の保存データです.*この版では開けません.*保存データはそのまま残しています/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('namonaki-story-v9')),preClimateJson,'the old save is kept as it was');
 assert.equal(await page.evaluate(()=>localStorage.getItem('namonaki-story-v10')),null);
 await page.locator('#random').click();
 await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
 assert.equal(await page.evaluate(()=>localStorage.getItem('namonaki-story-v9')),preClimateJson);
});
