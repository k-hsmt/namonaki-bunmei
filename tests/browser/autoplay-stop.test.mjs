/**
 * Issue #40 D5-3c-2 (docs/issue40-d5-3c-design.md §4 and §13.1, R4 and H1).
 * R4: a stop pressed while a step is being computed is accepted at once. The step in progress completes and is adopted
 * (exactly one step, the same world as advancing it outside the page), a step not yet computing is not computed, no
 * further step starts, a choice reached by that
 * step is kept, and the button tells "accepted" apart from "stopped". Repeated presses and a failed step are covered.
 * H1: opening a record shows the card at once and scrolls in a later frame; a scroll still waiting is dropped when the
 * observed year changes first.
 * The step is held open by a delay injected into the served production module (as in terrain-ui.test.mjs); the timing of
 * acceptance in a real computation is measured separately (scripts/perf-issue40-d5-3c-stop.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../dist/architecture/production-v1.js';
import {prepareWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../../dist/story/production-storage.js';
import {architectureProductionSession} from '../../dist/story/world-view.js';
import {advanceWorldSessionAsync} from '../../dist/story/world-session.js';

const created=(await createNewArchitectureWorld(42)).architecture;
const normal=architectureProductionSession(await advanceArchitectureWorld(created,700,'automatic'));
const firstChoice=architectureProductionSession(await advanceArchitectureWorld(created,1000,'stop'));
assert.ok(firstChoice.state.pending,'seed 42 reaches a choice within 1000 years');
// the year before the first choice: the next step (one year) reaches it
const beforeChoice=architectureProductionSession(await advanceArchitectureWorld(created,firstChoice.state.year-architectureProductionSession(created).state.year-1,'stop'));
assert.equal(beforeChoice.state.pending,null);
const wire=async s=>(await prepareCheckedWorldSave(s.architecture)).stored,hashOf=async s=>(await prepareWorldSaveV11(s.architecture)).payloadHash;
const KEY='namonaki-story-v11',port='5381',origin='http://127.0.0.1:'+port;
const PLAY='自動で見守る ▷',ACCEPTED='停止を受け付けました（この年を確定して止まります）',RUNNING='自動進行を停止 Ⅱ';
let server,browser;
test.before(async()=>{server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
test.after(async()=>{await browser?.close();server?.kill();});
const feedback=(p,text)=>p.waitForFunction(text=>document.getElementById('feedback').textContent.includes(text),text,{timeout:120000});
const ready=p=>p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
async function pageFor(t,raw,viewport={width:1280,height:900}){
 const p=await browser.newPage({reducedMotion:'reduce',viewport});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await p.addInitScript(({raw,KEY})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem(KEY,raw);},{raw,KEY});
 // every step waits for window.stepGate (when set) before it computes; window.stepFail makes it throw
 await p.route('**/architecture/production-v1.js',async route=>{const response=await route.fetch(),source=await response.text(),changed=source.replace(/export async function advanceArchitectureWorld\([^\n]+\) \{/,'$& window.stepCalls=(window.stepCalls??0)+1; if(window.stepGate)await window.stepGate; if(window.stepFail)throw Error("injected step failure");');assert.notEqual(changed,source,'step hook must be installed');await route.fulfill({response,body:changed});});
 await p.goto(origin);await feedback(p,'保存された歴史を開きました');return p;
}
async function exported(p){const waiting=p.waitForEvent('download');await p.locator('#export').click();const file=await waiting;await ready(p);return openWorldSaveText(await readFile(await file.path(),'utf8'));}
// holds the next step open: resolves when it has started (busy), the returned release lets it finish
async function holdNextStep(p){
 await p.evaluate(()=>{window.stepGate=new Promise(r=>{window.releaseStep=r;});});
 const before=await p.evaluate(()=>window.stepCalls??0);
 return {started:()=>p.waitForFunction(n=>(window.stepCalls??0)>n&&document.getElementById('save').disabled,before,{timeout:30000}),release:()=>p.evaluate(()=>{const r=window.releaseStep;window.stepGate=null;r();})};
}
const play=p=>p.locator('#play');

