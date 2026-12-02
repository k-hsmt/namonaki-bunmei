import test from 'node:test';
import assert from 'node:assert/strict';
import {CLIMATE_S2,climateProductivity,reviewProductivity as rp,nearWaterOf} from '../dist/story/land-productivity-d4b2-review.js';
import {climateDeviation} from '../dist/story/climate-deviation-s2-review.js';
const reviewProductivity=(s,r)=>rp(s,r,climateDeviation);
import {generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {calmClimateTarget} from '../dist/environment/progression-v1.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/population-d4b-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {regionalHarvestFactors} from '../dist/story/regional-economy.js';
import {observationAt} from '../dist/story/observations.js';
import {recordedEnvironmentStateInternal} from '../dist/irrigation/production-history-v1.js';

// Issue #144 stage 2 (review-only): #34's long-term climate deviations on the land's capacity (C2 replaces C1).
const T=POPULATION_SETTINGS_D4B,P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-',SITES=['river-bank','hill-side','coast-inlet'];
async function world(setting,to,seed=11){let w=await createReviewWorld(seed,P+setting);
 while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,to-s.year,'automatic');}return w;}

test('the deviations: year 0 and 1, every second year by 1 toward the century control, the 500-year excursion', () => {
 assert.deepEqual(climateDeviation(11,0),{humidity:0,temperature:0});assert.deepEqual(climateDeviation(11,1),{humidity:0,temperature:0});
 for(const seed of [11,23,126])for(let y=1;y<=1200;y++){const a=climateDeviation(seed,y-1),b=climateDeviation(seed,y),g=calmClimateTarget(seed,Math.floor(y/100)*100,0);
  if(y%2){assert.deepEqual(b,a);}else{assert.equal(b.humidity-a.humidity,Math.sign(g.humidity-a.humidity));assert.equal(b.temperature-a.temperature,Math.sign(g.temperature-a.temperature));}}
 // seed 11: the excursion of the second era is dry (control −51 at 700..799)
 assert.equal(calmClimateTarget(11,700,0).humidity,-51);assert.ok(climateDeviation(11,800).humidity<=-49);
 // the value of a year never depends on how far the series was asked before
 assert.deepEqual(climateDeviation(999,700),(()=>{climateDeviation(998,3000);return climateDeviation(999,700);})());
});

test('in a world: the deviations equal the recorded environment year by year; C2 is C1 at no deviation; every harvest agrees', async () => {
 const w=await world('p134-L1-up-C2',1150),review=w.terrain.review,s=review.state;
 // year by year against the environment the world records (its own reader), through the dry excursion of 700..
 for(let y=0;y<=1150;y++){const st=recordedEnvironmentStateInternal(w.terrain,y),d=climateDeviation(s.seed,y);
  assert.equal(st.humidity,d.humidity,`humidity ${y}`);assert.equal(st.temperature,d.temperature,`temperature ${y}`);}
 const c2=reviewProductivity(T['p134-L1-up-C2'],review),c1=reviewProductivity(T['p134-L1-up-C1'],review),half=reviewProductivity(T['p134-L1-up-C2-half'],review);
 // year 1 reads year 0 (no deviation): C2 is C1; C2 never multiplies C1 (one κ)
 assert.deepEqual(c2.landAt(1),c1.landAt(1));assert.deepEqual(half.landAt(1),c1.landAt(1));
 for(const y of [1,2,700,701,800,801,1100]){const d=climateDeviation(s.seed,y-1),c=generateClimateBaseline(s.seed),near=SITES.map(x=>nearWaterOf(review,x));
  const k=climateProductivity(c.effectiveTemperature+d.temperature,c.effectiveMoisture+d.humidity,near),k0=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,near);
  assert.deepEqual(c2.landAt(y),c1.landAt(1).map((v,i)=>v/k0[i].kappa*k[i].kappa),`land ${y}`);}
 // the dry century lowers the capacity of a district whose moisture is not saturated (seed 11: the steppe)
 assert.ok(c2.landAt(801)[1]<c1.landAt(801)[1]);
 for(const r of w.terrain.economicCoupling.receipts){const f=regionalHarvestFactors(r.year,s.seed,r.input[1]);f[0]*=1+(r.gainBp-r.costBp)/1e4;
  assert.deepEqual(r.harvest,[0,1,2].map(i=>Math.floor(Math.min(r.input[0][i],c2.landAt(r.year)[i])*c2.yield[i]*f[i])),`harvest ${r.year}`);}
});

