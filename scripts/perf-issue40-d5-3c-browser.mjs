// Issue #40 D5-3c-0 (docs/issue40-d5-3c-performance-inventory.md): the production page's operations in Chromium (Playwright
// + Chrome DevTools Protocol), on v11 slot strings (scripts/perf-issue40-d5-3c-saves.mjs or the committed fixtures).
// Read-only with respect to the code: the page is this checkout's dist/ (or ROOT=<other checkout>) served by scripts/serve.mjs.
//
// For each operation, every repetition records
//   sync  — the event handler's own time (performance.now() around the synchronous dispatch; main thread blocked), and
//   frame — from the dispatch to the second requestAnimationFrame callback after it (a frame was produced after the DOM
//           and canvas changes; this is closer to "on screen" than a MutationObserver time, but it is not the compositor's
//           presentation time either);
// plus the long tasks (PerformanceObserver 'longtask', ≥50 ms) seen during it. Operations that wait for the page
// (open, save, step, autoplay) are timed from the click to their visible result.
//   MODE=normal|throttle4|mobile REPS=10 node scripts/perf-issue40-d5-3c-browser.mjs NAME=FILE[@RECORD] ...
// RECORD: a record id whose card has causes/relations and an E1 entry (found by search when omitted).
// PROFILE=1: also a CPU profile (CDP, 100 µs sampling) of one run of the main operations.  MEMORY=1: heap over 20 cycles.
// Output: artifacts/issue40-d5-3c/browser-<MODE>-<NAME>.json
// ENGINE=webkit (D5-3c-2d, design §15.8; reference values only): the same operations in Playwright's WebKit, MODE=normal or
// mobile; no DevTools protocol there, so no throttle4, PROFILE or MEMORY. Output: browser-webkit-<MODE>-<NAME>.json.
// CHROMIUM_PATH: the Chromium to use (default /opt/pw-browsers/chromium when present, else Playwright's own).
import {spawn,execSync} from 'node:child_process';import {existsSync} from 'node:fs';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {chromium,webkit} from 'playwright';
import {summarizeProfile} from './lib/perf-profile.mjs';
const ROOT=path.resolve(process.env.ROOT??'.'),MODE=process.env.MODE??'normal',REPS=Number(process.env.REPS??10),PORT=process.env.PORT??'5461';
const OUT='artifacts/issue40-d5-3c';await mkdir(OUT,{recursive:true});
const stats=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),q=p=>s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))];return {n:s.length,median:+q(.5).toFixed(1),min:+s[0].toFixed(1),max:+s.at(-1).toFixed(1),...(s.length>=10?{p95:+q(.95).toFixed(1)}:{})};};
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:ROOT,env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const ENGINE=process.env.ENGINE??'chromium';
if(ENGINE!=='chromium'&&(ENGINE!=='webkit'||MODE==='throttle4'||process.env.PROFILE||process.env.MEMORY))throw Error('ENGINE=webkit runs MODE=normal or mobile, without PROFILE and MEMORY');
const browser=ENGINE==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM_PATH??(existsSync('/opt/pw-browsers/chromium')?'/opt/pw-browsers/chromium':undefined)});
const PREFIX=ENGINE==='webkit'?'webkit-':'';
const contextOptions={normal:{viewport:{width:1280,height:900},deviceScaleFactor:1},throttle4:{viewport:{width:1280,height:900},deviceScaleFactor:1},
 mobile:{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}}[MODE];
if(!contextOptions)throw Error('MODE');
const INIT=`(()=>{window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push([e.startTime,e.duration]);}).observe({type:'longtask',buffered:true});}catch{}
 window.__frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 window.__gap={run:false,max:0,last:0,start(){this.run=true;this.max=0;this.last=performance.now();const t=now=>{if(!this.run)return;this.max=Math.max(this.max,now-this.last);this.last=now;requestAnimationFrame(t);};requestAnimationFrame(t);},stop(){this.run=false;return this.max;}};})();`;
const ltSince=(page,t0)=>page.evaluate(t=>{const l=window.__lt.filter(([s])=>s>=t);return {count:l.length,sum:Math.round(l.reduce((a,[,d])=>a+d,0)),max:Math.round(Math.max(0,...l.map(([,d])=>d)))};},t0);

