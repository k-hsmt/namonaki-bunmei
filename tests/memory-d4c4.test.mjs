import test from 'node:test';
import assert from 'node:assert/strict';
import {MEMORY_SETTINGS_D4C4,isMemorySetting} from '../dist/story/memory-rule.js';
import {createEventPolicyD2a,checkEventPolicyInternal} from '../dist/story/civilization-events.js';
import {INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/district-population.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-set.js';
import {choose,clone} from '../dist/story/engine.js';
import {civilizationRuleInternal} from '../dist/story/civilization-rule.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';

// Issue #40 D4c-4 (R0; docs/issue40-d4c4-design.md §8.1, §12): a choice's growth that changes nothing leaves the memory as it
// was. D5-1b: R0 is part of civilization-rule-v2. The comparisons with the review settings without R0 (I2-slow, seed 1089)
// and the review saves were removed; the case at the cap is made on a production state and chosen by the engine with the rule.
const run=async(H,seed)=>{let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random'):await advanceRuleWorld(w,H-s.year,'automatic');}return w;};
// the institutions shown for `year` (the same reconstruction as the past view of main.ts)
const legaciesAt=(log,year)=>{const m=new Map();for(const e of log.filter(e=>e.year<=year)){if(e.action==='lost')m.delete(e.kind);else m.set(e.kind,e.strength+'/'+e.established);}return [...m].sort().join(',');};
// log entries that change nothing (the same kind's strength as the entry before)
const unchanged=log=>{const cur=new Map(),out=[];for(const e of log){if(cur.has(e.kind)&&e.action!=='lost'&&e.strength===cur.get(e.kind))out.push(e);if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}return out;};

test('the R0 setting and the policy key', () => {
 assert.deepEqual(MEMORY_SETTINGS_D4C4,{r0:{id:'memory-d4c4-r0',unchanged:'skip'}});
 assert.ok(Object.isFrozen(MEMORY_SETTINGS_D4C4.r0));
 assert.ok(isMemorySetting(MEMORY_SETTINGS_D4C4.r0));assert.ok(!isMemorySetting({id:'memory-d4c4-r0',unchanged:'skip'}));
 const p=POPULATION_SETTINGS_D4B['p134-L1-up-C2'],o={decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A[p.indicators],population:p};
 assert.match(checkEventPolicyInternal(createEventPolicyD2a('hardship-linked',{...o,memory:MEMORY_SETTINGS_D4C4.r0})),/\+memory-d4c4-r0$/);
 assert.doesNotMatch(checkEventPolicyInternal(createEventPolicyD2a('hardship-linked',o)),/memory/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{...o,memory:{id:'memory-d4c4-r0',unchanged:'skip'}}),/memory setting/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,memory:MEMORY_SETTINGS_D4C4.r0}),/memory setting/);
});

// a controlled case on a production state: seed 5 presents the surplus in year 10 (the granary not formed yet); the granary is
// put at 100 (or 90) before the people add to the stores. No production world of seeds 3, 5, 23 or 1089 chose at the cap by 2500.
test('a choice at the cap: no log entry, no lastChanged; the choice is kept; below the cap it is logged', async () => {
 let w=await createRuleWorld(5);w=await advanceRuleWorld(w,3000,'stop');
 const s=w.terrain.review.state,y=s.year;assert.equal(s.pending.review.templateId,'surplus');
 const i=s.pending.options.findIndex(o=>o.label==='蓄えを増やす');assert.ok(i>=0);
 const land={mode:'generated-review-only',eventPolicyInternal:civilizationRuleInternal(),placeFacility:()=>({status:'hold'}),afterFacilities:()=>{}};
 const at=strength=>{const t=clone(s);t.memory.legacies.granary={kind:'granary',established:y-5,strength,lastChanged:y-5,origin:'x'};
  t.memory.log.push({year:y-5,kind:'granary',action:'formed',reason:'x',strength,established:y-5});choose(t,i,'manual',land);return t;};
 const cap=at(100),below=at(90);
 assert.deepEqual(cap.memory.log.filter(e=>e.year===y&&e.kind==='granary'),[]);
 assert.equal(cap.memory.legacies.granary.strength,100);assert.equal(cap.memory.legacies.granary.lastChanged,y-5);
 assert.deepEqual(below.memory.log.filter(e=>e.year===y&&e.kind==='granary').map(e=>[e.action,e.strength]),[['strengthened',100]]);
 assert.equal(below.memory.legacies.granary.lastChanged,y);
 // the choice itself: the decision and its chronicle record are kept
 for(const t of [cap,below]){const d=t.decisions.at(-1);assert.ok(d.year===y&&d.templateId==='surplus'&&d.actionId==='add-stores');
  assert.ok(t.history.some(r=>r.year===y&&r.tag==='選択'&&r.title==='蓄えを増やす'));}
 assert.equal(cap.rngState,below.rngState);
});

test('a production world never logs a change that changes nothing', async () => {
 const s=(await run(1500,5)).terrain.review.state;
 assert.ok(s.memory.log.length>0);assert.deepEqual(unchanged(s.memory.log),[]);
});
