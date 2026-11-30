import test from 'node:test';
import assert from 'node:assert/strict';
import {weightCandidates,strength,experiencesThrough,EXPERIENCE_WEIGHTS_D3E_A,EXPERIENCE_MAP_D3E_A} from '../dist/story/experience-weights-d3e-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';

// Issue #40 D3e stage 3A: experience weights on the eligible event candidates (review-only).
const A='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a',NONE='hardship-linked+decisions-d2b+episodes-all-d3e';
const pool=[{kind:'dike',weight:6},{kind:'harvest',weight:5},{kind:'first_granary',weight:18},{kind:'song',weight:3}];
const all=()=>true,flood=(year,root='f'+year)=>({type:'flood-damage',root,year,transition:'t'+year}),failed=(year,root='g'+year)=>({type:'storage-failed',root,year,transition:'s'+year});
// the common calculation with a − experience (A itself maps only dike since the Human review: D3e §13)
const NEG={...EXPERIENCE_MAP_D3E_A,first_granary:{type:'storage-failed',sign:-1,legacy:'granary'}};
const share=(p,f)=>{const t=p.reduce((a,x,i)=>a+x.weight*f[i],0);return p.map((x,i)=>x.weight*f[i]/t);};

test('weights in isolation: the same state and candidates, with and without an experience', () => {
 const none=weightCandidates([],1000,new Set(),pool,all),one=weightCandidates([flood(950)],1000,new Set(),pool,all);
 assert.deepEqual(none.factors,[1,1,1,1]);assert.deepEqual(none.report,[]);
 // one flood 50 years ago: strength 0.5, dike × 1.25; the others keep their ratios (only the mapped candidate moves)
 assert.equal(one.factors[0],1.25);assert.deepEqual(one.factors.slice(1),[1,1,1]);
 const a=share(pool,none.factors),b=share(pool,one.factors);
 assert.ok(b[0]>a[0]);for(const [i,j] of [[1,2],[1,3],[2,3]])assert.ok(Math.abs(b[i]/b[j]-a[i]/a[j])<1e-12);
 assert.equal(one.report[0].status,'applied');assert.ok(Math.abs(one.report[0].shareWith-b[0])<1e-5&&Math.abs(one.report[0].shareWithout-a[0])<1e-5);
 // a failed granary lowers first_granary and nothing else: the other candidates keep their ratios (another course)
 const low=weightCandidates([failed(990)],1000,new Set(),pool,all,NEG);
 assert.ok(low.factors[2]<1&&low.factors[2]>=.5);assert.deepEqual([low.factors[0],low.factors[1],low.factors[3]],[1,1,1]);
});

test('weights of A: only dike is mapped; a failed granary practice weighs no candidate', () => {
 assert.deepEqual(Object.keys(EXPERIENCE_MAP_D3E_A),['dike']);
 const r=weightCandidates([failed(990),flood(950)],1000,new Set(),pool,all);
 assert.deepEqual(r.factors,[1.25,1,1,1]);assert.deepEqual(r.report.map(c=>c.kind),['dike']);
});

test('weights: decay, horizon, bounds, the standing institution, and no lift from zero', () => {
 const C=EXPERIENCE_WEIGHTS_D3E_A;
 assert.equal(strength(0),0);// this year's transitions never weigh this year
 assert.equal(strength(50),.5);assert.equal(strength(100),.25);assert.ok(strength(199)>0);assert.equal(strength(200),0);
 // many fresh floods: bounded at 2.0; many failures: bounded at 0.5
 const floods=Array.from({length:6},(_,k)=>flood(999-k));
 assert.equal(weightCandidates(floods,1000,new Set(),pool,all).factors[0],C.max);
 const fails=Array.from({length:6},(_,k)=>failed(999-k));
 assert.equal(weightCandidates(fails,1000,new Set(),pool,all,NEG).factors[2],C.min);
 // the institution already stands: the + experience is void
 const held=weightCandidates([flood(950)],1000,new Set(['waterworks']),pool,all);
 assert.equal(held.factors[0],1);assert.equal(held.report[0].status,'legacy-void');
 // not in the pool (weight 0: a turning point already happened), or not eligible: never lifted, only reported
 const without=pool.filter(p=>p.kind!=='first_granary');
 const z=weightCandidates([failed(990)],1000,new Set(),without,all,NEG);assert.deepEqual(z.factors,[1,1,1]);assert.equal(z.report[0].status,'zero-base');
 const inel=weightCandidates([failed(990)],1000,new Set(),without,k=>k!=='first_granary',NEG);assert.equal(inel.report[0].status,'ineligible');
 // past the horizon: no experience in force, nothing reported
 assert.deepEqual(weightCandidates([flood(700)],1000,new Set(),pool,all).report,[]);
});

