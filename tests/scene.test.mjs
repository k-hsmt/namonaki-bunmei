import test from 'node:test';
import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {snapshotAt,populationAt} from '../dist/scene/model.js';
// D5-2a-2 a2-5 (docs/issue40-d5-2a2-tests.md §7.5): the scene properties move from the fixed-terrain world (landless
// engine, the legacy-fixed scene mode) to a v2 world. Seed 42 is the world of the other v2 scene tests; at year 500 its
// three districts already hold structures (checked below), so the coordinate check is not empty.
const mode='generated-review-only',scene=(s,year,site=0)=>snapshotAt(s,year,site,mode);
const world=await advanceCivilizationV2World(await createCivilizationV2World(42),1100,'automatic'),s=world.terrain.review.state;
test('past scene is immutable when later years are simulated',async()=>{
 const old=[0,1,2].map(i=>scene(s,500,i));
 const later=(await advanceCivilizationV2World(world,350,'automatic')).terrain.review.state;
 assert.equal(later.year,1450);
 assert.deepEqual([0,1,2].map(i=>scene(later,500,i)),old);
});
test('past viewing never mutates the civilization',()=>{
 const raw=JSON.stringify(world);
 for(let y=0;y<=1100;y+=47)for(let i=0;i<3;i++)scene(s,y,i);
 assert.equal(JSON.stringify(world),raw);
});
test('same seed gives same landscape and objects',async()=>{
 const b=(await advanceCivilizationV2World(await createCivilizationV2World(42),630,'automatic')).terrain.review.state;
 for(let i=0;i<3;i++)assert.deepEqual(scene(b,630,i),scene(s,630,i));
});
test('all structures retain fixed coordinates and construction dates across history',()=>{
 let checked=0;
 for(let i=0;i<3;i++){
  const a=scene(s,500,i),b=scene(s,1100,i);
  for(const old of a.objects){
   const now=b.objects.find(x=>x.id===old.id);assert.ok(now,old.id);
   assert.equal(now.x,old.x);assert.equal(now.y,old.y);assert.equal(now.builtYear,old.builtYear);checked++;
  }
 }
 assert.ok(checked>0,'the year-500 scenes hold structures (31 in this world)');
});
test('population reflects observed date, not current year',()=>{
 assert.equal(populationAt(s,0),s.samples[0].population);
 assert.equal(populationAt(s,1100),s.population);
 assert.equal(scene(s,200).population,populationAt(s,200));
});
test('invalid years and modes are rejected',()=>{
 assert.throws(()=>scene(s,1101),/観測年/);assert.throws(()=>scene(s,-1),/観測年/);
 assert.throws(()=>snapshotAt(s,100,0,'legacy-fixed'),/Unknown scene mode/);
});
