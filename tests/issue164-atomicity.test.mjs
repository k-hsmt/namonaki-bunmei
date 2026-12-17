// Issue #164 (D5-3b-2, docs/issue40-d5-design.md §41.5): an advance that fails keeps the last confirmed world whole.
// The architecture layer publishes a new root only after every birth of the advance is derived (production-v1 next());
// a failure anywhere in the advance throws and the caller keeps the old root. A real architecture HOLD cannot be produced
// in a v2 world without changing the rules or the code (the worlds are deeply frozen and no rule reaches it), so the
// failure is injected through the rule's read-only taps: once inside v8 while the year is being produced (draw), and once
// after the architecture ledger of the advance was derived (economy, called after next()). The HOLD path itself is
// tested on the production helpers in tests/issue164-stage6.test.mjs.
import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';

const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const snapshot=w=>({year:w.terrain.review.state.year,pending:!!w.terrain.review.state.pending,state:sha(w.terrain.review.state),
 history:sha(w.terrain.review.state.history),placements:sha(w.terrain.review.placements),architecture:sha(w.architecture)});

test('a failure while v8 produces the year, or after the births are derived, keeps the last confirmed world',async()=>{
 const w=await advanceCivilizationV2World(await createCivilizationV2World(3),300,'automatic');
 const before=snapshot(w);
 let draws=0;
 await assert.rejects(advanceCivilizationV2World(w,40,'automatic',{},{draw:()=>{if(++draws===5)throw Error('injected inside v8');}}),/injected inside v8/);
 assert.ok(draws>=5);
 assert.deepEqual(snapshot(w),before,'nothing of the failed advance reached the world (v8 failure)');
 let captures=0;
 await assert.rejects(advanceCivilizationV2World(w,40,'automatic',{},{economy:()=>{if(++captures===1)throw Error('injected after the births');}}),/injected after the births/);
 assert.deepEqual(snapshot(w),before,'nothing of the failed advance reached the world (after the architecture step)');
 // the kept world advances exactly as a world that never saw the failures
 const again=await advanceCivilizationV2World(w,40,'automatic');
 const fresh=await advanceCivilizationV2World(await advanceCivilizationV2World(await createCivilizationV2World(3),300,'automatic'),40,'automatic');
 assert.deepEqual(snapshot(again),snapshot(fresh));
});
