import test from 'node:test';
import assert from 'node:assert/strict';
import {MEMORY_SETTINGS_D4C4,isMemorySetting} from '../dist/story/memory-d4c4-review.js';
import {createEventPolicyD2a,checkEventPolicyInternal} from '../dist/story/event-policy-d2a-review.js';
import {INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support-d4a-review.js';
import {POPULATION_SETTINGS_D4B} from '../dist/story/population-d4b-review.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-all-d3e-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave,REVIEW_POLICIES} from '../dist/story/review-save-d2b.js';

// Issue #40 D4c-4 (review-only R0; docs/issue40-d4c4-design.md §8.1, §12): a choice's growth that changes nothing
// leaves the memory as it was. Everything else stays the same as the setting without R0.
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1',P=BASE+'+institutions-d4c3-';
const AB=BASE.replace('+population-','+weights-d3e-ab+population-'),R0='+memory-d4c4-r0';
const run=async(policy,H,seed)=>{let w=await createReviewWorld(seed,policy);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,H-s.year,'automatic');}return w;};
// the institutions shown for `year` (the same reconstruction as the past view of main.ts)
const legaciesAt=(log,year)=>{const m=new Map();for(const e of log.filter(e=>e.year<=year)){if(e.action==='lost')m.delete(e.kind);else m.set(e.kind,e.strength+'/'+e.established);}return [...m].sort().join(',');};
// log entries that change nothing (the same kind's strength as the entry before)
const unchanged=log=>{const cur=new Map(),out=[];for(const e of log){if(cur.has(e.kind)&&e.action!=='lost'&&e.strength===cur.get(e.kind))out.push(e);if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}return out;};

test('the R0 setting, its policies and the policy key', () => {
 assert.deepEqual(MEMORY_SETTINGS_D4C4,{r0:{id:'memory-d4c4-r0',unchanged:'skip'}});
 assert.ok(Object.isFrozen(MEMORY_SETTINGS_D4C4.r0));
 assert.ok(isMemorySetting(MEMORY_SETTINGS_D4C4.r0));assert.ok(!isMemorySetting({id:'memory-d4c4-r0',unchanged:'skip'}));
 for(const k of ['i3','i2-slow','c-ix-i3'])for(const head of [BASE,AB])assert.ok(REVIEW_POLICIES.includes(head+'+institutions-d4c3-'+k+R0),k);
 const p=POPULATION_SETTINGS_D4B['p134-L1-up-C2'],o={decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A[p.indicators],population:p};
 assert.match(checkEventPolicyInternal(createEventPolicyD2a('hardship-linked',{...o,memory:MEMORY_SETTINGS_D4C4.r0})),/\+memory-d4c4-r0$/);
 assert.doesNotMatch(checkEventPolicyInternal(createEventPolicyD2a('hardship-linked',o)),/memory/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{...o,memory:{id:'memory-d4c4-r0',unchanged:'skip'}}),/memory setting/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,memory:MEMORY_SETTINGS_D4C4.r0}),/memory setting/);
});

// a controlled case from a natural world: seed 1089, I2-slow, the granary at 100 when the people add to the stores (surplus) in 2128
test('a choice at the cap: no log entry, no lastChanged; the choice is kept; nothing else changes', async () => {
 const H=2130,a=await run(P+'i2-slow',H,1089),b=await run(P+'i2-slow'+R0,H,1089);
 const sa=a.terrain.review.state,sb=b.terrain.review.state;
 const noop=unchanged(sa.memory.log);
 assert.deepEqual(noop.map(e=>[e.year,e.kind,e.action,e.strength]),[[2128,'granary','weakened',100]]);
 assert.deepEqual(unchanged(sb.memory.log),[]);
 // the log without R0 is the log with R0 plus the entry that changed nothing
 assert.deepEqual(sa.memory.log.filter(e=>!noop.includes(e)),sb.memory.log);
 // the same strengths; lastChanged differs only for the granary (and stays different until its next real change)
 assert.equal(sa.memory.legacies.granary.strength,100);assert.equal(sb.memory.legacies.granary.strength,100);
 assert.equal(sa.memory.legacies.granary.lastChanged,2128);assert.ok(sb.memory.legacies.granary.lastChanged<2128);
 const strip=l=>Object.fromEntries(Object.entries(l).map(([k,v])=>[k,{...v,lastChanged:k==='granary'?0:v.lastChanged}]));
 assert.deepEqual(strip(sa.memory.legacies),strip(sb.memory.legacies));
 // the choice itself: the decision and its chronicle record are kept
 const d=sb.decisions.find(x=>x.year===2128);assert.ok(d&&d.templateId==='surplus'&&d.actionId==='add-stores');
 assert.deepEqual(sa.decisions,sb.decisions);
 assert.ok(sb.history.some(r=>r.year===2128&&r.tag==='選択'));
 // everything else: the same state (history, rng, economy, buildings, episodes, observation, ...)
 const rest=s=>JSON.stringify({...s,memory:null});assert.equal(rest(sa),rest(sb));
 assert.deepEqual(a.architecture,b.architecture);
 // the past view shows the same institutions every year
 for(let y=1;y<=H;y++)assert.equal(legaciesAt(sa.memory.log,y),legaciesAt(sb.memory.log,y),String(y));
});

test('R0 saves restore, are deterministic, and a save relabelled with or without R0 is rejected', async () => {
 const w=await run(P+'i2-slow'+R0,2130,1089),save=await prepareReviewSave(w);
 const back=await restoreReviewSave(save);
 assert.equal(JSON.stringify(back.terrain.review.state),JSON.stringify(w.terrain.review.state));
 await assert.rejects(restoreReviewSave({...save,policy:P+'i2-slow'}),/differs|does not reach/);
 const plain=await prepareReviewSave(await run(P+'i2-slow',2130,1089));
 await assert.rejects(restoreReviewSave({...plain,policy:P+'i2-slow'+R0}),/differs|does not reach/);
 // a world without any entry at the cap is the same with and without R0 (only the policy differs)
 const x=await run(P+'i3',600,5),y=await run(P+'i3'+R0,600,5);
 assert.equal(JSON.stringify(x.terrain.review.state),JSON.stringify(y.terrain.review.state));
});
