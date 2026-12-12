/**
 * The production terrain of the current world (civilization-rule-v2): its rules, its v11 contract and the switch of approved
 * terrain at the following year.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.3): moved from the standalone terrain world (introduced into a v7 world)
 * to the v2 world. The comparisons with the terrain trial, later economic/terrain origins and the climate opt-ins were
 * dropped (the v2 world's terrain is introduced at year 0 inside its creation).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainDigest} from './helpers/save-unavailable.mjs';
import {prepareWorldSaveV11,fileText,readText} from './helpers/world-save-v11.mjs';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
const scene=(w,year,site)=>observeGeneratedWorldSession(architectureProductionSession(w),year,site);
const initial=await createCivilizationV2World(42);

test('the production terrain has its own rules and records only terrain-cut-v1 changes',async()=>{
 const origin=initial.terrain,world=(await advanceCivilizationV2World(initial,700,'automatic')).terrain;
 assert.equal(origin.terrainDevelopment.introducedYear,0);assert.equal(origin.terrainHistory.events.length,0);
 assert.equal(world.terrainDevelopment.economicRule.additionalWorkBp,0);assert.equal(world.terrainDevelopment.runtimeRules.geometry,'terrain-cut-v1');assert.equal(world.terrainHistory.events.length,2);assert.ok(world.terrainHistory.events.every(e=>e.ruleId==='terrain-cut-v1'));
});

test('owned production terrain is saved in v11 with its native contract and restores cold',async()=>{
 const origin=await createCivilizationV2World(42),world=await advanceCivilizationV2World(origin,700,'automatic');
 const packet=await prepareWorldSaveV11(world),w=packet.world;
 assert.equal(packet.version,11);assert.equal(w.rendererId,'generated-scene-v7');assert.equal(w.landHistory.terrainPolicyBoundary,'terrain-development-v1');assert.equal(w.terrainHistory.format,'terrain-history-v1');assert.equal(w.terrainDevelopment.originPrefix.format,'terrain-production-origin-prefix-v1');assert.equal(Object.hasOwn(w,'terrainChanges'),false);
 assert.ok(w.terrainHistory.events.length>0);
 const cold11=async x=>readText(await fileText(x));
 assert.deepEqual(await prepareWorldSaveV11(await cold11(world)),packet);
 assert.deepEqual(await prepareWorldSaveV11(await advanceCivilizationV2World(await cold11(await advanceCivilizationV2World(origin,600,'automatic')),100,'automatic')),packet,'a save in the middle continues the same history');
 for(const v of [structuredClone(world),{...world,terrain:structuredClone(world.terrain)}])await assert.rejects(()=>prepareWorldSaveV11(v),/owned|validated|known|Unknown|architecture/i);
});

test('approved terrain switches at Y+1 exactly once; a pending choice holds the world',async()=>{
 const at100=await advanceCivilizationV2World(initial,100,'automatic'),a=await advanceCivilizationV2World(at100,1,'automatic'),b=await advanceCivilizationV2World(initial,101,'automatic');
 assert.equal(terrainDigest(a.terrain),terrainDigest(b.terrain));assert.equal(scene(at100,100,1).ground.terrain.changes.length,0);assert.equal(scene(a,101,1).ground.terrain.changes.length,1);
 const pending=await advanceCivilizationV2World(initial,1000,'stop');assert.ok(pending.terrain.review.state.pending);assert.deepEqual(await advanceCivilizationV2World(pending,0),pending);
 assert.equal((await chooseCivilizationV2World(pending,'random')).terrain.economicCoupling.phases.at(-1).draws,0);// the people's choice was drawn when presented (D2b)
});
