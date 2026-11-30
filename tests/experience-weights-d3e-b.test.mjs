import test from 'node:test';
import assert from 'node:assert/strict';
import {weightCandidates,choiceExperiencesThrough,CHOICE_MAP_D3E_B,EXPERIENCE_WEIGHTS_D3E_A} from '../dist/story/experience-weights-d3e-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';

// Issue #40 D3e stage 3B: experience weights on the people's own choice of a branch (review-only).
const B='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-b',NONE='hardship-linked+decisions-d2b+episodes-all-d3e';
const all=()=>true,C=EXPERIENCE_WEIGHTS_D3E_A;
const of=t=>Object.fromEntries(Object.entries(CHOICE_MAP_D3E_B).filter(([k])=>k.startsWith(t+'/')));
const pool=(t,acts,base)=>acts.map((a,i)=>({kind:t+'/'+a,weight:base[i]}));
const SCARCE=['share-stores','local-judgement','seek-new-land'],SURPLUS=['add-stores','festival-share','gift-far'];
const failed=(actionId,year,root='c'+year)=>({type:'choice-failed',root,year,transition:'t'+year,actionId});
const shortage=(year,root='s'+year)=>({type:'food-shortage',root,year,transition:'t'+year});
const share=(w,i)=>w[i]/w.reduce((a,b)=>a+b,0);

test('choice weights in isolation: only the failed action falls; a shortage lifts add-stores unless the granary stands', () => {
 const base=[3,1,1];
 const none=weightCandidates([],1000,new Set(),pool('scarce-stores',SCARCE,base),all,of('scarce-stores'));
 assert.deepEqual(none.factors,[1,1,1]);
 // a failed local-judgement 50 years ago: × (1 − 0.3 × 0.5); the other actions keep their ratio
 const one=weightCandidates([failed('local-judgement',950)],1000,new Set(),pool('scarce-stores',SCARCE,base),all,of('scarce-stores'));
 assert.deepEqual(one.factors,[1,.85,1]);assert.equal(one.report.length,1);assert.equal(one.report[0].status,'applied');
 // another action's failure never weighs this one (the actionId must match)
 const other=weightCandidates([failed('seek-new-land',950)],1000,new Set(),pool('scarce-stores',SCARCE,base),all,of('scarce-stores'));
 assert.deepEqual(other.factors,[1,1,.85]);
 // a shortage experience weighs nothing of scarce-stores; it lifts add-stores of surplus
 assert.deepEqual(weightCandidates([shortage(950)],1000,new Set(),pool('scarce-stores',SCARCE,base),all,of('scarce-stores')).factors,[1,1,1]);
 const up=weightCandidates([shortage(950)],1000,new Set(),pool('surplus',SURPLUS,[1,1,3]),all,of('surplus'));
 assert.deepEqual(up.factors,[1.25,1,1]);
 const held=weightCandidates([shortage(950)],1000,new Set(['granary']),pool('surplus',SURPLUS,[3,1,3]),all,of('surplus'));
 assert.deepEqual(held.factors,[1,1,1]);assert.equal(held.report[0].status,'legacy-void');
 // a failure lowers its action even while the granary stands (the void is only for a +)
 assert.deepEqual(weightCandidates([failed('share-stores',950)],1000,new Set(['granary']),pool('scarce-stores',SCARCE,base),all,of('scarce-stores')).factors,[.85,1,1]);
});

