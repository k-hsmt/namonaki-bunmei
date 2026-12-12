/**
 * Confirmed observations of the current world (civilization-rule-v2): non-sample years and checkpoints survive later play and
 * the v11 save; a pending choice saved and resumed commits its year once.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.3): moved from the fixed-terrain world (land-less `engine.step`) to the
 * v2 world and the v11 save. The two migration tests of v0.5 states (fixtures v05-*) were dropped with the migration.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {lastObservedYear} from '../dist/story/engine.js';
import {observationAt} from '../dist/story/observations.js';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeWorldSession} from '../dist/story/world-view.js';
import {roundTrip} from './helpers/world-save-v11.mjs';

const scene=(w,year,site=0)=>observeWorldSession(architectureProductionSession(w),year,site);
async function playTo(world,year){
 while(world.terrain.review.state.year<year||world.terrain.review.state.pending){const s=world.terrain.review.state;world=s.pending?await chooseCivilizationV2World(world,'random'):await advanceCivilizationV2World(world,year-s.year,'automatic');}
 return world;
}
const residentsAgree=(state,from,to)=>{for(let y=from;y<=to;y++){const o=observationAt(state.observation,y);assert.equal(o.residents.reduce((sum,r)=>sum+r.population,0),o.population,`year ${y}`);}};

test('confirmed non-sample years and checkpoints survive later play and a v11 save',async()=>{
 let world=await playTo(await createCivilizationV2World(42),473);
 const s473=world.terrain.review.state;assert.equal(observationAt(s473.observation,473).population,s473.population);residentsAgree(s473,0,473);
 const scene473=scene(world,473);assert.equal(scene473.population,s473.population);
 world=await playTo(world,500);const observation500=observationAt(world.terrain.review.state.observation,500),scene500=scene(world,500);
 world=await playTo(world,1500);residentsAgree(world.terrain.review.state,474,1500);
 const {restored}=await roundTrip(world);
 for(const w of [world,restored]){assert.deepEqual(scene(w,473),scene473);assert.deepEqual(scene(w,500),scene500);assert.deepEqual(observationAt(w.terrain.review.state.observation,500),observation500);}
});

test('saving a pending choice commits that year once after resuming',async()=>{
 let world=await createCivilizationV2World(42),option=-1;
 while(world.terrain.review.state.year<2000){
  world=await advanceCivilizationV2World(world,2000-world.terrain.review.state.year,'stop');const s=world.terrain.review.state;
  if(!s.pending)break;option=s.pending.options.findIndex(choice=>choice.impacts.population);if(option>=0)break;world=await chooseCivilizationV2World(world,'random');
 }
 const s=world.terrain.review.state;assert.ok(s.pending&&option>=0,'a choice that changes the population');
 const year=s.year;assert.equal(lastObservedYear(s),year-1);assert.equal(observationAt(s.observation,year),null);assert.throws(()=>scene(world,year));
 const prior=scene(world,year-1),before=s.population,{restored}=await roundTrip(world);
 const a=await chooseCivilizationV2World(world,option),b=await chooseCivilizationV2World(restored,option),t=a.terrain.review.state;
 assert.notEqual(t.population,before);assert.deepEqual(b.terrain.review.state,t);assert.equal(lastObservedYear(t),year);assert.equal(observationAt(t.observation,year).population,t.population);
 await assert.rejects(chooseCivilizationV2World(a,option));
 assert.deepEqual(scene(await advanceCivilizationV2World(a,1,'automatic'),year-1),prior);
});
