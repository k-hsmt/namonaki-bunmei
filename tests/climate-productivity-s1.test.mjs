import test from 'node:test';
import assert from 'node:assert/strict';
import {CLIMATE_S1,climateProductivity,reviewProductivity,nearWaterOf,LAND_TABLE} from '../dist/story/land-productivity-d4b2-review.js';
import {generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/population-d4b-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {regionalHarvestFactors} from '../dist/story/regional-economy.js';

// Issue #144 stage 1 (review-only): fixed capacity κ and yield q of each district from the initial climate and fresh water.
const T=POPULATION_SETTINGS_D4B,P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-';

test('κ and q: the trial values, their bounds, fresh water added to the moisture', () => {
 assert.ok(Object.isFrozen(CLIMATE_S1)&&CLIMATE_S1.id==='climate-productivity-s1-v1');
 const [best]=climateProductivity(0,0,[0]);assert.equal(best.kappa,1);assert.ok(Math.abs(best.q-1.05)<1e-12);
 const [worst]=climateProductivity(-130,-130,[0]);assert.equal(worst.kappa,.1);assert.ok(Math.abs(worst.q-.9)<1e-12);
 // halfway in both: s = 0.25 → κ = 0.1 + 0.9 × 0.25
 const [half]=climateProductivity(-65,-65,[0]);assert.ok(Math.abs(half.kappa-.325)<1e-12);
 // a dry world: the river's fresh water (220 of 440 patches) adds 40 to its moisture, the hills get nothing
 const [river,hills]=climateProductivity(0,-89,[220,0]);
 assert.ok(Math.abs(river.sM-(-89+40+110)/90)<1e-12&&Math.abs(hills.sM-(-89+110)/90)<1e-12&&river.kappa>hills.kappa);
 for(const t of [-130,-80,-20,50])for(const m of [-130,-60,0,80])for(const x of climateProductivity(t,m,[0,100,440])){
  assert.ok(x.kappa>=.1&&x.kappa<=1);assert.ok(x.q>=.9-1e-12&&x.q<=1.05+1e-12);}
});

test('in a world: κ on the land, q on the yield (C1q only), the coast sea (C1-sea only); every harvest agrees; saved and restored', async () => {
 let w=await createReviewWorld(11,P+'p134-L1-up-C1q');
 while(w.terrain.review.state.year<100||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,100-s.year,'automatic');}
 const review=w.terrain.review,s=review.state,c=generateClimateBaseline(s.seed),near=['river-bank','hill-side','coast-inlet'].map(x=>nearWaterOf(review,x));
 const k=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,near);
 const l1=reviewProductivity(T['p134-L1-up'],review),c1=reviewProductivity(T['p134-L1-up-C1'],review),c1q=reviewProductivity(T['p134-L1-up-C1q'],review),sea=reviewProductivity(T['p134-L1-up-C1-sea'],review);
 assert.deepEqual(c1.landAt(1),l1.landAt(1).map((v,i)=>v*k[i].kappa));assert.deepEqual(c1.q,[1,1,1]);assert.deepEqual(c1.yield,l1.yield);
 assert.deepEqual(c1q.landAt(1),c1.landAt(1));assert.deepEqual(c1q.q,k.map(x=>x.q));
 assert.deepEqual(sea.landAt(1).slice(0,2),c1.landAt(1).slice(0,2));assert.equal(sea.landAt(1)[2],l1.landAt(1)[2]*(.3+.7*k[2].kappa));
 assert.deepEqual(sea.q,[1,1,1]);
 // the table is never read through κ: without a climate setting nothing changes
 assert.deepEqual(reviewProductivity(T.p134,review).landAt(1),LAND_TABLE.land);
 for(const r of w.terrain.economicCoupling.receipts){const f=regionalHarvestFactors(r.year,s.seed,r.input[1]).map((v,i)=>v*c1q.q[i]);f[0]*=1+(r.gainBp-r.costBp)/1e4;
  assert.deepEqual(r.harvest,[0,1,2].map(i=>Math.floor(Math.min(r.input[0][i],c1q.landAt(r.year)[i])*c1q.yield[i]*f[i])),`harvest ${r.year}`);}
 const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(w))));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(s));
 const next=async x=>{if(x.terrain.review.state.pending)x=await chooseReviewWorld(x,'random');return JSON.stringify((await advanceReviewWorld(x,40,'automatic')).terrain.review.state);};
 assert.equal(await next(restored),await next(w));
});
