import test from 'node:test';import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdir,writeFile} from 'node:fs/promises';import {chromium} from 'playwright';
import {fileWorld} from './helpers/v11-world.mjs';
// D5-2a-2 (§28 Q1/Q4): the scenes come from v11 files of current worlds instead of bridge-review worlds built on a prototype
// terrain: seed 6 after 2000 years (images, repeatability, flood overlay), seed 1 at year 0 (a mirrored river bank) and seed 11
// after 1700 years (its bridge is built in 75, damaged in 1653 and intact again in 1661; seed 6's bridge is never damaged, so it
// cannot show broken-bridge water). The water states are also derived from the recorded bridge condition of each year.
test('generated Canvas preserves source geometry, projects west-side coordinates and leaves broken bridge water visible',async()=>{
 const input=await fileWorld(6,2000),west=await fileWorld(1,0),bridged=await fileWorld(11,1700),port='5304',server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']});let browser;
 try{
  await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});const page=await browser.newPage({reducedMotion:'reduce'});
  await page.route('**/generated-test',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Generated Canvas test</title>'}));await page.goto('http://127.0.0.1:'+port+'/generated-test');
  const results=await page.evaluate(async ({input:inputText,west:westText,bridged:bridgedText})=>{
   const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js'),{architectureProductionSession,observeGeneratedWorldSession}=await import('/story/world-view.js');const open=async t=>architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(t)));const observeGeneratedSceneReview=observeGeneratedWorldSession,input=await open(inputText),west=await open(westText),bridged=await open(bridgedText);const {drawGeneratedSceneReview}=await import('/scene/draw-generated-review.js');const {drawTerrainRecord}=await import('/terrain/draw-terrain-record-v1.js');
   const original=JSON.stringify([input.architecture,bridged.architecture]),images=[],canvas=()=>document.createElement('canvas'),pixels=c=>c.getContext('2d').getImageData(0,0,320,180).data;
   for(let index=0;index<3;index++){
    const o=observeGeneratedSceneReview(input,2000,index),a=canvas(),b=canvas();drawGeneratedSceneReview(a,o);drawGeneratedSceneReview(b,o);
    if(a.width!==320||a.height!==180||a.toDataURL()!==b.toDataURL())throw Error('Resolution or repeatability failed');
    images.push({site:index,png:a.toDataURL()});
   }
   for(let index=0;index<3;index++){
    const o=observeGeneratedSceneReview(west,0,index),c=canvas();if(!o.ground.terrain.sites[o.ground.site].render.mirrorX)throw Error('Fixture must use west-side projection');drawGeneratedSceneReview(c,o);
    const house=o.snapshot.objects[0],pixel=Array.from(c.getContext('2d').getImageData(319-house.x,house.y,1,1).data);
    if(JSON.stringify(pixel)!==JSON.stringify([69,78,72,255]))throw Error('House door is not at its mirrored saved anchor');
   }
   const bridge=bridged.review.review.bridgeReview.bridges[0],g=bridge.geometry,x=g.deck.x+Math.floor(g.deck.width/2),y=g.deck.y+2,screenX=bridged.review.review.terrain.sites['river-bank'].render.mirrorX?319-x:x;
   // Controlled overlay fixture: the flood paint may change only saved water pixels.
   const {decodeRecordPhysics}=await import('/terrain/terrain-record-raster-v1.js'),o=observeGeneratedSceneReview(input,1000,0),raster=decodeRecordPhysics(o.ground.terrain.sites[o.ground.site].physics),dry=canvas(),wet=canvas();
   drawGeneratedSceneReview(dry,{...o,snapshot:{...o.snapshot,scars:[]}});drawGeneratedSceneReview(wet,{...o,snapshot:{...o.snapshot,scars:['flood']}});
   const a=pixels(dry),b=pixels(wet);let waterChanges=0;
   for(let y=96;y<180;y++)for(let sx=0;sx<320;sx++)if([0,1,2,3].some(ch=>a[(y*320+sx)*4+ch]!==b[(y*320+sx)*4+ch])){
    const x=o.ground.terrain.sites[o.ground.site].render.mirrorX?319-sx:sx;if(raster.surface[y*320+x]!==2)throw Error('Flood paint changed saved land');waterChanges++;
   }
   if(!waterChanges)throw Error('Flood overlay did not paint saved water');
   const pixel=c=>Array.from(c.getContext('2d').getImageData(screenX,y,1,1).data),base=canvas();drawTerrainRecord(base,bridged.review.review.terrain,'river-bank');const water=pixel(base),states=[];
   for(const year of [74,75,1653,1660,1661]){const o=observeGeneratedSceneReview(bridged,year,0),c=canvas();drawGeneratedSceneReview(c,o);const expected=o.snapshot.scars.includes('flood')?[98,150,160,255]:water,intact=o.snapshot.objects.some(s=>s.id===o.ground.bridges[0]?.bridgeId&&s.condition==='intact');states.push({year,isWater:JSON.stringify(pixel(c))===JSON.stringify(expected),intact});}
   if(JSON.stringify([input.architecture,bridged.architecture])!==original)throw Error('Rendering mutated saved state');return {images,states};
  },{input,west,bridged});
  assert.deepEqual(results.states,[[74,true,false],[75,false,true],[1653,true,false],[1660,true,false],[1661,false,true]].map(([year,isWater,intact])=>({year,isWater,intact})));
  for(const s of results.states)assert.equal(s.isWater,!s.intact,'water shows exactly where no intact bridge stands');
  await mkdir('artifacts/terrain31-scene-tests',{recursive:true});for(const {site,png} of results.images)await writeFile(`artifacts/terrain31-scene-tests/seed6_site${site}.png`,Buffer.from(png.split(',')[1],'base64'));
 }finally{await browser?.close();server.kill();}
});
