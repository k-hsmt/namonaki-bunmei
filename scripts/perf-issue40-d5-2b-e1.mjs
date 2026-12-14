// Issue #40 D5-2b-2 (docs/issue40-d5-design.md §33 Q4): timings of 「この記録の背景」 on the production page (Chromium, PC).
// For each world (seed, years 'automatic', opened from the v11 slot) and the last record E1 relates to (its year Y is the
// largest derivation of the world):
//  - render with the entry check: a redraw of the page observing that record (the rewind input), which runs e1RoleOf for
//    the card; e1RoleOf alone over every record up to Y (per record);
//  - derivation (associationsE1 at Y) and the background view (e1BackgroundView), on a copy of the world restored in the
//    page from the same slot (the page's own world is not reached: there is no debug entry);
//  - the entry's click handler (stop, derivation, view, DOM, showModal) and the layout after it: first and again;
//  - click to the first painted frame (Playwright click to the requestAnimationFrame after the dialog is open);
//  - a change of the observed year with the panel open (the redraw closes it).
// 300 ms is a guide, not an acceptance condition (§33 Q4). Usage: node scripts/perf-issue40-d5-2b-e1.mjs [seed:years ...]
// (default 3:3000 4:3000 3:10000 4:10000). Output: artifacts/issue40-d5-2b-e1-perf/perf.json. CHROMIUM_PATH as elsewhere.
import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdir,writeFile} from 'node:fs/promises';import {chromium} from 'playwright';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {prepareCheckedWorldSave} from '../dist/story/production-storage.js';
import {associationsE1,e1RoleOf} from '../dist/story/association-e1.js';
const CASES=(process.argv.slice(2).length?process.argv.slice(2):['3:3000','4:3000','3:10000','4:10000']).map(s=>s.split(':').map(Number));
const PORT='5373',REPEAT=5;
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const median=a=>{const s=[...a].sort((x,y)=>x-y);return Math.round(s[s.length>>1]*10)/10;};
const out=[];
for(const [seed,years] of CASES){
 const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),years,'automatic'),c=await prepareCheckedWorldSave(w);
 if(!c.stored)throw Error('world too large for the slot');
 const state=w.terrain.review.state,H=state.history,by=new Map(H.map(r=>[r.id,r]));
 const target=[...H].reverse().find(r=>e1RoleOf(r,r.year,id=>by.get(id)));const Y=target.year;
 const e1=associationsE1(state,Y);
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},c.stored);
 let t=Date.now();await page.goto(`http://127.0.0.1:${PORT}/`);await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:600000});const pageLoad=Date.now()-t;
 // render observing the record (the card's entry is checked in the redraw)
 const renders=[];for(let i=0;i<REPEAT;i++)renders.push(await page.evaluate(([y,o])=>{const s=document.getElementById('rewind-year'),a=performance.now();s.value=String(o);s.dispatchEvent(new Event('input'));const m=performance.now();s.value=String(y);s.dispatchEvent(new Event('input'));return [m-a,performance.now()-m];},[Y,Y-1]));
 // the entry of the card for the target (the page shows the last record of the year; follow the timeline to the target)
 // (the full list is folded again afterwards, so the redraws below are of the usual page)
 const entry=`[data-e1-entry="card:${target.id}"]`;
 const toTarget=async()=>{await page.evaluate(()=>document.getElementById('toggle-all').click());await page.click(`#timeline li[data-record="${target.id}"]`);
  await page.evaluate(()=>document.getElementById('toggle-all').click());await page.waitForSelector(entry);};
 await toTarget();
 const pure=await page.evaluate(async([text,Y,id,repeat])=>{
  const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js');
  const E=await import('/story/association-e1.js'),M=await import('/ui/e1-background-model.js');
  const st=restoreWorldSaveV11(await openWorldSaveText(text)).terrain.review.state,by=new Map(st.history.map(r=>[r.id,r])),upto=st.history.filter(r=>r.year<=Y);
  const derive=[],view=[],roles=[];let v=null;
  for(let i=0;i<repeat;i++){let a=performance.now();v=E.associationsE1(st,Y);derive.push(performance.now()-a);
   a=performance.now();M.e1BackgroundView(v,id,st.history,st.history.at(-1).year);view.push(performance.now()-a);
   a=performance.now();for(const r of upto)E.e1RoleOf(r,Y,x=>by.get(x));roles.push((performance.now()-a)/upto.length);}
  return {derive,view,rolePerRecord:roles,records:upto.length};
 },[c.stored,Y,target.id,REPEAT]);
 const handler=[],layout=[],paint=[],yearChange=[];
 for(let i=0;i<REPEAT;i++){
  const r=await page.evaluate(sel=>{const b=document.querySelector(sel),a=performance.now();b.click();const h=performance.now();document.getElementById('e1-panel').getBoundingClientRect();const l=performance.now();
   return {handler:h-a,layout:l-h,nodes:document.querySelectorAll('#e1-panel *').length};},entry);
  handler.push(r.handler);layout.push(r.layout);var nodes=r.nodes;
  await page.keyboard.press('Escape');
  // click (a real pointer event) to the frame after the panel is shown
  t=performance.now();await page.click(entry);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r())));paint.push(performance.now()-t);
  // the observed year changes under the open panel: the redraw closes it
  yearChange.push(await page.evaluate(y=>{const s=document.getElementById('rewind-year'),a=performance.now();s.value=String(y);s.dispatchEvent(new Event('input'));const d=performance.now()-a;if(document.getElementById('e1-panel').open)throw Error('still open');return d;},Y-1));
  await toTarget();
 }
 if(errors.length)throw Error('page errors: '+errors.join('; '));
 const row={seed,years,records:H.length,recordsUpToY:pure.records,target:target.id,Y,series:e1.series.length,panelNodes:nodes,pageLoadMs:pageLoad,
  ms:{renderOtherYear:median(renders.map(x=>x[0])),renderRecordYear:median(renders.map(x=>x[1])),entryCheckPerRecord:Math.round(median(pure.rolePerRecord)*1e4)/1e4,
   deriveFirst:Math.round(pure.derive[0]),derive:median(pure.derive),view:median(pure.view),
   handlerFirst:Math.round(handler[0]),handlerAgain:median(handler.slice(1)),layout:median(layout),clickToPaint:median(paint),yearChangeWithPanel:median(yearChange)},
  samples:{renders,derive:pure.derive,view:pure.view,handler,layout,paint,yearChange}};
 console.log(JSON.stringify({seed,years,Y,target:target.id,...row.ms}));out.push(row);await page.close();
}
const chromiumVersion=browser.version();await browser.close();
await mkdir('artifacts/issue40-d5-2b-e1-perf',{recursive:true});
await writeFile('artifacts/issue40-d5-2b-e1-perf/perf.json',JSON.stringify({chromium:chromiumVersion,node:process.version,cpus:(await import('node:os')).cpus().length,repeat:REPEAT,rows:out},null,1));
process.exit(0);
