import test from 'node:test';
import assert from 'node:assert/strict';
import {climateProductivity,reviewProductivity as rp,nearWaterOf,arableOf,LAND_TABLE,LAND_L1_BASE} from '../dist/story/land-productivity.js';
import {climateDeviation} from '../dist/story/climate-deviation.js';
const reviewProductivity=(s,r)=>rp(s,r,climateDeviation);
import {generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {calmClimateTarget} from '../dist/environment/progression-v1.js';
import {CIVILIZATION_RULE_V2} from '../dist/story/civilization-rule.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';
import {regionalHarvestFactors} from '../dist/story/regional-economy.js';
import {observationAt} from '../dist/story/observations.js';
import {recordedEnvironmentStateInternal} from '../dist/irrigation/production-history-v1.js';

// Issue #144 stage 2: #34's long-term climate deviations on the land's capacity (C2 replaces C1). D5-1b: C2 is part of
// civilization-rule-v2; the worlds are its production worlds. C2-half, C2-yield and C2-mean (not adopted; mean was analysis
// only) were removed, and C2 is checked against the land recomputed from the terrain instead of against C1's setting.
const SITES=['river-bank','hill-side','coast-inlet'];
async function world(to,seed=11){let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random'):await advanceRuleWorld(w,to-s.year,'automatic');}return w;}

test('the deviations: year 0 and 1, every second year by 1 toward the century control, the 500-year excursion', () => {
 assert.deepEqual(climateDeviation(11,0),{humidity:0,temperature:0});assert.deepEqual(climateDeviation(11,1),{humidity:0,temperature:0});
 for(const seed of [11,23,126])for(let y=1;y<=1200;y++){const a=climateDeviation(seed,y-1),b=climateDeviation(seed,y),g=calmClimateTarget(seed,Math.floor(y/100)*100,0);
  if(y%2){assert.deepEqual(b,a);}else{assert.equal(b.humidity-a.humidity,Math.sign(g.humidity-a.humidity));assert.equal(b.temperature-a.temperature,Math.sign(g.temperature-a.temperature));}}
 // seed 11: the excursion of the second era is dry (control −51 at 700..799)
 assert.equal(calmClimateTarget(11,700,0).humidity,-51);assert.ok(climateDeviation(11,800).humidity<=-49);
 // the value of a year never depends on how far the series was asked before
 assert.deepEqual(climateDeviation(999,700),(()=>{climateDeviation(998,3000);return climateDeviation(999,700);})());
});

test('in a world: the deviations equal the recorded environment year by year; C2 is L1 × κ of the year before; every harvest agrees', async () => {
 const w=await world(1150),review=w.terrain.review,s=review.state;
 // year by year against the environment the world records (its own reader), through the dry excursion of 700..
 for(let y=0;y<=1150;y++){const st=recordedEnvironmentStateInternal(w.terrain,y),d=climateDeviation(s.seed,y);
  assert.equal(st.humidity,d.humidity,`humidity ${y}`);assert.equal(st.temperature,d.temperature,`temperature ${y}`);}
 const c2=reviewProductivity(CIVILIZATION_RULE_V2.population,review),c=generateClimateBaseline(s.seed),near=SITES.map(x=>nearWaterOf(review,x));
 const l1=LAND_TABLE.land.map((v,i)=>v*arableOf(review,SITES[i])/LAND_L1_BASE.arable[i]),k0=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,near);
 // one κ, of the deviations of the year before (year 1 reads year 0: no deviation)
 assert.deepEqual(c2.landAt(1),l1.map((v,i)=>v*k0[i].kappa));
 for(const y of [1,2,700,701,800,801,1100]){const d=climateDeviation(s.seed,y-1);
  const k=climateProductivity(c.effectiveTemperature+d.temperature,c.effectiveMoisture+d.humidity,near);
  assert.deepEqual(c2.landAt(y),l1.map((v,i)=>v*k[i].kappa),`land ${y}`);}
 // the dry century lowers the capacity of a district whose moisture is not saturated (seed 11: the steppe)
 assert.ok(c2.landAt(801)[1]<l1[1]*k0[1].kappa);
 let n=0;
 for(const r of w.terrain.economicCoupling.receipts){const f=regionalHarvestFactors(r.year,s.seed,r.input[1]);f[0]*=1+(r.gainBp-r.costBp)/1e4;
  assert.deepEqual(r.harvest,[0,1,2].map(i=>Math.floor(Math.min(r.input[0][i],c2.landAt(r.year)[i])*c2.yield[i]*f[i])),`harvest ${r.year}`);n++;}
 assert.equal(n,1150);
});

// D5-1b: the save in the excursion was removed with the review save (v11, D5-3a); what stays is that the same world continues
// the same and that later years do not change the past
test('C2: in the excursion, the same world continues the same; the past is not changed by later years', async () => {
 const a=await world(760),s=a.terrain.review.state,past=JSON.stringify(observationAt(s.observation,740));
 const next=async x=>{if(x.terrain.review.state.pending)x=await chooseRuleWorld(x,'random');return (await advanceRuleWorld(x,120,'automatic'));};
 const b=await next(a),c=await next(await world(760));
 assert.equal(JSON.stringify(b.terrain.review.state),JSON.stringify(c.terrain.review.state));
 assert.equal(JSON.stringify(observationAt(b.terrain.review.state.observation,740)),past);
});
