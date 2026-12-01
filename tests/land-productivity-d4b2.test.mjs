import test from 'node:test';
import assert from 'node:assert/strict';
import {LAND_TABLE,LAND_L1_BASE,riverYieldFactor,lognormal,reviewProductivity,arableOf,nearWaterOf} from '../dist/story/land-productivity-d4b2-review.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/population-d4b-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {regionalHarvestFactors} from '../dist/story/regional-economy.js';

// Issue #40 D4b-2: review-only land of the districts (L1 from the terrain, L2's entry, sensitivity settings).
const T=POPULATION_SETTINGS_D4B,P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-';

test('L1: the fixed base and the river yield factor (1 at the base; bounded by 1.5 × the base)', () => {
 assert.ok(Object.isFrozen(LAND_L1_BASE)&&LAND_L1_BASE.id==='land-terrain-l1-v1');
 assert.equal(riverYieldFactor(LAND_L1_BASE.nearWater),1);
 assert.ok(Math.abs(riverYieldFactor(0)-.8)<1e-12);
 assert.ok(Math.abs(riverYieldFactor(LAND_L1_BASE.nearWater*1.5)-1.1)<1e-12);
 assert.ok(Math.abs(riverYieldFactor(LAND_L1_BASE.nearWater*3)-riverYieldFactor(LAND_L1_BASE.nearWater*1.5))<1e-12);
});

test('sensitivity: the lognormal factor has mean 1 and the stated range', () => {
 for(const s of [.2,.3,.4]){
  // E[exp(σZ − σ²/2)] = 1 for a standard normal Z (numerical check on a fine grid)
  let m=0,w=0;for(let z=-6;z<=6;z+=.001){const p=Math.exp(-z*z/2);m+=p*lognormal(z,s);w+=p;}assert.ok(Math.abs(m/w-1)<1e-6);
 }
 // the range at z = ±3: exp(±3σ − σ²/2)
 assert.ok(Math.abs(lognormal(-3,.2)-Math.exp(-.62))<1e-12&&Math.abs(lognormal(3,.2)-1.786)<1e-3);
 assert.ok(Math.abs(lognormal(-3,.3)-.389)<1e-3&&Math.abs(lognormal(3,.3)-2.351)<1e-3);
 assert.ok(Math.abs(lognormal(-3,.4)-.278)<1e-3&&Math.abs(lognormal(3,.4)-3.065)<1e-3);
});

test('in a world: L1 reads the initial terrain only; the table, sensitivity and L2 apply as stated; every harvest agrees', async () => {
 let w=await createReviewWorld(11,P+'p134-L1');
 while(w.terrain.review.state.year<120||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,120-s.year,'automatic');}
 const review=w.terrain.review,l1=reviewProductivity(T['p134-L1'],review);
 const arable=['river-bank','hill-side','coast-inlet'].map(s=>arableOf(review,s));
 assert.deepEqual(l1.landAt(1),LAND_TABLE.land.map((v,i)=>v*arable[i]/LAND_L1_BASE.arable[i]));
 assert.equal(l1.yield[0],1.2*riverYieldFactor(nearWaterOf(review,'river-bank')));assert.deepEqual(l1.yield.slice(1),[1.1,1.15]);
 assert.deepEqual(l1.q,[1,1,1]);// L2: the entry only
 // the table and P134 without a land setting: no productivity at all (the economy reads its table)
 assert.deepEqual(reviewProductivity(T.p134,review).landAt(7),LAND_TABLE.land);
 // sensitivity: deterministic from the seed, never from the civilization's RNG; era bounded by 0.6..1.2
 const era=reviewProductivity(T['p134-S-era'],review);
 for(let y=0;y<5000;y+=37){const f=era.landAt(y)[0]/LAND_TABLE.land[0];assert.ok(f>=.6-1e-9&&f<=1.2+1e-9);}
 assert.deepEqual(reviewProductivity(T['p134-S-world40'],review).landAt(3),reviewProductivity(T['p134-S-world40'],review).landAt(4000));
 // every harvest of the world (choice years included) is min(people, land) × yield × factor with L1's land
 const s=review.state;let n=0;
 for(const r of w.terrain.economicCoupling.receipts){const f=regionalHarvestFactors(r.year,s.seed,r.input[1]);f[0]*=1+(r.gainBp-r.costBp)/1e4;
  assert.deepEqual(r.harvest,[0,1,2].map(i=>Math.floor(Math.min(r.input[0][i],l1.landAt(r.year)[i])*l1.yield[i]*f[i])),`harvest ${r.year}`);n++;}
 assert.equal(n,120);
 // a save of the L1 world restores and continues the same (the land is derived again, never stored)
 const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(w))));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(s));
 const next=async x=>{if(x.terrain.review.state.pending)x=await chooseReviewWorld(x,'random');return JSON.stringify((await advanceReviewWorld(x,40,'automatic')).terrain.review.state);};
 assert.equal(await next(restored),await next(w));
});
