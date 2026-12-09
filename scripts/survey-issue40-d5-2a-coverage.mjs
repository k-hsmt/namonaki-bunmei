// Issue #40 D5-2a (docs/issue40-d5-design.md §23): which functions run in each UI phase of a v11 world (V8 function coverage in
// Chromium). Read only. Usage: npm run build; node scripts/survey-issue40-d5-2a-coverage.mjs SEED YEARS [OUT.json]
import {spawn} from 'node:child_process';import {once} from 'node:events';import {writeFileSync} from 'node:fs';import {chromium} from 'playwright';
const D='/home/user/namonaki-bunmei/dist';
const [seed,years]=process.argv.slice(2,4).map(Number);
const {createCivilizationV2World,advanceCivilizationV2World}=await import(D+'/story/civilization-rule-v2.js');
const {prepareCheckedWorldSave}=await import(D+'/story/production-storage.js');
const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),years,'automatic');
const stored=(await prepareCheckedWorldSave(w)).stored;
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:'/home/user/namonaki-bunmei',env:{...process.env,PORT:'5352'},stdio:['ignore','pipe','inherit']});
await once(server.stdout,'data');const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const out={};
try{
 const page=await (await browser.newContext({reducedMotion:'reduce',acceptDownloads:true})).newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('namonaki-story-v11',v);}},stored);
 const fb=t=>page.waitForFunction(t=>document.getElementById('feedback').textContent.includes(t),t,{timeout:600000});
 const phase=async(name,fn)=>{await page.coverage.startJSCoverage({resetOnNavigation:false});await fn();await page.waitForTimeout(300);const cov=await page.coverage.stopJSCoverage();
  const m={};for(const e of cov){if(!e.url.includes('127.0.0.1:5352/'))continue;const f=e.url.split('5352/')[1];const fns=e.functions.filter(x=>x.ranges[0].count>0&&x.functionName).map(x=>x.functionName+'×'+x.ranges[0].count);if(fns.length)m[f]=fns;}out[name]=m;};
 await phase('boot',async()=>{await page.goto('http://127.0.0.1:5352/');await fb('保存された歴史を開きました');});
 await phase('rewind',async()=>{for(const y of [Math.floor(years/4),Math.floor(years/2),years-50,years-1]){await page.evaluate(y=>{const s=document.getElementById('rewind-year');s.value=String(y);s.dispatchEvent(new Event('input',{bubbles:true}));},y);await page.waitForTimeout(400);}});
 await phase('site',async()=>{const n=await page.locator('#site-select option').count();for(let i=0;i<n;i++){await page.selectOption('#site-select',{index:i});await page.waitForTimeout(300);}});
 await phase('inspect',async()=>{await page.click('#inspect-toggle');const box=await page.locator('#scene').boundingBox();for(const [fx,fy] of [[.3,.6],[.5,.55],[.7,.65],[.45,.7]]){await page.mouse.move(box.x+box.width*fx,box.y+box.height*fy);await page.mouse.down();await page.mouse.up();await page.waitForTimeout(300);}await page.click('#inspect-toggle').catch(()=>{});});
 await phase('return',async()=>{await page.click('#return-now').catch(()=>{});await page.waitForTimeout(500);});
 await phase('save',async()=>{await page.click('#save');await fb('ブラウザに保存しました');});
 await phase('step',async()=>{const before=await page.textContent('#year');await page.click('#step');await page.waitForFunction(b=>document.getElementById('year').textContent!==b,before,{timeout:120000}).catch(()=>{});await page.waitForTimeout(500);});
 out.errors=errors;
}finally{await browser.close();server.kill();}
writeFileSync(process.argv[4]??`coverage-${seed}-${years}.json`,JSON.stringify(out,null,1));
for(const [k,v] of Object.entries(out))if(k!=='errors')console.log(k,Object.keys(v).length,'modules');console.log('errors',out.errors);
