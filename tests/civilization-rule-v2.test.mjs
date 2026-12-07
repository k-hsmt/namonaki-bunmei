import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CIVILIZATION_RULE_V2,CIVILIZATION_RULE_V2_ID,CIVILIZATION_RULE_V2_REVIEW_NAME,civilizationRuleV2PolicyInternal,createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {reviewEventPolicyInternal,createReviewWorld,advanceReviewWorld,chooseReviewWorld,REVIEW_POLICIES} from '../dist/story/review-save-d2b.js';
import {INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support-d4a-review.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/population-d4b-review.js';
import {RECOVERY_SETTINGS_D4C2} from '../dist/story/recovery-d4c2-review.js';
import {INSTITUTION_SETTINGS_D4C3} from '../dist/story/institutions-d4c3-review.js';
import {MEMORY_SETTINGS_D4C4} from '../dist/story/memory-d4c4-review.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A} from '../dist/story/experience-weights-d3e-review.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-all-d3e-review.js';
import {prepareClimateWorldSave} from '../dist/climate/climate-world-v1.js';
import {reviewOnlyWorldKeyInternal} from '../dist/story/event-policy-d2a-review.js';

// Issue #40 D5-1a (docs/issue40-d5-design.md §3.2, §14): the production entry of civilization-rule-v2.
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');

test('the rule is the adopted plan, fixed: its parts are the adopted settings and nothing can be chosen', () => {
 assert.equal(CIVILIZATION_RULE_V2_ID,'civilization-rule-v2');
 assert.ok(REVIEW_POLICIES.includes(CIVILIZATION_RULE_V2_REVIEW_NAME));
 assert.ok(Object.isFrozen(CIVILIZATION_RULE_V2));
 const r=CIVILIZATION_RULE_V2;
 assert.equal(r.population,POPULATION_SETTINGS_D4B['p134-L1-up-C2']);assert.equal(r.indicators,INDICATOR_SETTINGS_D4A.xkc);
 assert.equal(r.recovery,RECOVERY_SETTINGS_D4C2['rp-s1-hl1']);assert.equal(r.institutions,INSTITUTION_SETTINGS_D4C3.i3);assert.equal(r.memory,MEMORY_SETTINGS_D4C4.r0);
 assert.equal(r.weights,EXPERIENCE_WEIGHTS_POLICY_D3E_A);assert.equal(r.episodes,EPISODE_ALL_D3E);assert.equal(r.setting,'hardship-linked');assert.equal(r.decisions,true);
 assert.equal(advanceCivilizationV2World.length,2);// no policy argument
});

test('the entry hands the same event policy as the review name of the adopted plan', () => {
 const a=civilizationRuleV2PolicyInternal(),b=reviewEventPolicyInternal(CIVILIZATION_RULE_V2_REVIEW_NAME);
 assert.deepEqual(Object.keys(a),Object.keys(b));
 for(const k of Object.keys(a)){if(typeof a[k]==='function')assert.equal(String(a[k]),String(b[k]),k);else assert.equal(a[k],b[k],k);}
 assert.equal('choiceWeights' in a,false);assert.equal('hardship' in a,false);// EA only; no hardship setting (B0, current rule)
});

test('a world of the entry is the review world of the same name: automatic, stop, the observer and the people choosing', async () => {
 let a=await createCivilizationV2World(3),b=await createReviewWorld(3,CIVILIZATION_RULE_V2_REVIEW_NAME);
 assert.equal(sha(a),sha(b));
 a=await advanceCivilizationV2World(a,120,'automatic');b=await advanceReviewWorld(b,120,'automatic');assert.equal(sha(a),sha(b));
 let n=0;
 while(a.terrain.review.state.year<420||a.terrain.review.state.pending){const s=a.terrain.review.state;
  assert.equal(b.terrain.review.state.year,s.year);
  if(s.pending){const idx=n++%2===0?0:'random';a=await chooseCivilizationV2World(a,idx);b=await chooseReviewWorld(b,idx);}
  else{a=await advanceCivilizationV2World(a,420-s.year,'stop');b=await advanceReviewWorld(b,420-s.year,'stop');}
  assert.equal(sha(a),sha(b));}
 assert.ok(n>0,'a choice was met');
 const ka=reviewOnlyWorldKeyInternal(a.terrain),kb=reviewOnlyWorldKeyInternal(b.terrain);// the mark is held on the terrain world
 assert.equal(typeof ka,'string');assert.ok(ka.length>0);assert.equal(ka,kb);
 assert.ok(a.terrain.review.state.decisions.some(d=>d.chooser==='observer'));
});

test('D5-1a does not save: the entry world still refuses the production save (v11 is D5-3a)', async () => {
 const w=await advanceCivilizationV2World(await createCivilizationV2World(3),20,'automatic');
 await assert.rejects(prepareClimateWorldSave(w),/review-only event policy cannot be saved/);
});
