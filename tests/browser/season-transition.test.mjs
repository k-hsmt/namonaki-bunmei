/** Issue #36 D3: season blends when a step changes the phase, and throttled redraws at fast auto-advance speeds. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../../dist/architecture/production-v1.js';
import {prepareCheckedWorldSave} from '../../dist/story/production-storage.js';

const port=process.env.SEASON_TRANSITION_TEST_PORT??'5245',origin='http://127.0.0.1:'+port;
let server,browser,json;
test.before(async()=>{
 // D5-2a (§25): the v11 slot value (the production save)
 json=(await prepareCheckedWorldSave(await advanceArchitectureWorld((await createNewArchitectureWorld(6)).architecture,130,'automatic'))).stored;
 server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
});
test.after(async()=>{try{await browser?.close();}finally{server?.kill();}});

const playerPage=async(t,reducedMotion)=>{
 const p=await browser.newPage({reducedMotion});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await p.route('**/season-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>season</title><canvas id="scene"></canvas><input id="motion" type="checkbox" checked>'}));
 await p.goto(origin+'/season-test');
 await p.evaluate(async json=>{const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js'),{architectureProductionSession}=await import('/story/world-view.js'),{SceneMotionPlayer}=await import('/scene/motion-player.js');
  window.world=architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(json)));window.player=new SceneMotionPlayer(document.getElementById('scene'),document.getElementById('motion'));},json);
 return p;
};

test('D3: a step that changes the season phase blends it; same phase, past observation, site changes and reduced motion do not',async t=>{
 const p=await playerPage(t,'no-preference');
 const step=(year,site,ms)=>p.evaluate(([y,s,m])=>{window.player.show(window.world,y,s,m);return window.player.isTransitioning;},[year,site,ms]);
 assert.equal(await step(20,0,0),false,'first view');
 assert.equal(await step(30,0,250),true,'phase 0 → 1 blends');
 await p.waitForFunction(()=>!window.player.isTransitioning,null,{timeout:3000});
 assert.equal(await step(40,0,250),false,'same phase (25–49): no blend');
 assert.equal(await step(60,1,250),false,'another site: no blend');
 assert.equal(await step(80,1,0),false,'the caller passes 0 for past observation and other jumps');
 assert.equal(await step(50,1,250),false,'an earlier year never blends');
 // A blend ends on its own.
 await step(100,1,250);await p.waitForFunction(()=>!window.player.isTransitioning,null,{timeout:3000});
 const reduced=await playerPage(t,'reduce');
 assert.equal(await reduced.evaluate(()=>{window.player.show(window.world,20,0);window.player.show(window.world,30,0,250);return window.player.isTransitioning;}),false,'reduced motion: immediate');
});

test('D3: at the rapid speed the scene and its year label are redrawn together at most every 1400 ms; stopping shows the latest year',async t=>{
 const p=await browser.newPage({reducedMotion:'no-preference'});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await p.addInitScript(v=>{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('namonaki-story-v11',v);sessionStorage.setItem('seeded','1');}},json);
 await p.goto(origin);await p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:120000});
 await p.selectOption('#speed','rapid');await p.click('#play');
 // D5-2b-2 (§34.7.1): the time of each redraw is taken when the label changes (a MutationObserver), not by polling every
 // 40 ms; under load a late poll moved one change later and shortened the next gap. The criterion is unchanged.
 const changes=await p.evaluate(async()=>{const label=document.getElementById('scene-year'),out=[],t0=performance.now();let last=label.textContent;
  const o=new MutationObserver(()=>{if(label.textContent!==last){last=label.textContent;out.push(Math.round(performance.now()-t0));}});
  o.observe(label,{childList:true,characterData:true,subtree:true});await new Promise(r=>setTimeout(r,5600));o.disconnect();return out;});
 assert.ok(changes.length>=2,'years advance: '+changes.length);
 for(let i=1;i<changes.length;i++)assert.ok(changes[i]-changes[i-1]>=1300,'redraws are at least ~1400 ms apart: '+changes.join(','));
 await p.click('#play');await p.waitForTimeout(300);
 const [scene,label,confirmed]=await p.evaluate(()=>[document.getElementById('scene-year').textContent,document.getElementById('year').textContent,Number(document.getElementById('rewind-year').max)]);
 const year=s=>Number(s.replace(/[^0-9]/g,' ').trim().split(/\s+/)[0]);
 // The latest confirmed year is the rewind slider's end. The year label shows a pending choice's year as 「（未確定）」, so it
 // equals the scene only when no choice is pending at the moment of stopping (which depends on the runner's speed).
 assert.equal(year(scene),confirmed,'after stopping, the scene shows the latest confirmed year: '+scene+' / '+label+' / confirmed '+confirmed);
 if(!label.includes('未確定'))assert.equal(year(label),confirmed,'without a pending choice the year label is the confirmed year: '+label);
});
