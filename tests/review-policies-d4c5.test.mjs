import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkEventPolicyInternal} from '../dist/story/event-policy-d2a-review.js';
import {weightedIndex} from '../dist/story/decision-policy-d2b-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave,REVIEW_POLICIES,
 reviewEventPolicyInternal,parsePopulationPolicyInternal} from '../dist/story/review-save-d2b.js';

// Issue #40 D4c-5 (Human review Q4 and the additional item): the policy names with a population setting are read part by
// part; the names made before keep their meaning and key; the autonomous choice can be observed without B.
const HEAD='hardship-linked+decisions-d2b+episodes-all-d3e',POP='+population-d4b-p134-L1-up-C2',REC='+recovery-d4c2-rp-s1-hl1',R0='+memory-d4c4-r0';
const BASE=HEAD+POP+REC+'+institutions-d4c3-i3'+R0,EA=HEAD+'+weights-d3e-a'+POP+REC+'+institutions-d4c3-i3'+R0,EAB=HEAD+'+weights-d3e-ab'+POP+REC+'+institutions-d4c3-i3'+R0;
const snapshot=JSON.parse(readFileSync(new URL('./fixtures/review-policies-before-d4c5.json',import.meta.url),'utf8'));
const run=async(policy,H,seed,o)=>{let w=await createReviewWorld(seed,policy);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,H-s.year,'automatic',o);}return w;};

test('every policy made before D4c-5 keeps its settings and key', () => {
 assert.equal(Object.keys(snapshot).length,122);
 for(const [name,before] of Object.entries(snapshot)){assert.ok(REVIEW_POLICIES.includes(name),name);
  const p=reviewEventPolicyInternal(name);assert.equal(checkEventPolicyInternal(p),before.key,name);assert.equal(JSON.stringify(p),JSON.stringify(before.policy),name);}
});

test('the grammar: each part once, in order, known values only; REVIEW_POLICIES still decides what is allowed', async () => {
 const q=parsePopulationPolicyInternal(EA);assert.equal(q.weights,'a');assert.equal(q.institutions.id,'i3');assert.equal(q.memory.id,'memory-d4c4-r0');assert.equal(q.hardship,undefined);
 assert.equal(parsePopulationPolicyInternal(BASE).weights,'none');assert.equal(parsePopulationPolicyInternal(EAB).weights,'ab');
 // order, repetition, unknown parts: out of the grammar
 for(const bad of [HEAD+POP+'+institutions-d4c3-i3'+REC+R0,HEAD+POP+R0+'+institutions-d4c3-i3',HEAD+'+weights-d3e-a+weights-d3e-ab'+POP,HEAD+POP+REC+REC,
  HEAD+POP+'+storms-x',HEAD+'+weights-d3e-b'+POP,HEAD+POP+'+memory-d4c4-r1'])assert.equal(parsePopulationPolicyInternal(bad),null,bad);
 // unknown values of a known part
 assert.throws(()=>parsePopulationPolicyInternal(HEAD+'+population-d4b-nope'),/unknown population/);
 assert.throws(()=>parsePopulationPolicyInternal(HEAD+POP+'+hardship-d4c1-toString'),/unknown hardship/);
 assert.throws(()=>parsePopulationPolicyInternal(HEAD+POP+REC+'+institutions-d4c3-nope'),/unknown institution/);
 // a name in the grammar but not allowed is refused; so is an unallowed combination
 await assert.rejects(createReviewWorld(5,HEAD+'+weights-d3e-a'+POP+'+hardship-d4c1-h1'+REC+'+institutions-d4c3-i2-slow-i3'+R0),/unknown policy/);
 await assert.rejects(createReviewWorld(5,HEAD+POP+'+hardship-d4c1-h1'+REC+'+institutions-d4c3-i3'+R0),/unknown policy/);
 assert.throws(()=>reviewEventPolicyInternal(HEAD+'+weights-d3e-a'+POP),/unknown policy/);
 // A alone: the event weights without the choice weights
 const k=checkEventPolicyInternal(reviewEventPolicyInternal(EA));assert.match(k,/\+weights:/);assert.doesNotMatch(k,/choice-weights/);
 assert.match(checkEventPolicyInternal(reviewEventPolicyInternal(EAB)),/choice-weights/);
});

test('the choice can be observed in E0, EA and EAB, and observing changes nothing', async () => {
 for(const policy of [BASE,EA,EAB]){
  const choices=[],indicators=[],draws=[];
  const a=await run(policy,1300,5,{choice:r=>choices.push(r),indicators:r=>indicators.push(r),draw:r=>draws.push(r)}),b=await run(policy,1300,5);
  assert.equal(JSON.stringify(a.terrain.review.state),JSON.stringify(b.terrain.review.state),policy);
  assert.deepEqual(a.architecture,b.architecture);
  assert.ok(choices.length>3&&indicators.length&&draws.length,policy);
  const s=a.terrain.review.state;
  for(const r of choices){const d=s.decisions.find(d=>d.year===r.year);assert.equal(d.actionId,r.actionIds[r.autonomousIndex]);
   assert.equal(r.autonomousIndex,weightedIndex(r.draw,r.weights));assert.equal(r.indexWithout,weightedIndex(r.draw,r.base));
   assert.equal(r.indexWithoutInstitutions,weightedIndex(r.draw,r.factors));
   if(policy!==EAB){assert.ok(r.factors.every(f=>f===1));assert.deepEqual(r.weights,r.base);assert.equal(r.indexWithout,r.autonomousIndex);assert.deepEqual(r.report,[]);}}
  // a save made while observing restores to the same world
  const back=await restoreReviewSave(await prepareReviewSave(a));assert.equal(JSON.stringify(back.terrain.review.state),JSON.stringify(s));
 }
});