test('a stop pressed during a step is accepted at once; that step is adopted and no further step starts',async t=>{
 const p=await pageFor(t,await wire(normal));await p.locator('#speed').selectOption('rapid');
 const hold=await holdNextStep(p);await play(p).click();await hold.started();
 assert.equal(await play(p).textContent(),RUNNING);assert.equal(await play(p).isDisabled(),false,'the stop stays available while a step is computed');
 const calls=await p.evaluate(()=>window.stepCalls);
 await play(p).click();
 assert.equal(await play(p).textContent(),ACCEPTED,'accepted, not yet stopped');assert.equal(await play(p).isDisabled(),true);
 assert.equal(await p.locator('#save').isDisabled(),true,'the step is still in progress');
 // repeated presses (also an event sent to the disabled button) neither restart nor stop anything else
 await p.evaluate(()=>{for(let i=0;i<3;i++)document.getElementById('play').dispatchEvent(new MouseEvent('click'));});
 assert.equal(await play(p).textContent(),ACCEPTED);
 await hold.release();await ready(p);
 assert.equal(await play(p).textContent(),PLAY);assert.equal(await play(p).isDisabled(),false);
 await p.waitForTimeout(800);// about ten intervals at the rapid speed
 assert.equal(await p.evaluate(()=>window.stepCalls),calls,'no step after the accepted stop');
 const stepped=await advanceWorldSessionAsync(normal);
 assert.equal(await p.locator('#year').textContent(),`世界暦 ${new Intl.NumberFormat('ja-JP').format(stepped.state.year)}年`,'the completed step is displayed');
 assert.equal((await exported(p)).payloadHash,await hashOf(stepped),'exactly the completed step was adopted');
 // the stopped view starts again normally
 await play(p).click();assert.equal(await play(p).textContent(),RUNNING);await play(p).click();
});

test('a stop accepted before the next step begins computing (while its feedback is painted) computes nothing',async t=>{
 const p=await pageFor(t,await wire(normal));await p.locator('#speed').selectOption('rapid');
 // the stop is pressed in the first microtask after the step marks the page busy (forward() then waits for the feedback)
 await p.evaluate(()=>{const save=document.getElementById('save'),play=document.getElementById('play');window.stopSeen=null;
  const o=new MutationObserver(()=>{if(save.disabled&&play.textContent.includes('停止')&&!play.textContent.includes('受け付け')){o.disconnect();window.stopSeen={calls:window.stepCalls??0};play.click();window.stopSeen.label=play.textContent;}});
  o.observe(save,{attributes:true,attributeFilter:['disabled']});});
 await play(p).click();await p.waitForFunction(()=>window.stopSeen!==null,null,{timeout:30000});await ready(p);
 const seen=await p.evaluate(()=>window.stopSeen);assert.equal(seen.calls,0);assert.equal(seen.label,ACCEPTED);
 await p.waitForTimeout(600);
 assert.equal(await p.evaluate(()=>window.stepCalls??0),0,'the step was not computed');
 assert.equal(await play(p).textContent(),PLAY);assert.equal(await play(p).isDisabled(),false);
 assert.equal((await exported(p)).payloadHash,await hashOf(normal));
});

test('a choice reached by the step in progress is kept; the automatic choice does not run after the stop',async t=>{
 const p=await pageFor(t,await wire(beforeChoice));await p.locator('#speed').selectOption('rapid');
 await p.locator('#auto-choice').check();await p.locator('#auto-delay').selectOption('2');
 const hold=await holdNextStep(p);await play(p).click();await hold.started();await play(p).click();assert.equal(await play(p).textContent(),ACCEPTED);
 await hold.release();await ready(p);
 assert.equal(await play(p).textContent(),PLAY);assert.equal(await p.locator('#choice').isHidden(),false,'the choice is shown');
 const options=await p.locator('#options .option').count();assert.ok(options>0);
 await p.waitForTimeout(2600);// longer than the automatic choice delay
 assert.equal(await p.locator('#choice').isHidden(),false,'the choice is still waiting');assert.equal(await p.locator('#auto-choice-status').textContent(),'');
 const stepped=await advanceWorldSessionAsync(beforeChoice);assert.ok(stepped.state.pending);
 assert.equal((await exported(p)).payloadHash,await hashOf(stepped));
});

test('a step that fails after the stop was accepted keeps the last confirmed world',async t=>{
 const p=await pageFor(t,await wire(normal));await p.locator('#speed').selectOption('rapid');
 const hold=await holdNextStep(p);await play(p).click();await hold.started();await play(p).click();
 await p.evaluate(()=>{window.stepFail=true;});await hold.release();await ready(p);
 assert.match(await p.locator('#feedback').textContent(),/時を進められませんでした/);
 assert.equal(await play(p).textContent(),PLAY);assert.equal(await play(p).isDisabled(),false);
 await p.evaluate(()=>{window.stepFail=false;});
 assert.equal((await exported(p)).payloadHash,await hashOf(normal));
});

test('without automatic progress the button stays unavailable during a step (no stop to accept)',async t=>{
 const p=await pageFor(t,await wire(normal));
 const hold=await holdNextStep(p);await p.locator('#step').click();await hold.started();
 assert.equal(await play(p).isDisabled(),true);assert.equal(await play(p).textContent(),PLAY);
 await p.evaluate(()=>document.getElementById('play').dispatchEvent(new MouseEvent('click')));assert.equal(await play(p).textContent(),PLAY);
 await hold.release();await ready(p);assert.equal(await play(p).isDisabled(),false);
 assert.equal(await p.evaluate(()=>window.stepCalls),1);
});

