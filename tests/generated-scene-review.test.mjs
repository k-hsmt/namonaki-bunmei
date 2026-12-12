import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';import {composeScene} from '../dist/scene/composition.js';
import {housingAt} from '../dist/story/housing-history.js';import {findHousingGroundConflicts} from '../dist/scene/housing-ground.js';
import {composeGeneratedScene} from '../dist/scene/generated-ground-review.js';
import {projectGeneratedPresentation,generatedSceneWalkContext} from '../dist/scene/generated-presentation-review.js';
import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';
import {groundWalkWindows,groundContextWindows,groundDistances} from '../dist/terrain/ground-access-review.js';
/**
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): the observed scenes of a v2 world (seed 6, 2000 years) in place of the
 * standalone generated world of the same terrain. The v2 world's vegetation follows its climate, so the check that the trees
 * stay fixed (the first generated renderer) was dropped; trees are still checked to root on natural ground.
 */
const v2=await advanceCivilizationV2World(await createCivilizationV2World(6),2000,'automatic'),finished=v2.terrain,t=finished.review.terrain;
const observeGeneratedSceneReview=(_,year,site)=>observeGeneratedWorldSession(architectureProductionSession(v2),year,site);
test('all three generated scenes use saved ground and confirmed structures without changing history',()=>{
 const before=JSON.stringify(finished);
 for(let index=0;index<3;index++){
  const {snapshot:s,composition:c,ground}=observeGeneratedSceneReview(finished,2000,index);
  assert.equal(c.generatedGround,ground);assert.equal(c.siteIndex,index);assert.deepEqual(c.structures.map(o=>o.id),s.objects.map(o=>o.id));
  for(const b of c.residentialBlocks)for(const p of b.roofParts){assert.ok(p.y<b.footprint.y+b.footprint.depth);assert.ok(p.y>=b.footprint.y);}
  assert.equal(ground.bridges.length,index===0?1:0);
 }
 assert.equal(JSON.stringify(finished),before);
 const o=observeGeneratedSceneReview(finished,2000,0),homes=housingAt(finished.review.state.housing,2000,'river-bank').blocks;
 assert.ok(findHousingGroundConflicts(homes,o.snapshot.objects,0).some(c=>c.reason==='river'),'fixture includes legitimate land inside the old fixed river');
 assert.throws(()=>composeScene(o.snapshot,finished.review.state.housing));
});
// D5-2a-2: the v2 world (seed 6) builds its bridge once and never damages it in 2000 years; damage and repair of a bridge
// are checked on synthetic ledgers in generated-bridge-review (docs/issue40-d5-2a2-tests.md §4.4).
test('historical scene projection excludes future bridge geometry',()=>{
 const built=finished.review.bridgeReview.bridges[0].builtYear;
 for(const [year,condition] of [[built-1,undefined],[built,'intact'],[2000,'intact']]){
  const o=observeGeneratedSceneReview(finished,year,0);assert.equal(o.snapshot.objects.find(b=>b.kind==='bridge')?.condition,condition);
  assert.equal(o.ground.bridges.length,condition===undefined?0:1);assert.ok(o.composition.structures.every(b=>b.builtYear<=year));
 }
 assert.throws(()=>observeGeneratedSceneReview(finished,2001,0));assert.throws(()=>observeGeneratedSceneReview(finished,1000,3));
});
test('generated projection rejects display/ground disagreement, water housing and omitted bridge shapes',()=>{
 const {snapshot,ground}=observeGeneratedSceneReview(finished,2000,0);
 const moved=structuredClone(snapshot);moved.objects[0].x++;assert.throws(()=>composeGeneratedScene(moved,finished.review.state.housing,ground));
 assert.throws(()=>composeGeneratedScene(snapshot,finished.review.state.housing,{...ground,bridges:[]}));
 assert.throws(()=>composeGeneratedScene(snapshot,finished.review.state.housing,{...ground,site:'hill-side'}));
 const housing=structuredClone(finished.review.state.housing),id=housing.events[0].blockId;
 for(const e of housing.events.filter(e=>e.blockId===id))e.after.footprint={x:155,y:146,width:18,depth:8};
 assert.throws(()=>composeGeneratedScene(snapshot,housing,ground));
});
test('trees root on natural ground while people and wear use only currently connected saved ground',()=>{
 const before=JSON.stringify(finished),built=finished.review.bridgeReview.bridges[0].builtYear;
 for(const year of [0,built-1,built,1000,2000]){
  const o=observeGeneratedSceneReview(finished,year,0),p=projectGeneratedPresentation(o),r=decodeRecordPhysics(t.sites['river-bank'].physics),ctx=generatedSceneWalkContext(o);
  const windows=groundContextWindows(r,ctx),distance=groundDistances(windows,ctx.primaryRoot),natural=groundWalkWindows(r,[]);
  for(const {point:[x,y]} of p.trees)assert.equal(natural[y*320+x],1);
  for(const [x,y] of [...p.people,...p.wear])assert.ok(windows[y*320+x]&&distance[y*320+x]>=0);
  for(const [x,y] of p.wear)assert.equal(r.surface[y*320+x],1);
  assert.equal(ctx.crossings.length,o.snapshot.objects.filter(b=>b.kind==='bridge'&&b.condition==='intact').length);assert.equal(ctx.crossings.length,year>=built?1:0);
  assert.deepEqual(projectGeneratedPresentation(o),p);
 }
 assert.equal(JSON.stringify(finished),before);
});
test('travel carts require a whole free stable plot and disease or vacancy suppresses activity',()=>{
 const o=observeGeneratedSceneReview(finished,1000,0),fixture={...o,snapshot:{...o.snapshot,scars:['travel','epidemic']}},p=projectGeneratedPresentation(fixture);
 assert.ok(p.people.length<=1);
 assert.ok(p.cart,'controlled travel view has a safe positive cart plot');
 if(p.cart){const {x,y,width,depth}=p.cart,r=decodeRecordPhysics(t.sites['river-bank'].physics),ctx=generatedSceneWalkContext(fixture);
  for(let dy=0;dy<depth;dy++)for(let dx=0;dx<width;dx++){const i=(y+dy)*320+x+dx;assert.equal(r.surface[i],1);assert.equal(r.bearing[i],0);assert.ok(r.grade[i]<=1);}
  assert.ok(ctx.occupancy.every(o=>!(x<o.plot.x+o.plot.width&&x+width>o.plot.x&&y<o.plot.y+o.plot.depth&&y+depth>o.plot.y)));
 }
 const deserted={...fixture,composition:{...fixture.composition,population:0}};assert.equal(projectGeneratedPresentation(deserted).people.length,0);assert.equal(projectGeneratedPresentation(deserted).cart,null);
});
