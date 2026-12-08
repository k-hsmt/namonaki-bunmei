import test from 'node:test';
import assert from 'node:assert/strict';
import {LAND_TABLE,LAND_L1_BASE,riverYieldFactor,lognormal,reviewProductivity,arableOf,nearWaterOf,climateProductivity} from '../dist/story/land-productivity.js';
import {generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {climateDeviation} from '../dist/story/climate-deviation.js';
import {CIVILIZATION_RULE_V2} from '../dist/story/civilization-rule.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';

// Issue #40 D4b-2: the land of the districts (L1 from the terrain, L2's entry, sensitivity settings). D5-1b: L1 is part of
// civilization-rule-v2 (under C2); the world is its production world and the land is recomputed from the terrain here.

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

// D5-1b: the table and sensitivity worlds (p134-L1, p134-S-*) are not adopted and were removed; the harvests of the adopted land
// are checked year by year in climate-productivity-s2; the save of the L1 world was removed with the review save (v11, D5-3a).
test('in a world: L1 reads the initial terrain only; at no climate deviation the land is the table × the arable share × κ', async () => {
 let w=await createRuleWorld(11);
 while(w.terrain.review.state.year<120||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random'):await advanceRuleWorld(w,120-s.year,'automatic');}
 const review=w.terrain.review,p=reviewProductivity(CIVILIZATION_RULE_V2.population,review,climateDeviation);
 const sites=['river-bank','hill-side','coast-inlet'],arable=sites.map(s=>arableOf(review,s)),c=generateClimateBaseline(review.state.seed);
 const k0=climateProductivity(c.effectiveTemperature,c.effectiveMoisture,sites.map(s=>nearWaterOf(review,s)));
 // year 1 reads year 0 (no deviation)
 assert.deepEqual(climateDeviation(review.state.seed,0),{humidity:0,temperature:0});
 assert.deepEqual(p.landAt(1),LAND_TABLE.land.map((v,i)=>v*arable[i]/LAND_L1_BASE.arable[i]*k0[i].kappa));
 assert.equal(p.yield[0],1.2*riverYieldFactor(nearWaterOf(review,'river-bank')));assert.deepEqual(p.yield.slice(1),[1.1,1.15]);
 assert.deepEqual(p.q,[1,1,1]);// L2: the entry only
 // the terrain it reads is the initial one: the same at year 120 as the arable land the basis recorded
 assert.deepEqual(p.basis.arable,arable);
});
