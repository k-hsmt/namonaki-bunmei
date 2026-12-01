import test from 'node:test';
import assert from 'node:assert/strict';
import {supportInputs,supportsOf,INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support-d4a-review.js';
import {createEventPolicyD2a} from '../dist/story/event-policy-d2a-review.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-all-d3e-review.js';
import {step,clone} from '../dist/story/engine.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';

// Issue #40 D4a: the support of knowledge, culture, exchange and four institutions by the actual state (review-only).
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e',of=k=>`${BASE}+indicators-d4a-${k}`,T=INDICATOR_SETTINGS_D4A;
const site=(...kinds)=>({communityId:'founding-community',strain:0,recovery:0,practices:kinds.map(k=>({kind:k,originId:'o',recordId:'r',active:true}))});
const state=(o={})=>({cohesion:70,memory:{legacies:{archive:{strength:50},trade_network:{strength:40}},log:[]},
 economy:{routes:[{tradeYears:Array(20).fill(false).map((_,i)=>i<10)},{tradeYears:Array(5).fill(true)}],districts:[{coverage:[1,.8]},{coverage:[.6]},{coverage:[]}]},
 society:{sites:[site('archive','council'),site('granary'),site()],sourceIds:{}},...o});

test('support inputs: the three districts and settlements, the routes over 20 years, nothing before the first year', () => {
 const i=supportInputs(state());
 // routes: 10/20 and 5/20 (fewer than 20 years count as no trade); coverage: the last year of each district (none yet: 1)
 assert.equal(i.tradeShare,(.5+.25)/2);assert.equal(i.coverage,(.8+.6+1)/3);
 assert.equal(i.practicesActive,3);assert.deepEqual(i.practiceSites,{granary:1/3,council:1/3,archive:1/3});
 assert.equal(i.archive,.5);assert.equal(i.tradeNetwork,.4);assert.equal(i.cohesion,70);
 assert.equal(supportInputs({...state(),economy:undefined}),null);
 assert.throws(()=>supportInputs(state({society:{sites:[site(),site(),site(),site()],sourceIds:{}}})),/unexpected/);
});

test('supports: the formulas, a floor of the support (never of the indicator), and the institutions', () => {
 const i=supportInputs(state());
 const all=supportsOf(i,T.all);
 assert.equal(all.exchange,20+160*.375+20*.4);
 assert.equal(all.knowledge,40+30*.5+30*.75);assert.equal(all.culture,40+60*.5);
 assert.deepEqual(all.legacy,{trade_network:75,archive:100*(1/3),council:100*(1/3),granary:100*(1/3)});
 // without the floor the constant 40 goes too: only what the state shows
 const none=supportsOf(i,T['xkc-nofloor']);assert.equal(none.knowledge,30*.5+30*.75);assert.equal(none.culture,60*.5);
 const empty={...i,archive:0,tradeShare:0,practicesActive:0};
 assert.equal(supportsOf(empty,T.xkc).knowledge,40);assert.equal(supportsOf(empty,T.xkc).culture,40);
 assert.equal(supportsOf(empty,T['xkc-nofloor-k']).knowledge,0);assert.equal(supportsOf(empty,T['xkc-nofloor-k']).culture,40);
 // only the enabled supports
 assert.deepEqual(Object.keys(supportsOf(i,T.k2)),[]);assert.deepEqual(Object.keys(supportsOf(i,T.x)),['exchange']);
 // the council's support is capped by cohesion
 assert.equal(supportsOf({...i,cohesion:20},T.l).legacy.council,20);
});

test('an unknown setting or observer is refused; the observer is accepted on the D3e base and the D4a settings only', async () => {
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{indicators:{...T.all}}),/unknown indicator/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{indicators:T.all,observeIndicators:1}),/invalid indicator observer/);
 const w=await createReviewWorld(3,'hardship-linked+decisions-d2b');
 await assert.rejects(()=>advanceReviewWorld(w,10,'automatic',{indicators:()=>{}}),/indicator observer/);
});