test('choice weights: the lowest probability stays above the analytic minimum of the current mapping (P1)', () => {
 // scarce-stores: share-stores 1..3 (granary), the others 1; a failure only lowers. Worst: 0.5 / (0.5 + 3 + 1)
 const fails=Array.from({length:8},(_,k)=>failed('local-judgement',999-k,'c'+k));
 const w=weightCandidates(fails,1000,new Set(),pool('scarce-stores',SCARCE,[3,1,1]),all,of('scarce-stores'));
 assert.equal(w.factors[1],C.min);assert.ok(Math.abs(share([3,.5,1],1)-1/9)<1e-12);
 // surplus: add-stores 1 without the granary (a + only then), × 2 at most; gift-far up to 3. Worst: 1 / (2 + 1 + 3)
 const many=Array.from({length:8},(_,k)=>shortage(999-k,'s'+k));
 const u=weightCandidates(many,1000,new Set(),pool('surplus',SURPLUS,[1,1,3]),all,of('surplus'));
 assert.equal(u.factors[0],C.max);assert.ok(share([2,1,3],1)>1/9);
 // no template is both lifted and lowered by the current mapping (a mixed one needs the floor reconsidered)
 const signs={};for(const [k,m] of Object.entries(CHOICE_MAP_D3E_B)){const t=k.split('/')[0];(signs[t]??=new Set()).add(m.sign);}
 for(const s of Object.values(signs))assert.equal(s.size,1);
});

const memo=new Map();
async function run(policy,years,each){const k=policy+years;if(!each&&memo.has(k))return memo.get(k);
 const choices=[],draws=[];let w=await createReviewWorld(23,policy);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,years-s.year,'stop',{choice:r=>choices.push(r),draw:r=>draws.push(r)});}
 const out={w,s:w.terrain.review.state,choices,draws};if(!each)memo.set(k,out);return out;}

test('choice experiences in a world: a failure tied to its choice, a shortage from the start, each root once', async () => {
 const {s}=await run(B,3000);
 const ex=choiceExperiencesThrough(s,3000),byId=new Map(s.history.map(r=>[r.id,r]));
 assert.equal(new Set(ex.map(e=>e.type+e.root)).size,ex.length);
 const food=s.episodes.transitions.filter(t=>t.episodeKind==='food');
 // every failure of a response that was a scarce-stores choice, and nothing else, is a choice-failed experience
 const fails=food.filter(t=>t.kind==='response-failed'&&t.state.response?.kind?.startsWith('decision:'));
 const failedEx=ex.filter(e=>e.type==='choice-failed');assert.ok(failedEx.length>0);
 assert.equal(failedEx.length,new Set(fails.map(t=>t.state.response.record)).size);
 for(const e of failedEx){const t=fails.find(t=>t.state.response.record===e.root);
  assert.equal(e.year,t.year);assert.equal(byId.get(e.root).tag,'選択');
  assert.equal(s.decisions.find(d=>d.year===byId.get(e.root).year).actionId,e.actionId);assert.equal('decision:'+e.actionId,t.state.response.kind);}
 // a trial, a change, a resolution or an abandonment makes no experience of its own
 const roots=new Set(ex.map(e=>e.root)),trials=food.filter(t=>['response-started','response-changed','resolved','abandoned'].includes(t.kind)&&t.state.response?.kind?.startsWith('decision:'));
 for(const t of trials)if(!fails.some(f=>f.state.response?.record===t.state.response.record))assert.ok(!roots.has(t.state.response.record),t.id);
 // a shortage: the records cited by a start, the year of that start (a later transition does not renew it)
 for(const e of ex.filter(e=>e.type==='food-shortage')){const first=food.find(t=>t.evidence.some(x=>x.id===e.root));
  assert.equal(first.kind,'started');assert.equal(e.year,first.year);assert.match(byId.get(e.root).title,/の食糧不足が続く$/);}
});

