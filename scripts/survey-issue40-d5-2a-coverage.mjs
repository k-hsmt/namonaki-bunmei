// Issue #40 D5-2a (docs/issue40-d5-design.md §23, §24.7, §25): which functions run in each UI phase of a v11 world (V8
// function coverage in Chromium). Read only. Usage: npm run build; node scripts/survey-issue40-d5-2a-coverage.mjs SEED YEARS [OUT.json]
// Paths are relative to this script. Every phase checks that its operation completed (the year shown, the site chosen,
// a subject picked, the present restored, the save and file messages, the year advanced); a failed wait stops the survey
// with a non-zero exit instead of being recorded as a finished phase.
import {spawn} from 'node:child_process';import {once} from 'node:events';import {writeFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {chromium} from 'playwright';
const ROOT=fileURLToPath(new URL('..',import.meta.url)),D=new URL('../dist/',import.meta.url).href;
const [seed,years]=process.argv.slice(2,4).map(Number);
if(!Number.isSafeInteger(seed)||!Number.isSafeInteger(years)||years<200)throw Error('Usage: SEED YEARS (YEARS >= 200)');
const {createCivilizationV2World,advanceCivilizationV2World}=await import(D+'story/civilization-rule-v2.js');
const {prepareCheckedWorldSave}=await import(D+'story/production-storage.js');
const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),years,'automatic');
const checked=await prepareCheckedWorldSave(w);if(!checked.stored)throw Error('The world does not fit the browser slot');
const PORT='5352',server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:ROOT,env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});
await once(server.stdout,'data');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const out={},done={};
try{
 const page=await (await browser.newContext({reducedMotion:'reduce',acceptDownloads:true})).newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('namonaki-story-v11',v);}},checked.stored);
 const fb=t=>page.waitForFunction(t=>document.getElementById('feedback').textContent.includes(t),t,{timeout:600000});
 const label=y=>page.waitForFunction(y=>document.getElementById('rewind-label').textContent.startsWith(new Intl.NumberFormat('ja-JP').format(y)+'年'),y,{timeout:120000});
 const phase=async(name,fn)=>{await page.coverage.startJSCoverage({resetOnNavigation:false});done[name]=await fn();await page.waitForTimeout(300);const cov=await page.coverage.stopJSCoverage();
  const m={};for(const e of cov){if(!e.url.includes(`127.0.0.1:${PORT}/`))continue;const f=e.url.split(`${PORT}/`)[1];const fns=e.functions.filter(x=>x.ranges[0].count>0&&x.functionName).map(x=>x.functionName+'×'+x.ranges[0].count);if(fns.length)m[f]=fns;}out[name]=m;};
 await phase('boot',async()=>{await page.goto(`http://127.0.0.1:${PORT}/`);await fb('保存された歴史を開きました');return {year:await page.textContent('#year')};});
 const rewindTo=async y=>{await page.evaluate(y=>{const s=document.getElementById('rewind-year');s.value=String(y);s.dispatchEvent(new Event('input',{bubbles:true}));},y);await label(y);};
 const targets=[Math.floor(years/4),Math.floor(years/2),years-50,years-1];
 await phase('rewind',async()=>{for(const y of targets)await rewindTo(y);return {years:targets};});
 await phase('site',async()=>{const n=await page.locator('#site-select option').count();if(n<1)throw Error('no site');const places=[];
  for(let i=0;i<n;i++){await page.selectOption('#site-select',{index:i});await page.waitForFunction(i=>document.getElementById('site-select').selectedIndex===i,i);const p=(await page.textContent('#scene-place')).trim();if(!p)throw Error('no place shown for site '+i);places.push(p);}
  return {sites:n,places};});
 await phase('inspect',async()=>{await page.click('#inspect-toggle');await page.selectOption('#site-select',{index:0});await page.waitForFunction(()=>document.getElementById('site-select').selectedIndex===0);await page.waitForFunction(()=>!document.getElementById('inspector').hidden);
  // mouse events only reach what is inside the viewport (as in tests/browser/historical-inspector.test.mjs)
  await page.evaluate(()=>document.getElementById('scene').scrollIntoView({block:'center'}));const box=await page.locator('#scene').boundingBox();let picked=0;
  for(const [fx,fy] of [[.3,.6],[.5,.55],[.7,.65],[.45,.7],[.2,.7],[.6,.75],[.8,.7],[.4,.5]]){await page.mouse.click(box.x+box.width*fx,box.y+box.height*fy);await page.waitForTimeout(200);if(await page.evaluate(()=>!document.getElementById('inspector-subject').hidden||!document.getElementById('inspector-candidates').hidden))picked++;}
  // the records list is the other production way to choose a subject; it must also open one
  await page.evaluate(()=>{document.getElementById('inspector-records').open=true;});const listed=await page.locator('#inspector-visible button').count();
  if(listed){await page.locator('#inspector-visible button').first().click();await page.waitForFunction(()=>!document.getElementById('inspector-subject').hidden);}
  if(!picked&&!listed)throw Error('no subject was picked at any point');await page.click('#inspect-toggle');return {clicksPicked:picked,listed};});
 await phase('return',async()=>{const live=await page.evaluate(()=>!document.getElementById('return-now').offsetParent);if(live)throw Error('not viewing the past before the return');
  await page.click('#return-now');await label(years);return {year:years};});
 await phase('save',async()=>{await page.click('#save');await fb('ブラウザに保存しました');return {saved:true};});
 await phase('file',async()=>{await page.setInputFiles('#import-file',{name:'world.json',mimeType:'application/json',buffer:Buffer.from(checked.file)});await fb('記録ファイルを開きました');await label(years);return {opened:true};});
 await phase('past-after-file',async()=>{await rewindTo(targets[1]);await page.click('#return-now');await label(years);return {years:[targets[1],years]};});
 await phase('step',async()=>{const before=await page.textContent('#year');await page.click('#step');await page.waitForFunction(b=>document.getElementById('year').textContent!==b,before,{timeout:600000});return {before,after:await page.textContent('#year')};});
 out.errors=errors;out.done=done;
 if(errors.length)throw Error('page errors: '+errors.join(' | '));
}finally{await browser.close();server.kill();}
writeFileSync(process.argv[4]??`coverage-${seed}-${years}.json`,JSON.stringify(out,null,1));
for(const [k,v] of Object.entries(out))if(k!=='errors'&&k!=='done')console.log(k,Object.keys(v).length,'modules',JSON.stringify(done[k]));
console.log('errors',out.errors);