const memo=new Map();
async function run(policy,years,observe){const k=policy+years+!!observe;if(!observe&&memo.has(k))return memo.get(k);
 const rec=[];const w=await advanceReviewWorld(await createReviewWorld(23,policy),years,'automatic',observe?{indicators:r=>rec.push(r)}:undefined);
 const out={w,s:w.terrain.review.state,rec};if(!observe)memo.set(k,out);return out;}

test('the observer changes nothing: the D3e base world is the same with and without it', async () => {
 const a=await run(BASE,1500),b=await run(BASE,1500,true);
 assert.equal(JSON.stringify(b.s),JSON.stringify(a.s));
 assert.ok(b.rec.length>=1500);assert.ok(b.rec.every(r=>r.kind==='choice'||Object.keys(r.supports).length===0));assert.ok(b.rec.some(r=>r.kind==='year'&&r.inputs));
});

test('the support is read from the year before, and the fall is r × (value − support), once a year', async () => {
 let w=await createReviewWorld(23,of('all'));const seen=[];
 for(let y=0;y<400;y++){
  const before=supportInputs(w.terrain.review.state),rec=[];
  w=await advanceReviewWorld(w,1,'automatic',{indicators:r=>rec.push(r)});
  const year=rec.find(r=>r.kind==='year');assert.ok(year);
  assert.deepEqual(year.inputs,before);seen.push(year);
 }
 let falls=0;
 for(const r of seen){
  if(r.inputs)assert.deepEqual(r.supports,supportsOf(r.inputs,T.all));else assert.deepEqual(r.supports,{});
  for(const d of ['exchange','knowledge','culture']){
   const f=r.changes.filter(c=>c.source==='support'&&c.dimension===d);assert.ok(f.length<=1);
   if(f.length){falls++;assert.ok(Math.abs(-f[0].amount-T.all.rate*(f[0].before-r.supports[d]))<1e-12);assert.ok(f[0].before>r.supports[d]);}
  }
  // every change is kept apart (the fall never comes from an event or a choice)
  assert.ok(r.changes.every(c=>['annual','support'].includes(c.source)||c.source.startsWith('event:')));
 }
 assert.ok(falls>100);
});

test('no extra RNG: from the same state, a year draws the same with every setting and with none', async () => {
 const land=p=>({mode:'generated-review-only',eventPolicyInternal:p,placeFacility:()=>({status:'hold'}),afterFacilities:()=>{}});
 const policy=indicators=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,...(indicators?{indicators}:{})});
 for(const [p,y] of [[of('all'),300],[of('all'),1700],[BASE,900],[of('xkc-nofloor'),2600]]){
  const {s:at}=await run(p,y);const a=clone(at);step(a,land(policy()));
  for(const setting of Object.values(T)){const b=clone(at);step(b,land(policy(setting)));assert.equal(b.rngState,a.rngState,`${y} ${setting.id}`);}
 }
});

test('without the archive bonus the yearly knowledge chance is production\'s .018 alone (k2); the others keep it', async () => {
 const rec=(await run(of('k2'),3000,true)).rec,years=rec.filter(r=>r.kind==='year');
 const gains=years.filter(r=>r.changes.some(c=>c.source==='annual'&&c.dimension==='knowledge')).length/years.length;
 assert.ok(Math.abs(gains-.018)<.008,String(gains));
});

test('a save restores a world with a setting, at a branch and in an ordinary year (nothing of the support is stored)', async () => {
 let w=await createReviewWorld(23,of('all'));
 w=await advanceReviewWorld(w,1200,'stop');
 while(!w.terrain.review.state.pending)w=await advanceReviewWorld(w,1200-w.terrain.review.state.year+400,'stop');
 for(const x of [w,await chooseReviewWorld(w,'random')]){
  const json=JSON.stringify(await prepareReviewSave(x)),restored=await restoreReviewSave(JSON.parse(json));
  assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(x.terrain.review.state));
  const on=async y=>{const d=[];const z=(await advanceReviewWorld(y,200,'automatic',{indicators:r=>d.push(r)})).terrain.review.state;return JSON.stringify({z,d});};
  assert.equal(await on(restored),await on(x));
 }
});
