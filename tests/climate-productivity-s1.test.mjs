import test from 'node:test';
import assert from 'node:assert/strict';
import {CLIMATE_S1,climateProductivity} from '../dist/story/land-productivity.js';

// Issue #144 stage 1: capacity κ and yield q of each district from the climate and fresh water. D5-1b: civilization-rule-v2
// reads κ through C2 (climate-productivity-s2 checks it in a world); the worlds of C1, C1q and C1-sea (not adopted) were removed.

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
