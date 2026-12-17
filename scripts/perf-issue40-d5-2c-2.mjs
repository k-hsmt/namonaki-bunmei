// Issue #40 D5-2c-2 (instructions §6.9): the time of the page's own operations with the display wording, on the
// 3,000- and 10,000-year worlds (the v11 saves recorded before the change), for this build or another (ROOT).
// Each operation is timed from the click to the next animation frame after the redraw, 5 times; the median is kept.
// Usage: npm run build && LABEL=after node scripts/perf-issue40-d5-2c-2.mjs   (ROOT=<before checkout> LABEL=before …)
// Output: artifacts/issue40-d5-2c-2-perf/<LABEL>.json
import {spawn,execSync} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';
import {chromium} from 'playwright';
const ROOT=path.resolve(process.env.ROOT??'.'),LABEL=process.env.LABEL??'after',PORT=process.env.PORT??'5394',OUT='artifacts/issue40-d5-2c-2-perf';
await mkdir(OUT,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:ROOT,env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1];};
const timed=(page,action)=>page.evaluate(async a=>{const t=performance.now();
 if(a.click)document.querySelector(a.click).click();
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return performance.now()-t;},action);
const result={label:LABEL,commit:execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim(),worlds:{}};
for(const [name,cite] of [['seed3-3000','320-89'],['seed3-10000','320-89'],['seed3-pending',null]]){
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 await page.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},await readFile(`tests/fixtures/issue40-d5-2c-v11/${name}.txt`,'utf8'));
 await page.goto(`http://127.0.0.1:${PORT}/`);await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});
 const r={records:await page.evaluate(()=>Number(/（(\d+)件）/.exec(document.getElementById('toggle-all').textContent)?.[1]??0))},op={};
 const measure=async(key,fn)=>{const a=[];for(let i=0;i<5;i++)a.push(await fn(i));op[key]=Math.round(median(a)*10)/10;};
 if(cite){
  await measure('expand-all',async()=>{const t=await timed(page,{click:'#toggle-all'});if(await page.locator('#toggle-all').textContent().then(x=>x.includes('最近')))await page.click('#toggle-all');return t;});
  await page.click('#toggle-all');
  await measure('open-record',()=>timed(page,{click:`#timeline li[data-record="${cite}"]`}));
  await measure('follow-citation',async()=>{await page.click(`#timeline li[data-record="${cite}"]`);return timed(page,{click:'#causes .relation-link, #causes button'});});
  await measure('open-e1',async()=>{await page.click(`#timeline li[data-record="${cite}"]`);const t=await timed(page,{click:`[data-e1-entry="card:${cite}"]`});await page.keyboard.press('Escape');return t;});
  await page.evaluate(()=>document.getElementById('return-now')?.click());
  await page.click('#inspect-toggle');await page.selectOption('#site-select','1');await page.evaluate(()=>{document.getElementById('inspector-records').open=true;});
  await measure('inspect-history',()=>page.evaluate(async()=>{const b=[...document.querySelectorAll('#inspector-visible button, #inspector-hidden button')].find(x=>x.textContent.includes('丘陵の住宅街区（60年建設）'));
   const t=performance.now();b.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return performance.now()-t;}));
 }else{
  await measure('pending-redraw',()=>page.evaluate(async()=>{const s=document.getElementById('site-select');const t=performance.now();s.value=s.value==='0'?'1':'0';s.dispatchEvent(new Event('change'));
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return performance.now()-t;}));
 }
 r.ms=op;result.worlds[name]=r;await page.close();console.log(LABEL,name,JSON.stringify(r));
}
await writeFile(`${OUT}/${LABEL}.json`,JSON.stringify(result,null,1));await browser.close();server.kill();