const memo=new Map();
async function run(policy,years){const k=policy+years;if(memo.has(k))return memo.get(k);
 const draws=[],caps=[];let w=await createReviewWorld(23,policy);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,years-s.year,'stop',{draw:r=>draws.push(r)});}
 const out={w,s:w.terrain.review.state,draws};memo.set(k,out);return out;}

test('weights in a world: read from the years before, each root once, the same when read later', async () => {
 const {s,draws}=await run(A,2500);
 const ex=experiencesThrough(s,2500);
 assert.equal(new Set(ex.map(e=>e.type+e.root)).size,ex.length);
 // each root from the first transition of its experience citing it (a recovery start for a flood, a failure for a
 // granary practice; the practice cited earlier as a response is not the failure); a later citation does not renew it
 const makes=e=>t=>t.evidence.some(x=>x.id===e.root)&&(e.type==='flood-damage'?t.episodeKind==='recovery'&&t.kind==='started':(t.episodeKind==='food'||t.episodeKind==='trade')&&t.kind==='response-failed');
 for(const e of ex){const all=s.episodes.transitions.filter(makes(e));assert.equal(e.year,all[0].year);assert.equal(e.transition,all[0].id);}
 assert.ok(ex.some(e=>e.type==='storage-failed'));
 // every weighted draw is derived again from the finished world (through the year before) and is the same
 const weighted=draws.filter(r=>r.weights?.length);assert.ok(weighted.some(r=>r.weights.some(c=>c.status==='applied')));
 for(const r of weighted){const again=weightCandidates(experiencesThrough(s,r.year-1),r.year,new Set(),[],()=>true);
  for(const c of r.weights)assert.ok(again.report.some(x=>x.kind===c.kind&&x.experiences===c.experiences&&x.strength===c.strength),`${r.year} ${c.kind}`);}
 for(const r of weighted)for(const e of experiencesThrough(s,r.year-1))assert.ok(e.year<r.year);
});

test('weights: the world is the one without weights until the first weight applied', async () => {
 const {s,draws}=await run(A,2500),{s:none}=await run(NONE,2500);
 const first=draws.find(r=>r.weights?.some(c=>c.status==='applied'))?.year;assert.ok(first);
 const before=x=>JSON.stringify(x.history.filter(r=>r.year<first));
 assert.equal(before(s),before(none));
 // and the selection still takes one draw: a year without an applied weight follows the same course as before it
 assert.notEqual(JSON.stringify(s.history),JSON.stringify(none.history));
 // the audit's draw without the weights (same pool, order and draw): the same when no weight applied; the world is the
 // one without the weights until the first draw whose selection the weights changed
 const weighted=draws.filter(r=>r.weights?.length);
 for(const r of weighted)if(!r.weights.some(c=>c.status==='applied'))assert.equal(r.selectedWithout,r.selected);
 const changed=weighted.find(r=>r.selectedWithout!==r.selected)?.year;assert.ok(changed>=first);
 const upTo=x=>JSON.stringify(x.history.filter(r=>r.year<changed));assert.equal(upTo(s),upTo(none));
});

test('weights: a save restores the same world and the same weights (nothing of them is stored)', async () => {
 const w=await advanceReviewWorld(await createReviewWorld(23,A),1800,'automatic');
 const json=JSON.stringify(await prepareReviewSave(w)),restored=await restoreReviewSave(JSON.parse(json));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(w.terrain.review.state));
 const on=async x=>{const d=[];const y=(await advanceReviewWorld(x,300,'automatic',{draw:r=>d.push(r.weights??null)})).terrain.review.state;return JSON.stringify({y,d});};
 assert.equal(await on(restored),await on(w));
});
