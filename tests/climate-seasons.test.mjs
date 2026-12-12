/**
 * The slow climate (500-year eras) and its phenology, on the current world (civilization-rule-v2).
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): the world checks moved to the v2 world and the v11 save. The opt-in
 * of the slow climate for an older world was dropped (the v2 world always has it).
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {calmClimateTarget} from '../dist/environment/progression-v1.js';
import {climateDeviation} from '../dist/story/climate-deviation.js';
import {climateFoliage} from '../dist/environment/landscape-v3.js';
import {prepareWorldSaveV11,readText,resealed} from './helpers/world-save-v11.mjs';
const initial=await createCivilizationV2World(42);
test('500-year climate eras have one excursion, four near-neutral controls, varied climates and no annual jumps',()=>{
 const kinds=new Set();for(let seed=0;seed<40;seed++)for(let era=0;era<10;era++){
  const targets=Array.from({length:5},(_,i)=>calmClimateTarget(seed,era*500+i*100));
  for(const [i,t]of targets.entries()){if(i!==2)assert.ok(Math.abs(t.humidity)<=4&&Math.abs(t.temperature)<=4);else {assert.ok(Math.abs(t.humidity)>=48||Math.abs(t.temperature)>=32);kinds.add(Math.abs(t.humidity)>=48?t.humidity<0?'dry':'wet':t.temperature<0?'cold':'warm');}}
 }assert.equal(kinds.size,4);assert.throws(()=>calmClimateTarget(42,101));
 // the deviation the world records (climate-productivity-s2 checks the world against it year by year)
 let calm=0,changes=0,previous={humidity:0,temperature:0};
 for(let y=0;y<=1500;y++){const d=climateDeviation(42,y);assert.ok(Math.abs(d.humidity-previous.humidity)<=1&&Math.abs(d.temperature-previous.temperature)<=1);if(y%2)assert.deepEqual(d,previous);if(Math.abs(d.humidity)<20&&Math.abs(d.temperature)<25)calm++;else changes++;previous=d;}
 assert.ok(calm/1501>.70);assert.ok(changes>0);
});
test('the v11 reader rejects a changed climate policy boundary',async()=>{
 const packet=await prepareWorldSaveV11(await advanceCivilizationV2World(initial,120,'automatic'));
 await readText(JSON.stringify(await resealed(packet,()=>{})));
 for(const mutate of [e=>delete e.climateStart,e=>e.climateStart=-100,e=>e.climateStart=1,e=>e.climateStart=300,e=>e.ruleId='environment-coupled-v1'])await assert.rejects(readText(JSON.stringify(await resealed(packet,d=>mutate(d.world.environment)))),String(mutate));
});
test('climate phenology distinguishes dormant cold branches, stressed dry leaves and lush wet foliage',()=>{
 assert.equal(climateFoliage(40,-32),'bare');assert.equal(climateFoliage(0,-16),'sparse');assert.equal(climateFoliage(-40,0),'sparse');assert.equal(climateFoliage(40,0),'lush');assert.equal(climateFoliage(0,0),'full');
});
