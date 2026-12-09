import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainDigest} from './helpers/save-unavailable.mjs';
import {prepareWorldSaveV11,readWorldSaveV11,fileText,readText} from './helpers/world-save-v11.mjs';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {createNewWorld,createNewIrrigatedWorld,createNewEconomicWorld} from '../dist/story/new-world.js';
import {introduceEconomicProduction,advanceEconomicProductionWorld} from '../dist/irrigation/economic-production-progression-v1.js';
import {introduceTerrainProduction,advanceTerrainProductionWorld,chooseTerrainProductionWorld,slowTerrainProductionClimate,improveTerrainProductionEnvironment} from '../dist/terrain/terrain-production-progression-v1.js';
import {advanceGeneratedBridgeReview} from '../dist/story/generated-bridge-review.js';
import {coupleVegetation,createEnvironment} from '../dist/environment/progression-v1.js';
import {introduceProductionIrrigation} from '../dist/irrigation/production-progression-v1.js';
import {prepareTerrainProductionSave} from '../dist/terrain/terrain-production-storage-v1.js';
import {validateTerrainProductionSave,restoreTerrainProductionSave} from '../dist/terrain/terrain-production-history-v1.js';
import {createTerrainTrial,advanceTerrainTrial} from '../dist/terrain/terrain-trial-progression-v1.js';
import {prepareTerrainTrialSave} from '../dist/terrain/terrain-trial-storage-v1.js';
import {validateTerrainTrialSave} from '../dist/terrain/terrain-trial-history-v1.js';
import {observeTerrainProductionScene} from '../dist/scene/terrain-production-scene-v1.js';
import {observeEconomicProductionScene} from '../dist/scene/economic-production-scene-v1.js';
import {observeTerrainTrialScene} from '../dist/scene/terrain-trial-scene-v1.js';
const source=(await createNewEconomicWorld(42)).review;
const cold=async w=>restoreTerrainProductionSave(await validateTerrainProductionSave(JSON.parse(JSON.stringify(await prepareTerrainProductionSave(w)))));
const changes=w=>w.terrainHistory.events.map(({ruleId,parentRevision,revisionId,...e})=>e);
// Issue #40 D5-1b: a terrain production world runs civilization-rule-v2; a world whose years were confirmed under the former
// rule (an economic world introduced after year 0) cannot continue under it.
const FORMER=/confirmed under the former civilization rule/;

test('owned v7 introduces production terrain with distinct rules, native packets and unchanged accepted geometry',async()=>{
 const origin=await introduceTerrainProduction(source),world=await advanceTerrainProductionWorld(origin,700,'automatic'),trial=await advanceTerrainTrial(await createTerrainTrial(source),700,'automatic');
 assert.equal(await introduceTerrainProduction(origin),origin);assert.equal(origin.terrainDevelopment.introducedYear,0);assert.equal(origin.terrainHistory.events.length,0);
 assert.equal(world.terrainDevelopment.economicRule.additionalWorkBp,0);assert.equal(world.terrainDevelopment.runtimeRules.geometry,'terrain-cut-v1');assert.equal(world.terrainHistory.events.length,2);assert.ok(world.terrainHistory.events.every(e=>e.ruleId==='terrain-cut-v1'));
 // D5-1b: the terrain trial is a former-rule land mode, so its history is no longer the production history (the equality
 // of their terrain changes and economic coupling was checked here before civilization-rule-v2).
 for(const v of [trial,structuredClone(world),{...trial,format:world.format,status:'production'}])await assert.rejects(()=>prepareTerrainProductionSave(v),/owned|validated/);
 assert.throws(()=>observeTerrainTrialScene(world,700));assert.throws(()=>observeTerrainProductionScene(trial,700));
});

// D5-1b: split from the test above; the save half waits for v11.
// D5-3a (§21): the terrain production world is saved inside the v11 packet of its architecture world (no v8 packet).
// The packet carries the production terrain contract, restores cold from its text, continues the same history after a
// save in the middle, and only an owned world is saved.
test('owned production terrain is saved in v11 with its native contract and restores cold',async()=>{
 const origin=(await createNewArchitectureWorld(42)).architecture,world=await advanceArchitectureWorld(origin,700,'automatic'),trial=await advanceTerrainTrial(await createTerrainTrial(source),700,'automatic');
 const packet=await prepareWorldSaveV11(world),w=packet.world;
 assert.equal(packet.version,11);assert.equal(w.rendererId,'generated-scene-v7');assert.equal(w.landHistory.terrainPolicyBoundary,'terrain-development-v1');assert.equal(w.terrainHistory.format,'terrain-history-v1');assert.equal(w.terrainDevelopment.originPrefix.format,'terrain-production-origin-prefix-v1');assert.equal(Object.hasOwn(w,'terrainChanges'),false);
 assert.ok(w.terrainHistory.events.length>0);
 const cold11=async x=>readText(await fileText(x));
 assert.deepEqual(await prepareWorldSaveV11(await cold11(world)),packet);
 assert.deepEqual(await prepareWorldSaveV11(await advanceArchitectureWorld(await cold11(await advanceArchitectureWorld(origin,600,'automatic')),100,'automatic')),packet,'a save in the middle continues the same history');
 for(const v of [structuredClone(world),{...world,terrain:trial}])await assert.rejects(()=>prepareWorldSaveV11(v),/owned|validated|known|Unknown|architecture/i);
 await assert.rejects(()=>validateTerrainTrialSave(JSON.parse(JSON.stringify(packet))));await assert.rejects(async()=>readWorldSaveV11(JSON.parse(JSON.stringify(await prepareTerrainTrialSave(trial)))));
});