for(const arg of process.argv.slice(2)){
 const [name,spec]=arg.split('=');const [file,givenRecord]=spec.split('@');
 const stored=await readFile(file,'utf8');
 const context=await browser.newContext({...contextOptions,reducedMotion:'no-preference',acceptDownloads:true});const page=await context.newPage();
 const cdp=ENGINE==='chromium'?await context.newCDPSession(page):null;if(MODE==='throttle4')await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('namonaki-story-v11',v);}},stored);
 await page.addInitScript(INIT);
 const feedback=(text,timeout=900000)=>page.waitForFunction(t=>document.getElementById('feedback').textContent.includes(t),text,{timeout,polling:20});
 const result={name,file,mode:MODE,reps:REPS,ops:{},errors,storedKiB:Math.round(Buffer.byteLength(stored)/1024)};
 // open: navigation to the opened world (decode, read, restore, first drawing)
 let t=Date.now();await page.goto(`http://127.0.0.1:${PORT}/`);await feedback('保存された歴史を開きました');result.openMs=Date.now()-t;
 await page.evaluate(()=>window.__frames());result.openLongTasks=await ltSince(page,0);
 result.counts=await page.evaluate(()=>({records:Number(/（(\d+)件）/.exec(document.getElementById('toggle-all').textContent)?.[1]??0),year:document.getElementById('year').textContent,
  pending:!document.getElementById('choice').hidden,domNodes:document.getElementsByTagName('*').length}));
 // the world ends at year 10000: there the step button does nothing (forward() stops), so step and autoplay are not measured
 result.atEnd=Number(String(result.counts.year).replace(/[^0-9]/g,""))>=10000;
 // one measured in-page action
 const measure=async(key,action,reps=REPS,prep=null)=>{const sync=[],frame=[],lts=[];
  for(let i=0;i<reps;i++){if(prep)await prep(i);
   const r=await page.evaluate(async([a,i])=>{const t0=performance.now();const act=new Function('i',a);act(i);const t1=performance.now();await window.__frames();return {t0,sync:t1-t0,frame:performance.now()-t0};},[action,i]);
   sync.push(r.sync);frame.push(r.frame);lts.push((await ltSince(page,r.t0)).max);}
  result.ops[key]={sync:stats(sync),frame:stats(frame),longTaskMax:stats(lts)};console.error(MODE,name,key,JSON.stringify(result.ops[key].frame));};
 const SITE="const s=document.getElementById('site-select');s.value=s.value==='0'?'1':'0';s.dispatchEvent(new Event('change'));";
 const PAST="const r=document.getElementById('rewind-year'),m=Number(r.max);r.value=String(Math.max(0,Math.round(m*(i%2?0.25:0.5))));r.dispatchEvent(new Event('input'));";
 if(!result.counts.pending){
  await measure('redraw-site',SITE);
  await measure('past-observe',PAST);
  await measure('return-now',"document.getElementById('return-now').click();",REPS,i=>page.evaluate(([a,i])=>new Function('i',a)(i),[PAST,i]).then(()=>page.evaluate(()=>window.__frames())));
  // the chronicle, all records
  const expandOpen=[],expandClose=[];
  await measure('expand-all',"document.getElementById('toggle-all').click();",REPS*2);
  // find a record with relations and an E1 entry (or use the given one)
  await page.evaluate(()=>{if(!document.getElementById('toggle-all').textContent.includes('最近'))document.getElementById('toggle-all').click();});
  const record=givenRecord??await page.evaluate(async()=>{const ids=[...document.querySelectorAll('#timeline li[data-record]')].map(li=>li.dataset.record);
   for(const id of ids.slice(5,400)){document.querySelector(`#timeline li[data-record="${id}"]`).click();
    if(document.querySelector('#causes .relation-link')&&document.querySelector('[data-e1-entry]'))return id;}return null;});
  result.record=record;
  const records=await page.evaluate(()=>[...document.querySelectorAll('#timeline li[data-record]')].map(li=>li.dataset.record));
  const other=records[Math.floor(records.length/2)];
  if(record){
   await measure('open-record',`document.querySelector('#timeline li[data-record="'+(i%2?${JSON.stringify(other)}:${JSON.stringify(record)})+'"]').click();`);
   await measure('follow-citation',"document.querySelector('#causes .relation-link').click();",REPS,()=>page.evaluate(r=>document.querySelector(`#timeline li[data-record="${r}"]`).click(),record));
   await measure('open-e1',"document.querySelector('[data-e1-entry]').click();",REPS,async()=>{await page.keyboard.press('Escape');await page.evaluate(r=>document.querySelector(`#timeline li[data-record="${r}"]`).click(),record);});
   await page.keyboard.press('Escape');
  }
  // E1 is derived at the observed year (the record's year), so the cost grows with the year: also a recent record
  {const recent=await page.evaluate(ids=>{for(const id of ids){document.querySelector(`#timeline li[data-record="${id}"]`).click();if(document.querySelector('[data-e1-entry]'))return id;}return null;},records.slice(-80).reverse());
   result.recentRecord=recent;
   if(recent){result.recentRecordYear=await page.evaluate(()=>document.getElementById('rewind-year').value);
    await measure('open-e1-recent',"document.querySelector('[data-e1-entry]').click();",REPS,async()=>{await page.keyboard.press('Escape');await page.evaluate(r=>document.querySelector(`#timeline li[data-record="${r}"]`).click(),recent);});
    await page.keyboard.press('Escape');}}
  await page.evaluate(()=>{document.getElementById('return-now')?.click();if(document.getElementById('toggle-all').textContent.includes('最近'))document.getElementById('toggle-all').click();});
  // the inspector's history of one building
  await page.evaluate(()=>{document.getElementById('inspect-toggle').click();const s=document.getElementById('site-select');s.value='1';s.dispatchEvent(new Event('change'));document.getElementById('inspector-records').open=true;});
  await measure('inspect-history',"const b=[...document.querySelectorAll('#inspector-visible button, #inspector-hidden button')][i%2];b&&b.click();");
  await page.evaluate(()=>document.getElementById('inspector-close')?.click());
 }else{
  await measure('pending-redraw',SITE);
 }
 // a step (advance one year: v8 + terrain + architecture + the candidate check + render)
 if(!result.counts.pending&&!result.atEnd){const step=[];
  for(let i=0;i<Math.min(REPS,5);i++){const y0=await page.locator('#year').textContent();const t0=await page.evaluate(()=>performance.now());const w0=Date.now();
   await page.click('#step');await page.waitForFunction(y=>document.getElementById('year').textContent!==y&&!document.getElementById('step').disabled,y0,{timeout:600000,polling:10});await page.evaluate(()=>window.__frames());
   step.push(Date.now()-w0);result.ops.stepLongTasks=(result.ops.stepLongTasks??[]).concat([(await ltSince(page,t0)).max]);}
  result.ops.step={frame:stats(step),longTaskMax:stats(result.ops.stepLongTasks)};delete result.ops.stepLongTasks;console.error(MODE,name,'step',JSON.stringify(result.ops.step.frame));}
 // save and load (the save button, the open button)
 {const save=[],stall=[],lts=[];for(let i=0;i<3;i++){const t0=await page.evaluate(()=>{window.__gap.start();return performance.now();});const w0=Date.now();
   await page.click('#save');await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:900000,polling:20});save.push(Date.now()-w0);
   stall.push(await page.evaluate(()=>window.__gap.stop()));lts.push(await ltSince(page,t0));}
  result.ops.save={total:stats(save),longestFrameGap:stats(stall),longTasks:lts,feedback:await page.locator('#feedback').textContent()};
  const load=[],lstall=[];for(let i=0;i<3;i++){const t0=await page.evaluate(()=>{window.__gap.start();document.getElementById('feedback').textContent='';return performance.now();});const w0=Date.now();
   await page.click('#load');await feedback('保存された歴史を開きました');await page.evaluate(()=>window.__frames());load.push(Date.now()-w0);lstall.push(await page.evaluate(()=>window.__gap.stop()));}
  result.ops.load={total:stats(load),longestFrameGap:stats(lstall)};console.error(MODE,name,'save',JSON.stringify(result.ops.save.total),'load',JSON.stringify(result.ops.load.total));}
 // autoplay at the rapid speed for 8 s, then stop
 if(!result.counts.pending&&!result.atEnd){
  await page.selectOption('#speed','rapid');
  const auto=await page.evaluate(async()=>{const label=document.getElementById('scene-year'),year=document.getElementById('year'),times=[],t0=performance.now(),y0=year.textContent;let last=label.textContent;
   const o=new MutationObserver(()=>{if(label.textContent!==last){last=label.textContent;times.push(Math.round(performance.now()-t0));}});o.observe(label,{childList:true,characterData:true,subtree:true});
   window.__gap.start();document.getElementById('play').click();await new Promise(r=>setTimeout(r,8000));o.disconnect();
   // the stop request: the play button is disabled while a year is being computed (setBusy), and a click on a disabled
   // button does nothing, so a user has to wait for it; poll until the button is usable and the click takes effect
   const gap=window.__gap.stop();const play=document.getElementById('play');const s0=performance.now();const busyAtRequest=play.disabled;let clicks=0,clickableMs=null,stopSync=null;
   while(!play.textContent.includes('自動で見守る')&&performance.now()-s0<120000){if(!play.disabled){clickableMs??=performance.now()-s0;const c0=performance.now();play.click();clicks++;stopSync??=performance.now()-c0;}else await new Promise(r=>setTimeout(r,5));}
   const stopEffect=performance.now()-s0;const ys=year.textContent;await window.__frames();const stopFrame=performance.now()-s0;
   const lt=window.__lt.filter(([s])=>s>=t0);
   return {labelChanges:times,yearBefore:y0,yearAtStop:ys,sceneAtStop:label.textContent,stopped:play.textContent.includes('自動で見守る'),busyAtStopRequest:busyAtRequest,stopClicks:clicks,
    stopClickableMs:Math.round(clickableMs??-1),stopSyncMs:Math.round(stopSync??-1),stopEffectMs:Math.round(stopEffect),stopFrameMs:Math.round(stopFrame),longestFrameGap:Math.round(gap),
    longTasks:{count:lt.length,sum:Math.round(lt.reduce((a,[,d])=>a+d,0)),max:Math.round(Math.max(0,...lt.map(([,d])=>d)))}};});
  const num=s=>Number(String(s).replace(/,/g,'').replace(/[^0-9]/g,' ').trim().split(/\s+/)[0]);auto.yearsAdvanced=num(auto.yearAtStop)-num(auto.yearBefore);
  auto.gaps=auto.labelChanges.slice(1).map((x,i)=>x-auto.labelChanges[i]);
  // stop does not cancel a year already being computed: time until the page is idle again (the step button usable and the
  // year unchanged for 300 ms), then the first observation operation right after that ("just stopped")
  const s0=Date.now();await page.waitForFunction(()=>{const y=document.getElementById('year').textContent,s=document.getElementById('step');const w=window.__idle??={y,t:performance.now()};
   if(w.y!==y||s.disabled){window.__idle={y,t:performance.now()};return false;}return performance.now()-w.t>=300;},null,{timeout:600000,polling:20});
  auto.stopToIdleMs=Date.now()-s0-300;await page.evaluate(()=>{delete window.__idle;});result.ops.autoplay=auto;
  if(!auto.stopped)throw Error(`${name}: autoplay did not stop`);
  await measure('after-stop-redraw-site',SITE,1);console.error(MODE,name,'autoplay',JSON.stringify({years:auto.yearsAdvanced,redraws:auto.labelChanges.length,gaps:auto.gaps,lt:auto.longTasks,stop:auto.stopFrameMs}));
 }
 // CPU profiles of single runs
 if(process.env.PROFILE&&!result.counts.pending){
  const prof=async(key,fn)=>{await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:100});await cdp.send('Profiler.start');const t0=Date.now();await fn();const ms=Date.now()-t0;const {profile}=await cdp.send('Profiler.stop');
   result.profiles=result.profiles??{};result.profiles[key]={ms,...summarizeProfile(profile,{top:25})};};
  await prof('redraw-site',()=>page.evaluate(SITE).then(()=>page.evaluate(()=>window.__frames())));
  await page.evaluate(()=>{if(!document.getElementById('toggle-all').textContent.includes('最近'))document.getElementById('toggle-all').click();});
  if(result.record)await prof('open-record',()=>page.evaluate(r=>{document.querySelector(`#timeline li[data-record="${r}"]`).click();return window.__frames();},result.record));
  if(result.record)await prof('open-e1',()=>page.evaluate(()=>{document.querySelector('[data-e1-entry]').click();return window.__frames();}));await page.keyboard.press('Escape');
  if(result.recentRecord){await page.evaluate(r=>document.querySelector(`#timeline li[data-record="${r}"]`).click(),result.recentRecord);
   await prof('open-e1-recent',()=>page.evaluate(()=>{document.querySelector('[data-e1-entry]').click();return window.__frames();}));await page.keyboard.press('Escape');}
  await page.evaluate(()=>{document.getElementById('return-now')?.click();});
  const idle=()=>page.waitForFunction(()=>!document.getElementById('step').disabled&&document.getElementById('play').textContent.includes('自動で見守る')&&document.getElementById('choice').hidden,null,{timeout:120000,polling:20});
  await idle();
  if(!result.atEnd)await prof('step',async()=>{const y0=await page.locator('#year').textContent();await page.click('#step');await page.waitForFunction(y=>document.getElementById('year').textContent!==y&&!document.getElementById('step').disabled,y0,{timeout:600000,polling:10});});
  await prof('save',async()=>{await page.click('#save');await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:900000,polling:20});});
  await prof('load',async()=>{await page.evaluate(()=>{document.getElementById('feedback').textContent='';});await page.click('#load');await feedback('保存された歴史を開きました');});
 }
 // memory: the heap after GC over 20 cycles of observation operations
 if(process.env.MEMORY&&!result.counts.pending){
  const heap=async()=>{await cdp.send('HeapProfiler.enable');await cdp.send('HeapProfiler.collectGarbage');const h=await cdp.send('Runtime.getHeapUsage');return {usedMiB:+(h.usedSize/1048576).toFixed(1),dom:await page.evaluate(()=>document.getElementsByTagName('*').length)};};
  const series=[{cycle:0,...await heap()}];
  for(let c=1;c<=20;c++){
   await page.evaluate(async([SITE,PAST,rec])=>{new Function('i',SITE)(0);await window.__frames();new Function('i',PAST)(1);await window.__frames();document.getElementById('return-now').click();
    document.getElementById('toggle-all').click();await window.__frames();if(rec){const li=document.querySelector(`#timeline li[data-record="${rec}"]`);li?.click();document.querySelector('[data-e1-entry]')?.click();await window.__frames();}
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));document.getElementById('return-now')?.click();if(document.getElementById('toggle-all').textContent.includes('最近'))document.getElementById('toggle-all').click();await window.__frames();},[SITE,PAST,result.record]);
   await page.keyboard.press('Escape');
   if(c%5===0)series.push({cycle:c,...await heap()});}
  // reopen the saved world 5 times (a new world object each time)
  for(let c=1;c<=5;c++){await page.evaluate(()=>{document.getElementById('feedback').textContent='';});await page.click('#load');await feedback('保存された歴史を開きました');}
  series.push({cycle:'after 5 loads',...await heap()});
  result.memory=series;console.error(MODE,name,'memory',JSON.stringify(series));
 }
 await writeFile(`${OUT}/browser-${PREFIX}${MODE}-${name}.json`,JSON.stringify({...result,commit:execSync('git rev-parse --short HEAD',{cwd:ROOT}).toString().trim(),srcIdentity:execSync('git rev-parse HEAD:src',{cwd:ROOT}).toString().trim(),
  env:{engine:ENGINE,chromium:browser.version(),playwright:JSON.parse(await readFile('node_modules/playwright/package.json','utf8')).version,node:process.version,os:`${os.type()} ${os.release()}`,cores:os.cpus().length,...contextOptions,cpuThrottle:MODE==='throttle4'?4:1}},null,1));
 await context.close();
}
await browser.close();server.kill();
