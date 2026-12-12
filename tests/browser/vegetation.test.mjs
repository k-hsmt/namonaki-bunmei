import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {chromium} from 'playwright';
import {storedWorld} from './helpers/v11-world.mjs';
// D5-2a-2 (§28 Q1/Q4): the v11 saves of a current world (seed 42 at year 0 and after 300 years) replace the v5 vegetation worlds.
// - 'vegetation did not affect scene' compared with a world without vegetation (a placement policy that no longer exists:
//   every current world has vegetation), so it is gone; the scene still changes across the observed years (Set size).
// - '10,000-year vegetation fits native browser storage' is the same check as browser/environment.test.mjs
//   ('10,000-year environmental history fits native storage …', a v11 save of seed 1 after 10,000 years), so it is not repeated.
test('vegetation Canvas is deterministic across years, saved reloads and tabs without any initial producer',async()=>{
 const saves=[await storedWorld(42,0),await storedWorld(42,300)],server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5321'},stdio:['ignore','pipe','inherit']});let browser;
 try{
  await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});const pages=[await browser.newPage({reducedMotion:'reduce'}),await browser.newPage({reducedMotion:'reduce'})],results=[];
  for(const page of pages){const blocked=[];await page.route('**/*',r=>{const p=new URL(r.request().url()).pathname;if(p.includes('prototype')||p.includes('capture-terrain')||p.includes('vegetation/initial-v1')||p.endsWith('new-world.js')){blocked.push(p);return r.abort();}if(p==='/vegetation-test')return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Vegetation</title>'});return r.continue();});await page.goto('http://127.0.0.1:5321/vegetation-test');
   results.push(await page.evaluate(async saves=>{const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js'),{architectureProductionSession,observeGeneratedWorldSession}=await import('/story/world-view.js'),{drawGeneratedSceneReview}=await import('/scene/draw-generated-review.js');const worlds=[];for(const s of saves)worlds.push(architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(s))));const png=(world,year,index)=>{const canvas=document.createElement('canvas');drawGeneratedSceneReview(canvas,observeGeneratedWorldSession(world,year,index));if(canvas.width!==320||canvas.height!==180)throw Error('wrong canvas');return canvas.toDataURL();};const result=[];for(let index=0;index<3;index++){const birth=png(worlds[0],0,index);if(png(worlds[1],0,index)!==birth)throw Error('past vegetation moved');for(const year of [0,30,100,300]){const a=png(worlds[1],year,index);if(png(worlds[1],year,index)!==a)throw Error('repeat differs');result.push(a);}}return result;},saves));assert.deepEqual(blocked,[],'loading saved vegetation must not request any initial producer');
  }
  assert.deepEqual(results[0],results[1]);assert.ok(new Set(results[0]).size>3);
 }finally{await browser?.close();server.kill();}
});