// Issue #40 D4c-5 Human review ①: with B off, the receipt carries what B would have given at the same choice (the same
// confirmed state, the same draw); it equals B's own receipt where the worlds are the same, and changes nothing.
test('the shadow of B in E0 / EA equals B where B is on, and observing it changes nothing', async () => {
 // seed 173 (B applied in 937), seed 114 (B void by the granary in 433)
 for(const [seed,H] of [[173,950],[114,450]]){
  const ea=[],eab=[];const a=await run(EA,H,seed,{choice:r=>ea.push(r)}),b=await run(EAB,H,seed,{choice:r=>eab.push(r)}),c=await run(EA,H,seed);
  assert.equal(JSON.stringify(a.terrain.review.state),JSON.stringify(c.terrain.review.state));
  assert.equal(ea.length,eab.length);
  let reported=0;
  for(const [i,r] of ea.entries()){const q=eab[i];assert.equal(r.year,q.year);assert.ok(r.shadowB,'shadow at '+r.year);assert.equal(q.shadowB,undefined);
   assert.deepEqual(r.shadowB.factors,q.factors);assert.deepEqual(r.shadowB.report,q.report);assert.equal(r.shadowB.index,q.autonomousIndex);
   assert.ok(r.factors.every(f=>f===1));if(q.report.length)reported++;}
  assert.ok(reported>0,'B reported in seed '+seed);
 }
 const e0=[];await run(BASE,600,173,{choice:r=>e0.push(r)});assert.ok(e0.length&&e0.every(r=>r.shadowB));
});

// Issue #40 D4c-5 stage 3 (Human review ②): H1 with A alone on the base and on C-Ix + I3. Each draw's probability is the
// H1 hardship's of the receipt (the burden B and the state before the draw); without H1 it is the current formula's, and
// the receipt carries B there too (read only, so both formulas can be applied to the same confirmed state).
const H1=k=>HEAD+'+weights-d3e-a'+POP+'+hardship-d4c1-h1'+REC+'+institutions-d4c3-'+k+R0;
const quarter=(v,one,half,low)=>low?(v<one?1:v<half?.5:0):(v>=one?1:v>=half?.5:0);
const rest=i=>quarter(i.cohesion,40,55,true)+(i.drought>2?1:i.drought>0?.5:0)+(i.epidemic>0?1:0);
const pH0=r=>.07+.40*(quarter(r.inputs.food,40,55,true)+rest(r.inputs))/4,pH1=r=>.07+.40*(quarter(r.burden,.5,.2,false)+rest(r.inputs))/4;
test('stage 3: H1 + A on the base and C-Ix; the draw probability is the receipt\'s H1 hardship; observing and saving change nothing', async () => {
 for(const k of ['i3','c-ix-i3']){const q=parsePopulationPolicyInternal(H1(k));assert.equal(q.hardship.id,'h1');assert.equal(q.weights,'a');
  const key=checkEventPolicyInternal(reviewEventPolicyInternal(H1(k)));assert.match(key,/\+hardship-d4c1:h1/);assert.match(key,/\+weights:/);assert.doesNotMatch(key,/choice-weights/);}
 const draws=[],e0=[];const a=await run(H1('i3'),900,5,{draw:r=>draws.push(r)}),b=await run(H1('i3'),900,5);
 assert.equal(JSON.stringify(a.terrain.review.state),JSON.stringify(b.terrain.review.state));assert.deepEqual(a.architecture,b.architecture);
 let differ=0;for(const r of draws){assert.equal(typeof r.burden,'number');assert.ok(Math.abs(r.probability-pH1(r))<1e-12,'H1 '+r.year);if(Math.abs(pH0(r)-pH1(r))>1e-12)differ++;}
 assert.ok(differ>0,'the two formulas differ on some confirmed state');
 await run(EA,900,5,{draw:r=>e0.push(r)});for(const r of e0){assert.equal(typeof r.burden,'number');assert.ok(Math.abs(r.probability-pH0(r))<1e-12,'H0 '+r.year);}
 // a save relabelled across H1 is rejected both ways (the policy is part of the hash, even where the histories agree)
 const c=await run(EA,900,5);
 const save=JSON.parse(JSON.stringify(await prepareReviewSave(a)));const back=await restoreReviewSave(save);assert.equal(JSON.stringify(back.terrain.review.state),JSON.stringify(a.terrain.review.state));
 await assert.rejects(restoreReviewSave({...save,policy:EA}),/differs|does not reach/);
 const s2=JSON.parse(JSON.stringify(await prepareReviewSave(c)));await assert.rejects(restoreReviewSave({...s2,policy:H1('i3')}),/differs|does not reach/);
});
