import test from 'node:test';
import assert from 'node:assert/strict';
import {supportInputs,supportsOf,INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support.js';
import {createEventPolicyD2a} from '../dist/story/civilization-events.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-set.js';
import {step,clone,createCivilization,chooseAutomatically} from '../dist/story/engine.js';
import {createRuleWorld,advanceRuleWorld} from './helpers/rule-world.mjs';

// Issue #40 D4a: the support of knowledge, culture, exchange and four institutions by the actual state. D5-1b: xkc is part of
// civilization-rule-v2; the worlds are its production worlds (the review worlds of the other settings were removed).
const T=INDICATOR_SETTINGS_D4A;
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

test('an unknown setting or observer is refused; the rule\'s indicator tap must be a function', async () => {
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{indicators:{...T.all}}),/unknown indicator/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{indicators:T.all,observeIndicators:1}),/invalid indicator observer/);
 await assert.rejects(async()=>advanceRuleWorld(await createRuleWorld(3),10,'automatic',{indicators:1}),/invalid observers/);
});

const memo=new Map();
async function run(years,observe){const k=years+':'+!!observe;if(!observe&&memo.has(k))return memo.get(k);
 const rec=[];const w=await advanceRuleWorld(await createRuleWorld(23),years,'automatic',observe?{indicators:r=>rec.push(r)}:undefined);
 const out={w,s:w.terrain.review.state,rec};if(!observe)memo.set(k,out);return out;}

// D5-1b: the D3e base had no support; the production world has xkc's, so the receipts carry it
test('the observer changes nothing: the production world is the same with and without it', async () => {
 const a=await run(1500),b=await run(1500,true);
 assert.equal(JSON.stringify(b.s),JSON.stringify(a.s));
 assert.ok(b.rec.length>=1500);assert.ok(b.rec.some(r=>r.kind==='year'&&r.inputs&&Object.keys(r.supports).length));
});

// D5-1b: checked on xkc (the setting all, with the archive bonus, is not adopted)
test('the support is read from the year before, and the fall is r × (value − support), once a year', async () => {
 let w=await createRuleWorld(23);const seen=[];
 for(let y=0;y<400;y++){
  const before=supportInputs(w.terrain.review.state),rec=[];
  w=await advanceRuleWorld(w,1,'automatic',{indicators:r=>rec.push(r)});
  const year=rec.find(r=>r.kind==='year');assert.ok(year);
  assert.deepEqual(year.inputs,before);seen.push(year);
 }
 let falls=0;
 for(const r of seen){
  if(r.inputs)assert.deepEqual(r.supports,supportsOf(r.inputs,T.xkc));else assert.deepEqual(r.supports,{});
  for(const d of ['exchange','knowledge','culture']){
   const f=r.changes.filter(c=>c.source==='support'&&c.dimension===d);assert.ok(f.length<=1);
   if(f.length){falls++;assert.ok(Math.abs(-f[0].amount-T.xkc.rate*(f[0].before-r.supports[d]))<1e-12);assert.ok(f[0].before>r.supports[d]);}
  }
  // every change is kept apart (the fall never comes from an event or a choice)
  assert.ok(r.changes.every(c=>['annual','support'].includes(c.source)||c.source.startsWith('event:')));
 }
 assert.ok(falls>100,String(falls));
});

test('no extra RNG: from the same state, a year draws the same with every setting and with none', () => {
 const land=p=>({mode:'generated-review-only',eventPolicyInternal:p,placeFacility:()=>({status:'hold'}),afterFacilities:()=>{}});
 const policy=indicators=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,...(indicators?{indicators}:{})});
 // D5-1b: civilization-rule-v2's states cannot take another indicator setting (its population fixes xkc, and its recovery
 // needs the population), so the states are the engine's own, advanced on the D3e base (the review worlds were removed)
 const base=land(policy()),s=createCivilization(23);
 for(const y of [300,900,1700,2600]){
  while(s.year<y)if(s.pending)chooseAutomatically(s,base);else step(s,base);
  if(s.pending)chooseAutomatically(s,base);
  const a=clone(s);step(a,land(policy()));assert.equal(a.year,s.year+1);
  for(const setting of Object.values(T)){const b=clone(s);step(b,land(policy(setting)));assert.equal(b.rngState,a.rngState,`${y} ${setting.id}`);}
 }
});

// D5-1b: xkc has no archive bonus either: checked on the production world (k2, unadopted, was the world here)
test('without the archive bonus the yearly knowledge chance is production\'s .018 alone', async () => {
 const rec=(await run(3000,true)).rec,years=rec.filter(r=>r.kind==='year');
 const gains=years.filter(r=>r.changes.some(c=>c.source==='annual'&&c.dimension==='knowledge')).length/years.length;
 assert.ok(Math.abs(gains-.018)<.008,String(gains));
});

// D5-1b: the save round-trip of a world with a setting was removed with the review save (v11, D5-3a: nothing of the support is stored)
