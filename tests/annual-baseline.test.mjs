/**
 * The yearly readers the current world's progression uses: the annual land/vegetation cursor and the incremental irrigation
 * sources agree with the full recomputation, never read ahead; the environment runner refuses invalid deltas.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.2): moved from the standalone irrigated world to the v2 world
 * (`world.terrain`). The comparisons of the annual baseline with B (the standalone progression), the mid-history adoption of
 * irrigation and the opt-in slow climate were dropped with those paths.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {annualLandSources} from '../dist/environment/annual-land-sources-internal.js';
import {landUseEvents,irrigationEnvironmentRunner} from '../dist/environment/model-v1.js';
import {vegetationSourceEvents} from '../dist/vegetation/history-v1.js';
import {irrigationSourcesFromWorld,incrementalIrrigationSources} from '../dist/irrigation/sources-v1.js';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';

const initial=await createCivilizationV2World(42);
test('annual cursors reproduce full-prefix land/vegetation order and irrigation sources without reading ahead',async()=>{
 for(const seed of [1,21,29,42,198]){
  const full=(await advanceCivilizationV2World(seed===42?initial:await createCivilizationV2World(seed),1000,'automatic')).terrain;
  const copy=structuredClone({...full.review,terrain:null}),review={...copy,terrain:full.review.terrain,bridgeReview:{...copy.bridgeReview,hydrology:full.review.bridgeReview.hydrology}},world={...full,review},cursor=annualLandSources(review),index=incrementalIrrigationSources(world),uses=[],events=[];
  for(let year=0;year<=1000;year++){
   review.state.observation.lastYear=year;
   const delta=cursor.take();assert.equal(delta.through,year);assert.ok(delta.uses.every(e=>e.year===year));assert.ok(delta.events.every(e=>e.year===year));
   uses.push(...delta.uses);events.push(...delta.events);index.append(delta);
   if([0,1,99,100,574,575,615,675,1000].includes(year)){
    assert.deepEqual(uses,landUseEvents(review),seed+'/'+year+'/land');assert.deepEqual(events,vegetationSourceEvents(review),seed+'/'+year+'/vegetation');
    const oracle=irrigationSourcesFromWorld({...world,environment:{...world.environment,confirmedThrough:year}});
    assert.deepEqual(index.source.changed(year),oracle.changed(year));assert.deepEqual(index.source.causes.get(year),oracle.causes.get(year));
    assert.equal(index.source.keyAt(year),oracle.keyAt(year));assert.deepEqual(index.source.at(year),oracle.at(year));
   }
  }
  assert.deepEqual(cursor.take().uses,[]);assert.deepEqual(cursor.take().events,[]);
  assert.throws(()=>index.source.at(1001));review.state.observation.lastYear=0;assert.throws(()=>cursor.take());
 }
});

test('invalid annual deltas and failing/invalid calls preserve caller data',async()=>{
 const t=initial.terrain,e=t.environment,r=irrigationEnvironmentRunner(t.vegetation,t.review,e.uses,e.current,()=>({moisture:[],occupiedPatches:[],disturbedPatches:[]}));
 const before=r.snapshot(),future={...e.uses[0],year:2};assert.throws(()=>r.append([future],[]));assert.deepEqual(r.snapshot(),before);
 r.append([],[]);assert.throws(()=>r.append([],[]));r.step(e.targets[0],true);
 const original=JSON.stringify(initial);
 await assert.rejects(advanceCivilizationV2World(initial,20,'automatic',{},{economy:()=>{throw Error('observer failed');}}),/observer failed/);
 for(const years of [-1,1.5])await assert.rejects(advanceCivilizationV2World(initial,years));
 await assert.rejects(advanceCivilizationV2World(initial,1,'bad'));await assert.rejects(chooseCivilizationV2World(initial,0));
 assert.equal(JSON.stringify(initial),original);
});