test('choice weights: read through the year before, the same when read again, and one draw', async () => {
 const {s,choices}=await run(B,3000);
 assert.ok(choices.some(r=>r.report.some(c=>c.status==='applied')));
 for(const r of choices){
  const again=weightCandidates(choiceExperiencesThrough(s,r.year-1),r.year,new Set(),[],all,of(r.templateId));
  for(const c of r.report)assert.ok(again.report.some(x=>x.kind===c.kind&&x.experiences===c.experiences&&x.strength===c.strength),r.year+' '+c.kind);
  for(const e of choiceExperiencesThrough(s,r.year-1))assert.ok(e.year<r.year);
  // the weights used are the existing weights times the factors; the choice and the one without, from the same draw
  r.weights.forEach((w,i)=>assert.equal(w,r.base[i]*r.factors[i]));
  assert.ok(Math.min(...r.weights)/r.weights.reduce((a,b)=>a+b,0)>=1/9-1e-12);
 }
 // the presented branch holds the weights used and the people's choice
 const {s:none}=await run(NONE,3000);
 const firstChanged=choices.find(r=>r.autonomousIndex!==r.indexWithout)?.year??Infinity;
 // one draw: until a choice changes, the world is the one without the weights (only the weights of a branch differ)
 const before=x=>JSON.stringify(x.history.filter(r=>r.year<firstChanged));assert.equal(before(s),before(none));
 if(firstChanged===Infinity)assert.equal(JSON.stringify({...s,pending:null}),JSON.stringify({...none,pending:null}));
});

test('choice weights: a manual choice is the same with and without them (state, RNG and experiences)', async () => {
 const {choices}=await run(B,3000),at=choices.find(r=>r.report.some(c=>c.status==='applied')).year;
 const strip=s=>JSON.stringify({...s,pending:s.pending?{...s.pending,review:{...s.pending.review,weights:null,autonomousIndex:null}}:null});
 let b=await createReviewWorld(23,B),n=await createReviewWorld(23,NONE);
 // the same course to the first branch with an applied weight (the people choose: the same so far); from there the
 // observer chooses the first action at every branch, for 400 years
 const toBranch=async w=>{for(;;){const s=w.terrain.review.state;
  if(s.pending){if(s.year===at)return w;w=await chooseReviewWorld(w,'random');continue;}
  w=await advanceReviewWorld(w,at-s.year,'stop');}};
 b=await toBranch(b);n=await toBranch(n);
 assert.equal(b.terrain.review.state.year,at);assert.ok(b.terrain.review.state.pending);
 assert.notDeepEqual(b.terrain.review.state.pending.review.weights,n.terrain.review.state.pending.review.weights);
 assert.equal(strip(b.terrain.review.state),strip(n.terrain.review.state));
 let compared=0;
 while(b.terrain.review.state.year<at+400){
  if(b.terrain.review.state.pending){b=await chooseReviewWorld(b,0);n=await chooseReviewWorld(n,0);}
  else{b=await advanceReviewWorld(b,at+400-b.terrain.review.state.year,'stop');n=await advanceReviewWorld(n,at+400-n.terrain.review.state.year,'stop');}
  assert.equal(strip(b.terrain.review.state),strip(n.terrain.review.state));compared++;
 }
 assert.ok(compared>2);
 const sb=b.terrain.review.state;
 assert.equal(sb.rngState,n.terrain.review.state.rngState);
 assert.deepEqual(choiceExperiencesThrough(sb,sb.year-1),choiceExperiencesThrough(n.terrain.review.state,sb.year-1));
 assert.ok(sb.decisions.some(d=>d.chooser==='observer'));
});

test('choice weights: a save restores the same world at a branch with weights applied (nothing of them is stored)', async () => {
 const {choices}=await run(B,3000),at=choices.find(r=>r.report.some(c=>c.status==='applied')).year;
 let w=await createReviewWorld(23,B);
 while(w.terrain.review.state.year<at){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,at-s.year,'stop');}
 assert.ok(w.terrain.review.state.pending);
 const json=JSON.stringify(await prepareReviewSave(w)),restored=await restoreReviewSave(JSON.parse(json));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(w.terrain.review.state));
 const on=async x=>{const d=[];let y=await chooseReviewWorld(x,'random');y=await advanceReviewWorld(y,300,'automatic',{choice:({ms,...r})=>d.push(r)});return JSON.stringify({s:y.terrain.review.state,d});};
 assert.equal(await on(restored),await on(w));
});
