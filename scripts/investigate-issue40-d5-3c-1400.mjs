// Issue #40 D5-3c-2 (§13.1 CI): investigation of the occasional failure of the existing browser test
// 'D3: at the rapid speed … redrawn together at most every 1400 ms' (tests/browser/season-transition.test.mjs). The test is
// not changed. This runs the same scenario (seed 6 at 130 years, rapid speed, 5.6 s) and records, per redraw,
//   the MutationObserver time of the scene label (what the test measures),
//   the start and end of render() and the label it wrote (main.js instrumented on the test side only, by a route),
//   each renderStep() call (when a step's redraw was requested, and how long it had to wait for the 1400 ms throttle),
//   whether a choice was pending.
//   RUNS=10 ROOT=<checkout> TAG=<name> node scripts/investigate-issue40-d5-3c-1400.mjs   Output: artifacts/issue40-d5-3c/flake1400-<TAG>.json
import {spawn} from 'node:child_process';import {once} from 'node:events';import {writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';
import {chromium} from 'playwright';
const ROOT=path.resolve(process.env.ROOT??'.'),RUNS=Number(process.env.RUNS??10),PORT=process.env.PORT??'5465',TAG=process.env.TAG??'after';
const {createNewArchitectureWorld}=await import(path.join(ROOT,'dist/story/new-world.js'));
const {advanceArchitectureWorld}=await import(path.join(ROOT,'dist/architecture/production-v1.js'));
const {prepareCheckedWorldSave}=await import(path.join(ROOT,'dist/story/production-storage.js'));
const json=(await prepareCheckedWorldSave(await advanceArchitectureWorld((await createNewArchitectureWorld(6)).architecture,130,'automatic'))).stored;
await mkdir('artifacts/issue40-d5-3c',{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd:ROOT,env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
const runs=[];
for(let run=0;run<RUNS;run++){
 const p=await browser.newPage({reducedMotion:'no-preference'});
 await p.route('**/main.js',async route=>{const response=await route.fetch(),source=await response.text();
  let changed=source.replace('function render() {','function render() { const __s = performance.now(); try { return __renderBody(); } finally { (window.__renders ??= []).push([__s, performance.now(), document.getElementById("scene-year").textContent, Boolean(state.pending)]); } }\n    function __renderBody() {');
  changed=changed.replace('function renderStep() {','function renderStep() { (window.__steps ??= []).push([performance.now(), Date.now() - lastStepRender, timer !== null]);');
  if(changed.split('__renderBody').length!==3||!changed.includes('window.__steps'))throw Error('instrumentation not installed');
  await route.fulfill({response,body:changed});});
 await p.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('namonaki-story-v11',v);sessionStorage.setItem('seeded','1');}},json);
 await p.goto(`http://127.0.0.1:${PORT}/`);await p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
 await p.selectOption('#speed','rapid');
 await p.evaluate(()=>{window.__renders=[];window.__steps=[];});
 await p.click('#play');
 const r=await p.evaluate(async()=>{const label=document.getElementById('scene-year'),out=[],t0=performance.now();let last=label.textContent;
  const o=new MutationObserver(()=>{if(label.textContent!==last){last=label.textContent;out.push([Math.round(performance.now()-t0),last]);}});
  o.observe(label,{childList:true,characterData:true,subtree:true});await new Promise(r=>setTimeout(r,5600));o.disconnect();
  const rel=x=>Math.round(x-t0);
  return {changes:out,renders:window.__renders.filter(([s])=>s>=t0).map(([s,e,l,pending])=>({start:rel(s),end:rel(e),ms:Math.round(e-s),label:l,pending})),
   steps:window.__steps.filter(([s])=>s>=t0).map(([s,since,running])=>({at:rel(s),sinceLastRender:since,running}))};});
 await p.click('#play');await p.close();
 const gaps=r.changes.slice(1).map((c,i)=>c[0]-r.changes[i][0]);
 // for each label change, the render() that wrote it (the last one that ended at or before the observation)
 const byChange=r.changes.map(([t,l])=>{const x=[...r.renders].reverse().find(q=>q.end<=t+1&&q.label===l);return x?{observed:t,start:x.start,end:x.end,ms:x.ms,pending:x.pending,observedAfterEnd:t-x.end}:{observed:t,missing:true};});
 const startGaps=byChange.slice(1).map((c,i)=>c.start!==undefined&&byChange[i].start!==undefined?c.start-byChange[i].start:null);
 runs.push({run,gaps,startGaps,fail:gaps.some(g=>g<1300),byChange,renders:r.renders,steps:r.steps});
 console.log(TAG,run,'gaps',gaps.join(','),'startGaps',startGaps.join(','),'renderMs',byChange.map(c=>c.ms).join(','),gaps.some(g=>g<1300)?'FAIL':'');
}
await writeFile(`artifacts/issue40-d5-3c/flake1400-${TAG}.json`,JSON.stringify({root:ROOT,tag:TAG,runs},null,1));
await browser.close();server.kill();