test('C2-yield: the land is C1, the yield q of each year from the deviations of the year before, bounded; recomputed independently', async () => {
 const w=await world('p134-L1-up-C2-yield',900),review=w.terrain.review,s=review.state,p=reviewProductivity(T['p134-L1-up-C2-yield'],review),c1=reviewProductivity(T['p134-L1-up-C1'],review);
 assert.deepEqual(p.landAt(850),c1.landAt(1));assert.deepEqual(p.qAt(1),[1,1,1]);
 const c=generateClimateBaseline(s.seed),near=SITES.map(x=>nearWaterOf(review,x)),k0=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,near);
 for(let y=1;y<=900;y++){const d=climateDeviation(s.seed,y-1),k=climateProductivity(c.effectiveTemperature+d.temperature,c.effectiveMoisture+d.humidity,near);
  const want=k.map((x,i)=>Math.max(.95,Math.min(1.05,1+.1*(x.sT*x.sM-k0[i].sT*k0[i].sM))));assert.deepEqual(p.qAt(y),want,`q ${y}`);}
 for(const r of w.terrain.economicCoupling.receipts){const f=regionalHarvestFactors(r.year,s.seed,r.input[1]).map((v,i)=>v*p.qAt(r.year)[i]);f[0]*=1+(r.gainBp-r.costBp)/1e4;
  assert.deepEqual(r.harvest,[0,1,2].map(i=>Math.floor(Math.min(r.input[0][i],p.landAt(r.year)[i])*p.yield[i]*f[i])),`harvest ${r.year}`);}
});

test('C2-mean (analysis only): one fixed land from the fixed window 1..5000, whatever the year', async () => {
 const w=await world('p134-L1-up-C2-mean',3),review=w.terrain.review,m=reviewProductivity(T['p134-L1-up-C2-mean'],review),c2=reviewProductivity(T['p134-L1-up-C2'],review),c1=reviewProductivity(T['p134-L1-up-C1'],review);
 assert.deepEqual(CLIMATE_S2.meanWindow,[1,5000]);assert.deepEqual(m.landAt(1),m.landAt(4999));
 const c=generateClimateBaseline(review.state.seed),near=SITES.map(x=>nearWaterOf(review,x)),k0=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,near);
 const sum=[0,0,0];for(let y=1;y<=5000;y++)c2.landAt(y).forEach((v,i)=>{sum[i]+=v/(c1.landAt(1)[i]/k0[i].kappa);});
 m.landAt(1).forEach((v,i)=>assert.ok(Math.abs(v-c1.landAt(1)[i]/k0[i].kappa*sum[i]/5000)<1e-6,`district ${i}`));
});

test('C2: saved in the excursion and restored, the same continuation; the past is not changed by later years', async () => {
 const a=await world('p134-L1-up-C2',760),s=a.terrain.review.state,past=JSON.stringify(observationAt(s.observation,740));
 const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(a))));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(s));
 const next=async x=>{if(x.terrain.review.state.pending)x=await chooseReviewWorld(x,'random');return (await advanceReviewWorld(x,120,'automatic'));};
 const b=await next(a),c=await next(restored);
 assert.equal(JSON.stringify(b.terrain.review.state),JSON.stringify(c.terrain.review.state));
 assert.equal(JSON.stringify(observationAt(b.terrain.review.state.observation,740)),past);
});