test('approved terrain switches at Y+1 exactly once, and introduction preserves the entire earlier v7 projection',async()=>{
 // D5-1b: continuing from the year-100 world in memory (the cold restore waits for v11)
 const origin=await introduceTerrainProduction(source),at100=await advanceTerrainProductionWorld(origin,100,'automatic'),a=await advanceTerrainProductionWorld(at100,1,'automatic'),b=await advanceTerrainProductionWorld(origin,101,'automatic');
 assert.equal(terrainDigest(a),terrainDigest(b));assert.equal(observeTerrainProductionScene(at100,100,1).ground.terrain.changes.length,0);assert.equal(observeTerrainProductionScene(a,101,1).ground.terrain.changes.length,1);
 const previous=advanceEconomicProductionWorld(source,575,'automatic'),later=await introduceTerrainProduction(previous);
 for(const year of [0,100,300,574,575])for(let site=0;site<3;site++){
  const before=observeEconomicProductionScene(previous,year,site),after=observeTerrainProductionScene(later,year,site);
  assert.deepEqual(after.snapshot,before.snapshot);assert.deepEqual(after.ground.terrain.sites[after.ground.site].physics,before.ground.terrain.sites[before.ground.site].physics);assert.deepEqual(after.ground.vegetation,before.ground.vegetation);
 }
 await assert.rejects(()=>advanceTerrainProductionWorld(later,1,'automatic'),FORMER);// D5-1b: its 575 years were the former rule
 const held=advanceEconomicProductionWorld(source,1000,'stop');await assert.rejects(()=>introduceTerrainProduction(held));
 const pending=await advanceTerrainProductionWorld(origin,1000,'stop');assert.ok(pending.review.state.pending);assert.equal(await advanceTerrainProductionWorld(pending,0),pending);assert.equal((await chooseTerrainProductionWorld(pending,'random')).economicCoupling.phases.at(-1).draws,0);// D5-1b: the people's choice was drawn when presented (D2b), so resolving it draws nothing
 await assert.rejects(()=>chooseTerrainProductionWorld(pending,0,'stale'));
});

test('later economic and terrain origins retain different prefixes and checkpoint offsets',async()=>{
 const b=advanceGeneratedBridgeReview(createNewIrrigatedWorld(42).review,575,'automatic'),e=await introduceEconomicProduction(b),at625=advanceEconomicProductionWorld(e,50,'automatic'),root=await introduceTerrainProduction(at625);
 assert.equal(root.economicCoupling.introducedYear,575);assert.equal(root.terrainDevelopment.introducedYear,625);
 // D5-1b: the 625 years before were the former rule, so the world cannot continue (the checkpoint offsets of later years
 // and their save were checked here before civilization-rule-v2)
 await assert.rejects(()=>advanceTerrainProductionWorld(root,75,'automatic'),FORMER);
});

test('future climate upgrades preserve old appearance and cannot change the terrain adoption past',async()=>{
 const initial=createNewWorld(42,'terrain-placement-v3',true,false).review,v=coupleVegetation(initial.vegetation),base=introduceProductionIrrigation({...initial,vegetation:v,environment:createEnvironment(v,initial.review),environmentAppearance:'landscape-v2'}),e=await introduceEconomicProduction(base),at625=advanceEconomicProductionWorld(e,625,'automatic'),root=await introduceTerrainProduction(at625),slower=slowTerrainProductionClimate(root);
 assert.equal(root.environmentAppearance,'landscape-v2');assert.equal(slower.environment.climateStart,700);assert.equal(improveTerrainProductionEnvironment(root).environmentAppearance,'landscape-v3');assert.deepEqual(improveTerrainProductionEnvironment(root).economicCoupling,root.economicCoupling);
 // D5-1b: the 625 years before were the former rule, so the world cannot continue. The advanced world's save round-trip
 // and the climateStart tamper check were tested here before civilization-rule-v2; v11 (D5-3a) needs its own tamper check.
 await assert.rejects(()=>advanceTerrainProductionWorld(slower,100,'automatic'),FORMER);
});
