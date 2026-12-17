// Issue #40 D5-3a (docs/issue40-d5-design.md §21.9): the v11 save in the production UI (Chromium, Playwright, real
// localStorage). For each SEED:YEARS, the stored string is made in Node, put in the v11 slot, and the page is opened:
//  - openMs: navigation to 「保存された歴史を開きました」 (decode, read, restore, first drawing);
//  - saveMs: the save button to 「ブラウザに保存しました」 (prepare, encode, read back, restore, compare, write);
//  - exportMs: the export button to the download;
//  - longest stall: the longest gap between animation frames while saving (main-thread responsiveness).
// Usage: npm run build; CHROMIUM_PATH=/opt/pw-browsers/chromium node scripts/measure-issue40-d5-3a-browser.mjs 3:5000 214:10000
import {spawn} from 'node:child_process';import {once} from 'node:events';import {chromium} from 'playwright';
const D=new URL('../dist',import.meta.url).href;
const {createCivilizationV2World,advanceCivilizationV2World}=await import(D+'/story/civilization-rule-v2.js');
const {prepareCheckedWorldSave}=await import(D+'/story/production-storage.js');
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5351'},stdio:['ignore','pipe','inherit']});
await once(server.stdout,'data');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
 for(const arg of process.argv.slice(2)){
  const [seed,years]=arg.split(':').map(Number);
  const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),years,'automatic');
  const checked=await prepareCheckedWorldSave(w),stored=checked.stored;if(!stored)throw Error('over 4 MiB');
  const context=await browser.newContext({reducedMotion:'reduce',acceptDownloads:true});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('namonaki-story-v11',v);}},stored);
  const feedback=text=>page.waitForFunction(t=>document.getElementById('feedback').textContent.includes(t),text,{timeout:600000,polling:50});
  let t=Date.now();await page.goto('http://127.0.0.1:5351/');await feedback('保存された歴史を開きました');const openMs=Date.now()-t;
  await page.evaluate(()=>{window.__gaps=[];let last=performance.now();const tick=now=>{window.__gaps.push(now-last);last=now;if(window.__run)requestAnimationFrame(tick);};window.__run=true;requestAnimationFrame(tick);});
  t=Date.now();await page.locator('#save').click();await feedback('ブラウザに保存しました');const saveMs=Date.now()-t;
  const stall=await page.evaluate(()=>{window.__run=false;return Math.round(Math.max(...window.__gaps));});
  const same=await page.evaluate(()=>localStorage.getItem('namonaki-story-v11'))===stored;
  t=Date.now();const dl=page.waitForEvent('download',{timeout:600000});await page.locator('#export').click();await dl;const exportMs=Date.now()-t;
  console.log(JSON.stringify({seed,year:w.terrain.review.state.year,storedKiB:Math.round(Buffer.byteLength(stored)/1024),plainMiB:+(Buffer.byteLength(checked.file)/1048576).toFixed(2),
   openMs,saveMs,longestStallMs:stall,exportMs,storedUnchangedBySameWorld:same,pageErrors:errors}));
  await context.close();
 }
}finally{await browser.close();server.kill();}
