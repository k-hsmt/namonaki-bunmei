/**
 * The production session's choice: the people's own choice completes only the pending year and leaves the input unchanged;
 * the UI advance stops at the next record.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.3): moved from the generated v5 session (compared with the land-less
 * engine) to the production session. The v5 round trip and the fixed-terrain session were dropped with those formats.
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,advanceWorldSessionAsync,chooseWorldSessionAsync} from '../dist/story/world-session.js';
import {lastObservedYear} from '../dist/story/engine.js';
const world=await createCivilizationV2World(42);
test('the people\'s choice completes only the pending year and leaves the input unchanged',async()=>{
 const pending=architectureProductionSession(await advanceCivilizationV2World(world,1000,'stop')),original=JSON.stringify(pending.architecture),year=pending.state.year;assert.ok(pending.state.pending);
 const result=await chooseWorldSessionAsync(pending,'random');
 assert.equal(result.state.pending,null);assert.equal(result.state.year,year);assert.equal(lastObservedYear(result.state),year);assert.equal(JSON.stringify(pending.architecture),original);
 assert.deepEqual(result.state,(await chooseCivilizationV2World(pending.architecture,'random')).terrain.review.state);
});
test('the UI advance stops at the next record and never past a pending choice',async()=>{
 const session=architectureProductionSession(world),next=await advanceWorldSessionAsync(session,36),s=next.state;
 assert.ok(s.year>0&&s.year<=36);assert.ok(s.pending||s.history.some(r=>r.year===s.year),'it stops at a choice or at the year of a new record');
 if(s.pending)assert.equal(await advanceWorldSessionAsync(next,36).then(n=>n.state.year),s.year);
});
