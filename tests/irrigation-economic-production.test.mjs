/**
 * The yearly economy of the current world (civilization-rule-v2): the effect of a choice is committed once.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.2): moved from the standalone economic world to the v2 world. The
 * comparison with the C2 trial and the introduction into an older world were dropped.
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
const initial=await createCivilizationV2World(42);
test('pending effects commit once for manual and automatic choices',async()=>{
 const pending=await advanceCivilizationV2World(initial,1000,'stop'),e=pending.terrain.economicCoupling;
 assert.ok(pending.terrain.review.state.pending);assert.equal(e.receipts.length,pending.terrain.review.state.year-1);assert.deepEqual(await advanceCivilizationV2World(pending,0),pending);
 const manual=await chooseCivilizationV2World(pending,0),automatic=await chooseCivilizationV2World(pending,'random');
 // civilization-rule-v2: the people choose by the rule (D2b), so neither choice draws from the civilization RNG
 const pm=manual.terrain.economicCoupling.phases.at(-1),pa=automatic.terrain.economicCoupling.phases.at(-1);
 assert.deepEqual([pm.phase,pm.draws,pm.rngAfter===pm.rngBefore],['manual-choice',0,true]);assert.deepEqual([pa.phase,pa.draws,pa.rngAfter===pa.rngBefore],['automatic-choice',0,true]);assert.equal(manual.terrain.economicCoupling.prepared,null);
 assert.equal(manual.terrain.economicCoupling.receipts.length,e.receipts.length+1);
 await assert.rejects(chooseCivilizationV2World(manual,0));
 const mixed=await advanceCivilizationV2World(manual,100,'automatic');assert.ok(mixed.terrain.economicCoupling.phases.some(p=>p.phase==='manual-choice'));
 assert.deepEqual(await advanceCivilizationV2World(await advanceCivilizationV2World(manual,25,'automatic'),75,'automatic'),mixed);
});
