import test from 'node:test';
import assert from 'node:assert/strict';
import {visualProfile,snapshotAt} from '../dist/scene/model.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {fileText,readText} from './helpers/world-save-v11.mjs';

const house={id:'site-0',kind:'house',x:55,y:114,builtYear:0,condition:'intact'};
test('all four scales have differentiated ground, silhouette and density',()=>{
 const values=[0,1,2,3].map(scale=>visualProfile(scale,'stable',true,[house]));
 for(const key of ['roadLevel','squareLevel','riversideLevel','densityLevel','heightLevel']){
  assert.deepEqual(values.map(v=>v[key]),[0,1,2,3],key);
 }
});
test('presentation profiles never mutate input or fabricate a facility',()=>{
 const buildings=[{...house},{...house,id:'bridge-1',kind:'bridge',condition:'ruined'}];
 const original=JSON.stringify(buildings);
 const first=visualProfile(3,'contracting',true,buildings);
 assert.deepEqual(visualProfile(3,'contracting',true,buildings),first);
 assert.equal(JSON.stringify(buildings),original);
 assert.equal('buildings' in first,false);
 assert.equal(first.trend,'contracting');
});
test('abandoned landscape retains recorded site objects and suppresses activity',()=>{
 const profile=visualProfile(3,'stable',false,[{...house,condition:'ruined'}]);
 assert.equal(profile.activityLevel,0);
 assert.equal(profile.heightLevel,0);
 assert.equal(profile.roadLevel,0);
});
// D5-2a-2 a2-5 (docs/issue40-d5-2a2-tests.md §7.5): the retrospective case moves from the fixed-terrain world to a v2
// world (seed 42, 650 years; its year-500 scenes hold structures) and the restoration from JSON to the v11 file.
test('retrospective profiles are repeatable and never change a completed civilization',async()=>{
 const world=await advanceCivilizationV2World(await createCivilizationV2World(42),650,'automatic'),s=world.terrain.review.state;
 const scene=(state,i)=>snapshotAt(state,500,i,'generated-review-only');
 const before=JSON.stringify(world);
 const restored=(await readText(await fileText(world))).terrain.review.state;
 for(let i=0;i<3;i++){
  const a=scene(s,i);
  assert.ok(a.visual&&a.objects.length>0);
  assert.deepEqual(scene(s,i),a);
  assert.deepEqual(scene(restored,i),a);
  const objects=a.objects.map(o=>[o.id,o.x,o.y,o.builtYear,o.condition]);
  assert.deepEqual(scene(restored,i).objects.map(o=>[o.id,o.x,o.y,o.builtYear,o.condition]),objects);
 }
 assert.equal(JSON.stringify(world),before);
});