test('H1: a record opens at once and is scrolled to in a later frame; a stale scroll is dropped',async t=>{
 const p=await pageFor(t,await wire(normal),{width:390,height:844});
 const target=await p.locator('#timeline li[data-record]').first();const id=await target.getAttribute('data-record');
 const record=normal.state.history.find(r=>r.id===id);
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 // the card is filled in the click itself; the scroll has not started yet
 const atClick=await p.evaluate(id=>{document.querySelector(`#timeline li[data-record="${id}"]`).click();return {top:document.querySelector('.paper').getBoundingClientRect().top,headline:document.getElementById('headline').textContent,year:document.getElementById('scene-year').textContent};},id);
 assert.ok(atClick.top<-1000,'no scroll inside the click (the scroll anchoring of the redrawn page may move it slightly)');assert.ok(atClick.headline.length>0);
 assert.match(atClick.year,new RegExp(`世界暦 ${new Intl.NumberFormat('ja-JP').format(record.year)}年`));
 await p.waitForFunction(()=>Math.abs(document.querySelector('.paper').getBoundingClientRect().top)<2,null,{timeout:10000});
 // a record opened and then another year chosen in the same task: the waiting scroll is dropped
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));const bottom=await p.evaluate(()=>window.scrollY);
 await p.evaluate(id=>{document.querySelector(`#timeline li[data-record="${id}"]`).click();const r=document.getElementById('rewind-year');r.value=String(Number(r.max)-1);r.dispatchEvent(new Event('input',{bubbles:true}));},id);
 await p.waitForTimeout(600);const top=await p.evaluate(()=>document.querySelector('.paper').getBoundingClientRect().top);
 assert.ok(top<-1000,`the stale scroll was not made (the paper stays ${top} px above the view; the page was at ${bottom})`);
 // keyboard opening uses the same path
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 await p.locator(`#timeline li[data-record="${id}"]`).focus();await p.keyboard.press('Enter');const focused=await p.evaluateHandle(()=>document.activeElement);
 await p.waitForFunction(()=>Math.abs(document.querySelector('.paper').getBoundingClientRect().top)<2,null,{timeout:10000});
 assert.equal(await p.evaluate(f=>document.activeElement===f,focused),true,'the later scroll does not move the focus');
});

// R2: opening a save or a file draws the opened world once (the timeline is rebuilt once per drawing), and the controls
// end in the same state as after a separate drawing; a refused file keeps the displayed world (drawn again once).
test('R2: opening a save or a file draws once and leaves the controls available',async t=>{
 const p=await pageFor(t,await wire(firstChoice));
 const watch=()=>p.evaluate(()=>{window.timelineDraws=0;window.timelineWatch?.disconnect();window.timelineWatch=new MutationObserver(rs=>{for(const r of rs)if(r.target.id==='timeline'&&r.removedNodes.length)window.timelineDraws++;});window.timelineWatch.observe(document.getElementById('timeline'),{childList:true});});
 const controls=()=>p.evaluate(()=>Object.fromEntries(['save','load','export','import','restart','random','step','play'].map(id=>[id,document.getElementById(id).disabled]).concat([['options',[...document.querySelectorAll('#options button')].map(b=>b.disabled)],['choiceHidden',document.getElementById('choice').hidden]])));
 await watch();await p.locator('#load').click();await feedback(p,'保存された歴史を開きました');await ready(p);
 assert.equal(await p.evaluate(()=>window.timelineDraws),1,'the opened save is drawn once');
 const opened=await controls();
 assert.deepEqual(opened,{save:false,load:false,export:false,import:false,restart:false,random:false,step:true,play:false,options:opened.options.map(()=>false),choiceHidden:false});
 assert.ok(opened.options.length>0);
 await watch();await p.locator('#import-file').setInputFiles({name:'world.json',mimeType:'application/json',buffer:Buffer.from(await wire(normal))});await feedback(p,'記録ファイルを開きました');await ready(p);
 assert.equal(await p.evaluate(()=>window.timelineDraws),1,'the opened file is drawn once');
 const second=await controls();// the hidden choice keeps its earlier buttons (as before); they are enabled like the rest
 assert.deepEqual(second,{save:false,load:false,export:false,import:false,restart:false,random:false,step:false,play:false,options:second.options.map(()=>false),choiceHidden:true});
 await watch();await p.locator('#import-file').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')});await feedback(p,'この記録ファイルを開けませんでした');await ready(p);
 assert.equal(await p.evaluate(()=>window.timelineDraws),1,'a refused file draws the kept world once, as before');
 assert.equal((await exported(p)).payloadHash,await hashOf(normal));
});
