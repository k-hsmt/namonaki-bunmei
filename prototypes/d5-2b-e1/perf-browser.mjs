// D5-2b-1 prototype: browser timings of the E1 UI on a long world (Chromium, PC viewport): overlay open (own world
// copy), E1 derivation at the present year, DOM assembly of the background (first / again), a year switch through the
// chronicle and the derivation there. Usage: E1_PERF_YEARS=10000 node prototypes/d5-2b-e1/perf-browser.mjs
import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile} from 'node:fs/promises';import {chromium} from 'playwright';
import {slotText} from './world-cache.mjs';
process.chdir(new URL('../..',import.meta.url).pathname);
const YEARS=Number(process.env.E1_PERF_YEARS??10000),SEED=3;
const overlay=await readFile('prototypes/d5-2b-e1/e1-overlay.js','utf8');
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5372'},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const p=await b.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});p.on('pageerror',e=>console.error('pageerror',e.message));
await p.route('**/__proto/e1-overlay.js',r=>r.fulfill({contentType:'text/javascript',body:overlay}));
const text=await slotText(SEED,YEARS);await p.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},text);
let t=Date.now();await p.goto('http://127.0.0.1:5372/');await p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:600000});const pageMs=Date.now()-t;
t=Date.now();await p.addScriptTag({url:'/__proto/e1-overlay.js',type:'module'});await p.waitForFunction(()=>window.__e1?.ready,null,{timeout:300000});const overlayMs=Date.now()-t;
const r=await p.evaluate(()=>{const e=window.__e1,s=e.state,Y=e.observedYear(),now=()=>performance.now();
 let a=now();const v=e.e1At(Y);const derive=now()-a;
 const related=s.history.filter(x=>x.year<=Y&&e.relationOf(v,x.id));const size=x=>e.relationOf(v,x.id).series.reduce((n,q)=>n+q.citing.length+q.uncitedSamePeriod.length+q.laterUncited.length,0);const target=related.reduce((m,x)=>size(x)>size(m)?x:m);
 a=now();const c1=e.backgroundContent(target.id,Y);const build1=now()-a;
 a=now();e.backgroundContent(target.id,Y);const build2=now()-a;
 // DOM insert and layout of the panel
 a=now();e.openPanel(target.id,Y,document.body);document.querySelector('.e1-panel').getBoundingClientRect();const panel=now()-a;e.closePanel(false);
 return {Y,records:s.history.length,series:v.series.length,related:related.length,target:target.id,deriveFirst:window.__e1Stats.derive[0],deriveCachedLookup:derive,buildFirst:build1,buildAgain:build2,panelOpen:panel,nodes:c1.querySelectorAll('*').length};});
// a year switch through the chronicle: an older related record (the page renders that year; the overlay derives E1 there)
const older=await p.evaluate(()=>{const e=window.__e1,s=e.state,Y=e.observedYear()/2,v=e.e1At(Math.round(Y));return s.history.filter(x=>x.year<=Y).reverse().find(x=>e.relationOf(e.e1At(x.year),x.id))?.id;});
t=Date.now();await p.evaluate(id=>window.__e1.follow(id),older);await p.waitForFunction(id=>window.__e1.activeRecord()?.id===id&&document.querySelector('.e1-card'),older,{timeout:120000});const switchMs=Date.now()-t;
const stats=await p.evaluate(()=>window.__e1Stats);
const res={years:YEARS,seed:SEED,slotBytes:text.length,pageLoadMs:pageMs,overlayOpenMs:overlayMs,...r,yearSwitchThroughChronicleMs:switchMs,deriveAtSwitchMs:stats.derive.at(-1)};
console.log(JSON.stringify(res));await writeFile(`artifacts/d5-2b-e1/perf-browser-${YEARS}.json`,JSON.stringify(res,null,1));
await b.close();process.exit(0);
