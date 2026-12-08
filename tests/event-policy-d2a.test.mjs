import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld,prepareArchitectureSave} from '../dist/architecture/production-v1.js';
import {civilizationEventKindsInternal} from '../dist/story/engine.js';
import {EVENT_REQUIREMENTS,SUSPENDED_EVENTS,REQUIREMENT_SOURCES,LEDGER_REQUIREMENTS,DRAW_PROBABILITY,hardship,ledgerEventFactsAt,meetsRequirement,confirmedEventFacts} from '../dist/story/civilization-events.js';
import {civilizationRuleInternal} from '../dist/story/civilization-rule.js';
import {architectureDigest} from './helpers/save-unavailable.mjs';

// Issue #40 D2a: the event policy (story/civilization-events), as revised by the D2a Human review. D5-1b: it is part of
// civilization-rule-v2, the production rule; the tests read the production world and the rule's read-only taps.
const HARDSHIP='hardship-linked';
const worldAt=async(seed,years,observeRule)=>{const w=await advanceArchitectureWorld((await createNewArchitectureWorld(seed)).architecture,years,'automatic',{},undefined,observeRule);return w.terrain.review.state;};

test('event policy: every kind of the yearly draw has exactly one requirement; every requirement has a source', () => {
 assert.deepEqual([...civilizationEventKindsInternal()].sort(),Object.keys(EVENT_REQUIREMENTS).sort());
 for(const r of new Set(Object.values(EVENT_REQUIREMENTS)))if(r!=='none'&&r!=='suspended')assert.ok(REQUIREMENT_SOURCES[r],r);
 assert.deepEqual(Object.keys(SUSPENDED_EVENTS).sort(),Object.entries(EVENT_REQUIREMENTS).filter(([,r])=>r==='suspended').map(([k])=>k).sort());
 assert.deepEqual(Object.keys(SUSPENDED_EVENTS).sort(),['abandon','cold','decline','rebirth','storm','well']);
 assert.throws(()=>civilizationRuleInternal().eligible('unknown-kind',{}),/no requirement/);
 // D5-1b: no setting is chosen any more (the unadopted settings' rejection was tested here); only the taps are checked
 assert.equal(civilizationRuleInternal().setting,HARDSHIP);
 assert.throws(()=>civilizationRuleInternal({draw:'x'}),/invalid observers/);assert.throws(()=>civilizationRuleInternal({other:()=>{}}),/invalid observers/);
 // the test hook of the controlled cases names one of the registered controls only
 assert.throws(()=>civilizationRuleInternal({populationControl:'x'}),/unknown population control/);
 assert.notEqual(civilizationRuleInternal({populationControl:'hills'}).population,civilizationRuleInternal().population);
});

test('event policy: the added and suspended requirements (D2a Human review Q2)', () => {
 const base={townOrLarger:true,marketStanding:true,riverMarketStanding:true,granaryStanding:true,councilSites:3,inhabitedSites:3,communalWork:false,
  archivePractice:false,splitCommunity:true,riverInhabited:true,coastInhabited:true,districtShortage:true,recentTrade:true,pastDisease:true,
  pastConflict:true,pastRecordEvent:false,drought:true,uninhabitedSite:true};
 // suspended kinds are never candidates, whatever the facts
 for(const k of Object.keys(SUSPENDED_EVENTS))assert.equal(civilizationRuleInternal().eligible(k,base),false,k);
 // tax needs confirmed communal work or an institution for it; the record-keeping practice alone is not required
 assert.equal(meetsRequirement(EVENT_REQUIREMENTS.tax,base),false);
 assert.equal(meetsRequirement(EVENT_REQUIREMENTS.tax,{...base,communalWork:true}),true);
 // first_library needs earlier record-keeping: an archive or writing event, or the record-keeping practice
 assert.equal(meetsRequirement(EVENT_REQUIREMENTS.first_library,base),false);
 assert.equal(meetsRequirement(EVENT_REQUIREMENTS.first_library,{...base,pastRecordEvent:true}),true);
 assert.equal(meetsRequirement(EVENT_REQUIREMENTS.first_library,{...base,archivePractice:true}),true);
 assert.equal(EVENT_REQUIREMENTS.first_archive,'none');// the birth of record-keeping itself
});

// D5-1b: the review-only world (its mark, refusal and continuation rules) was removed with the variable policy; what stays is
// that the rule's taps never change the world and that saving waits for v11.
test('event policy: the rule\'s taps change nothing; the production world refuses saving until v11', async () => {
 const created=(await createNewArchitectureWorld(6)).architecture,receipts=[];
 const plain=await advanceArchitectureWorld(created,60,'automatic');
 const tapped=await advanceArchitectureWorld(created,60,'automatic',{},undefined,{draw:r=>receipts.push(r)});
 assert.equal(receipts.length,60);assert.equal(architectureDigest(tapped),architectureDigest(plain));
 await assert.rejects(prepareArchitectureSave(plain),/until save format v11/);
});

test('event policy: one receipt per year; every event was eligible on the facts of its draw and on the ledger', async () => {
 // D5-1b: civilization-rule-v2 selects 49 events in seed 3's first 600 years (the former 600 met the bound of 50); 1200 years select 112
 const receipts=[],s=await worldAt(3,1200,{draw:r=>receipts.push(r)});
 assert.deepEqual(receipts.map(r=>r.year),Array.from({length:1200},(_,i)=>i+1));
 const events=new Map(s.history.filter(r=>EVENT_REQUIREMENTS[r.kind]&&!r.buildingId).map(r=>[r.year,r.kind]));
 let checked=0;
 for(const r of receipts){
  assert.ok(Object.isFrozen(r));
  // the probability is the adopted formula of the inputs the policy saw
  assert.equal(r.probability,.07+.40*hardship({food:r.inputs.food,cohesion:r.inputs.cohesion,drought:r.inputs.drought,epidemic:r.inputs.epidemic}));
  assert.equal(r.selected,events.get(r.year)??null,`year ${r.year}`);
  if(!r.selected)continue;checked++;
  const req=EVENT_REQUIREMENTS[r.selected];assert.ok(meetsRequirement(req,r.facts),`${r.selected} in ${r.year}`);
  if(LEDGER_REQUIREMENTS.includes(req))assert.ok(meetsRequirement(req,{...r.facts,...ledgerEventFactsAt(s.observation.sites,r.year-1)}));
 }
 assert.ok(checked>50);
 for(const k of Object.keys(SUSPENDED_EVENTS))assert.ok(!s.history.some(r=>r.kind===k),k);
});

test('event policy: facts are read from the previous confirmed year; the probability stays within 0..1', async () => {
 const world=await advanceArchitectureWorld((await createNewArchitectureWorld(6)).architecture,40,'automatic'),s=structuredClone(world.terrain.review.state);
 assert.throws(()=>confirmedEventFacts(s),/previous confirmed year/);
 s.year++;assert.equal(confirmedEventFacts(s).ledgerYear,40);
 for(const food of [0,30,50,100])for(const cohesion of [0,45,100])for(const drought of [0,1,3])for(const epidemic of [0,2]){
  const v=DRAW_PROBABILITY[HARDSHIP]({...s,food,cohesion,drought,epidemic});assert.ok(v>=.07&&v<=.47+1e-12,String(v));// 0.07 + 0.40 × 1 is 0.47000000000000003 in floating point
 }
});
