/**
 * The production session (the architecture world of civilization-rule-v2): v11 round trip, asynchronous transitions that stop
 * at choices, approved ground exposed from the following year, and only the production world written to the v11 slot.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.3): moved from the standalone economic (v7) and terrain (v8) sessions to
 * the production session. The opt-in of terrain development and the v7/v8 writers were dropped.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD_SAVE_V11_KEY,prepareCheckedWorldSave,writeCheckedWorldSave} from '../dist/story/production-storage.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,advanceWorldSessionAsync,chooseWorldSessionAsync,worldTerrainDevelopmentAtYear} from '../dist/story/world-session.js';
import {saveSession,openSession} from './helpers/world-save-v11.mjs';
import {encodeWorldSaveV11} from '../dist/story/world-save-envelope.js';

const world=await createCivilizationV2World(42),initial=architectureProductionSession(world);
test('the production session is native restorable through v11',async()=>{
 const packet=await saveSession(initial);assert.equal(packet.version,11);
 assert.deepEqual(await saveSession(await openSession((await encodeWorldSaveV11(packet)).json)),packet);
 await assert.rejects(()=>saveSession({...initial,architecture:structuredClone(initial.architecture)}));
});
test('asynchronous session transitions stop at choices and only expose approved ground from the following year',async()=>{
 assert.equal(await advanceWorldSessionAsync(initial,0),initial);
 for(const n of [-1,NaN,1.5,10001])await assert.rejects(()=>advanceWorldSessionAsync(initial,n));
 const at100=architectureProductionSession(await advanceCivilizationV2World(world,100,'automatic')),at101=architectureProductionSession(await advanceCivilizationV2World(at100.architecture,1,'automatic'));
 assert.deepEqual(worldTerrainDevelopmentAtYear(at100,100),{introducedYear:0,activeCount:0,pendingCount:1,uses:[]});
 assert.equal(worldTerrainDevelopmentAtYear(at101,100).activeCount,0);assert.equal(worldTerrainDevelopmentAtYear(at101,101).activeCount,1);
 assert.throws(()=>worldTerrainDevelopmentAtYear(at101,102),/Unconfirmed/);
 const pending=architectureProductionSession(await advanceCivilizationV2World(world,1000,'stop'));
 assert.ok(pending.state.pending&&pending.state.pending.options.length>0);const chosen=await chooseWorldSessionAsync(pending,0);assert.ok(!chosen.state.pending);
 assert.deepEqual((await advanceWorldSessionAsync(chosen)).review.terrainHistory.events.slice(0,pending.review.terrainHistory.events.length),pending.review.terrainHistory.events);
});
test('only the production world is written to the browser, to the v11 slot',async()=>{
 await assert.rejects(()=>prepareCheckedWorldSave(world.terrain));
 const checked=await prepareCheckedWorldSave(world),written=new Map();
 assert.equal(writeCheckedWorldSave({setItem:(k,v)=>written.set(k,v)},checked),'saved');assert.deepEqual([...written.keys()],[WORLD_SAVE_V11_KEY]);
});
