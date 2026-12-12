/**
 * Ordinary facilities of the current world (civilization-rule-v2) and the facility HOLD rule of the engine.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.4): the 2,000-year check moved from the standalone facility trial to
 * the v2 world. The comparison with the land-less engine was dropped with that path (the civilization values are fixed by
 * references A/B/C); split progression and pending choices are checked on the v2 world by environment, observations and
 * terrain-session. The HOLD rule keeps its synthetic land input (a rule unit test of `engine.step`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';
import {reviewPhysicalPlot} from '../dist/terrain/ground-access-review.js';
import {createHousingCivilization} from '../dist/story/housing-persistence.js';
import {step,chooseAutomatically,lastObservedYear} from '../dist/story/engine.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
test('ordinary facilities use legal saved plots and source records through 2,000 years',async()=>{
 const v2=await createCivilizationV2World(42),initial=v2.terrain.review,before=JSON.stringify(v2),past=[0,1,2].map(i=>siteAt(initial.state.observation.sites,i,0));
 const result=(await advanceCivilizationV2World(v2,2000,'automatic')).terrain.review,terrain=result.terrain;assert.equal(result.state.year,2000);assert.equal(lastObservedYear(result.state),2000);
 assert.equal(JSON.stringify(v2),before);assert.ok(result.placements.length>initial.placements.length);
 const ids=new Set();
 for(const p of result.placements){
  assert.ok(!ids.has(p.objectId));ids.add(p.objectId);
  assert.equal(reviewPhysicalPlot(decodeRecordPhysics(terrain.sites[p.site].physics),p.kind,p.plot).status,'clear',p.objectId);
  assert.ok(result.state.history.some(r=>r.id===p.sourceRecordId&&r.year===p.builtYear));
  for(const q of result.placements)if(q!==p&&q.site===p.site)assert.ok(!(p.plot.x<q.plot.x+q.plot.width&&p.plot.x+p.plot.width>q.plot.x&&p.plot.y<q.plot.y+q.plot.depth&&p.plot.y+p.plot.depth>q.plot.y));
 }
 for(let i=0;i<3;i++)assert.deepEqual(siteAt(result.state.observation.sites,i,0),past[i]);
});
test('a land HOLD keeps the logical head slot and retries without consuming lastWork',()=>{
 const state=createHousingCivilization(42),attempts=[];
 const land={mode:'generated-review-only',placeFacility(s,i,candidate){
  if(i===0)attempts.push({year:s.year,id:candidate.id,lastWork:s.observation.sites[i].lastWork});
  assert.ok(Object.isFrozen(candidate));return {status:'hold'};
 },afterFacilities(){}};
 for(let i=0;i<20;i++){step(state,land);if(state.pending)chooseAutomatically(state,land);}
 assert.ok(attempts.length>=2);assert.ok(attempts.every(a=>a.id==='river-bank-1'));
 assert.ok(attempts.some((a,i)=>i>0&&a.year===attempts[i-1].year+1&&a.lastWork===attempts[i-1].lastWork));
 assert.ok(!state.history.some(r=>r.kind==='building-built'));
});
