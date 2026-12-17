/**
 * Moving people, smoke and clouds planned from the observed scene of the current world (civilization-rule-v2).
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): moved from the standalone baseline world to the v2 world. The
 * comparison of placement policies was dropped (the policy is fixed); the same checks run on three v2 worlds.
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';import {planSceneMotion,journeyAt,sceneActivityCount} from '../dist/scene/motion-plan.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
import {prepareWorldSaveV11} from '../dist/story/world-save-v11.js';
const observeGeneratedSceneReview=(w,year,site)=>observeGeneratedWorldSession(architectureProductionSession(w),year,site);
const initial=await createCivilizationV2World(42),world=await advanceCivilizationV2World(initial,1000,'automatic'),entrances=new Map((await prepareWorldSaveV11(world)).world.landHistory.events.map(e=>[e.objectId,e.placement.entrance]));
test('purposeful journeys connect actual active homes and facilities through 2px walk windows',()=>{
 let trips=0,crossings=0;
 for(let site=0;site<3;site++){
  const o=observeGeneratedSceneReview(world,1000,site),before=JSON.stringify(world),p=planSceneMotion(o),targets=new Map(o.snapshot.objects.map(b=>[b.id,b])),raster=decodeRecordPhysics(o.ground.terrain.sites[o.ground.site].physics);assert.ok(p.journeys.length+p.idle.length<=6);assert.deepEqual(p,planSceneMotion(o));
  const homeIds=new Set([...o.ground.facilities.filter(f=>f.purpose==='house').map(f=>f.id),...o.composition.residentialBlocks.filter(b=>b.use!=='vacant'&&b.condition!=='ruined').map(b=>b.blockId)]);
  for(const j of p.journeys){trips++;assert.deepEqual(j.path[0],entrances.get(j.homeId));assert.deepEqual(j.path.at(-1),entrances.get(j.targetId));assert.ok(homeIds.has(j.homeId));assert.equal(targets.get(j.targetId).condition,'intact');assert.ok(['field','market','workshop'].includes(j.purpose));for(let n=0;n<j.path.length;n++){const [x,y]=j.path[n];assert.equal(p.windows[y*320+x],1);if(n)assert.equal(Math.abs(x-j.path[n-1][0])+Math.abs(y-j.path[n-1][1]),1);if(raster.surface[y*320+x]===2&&o.ground.bridges.some(b=>x>=b.deck.x&&x<b.deck.x+b.deck.width&&y>=b.deck.y&&y<b.deck.y+b.deck.depth))crossings++;}
   const points=new Set();for(let time=0;time<200;time+=.25){const a=journeyAt(j,time);assert.equal(p.windows[a.point[1]*320+a.point[0]],1);points.add(a.point.join(','));}assert.ok(points.size>1);
  }
  assert.equal(JSON.stringify(world),before);
 }
 assert.ok(trips>0);assert.ok(crossings>0,'fixture must actually exercise a bridge crossing');
});
test('broken bridge journeys never traverse the span and abandoned facilities are not destinations',()=>{
 const o=observeGeneratedSceneReview(world,1000,0),objects=o.snapshot.objects.map(b=>b.kind==='bridge'||b.kind==='market'?{...b,condition:'ruined'}:b),changed={...o,snapshot:{...o.snapshot,objects}},p=planSceneMotion(changed);
 for(const j of p.journeys){assert.notEqual(objects.find(b=>b.id===j.targetId).condition,'ruined');for(const [x,y] of j.path)for(const b of o.ground.bridges)assert.ok(!(x>=b.deck.x+4&&x<b.deck.x+b.deck.width-4&&y>=b.deck.y&&y<b.deck.y+b.deck.depth));}
});
test('unbuilt facilities and uninhabited landscapes create no invented activity',()=>{
 const birth=observeGeneratedSceneReview(initial,0,0),p=planSceneMotion(birth);assert.equal(p.journeys.length,0);
 const o=observeGeneratedSceneReview(world,1000,0),empty=planSceneMotion({...o,composition:{...o.composition,population:0}});assert.equal(empty.journeys.length,0);assert.equal(empty.idle.length,0);assert.ok(empty.clouds.length>0);assert.equal(empty.smoke.length,0);
 assert.equal(sceneActivityCount(0,3),0);assert.ok(sceneActivityCount(500,0)<sceneActivityCount(50000,3));
});
test('render planning, wall-clock sampling and old observations never change the save or civilization',()=>{
 const before=JSON.stringify(world),past=observeGeneratedSceneReview(world,100,0),p=planSceneMotion(past);for(const j of p.journeys)for(const seconds of [0,1,19,50,500])assert.deepEqual(journeyAt(j,seconds),journeyAt(j,seconds));
 assert.equal(JSON.stringify(world),before);assert.deepEqual(observeGeneratedSceneReview(world,100,0),past);
 const j={homeId:'home',targetId:'field',purpose:'field',path:[[0,100],[1,100],[2,100]],speed:1,rest:2,phase:0};assert.deepEqual(journeyAt(j,0).point,[0,100]);assert.deepEqual(journeyAt(j,4).point,[2,100]);assert.deepEqual(journeyAt(j,10).point,[0,100]);assert.throws(()=>journeyAt(j,NaN));assert.throws(()=>journeyAt(j,-1));
});
test('returned walk arrays cannot poison subsequent route reuse or bridge-state changes',()=>{
 const o=observeGeneratedSceneReview(world,1000,0),first=planSceneMotion(o),expected=first.windows.slice();first.windows.fill(0);assert.deepEqual(planSceneMotion(o).windows,expected);
 const broken={...o,snapshot:{...o.snapshot,objects:o.snapshot.objects.map(b=>b.kind==='bridge'?{...b,condition:'ruined'}:b)}};assert.notDeepEqual(planSceneMotion(broken).windows,expected);assert.deepEqual(planSceneMotion(o).windows,expected);
});

test('three worlds, mirrored projections included, keep every foot cell on clear ground or an intact bridge',async()=>{
 let journeys=0,mirrored=0;
 for(const seed of [1,21,42]){
  const w=seed===42?world:await advanceCivilizationV2World(await createCivilizationV2World(seed),1000,'automatic'),before=JSON.stringify(w);
  for(let site=0;site<3;site++){
   const o=observeGeneratedSceneReview(w,1000,site),p=planSceneMotion(o),r=decodeRecordPhysics(o.ground.terrain.sites[o.ground.site].physics),inside=(x,y,b)=>x>=b.x&&x<b.x+b.width&&y>=b.y&&y<b.y+b.depth;
   mirrored+=+p.mirror;
   const ordinary=[...o.ground.facilities.map(f=>f.plot),...o.composition.residentialBlocks.map(b=>b.footprint),...(o.snapshot.publicSpaces??[]).map(s=>s.footprint)],open=o.ground.bridges.filter(b=>o.snapshot.objects.some(s=>s.id===b.bridgeId&&s.condition==='intact'));
   for(const j of p.journeys){journeys++;
    for(const [x,y] of j.path)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
     const a=x+dx,b=y+dy,i=b*320+a;assert.ok(a>=0&&a<320&&b>=96&&b<180);
     assert.equal(ordinary.some(plot=>inside(a,b,plot)),false,'person enters an occupied plot');
     assert.equal(p.trees.some(t=>inside(a,b,{x:t.point[0],y:t.point[1],width:2,depth:2})),false,'person enters a tree root');
     if(!open.some(bridge=>inside(a,b,bridge.deck))){assert.equal(r.surface[i],1,'person walks on water without an intact bridge');assert.equal(r.bearing[i],0);assert.ok(r.grade[i]<=1);}
    }
   }
  }
  assert.equal(JSON.stringify(w),before);
 }
 assert.ok(journeys>0);assert.ok(mirrored>0,'exercise mirrored projections');
});
