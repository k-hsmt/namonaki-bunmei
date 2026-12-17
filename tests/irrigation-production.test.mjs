/**
 * Irrigation and its ecology in the current world (civilization-rule-v2): a pending choice holds them.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.2): moved from the standalone irrigated world to the v2 world. The
 * comparison with the A3 trial, the v6 save and its reader, and the opt-in of irrigation for an older world were dropped.
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
const initial=await createCivilizationV2World(42);
test('pending choices never advance canals or ecology until the year is confirmed',async()=>{
 const pending=await advanceCivilizationV2World(initial,1000,'stop'),t=pending.terrain,boundary=t.irrigation.confirmedThrough;assert.ok(t.review.state.pending);assert.equal(t.review.state.year,boundary+1);
 const again=await advanceCivilizationV2World(pending,20,'stop');assert.deepEqual(again.terrain.irrigation,t.irrigation);assert.deepEqual(again.terrain.environment,t.environment);
 const chosen=(await chooseCivilizationV2World(pending,'random')).terrain;assert.equal(chosen.irrigation.confirmedThrough,chosen.review.state.year);assert.equal(chosen.irrigation.confirmedThrough,chosen.environment.confirmedThrough);
});
