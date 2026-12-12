/**
 * The environment layer (climate controls, soil, land use) of the current world (civilization-rule-v2).
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): moved from the standalone baseline world and the v5 save to the
 * v2 world and the v11 save. The comparison of placement and vegetation policies was dropped (the policy is fixed).
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
import {stepPatch,landUseEvents} from '../dist/environment/model-v1.js';import {climateTarget} from '../dist/environment/progression-v1.js';import {recordedEnvironmentStateInternal} from '../dist/irrigation/production-history-v1.js';
import {prepareWorldSaveV11,readText,resealed,roundTrip} from './helpers/world-save-v11.mjs';
const initial=await createCivilizationV2World(42);
const scene=(w,year,site)=>observeGeneratedWorldSession(architectureProductionSession(w),year,site);

test('the environment is recorded beside the civilization and reading it changes nothing',async()=>{
 const a=await advanceCivilizationV2World(initial,300,'automatic'),t=a.terrain,before=JSON.stringify(a);
 assert.equal(t.environment.targets.length,4);assert.equal(t.environment.current.year,300);assert.equal(t.vegetation.schemaVersion,2);assert.equal(initial.terrain.environment.confirmedThrough,0);
 const views=[0,1,2].map(i=>scene(a,300,i).ground.environment);assert.ok(views.every(v=>v.humidity===views[0].humidity&&v.temperature===views[0].temperature));assert.notDeepEqual(views[0].moisture,views[1].moisture);
 recordedEnvironmentStateInternal(t,150);recordedEnvironmentStateInternal(t,150,true);assert.equal(JSON.stringify(a),before);
 assert.ok(landUseEvents(t.review).every(e=>t.review.state.history.some(r=>r.id===e.sourceRecordId&&r.year===e.year)));
});
test('batch progression, a v11 save in between, historical reconstruction and continuation are exact',async()=>{
 const whole=await advanceCivilizationV2World(initial,300,'automatic'),part=await advanceCivilizationV2World(initial,117,'automatic');
 const {restored}=await roundTrip(part),split=await advanceCivilizationV2World(restored,183,'automatic');
 assert.deepEqual(split.terrain.environment,whole.terrain.environment);assert.deepEqual(split.terrain.vegetation,whole.terrain.vegetation);
 assert.deepEqual(await prepareWorldSaveV11(split),await prepareWorldSaveV11(whole));
 for(const year of [0,1,99,100,101,117])for(let site=0;site<3;site++)assert.deepEqual(scene(whole,year,site),scene(part,year,site));
 const before=JSON.stringify(whole),t=whole.terrain;assert.throws(()=>scene(whole,301,0));assert.equal(JSON.stringify(whole),before);
});
test('pending years never generate controls, stress, soil or checkpoints until committed',async()=>{
 const p=await advanceCivilizationV2World(initial,1000,'stop'),e=p.terrain.environment,s=p.terrain.review.state;assert.ok(s.pending);
 assert.equal(e.confirmedThrough,s.year-1);assert.equal(e.current.year,e.confirmedThrough);assert.throws(()=>scene(p,s.year,0));
 const c=await chooseCivilizationV2World(p,'random');assert.equal(c.terrain.environment.confirmedThrough,c.terrain.review.state.year);
});
test('soil accumulates only during actual cultivation and recovers after abandonment; long drought retreats and recovers slowly',()=>{
 let p=[0,0,0,0];for(let y=0;y<200;y++)p=stepPatch(p,0,0,0,1,4,true,true,false);assert.equal(p[2],40);assert.equal(p[0],0);for(let y=0;y<100;y++)p=stepPatch(p,40,0,0,1,4,false,false,y===0);assert.equal(p[2],30);assert.ok(p[0]>0);
 let dry=[600,0,0,0],wet=[600,0,0,0];for(let y=0;y<160;y++){dry=stepPatch(dry,-60,0,0,1,4,false,false,false);wet=stepPatch(wet,40,0,0,1,4,false,false,false);}assert.equal(dry[0],0);assert.equal(wet[0],600);dry=stepPatch(dry,40,0,0,1,4,false,false,false);assert.equal(dry[0],4);
 const warm=stepPatch([0,0,0,0],40,0,0,1,4,false,false,false),cold=stepPatch([0,0,0,0],40,-30,0,1,4,false,false,false);assert.ok(cold[0]<warm[0]);
 assert.deepEqual(climateTarget(42,100),climateTarget(42,100));assert.throws(()=>climateTarget(42,101));
});
test('the v11 reader rejects a changed climate, source, checkpoint or current state of the environment',async()=>{
 const packet=await prepareWorldSaveV11(await advanceCivilizationV2World(initial,120,'automatic'));
 await readText(JSON.stringify(await resealed(packet,()=>{})));
 for(const mutate of [s=>s.world.environment.targets.push({year:200,humidity:0,temperature:0}),s=>s.world.environment.targets[0].humidity=61,s=>s.world.environment.checkpoints[1].humidity++,s=>s.world.environment.current.temperature++,s=>s.world.environment.uses[0].sourceRecordId='invented',s=>s.world.environment.uses.pop(),s=>s.world.environment.current.patches['river-bank'][0]=[999999,0,0,0],s=>s.world.environment.ruleId='future',s=>s.world.environment.confirmedThrough++,s=>delete s.world.environment,s=>delete s.world.vegetation,s=>s.world.vegetation.schemaVersion=1]){
  const changed=await resealed(packet,mutate);await assert.rejects(readText(JSON.stringify(changed)),String(mutate));
 }
});
