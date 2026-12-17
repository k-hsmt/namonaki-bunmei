/**
 * Vegetation of the current world (civilization-rule-v2).
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): the rule units (synthetic histories) stay; the world tests moved from
 * the standalone baseline world and the v5 save to the v2 world and the v11 save. The comparisons with a world without
 * vegetation and the v5 restore of such a world were dropped (vegetation is always part of the world).
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {vegetationStage,vegetationOverlap} from '../dist/vegetation/history-v1.js';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
import {projectVegetation} from '../dist/vegetation/presentation-v1.js';import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';import {generatedSceneWalkContext} from '../dist/scene/generated-presentation-review.js';
import {prepareWorldSaveV11,readText,resealed,roundTrip} from './helpers/world-save-v11.mjs';
const initial=await createCivilizationV2World(42);
const scene=(w,year,site)=>observeGeneratedWorldSession(architectureProductionSession(w),year,site);
test('growth stages and habitat ceilings distinguish grass, shrubs, young and mature stands',()=>{
 assert.deepEqual([0,8,28,75,150].map(age=>vegetationStage(age,4)),[0,1,2,3,4]);assert.equal(vegetationStage(300,2),2);assert.equal(vegetationStage(100,4),3);
});
test('a recorded clearing restarts only the patches it covers, from its year, without rewriting earlier observations',async()=>{
 const a=await advanceCivilizationV2World(initial,300,'automatic'),e=a.terrain.vegetation.events.find(e=>e.kind==='clear'&&e.year>0),site=['river-bank','hill-side','coast-inlet'].indexOf(e.site);assert.ok(e);
 const at=year=>scene(a,year,site).ground.vegetation,before=at(e.year-1),after=at(e.year),covered=p=>vegetationOverlap(e.plot,p.plot);
 assert.ok(before.filter(covered).some(p=>p.stage>0));assert.ok(after.filter(covered).every(p=>p.stage===0&&p.age===0&&p.disturbedYear===e.year));
 assert.ok(after.filter(p=>!covered(p)).some(p=>p.stage>0&&p.disturbedYear!==e.year),'a patch the clearing does not cover keeps its history');
 const prefix=await advanceCivilizationV2World(initial,e.year-1,'automatic');assert.deepEqual(scene(prefix,e.year-1,site).ground.vegetation,before);
});
test('batching, a v11 save in between and old vegetation observations are exact',async()=>{
 const a=await advanceCivilizationV2World(initial,300,'automatic'),half=await advanceCivilizationV2World(initial,100,'automatic'),{restored}=await roundTrip(half),b=await advanceCivilizationV2World(restored,200,'automatic');
 assert.deepEqual(b.terrain.vegetation,a.terrain.vegetation);assert.deepEqual(await prepareWorldSaveV11(a),await prepareWorldSaveV11(b));
 for(let site=0;site<3;site++)assert.deepEqual(scene(a,99,site).ground.vegetation,scene(half,99,site).ground.vegetation);assert.deepEqual(initial.terrain.vegetation.confirmedThrough,0);
});
test('a pending year cannot advance vegetation until the choice is committed',async()=>{
 const pending=await advanceCivilizationV2World(initial,1000,'stop'),v=pending.terrain.vegetation,s=pending.terrain.review.state;assert.ok(s.pending);assert.equal(v.confirmedThrough,s.year-1);assert.throws(()=>scene(pending,s.year,0));
 const chosen=await chooseCivilizationV2World(pending,'random');assert.equal(chosen.terrain.vegetation.confirmedThrough,chosen.terrain.review.state.year);
});
test('the v11 reader rejects unknown versions, future years, a changed renderer and altered event sources',async()=>{
 const world=await advanceCivilizationV2World(initial,100,'automatic'),packet=await prepareWorldSaveV11(world);
 await readText(JSON.stringify(await resealed(packet,()=>{})));
 for(const mutate of [s=>s.world.vegetation.schemaVersion=1,s=>s.world.vegetation.ruleId='future',s=>s.world.vegetation.confirmedThrough++,s=>s.world.vegetation.seed++,s=>s.world.rendererId='generated-scene-v1',s=>delete s.world.vegetation,s=>s.world.vegetation.initial['river-bank'][0]=[0,9,4],s=>s.world.vegetation.events[0].sourceRecordId='invented',s=>s.world.vegetation.events.pop()]){
  await assert.rejects(readText(JSON.stringify(await resealed(packet,mutate))),String(mutate));
 }
});
test('roots and plant marks avoid water, unstable ground and occupied plots across all three sites',async()=>{
 const r=await advanceCivilizationV2World(initial,300,'automatic');
 for(let i=0;i<3;i++){
  const o=scene(r,300,i),p=projectVegetation(o),raster=decodeRecordPhysics(o.ground.terrain.sites[o.ground.site].physics),ctx=generatedSceneWalkContext(o),live=new Set(o.snapshot.objects.filter(b=>b.kind!=='field'||b.condition!=='ruined').map(b=>b.id)),occupied=ctx.occupancy.filter(p=>!o.ground.facilities.some(f=>f.id===p.id&&!live.has(f.id)));
  for(const {point:[x,y]} of p.trees)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const j=(y+dy)*320+x+dx;assert.equal(raster.surface[j],1);assert.equal(raster.bearing[j],0);assert.ok(raster.grade[j]<=1);assert.ok(occupied.every(q=>!vegetationOverlap({x:x+dx,y:y+dy,width:1,depth:1},q.plot)));}
  assert.ok(p.trees.length<=24&&p.shrubs.length<=36);for(const {point:[x,y]} of [...p.grass,...p.shrubs,...p.trees]){assert.equal(raster.surface[y*320+x],1);assert.equal(raster.bearing[y*320+x],0);assert.ok(occupied.every(q=>!vegetationOverlap({x,y,width:1,depth:1},q.plot)));}
 }
});
