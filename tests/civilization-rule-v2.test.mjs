import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CIVILIZATION_RULE_V2,CIVILIZATION_RULE_V2_ID,CIVILIZATION_RULE_V2_REVIEW_NAME,civilizationRuleInternal,createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/district-population.js';
import {RECOVERY_SETTINGS_D4C2} from '../dist/story/settlement-recovery.js';
import {INSTITUTION_SETTINGS_D4C3} from '../dist/story/institution-rules.js';
import {MEMORY_SETTINGS_D4C4} from '../dist/story/memory-rule.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A} from '../dist/story/experience-weights.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-set.js';
import {prepareClimateWorldSave} from '../dist/climate/climate-world-v1.js';
import {TERRAIN_PRODUCTION_SAVE_UNAVAILABLE} from '../dist/terrain/terrain-production-storage-v1.js';
import {prepareWorldSaveV11,readWorldSaveV11,restoreWorldSaveV11,compareRestoredWorldInternal} from '../dist/story/world-save-v11.js';
import {weightedIndex} from '../dist/story/civilization-decisions.js';

// Issue #40 D5-1a/D5-1b (docs/issue40-d5-design.md §3.2, §14, §18): civilization-rule-v2 is the production rule.
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');

test('the rule is the adopted plan, fixed: its parts are the adopted settings and nothing can be chosen', () => {
 assert.equal(CIVILIZATION_RULE_V2_ID,'civilization-rule-v2');
 assert.match(CIVILIZATION_RULE_V2_REVIEW_NAME,/p134-L1-up-C2\+recovery-d4c2-rp-s1-hl1\+institutions-d4c3-i3\+memory-d4c4-r0$/);// a record of the D4 name
 assert.ok(Object.isFrozen(CIVILIZATION_RULE_V2));
 const r=CIVILIZATION_RULE_V2;
 assert.equal(r.population,POPULATION_SETTINGS_D4B['p134-L1-up-C2']);assert.equal(r.indicators,INDICATOR_SETTINGS_D4A.xkc);
 assert.equal(r.recovery,RECOVERY_SETTINGS_D4C2['rp-s1-hl1']);assert.equal(r.institutions,INSTITUTION_SETTINGS_D4C3.i3);assert.equal(r.memory,MEMORY_SETTINGS_D4C4.r0);
 assert.equal(r.weights,EXPERIENCE_WEIGHTS_POLICY_D3E_A);assert.equal(r.episodes,EPISODE_ALL_D3E);assert.equal(r.setting,'hardship-linked');assert.equal(r.decisions,true);
 assert.equal(advanceCivilizationV2World.length,2);// no policy argument
});

// D5-1b stage 3: the review policies were removed. The identity of the production world with the review world of the same
// name (tested here in D5-1a and stage 2) is held by the fixed reference A/B/C (scripts/audit-issue40-d5-reference.mjs).
test('the engine reads one frozen rule built from the fixed parts; taps make a separate object with the same parts', () => {
 const a=civilizationRuleInternal(),r=CIVILIZATION_RULE_V2;
 assert.equal(civilizationRuleInternal(),a);assert.ok(Object.isFrozen(a));
 for(const k of ['setting','decisions','episodes','weights','indicators','population','climateDeviation','recovery','institutions','memory'])assert.equal(a[k],r[k],k);
 assert.equal('choiceWeights' in a,false);assert.equal('hardship' in a,false);// EA only; no hardship setting (B0, current rule)
 const tapped=civilizationRuleInternal({draw:()=>{}});assert.notEqual(tapped,a);
 for(const k of Object.keys(a))if(typeof a[k]==='function')assert.equal(String(tapped[k]),String(a[k]),k);else assert.equal(tapped[k],a[k],k);
});

test('a production world is deterministic: one go, in steps, with the observer and the people choosing', async () => {
 const run=async()=>{let a=await createCivilizationV2World(3);a=await advanceCivilizationV2World(a,120,'automatic');let n=0;
  while(a.terrain.review.state.year<420||a.terrain.review.state.pending){const s=a.terrain.review.state;
   if(s.pending){const idx=n++%2===0?0:'random';a=await chooseCivilizationV2World(a,idx);}else a=await advanceCivilizationV2World(a,420-s.year,'stop');}
  return {a,n};};
 const x=await run(),y=await run();
 assert.equal(sha(x.a),sha(y.a));assert.ok(x.n>0,'a choice was met');
 assert.ok(x.a.terrain.review.state.decisions.some(d=>d.chooser==='observer'));
});

// D5-3a (§21): a civilization-rule-v2 world is saved as v11 only; the earlier writers (v10 and below) still refuse it.
test('D5-3a: a civilization-rule-v2 world is saved as v11; the earlier writers refuse it', async () => {
 const fresh=await createCivilizationV2World(3),w=await advanceCivilizationV2World(fresh,20,'automatic');
 for(const x of [fresh,w]){
  await assert.rejects(prepareClimateWorldSave(x),e=>e.message===TERRAIN_PRODUCTION_SAVE_UNAVAILABLE);
  const packet=await prepareWorldSaveV11(x);assert.equal(packet.civilizationRule,'civilization-rule-v2');
  await compareRestoredWorldInternal(x,restoreWorldSaveV11(await readWorldSaveV11(JSON.parse(JSON.stringify(packet)))));
 }
});

// Migrated from tests/review-policies-d4c5.test.mjs (D5-1b stage 3): the EA part of 'the choice can be observed …' and the H0
// part of 'stage 3: H1 + A …', on the production rule. (The review-name grammar, the 122-name snapshot, B's shadow, H1 and
// the review save were removed with the review policies; their records stay in docs/issue40-d4c5-design.md and the tag.)
const runTo=async(H,seed,o)=>{let w=await createCivilizationV2World(seed);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseCivilizationV2World(w,'random'):await advanceCivilizationV2World(w,H-s.year,'automatic',{},o);}return w;};
const quarter=(v,one,half)=>v<one?1:v<half?.5:0;
const pH0=r=>.07+.40*(quarter(r.inputs.food,40,55)+quarter(r.inputs.cohesion,40,55)+(r.inputs.drought>2?1:r.inputs.drought>0?.5:0)+(r.inputs.epidemic>0?1:0))/4;
test('the rule\'s taps: each people\'s choice and draw as the rule saw it; observing changes nothing', async () => {
 const choices=[],indicators=[],draws=[];
 const a=await runTo(1300,5,{choice:r=>choices.push(r),indicators:r=>indicators.push(r),draw:r=>draws.push(r)}),b=await runTo(1300,5);
 assert.equal(sha(a),sha(b));
 assert.ok(choices.length>3&&indicators.length&&draws.length);
 const s=a.terrain.review.state;
 for(const r of choices){const d=s.decisions.find(d=>d.year===r.year);assert.equal(d.actionId,r.actionIds[r.autonomousIndex]);
  assert.equal(r.autonomousIndex,weightedIndex(r.draw,r.weights));assert.equal(r.indexWithout,weightedIndex(r.draw,r.base));
  assert.equal(r.indexWithoutInstitutions,weightedIndex(r.draw,r.factors));
  // EA: no weights on the people's choice (D3e-B was not adopted)
  assert.ok(r.factors.every(f=>f===1));assert.deepEqual(r.weights,r.base);assert.equal(r.indexWithout,r.autonomousIndex);assert.deepEqual(r.report,[]);}
 // the yearly draw probability is the hardship-linked formula of the inputs the rule saw
 for(const r of draws)assert.ok(Math.abs(r.probability-pH0(r))<1e-12,'year '+r.year);
});
