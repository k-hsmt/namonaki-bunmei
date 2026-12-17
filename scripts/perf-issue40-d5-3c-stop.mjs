// Issue #40 D5-3c-2 (R4, docs/issue40-d5-3c-design.md §13.1): the stop of automatic progress, pressed by real mouse input
// (CDP input through Playwright) while a year is being computed, measured in three parts:
//   inputToAcceptMs   — from the pointerdown's timestamp (the browser's input time) to the second requestAnimationFrame
//                       callback after the label says the stop was accepted (a frame with the label has been produced);
//   noStepAfterAccept — no new computation (busy turning on) after the acceptance, and no year change after the stopped
//                       label beyond the year in progress (watched for WATCH ms);
//   acceptToShownMs   — from the acceptance to the frame after the year in progress is adopted and shown (busy off,
//                       label back to 「自動で見守る」).
// The click is sent at a random delay after a computation has started (the page is then busy, and the click can wait in
// the input queue for a synchronous part of the computation: that wait is in inputToAcceptMs).
// D5-3c-2d (design §15.2): the input time is the stop click's own pointerdown (the start click's was taken before, which
// lengthened the times from the input); the annual computation itself (advanceArchitectureWorld in the served module) is
// counted with its start and end times, so a computation started after the acceptance is seen directly, and a stop click
// that did not land while a computation was running (clickDuringComputation false) is told apart from one that did.
//   REPS=10 SPEED=rapid node scripts/perf-issue40-d5-3c-stop.mjs NAME=FILE ...      Output: artifacts/issue40-d5-3c/stop-<NAME>.json
import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';import os from 'node:os';
import {chromium} from 'playwright';
const REPS=Number(process.env.REPS??10),PORT=process.env.PORT??'5464',SPEED=process.env.SPEED??'rapid',WATCH=Number(process.env.WATCH??3000);
const OUT='artifacts/issue40-d5-3c';await mkdir(OUT,{recursive:true});
const stats=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),q=p=>s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))];return {n:s.length,median:+q(.5).toFixed(1),min:+s[0].toFixed(1),max:+s.at(-1).toFixed(1),...(s.length>=10?{p95:+q(.95).toFixed(1)}:{})};};
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
let seed=11;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/2**32;
for(const [name,file] of process.argv.slice(2).map(a=>a.split('='))){
 const raw=await readFile(file,'utf8'),runs=[];
 for(let rep=0;rep<REPS;rep++){
  const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(raw=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('namonaki-story-v11',raw);}
   window.__frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},raw);
  // the annual computation: its start and end times, and how many are running
  await page.route('**/architecture/production-v1.js',async route=>{const response=await route.fetch(),source=await response.text();
   const changed=source.replace('export async function advanceArchitectureWorld(','async function advanceArchitectureWorldMeasured(')+
    '\nexport async function advanceArchitectureWorld(...a){const c={start:performance.now(),end:null};(window.__calls??=[]).push(c);window.__running=(window.__running??0)+1;try{return await advanceArchitectureWorldMeasured(...a);}finally{window.__running--;c.end=performance.now();}}\n';
   if(changed===source)throw Error('the computation hook was not installed');await route.fulfill({response,body:changed});});
  await page.goto(`http://127.0.0.1:${PORT}/`);await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'),null,{timeout:300000});
  await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});
  await page.selectOption('#speed',SPEED);
  // watchers: the label's changes, the busy state (the save button) and the year label, with their times
  await page.evaluate(()=>{const play=document.getElementById('play'),save=document.getElementById('save'),year=document.getElementById('year');window.__log=[];
   new MutationObserver(()=>{const text=play.textContent;window.__log.push(['label',performance.now(),text]);requestAnimationFrame(()=>requestAnimationFrame(()=>window.__log.push(['labelFrame',performance.now(),text])));}).observe(play,{childList:true,characterData:true,subtree:true});
   new MutationObserver(()=>window.__log.push(['busy',performance.now(),save.disabled])).observe(save,{attributes:true,attributeFilter:['disabled']});
   new MutationObserver(()=>window.__log.push(['year',performance.now(),year.textContent])).observe(year,{childList:true,characterData:true,subtree:true});
   // every pointerdown on the button with the state at that moment; the stop click is the one after the start click
   window.__downs=[];play.addEventListener('pointerdown',e=>{window.__downs.push({t:e.timeStamp,busy:save.disabled,running:window.__running??0});},{capture:true});});
  await page.locator('#play').scrollIntoViewIfNeeded();// mouse coordinates are in the viewport
  const box=await page.locator('#play').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.click(x,y);// start
  // wait for a computation (busy) to start, then click at a random delay inside it
  await page.waitForFunction(()=>document.getElementById('save').disabled,null,{timeout:60000,polling:1});
  const delay=Math.floor(rnd()*300);await page.waitForTimeout(delay);
  const [busyAtClick,yearAtClick]=await page.evaluate(()=>[document.getElementById('save').disabled,Number(document.getElementById('rewind-year').max)]);
  await page.mouse.click(x,y);
  await page.waitForFunction(()=>document.getElementById('play').textContent.includes('自動で見守る'),null,{timeout:300000,polling:'raf'});
  const shown=await page.evaluate(async()=>{await window.__frames();return performance.now();});
  const yearAtStop=await page.locator('#year').textContent(),confirmedAtStop=await page.evaluate(()=>Number(document.getElementById('rewind-year').max));
  await page.waitForTimeout(WATCH);
  const r=await page.evaluate(()=>({log:window.__log,downs:window.__downs,calls:window.__calls??[],year:document.getElementById('year').textContent,busy:document.getElementById('save').disabled}));
  if(r.downs.length!==2)throw Error(`expected the start and the stop click, got ${r.downs.length}`);
  const stopDown=r.downs[1];r.down=stopDown.t;
  const accepted=r.log.find(([k,,v])=>k==='label'&&v.includes('受け付け'));
  const acceptedFrame=r.log.find(([k,,v])=>k==='labelFrame'&&v.includes('受け付け'));
  const stoppedAt=r.log.findLast(([k,,v])=>k==='label'&&v.includes('自動で見守る'));
  // a new computation after the acceptance shows as the busy state turning on again; the year in progress is drawn in the
  // same task as the 「自動で見守る」 label, so a year change is a new step only when the year label changes again later
  const newStepsAfterAccept=accepted?r.log.filter(([k,t,v])=>k==='busy'&&v===true&&t>accepted[1]).length:null;
  const stepsBeforeAccept=accepted&&r.down!==null?r.log.filter(([k,t,v])=>k==='busy'&&v===true&&t>r.down&&t<accepted[1]).length:null;
  const yearChangesAfterStop=r.log.filter(([k,t])=>k==='year'&&t>stoppedAt[1]+50).length;
  const callsAfterInput=r.calls.filter(c=>c.start>r.down).length,callsAfterAccept=accepted?r.calls.filter(c=>c.start>accepted[1]).length:null;
  const runningAtInput=r.calls.filter(c=>c.start<=r.down&&(c.end===null||c.end>r.down)).length;
  const yearsAfter=t=>new Set(r.log.filter(([k,tt])=>k==='year'&&tt>t).map(([,,v])=>v)).size;
  runs.push({rep,delay,busyAtClick,inputTime:r.down,busyAtInput:stopDown.busy,
   // the stop click landed while an annual computation was running (else it landed between computations or after one)
   clickDuringComputation:runningAtInput>0,
   inputToAcceptMs:acceptedFrame&&r.down!==null?+(acceptedFrame[1]-r.down).toFixed(1):null,
   inputToAcceptMutationMs:accepted&&r.down!==null?+(accepted[1]-r.down).toFixed(1):null,
   acceptedWhileBusy:Boolean(accepted),
   acceptToShownMs:accepted?+(shown-accepted[1]).toFixed(1):null,
   inputToShownMs:r.down!==null?+(shown-r.down).toFixed(1):null,
   yearAtClick,confirmedAtStop,stepsAdoptedAfterInput:yearsAfter(r.down),stepsAdoptedAfterAccept:accepted?yearsAfter(accepted[1]):null,
   computationsStartedAfterInput:callsAfterInput,computationsStartedAfterAccept:callsAfterAccept,
   newStepsAfterAccept,stepsStartedBetweenInputAndAccept:stepsBeforeAccept,yearChangesAfterStop,
   // accepted while busy: nothing starts after the acceptance; a stop handled when the page was no longer busy (the year in
   // progress already adopted): nothing starts after the input. Either way no year changes after the stop.
   noStepAfterAccept:(accepted?newStepsAfterAccept===0&&callsAfterAccept===0:callsAfterInput===0)&&yearChangesAfterStop===0&&r.year===yearAtStop&&!r.busy,
   yearAtStop,errors});
  await page.close();
 }
 const ok=runs.filter(r=>r.acceptedWhileBusy);
 const out={name,file,speed:SPEED,reps:REPS,watchMs:WATCH,env:{node:process.version,cpus:os.cpus().length,cpu:os.cpus()[0]?.model,chromium:browser.version()},
  acceptedWhileBusy:`${ok.length}/${runs.length}`,
  inputToAcceptDuringComputation:stats(ok.filter(r=>r.clickDuringComputation).map(r=>r.inputToAcceptMs)),
  inputToAcceptOutsideComputation:stats(ok.filter(r=>!r.clickDuringComputation).map(r=>r.inputToAcceptMs)),
  clickDuringComputation:`${runs.filter(r=>r.clickDuringComputation).length}/${runs.length}`,
  computationsStartedAfterAccept:runs.reduce((n,r)=>n+(r.computationsStartedAfterAccept??0),0),inputToAccept:stats(ok.map(r=>r.inputToAcceptMs)),acceptToShown:stats(ok.map(r=>r.acceptToShownMs)),inputToShown:stats(runs.map(r=>r.inputToShownMs).filter(v=>v!==null)),
  noStepAfterAccept:runs.every(r=>r.noStepAfterAccept),runs};
 await writeFile(`${OUT}/stop-${name}.json`,JSON.stringify(out,null,1));
 console.log(JSON.stringify({name,acceptedWhileBusy:out.acceptedWhileBusy,inputToAccept:out.inputToAccept,during:out.inputToAcceptDuringComputation,outside:out.inputToAcceptOutsideComputation,acceptToShown:out.acceptToShown,inputToShown:out.inputToShown,noStepAfterAccept:out.noStepAfterAccept,clickDuringComputation:out.clickDuringComputation,computationsStartedAfterAccept:out.computationsStartedAfterAccept,
  stepsAdoptedAfterInput:runs.map(r=>r.stepsAdoptedAfterInput).join(','),stepsAdoptedAfterAccept:runs.map(r=>r.stepsAdoptedAfterAccept).join(','),computationsStartedAfterInput:runs.map(r=>r.computationsStartedAfterInput).join(',')}));
}
await browser.close();server.kill();
