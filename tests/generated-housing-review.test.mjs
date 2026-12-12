/**
 * Housing of the current world (civilization-rule-v2): the owned append replay (synthetic histories) and the three-district
 * housing of a v2 world.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.4): moved from the standalone housing trial to the v2 world. The pinned
 * state of the trial, its HOLD diagnostics and its comparison with the land-less engine were dropped with the trial; split
 * progression and pending choices are checked on the v2 world elsewhere (environment, observations, terrain-session).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readOwnedGeneratedHousing,generatedHousingReplayMetrics} from '../dist/story/generated-housing-review.js';
import {housingAt} from '../dist/story/housing-history.js';
import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';
import {reviewPhysicalPlot} from '../dist/terrain/ground-access-review.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
import {prepareWorldSaveV11,readText,resealed} from './helpers/world-save-v11.mjs';
const sites=['river-bank','hill-side','coast-inlet'];
test('owned housing append replay matches the full reducer, including ordering, past views and invalid appends',()=>{
 const block=(id,x)=>({blockId:id,siteId:'river-bank',footprint:{x,y:100,width:18,depth:8},builtYear:60,housingCount:2,condition:'sound',use:'occupied',styleId:'low',styleSeed:1});
 const z=block('z',10),a=block('a',40);
 const birth=(after,seq)=>({year:60,seq,kind:'built',blockId:after.blockId,after});
 let history={introducedYear:0,legacyUntracked:false,events:[birth(z,0)]};
 readOwnedGeneratedHousing(history,60);
 const before=generatedHousingReplayMetrics();
 history={...history,events:[...history.events,birth(a,1)]};
 assert.deepEqual(readOwnedGeneratedHousing(history,60),housingAt(history,60));
 const event={year:70,seq:0,kind:'damaged',blockId:'z',after:{...z,condition:'damaged'}};
 const updated={...history,events:[...history.events,event]};
 assert.deepEqual(readOwnedGeneratedHousing(updated,70),housingAt(updated,70));
 assert.deepEqual(readOwnedGeneratedHousing(updated,65),housingAt(updated,65));
 assert.deepEqual(readOwnedGeneratedHousing(updated,80,'river-bank'),housingAt(updated,80,'river-bank'));
 assert.ok(generatedHousingReplayMetrics().changedBlock>=before.changedBlock+2);
 const bads=[
  {...event,year:80,after:{...event.after,footprint:{...z.footprint,x:40}}},
  birth(block('overlap',10),2),
  {...event,year:59},
  {...event,year:80,kind:'expanded',after:{...event.after,housingCount:1}},
 ];
 for(const bad of bads){
  const invalid={...history,events:[...history.events,bad]};
  readOwnedGeneratedHousing(history,60);
  assert.throws(()=>housingAt(invalid,100));
  assert.throws(()=>readOwnedGeneratedHousing(invalid,100));
 }
 // Replacing a prefix event must fall back to validation of the entire history.
 const rewritten={...history,events:[{...history.events[0],after:{...z,footprint:{...z.footprint,x:40}}},...history.events.slice(1),event]};
 assert.throws(()=>readOwnedGeneratedHousing(rewritten,70));
});
test('three-district housing and later ordinary facilities keep disjoint immutable plots and recorded sources',async()=>{
 const initial=await createCivilizationV2World(42),before=JSON.stringify(initial),v2=await advanceCivilizationV2World(initial,2000,'automatic'),session=architectureProductionSession(v2),later=v2.terrain,{state,placements}=later.review,terrain=later.review.terrain;
 assert.equal(JSON.stringify(initial),before);assert.equal(state.year,2000);
 for(const site of sites){
  const blocks=housingAt(state.housing,2000,site).blocks;assert.ok(blocks.length>0,site);
  const plots=[...placements.filter(p=>p.site===site).map(p=>p.plot),...blocks.map(b=>b.footprint)];
  for(let i=0;i<plots.length;i++)for(let j=i+1;j<plots.length;j++){
   const a=plots[i],b=plots[j];assert.ok(!(a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.depth&&a.y+a.depth>b.y));
  }
  // the ground of the year the block was built (the v2 world's terrain changes with its earthworks)
  for(const b of blocks){const g=observeGeneratedWorldSession(session,b.builtYear,sites.indexOf(site)).ground;assert.equal(reviewPhysicalPlot(decodeRecordPhysics(g.terrain.sites[site].physics),'housing',b.footprint).status,'clear',b.blockId);}
 }
 const born=new Map(),seqs=new Set();
 for(const e of state.housing.events){
  const key=e.year+':'+e.seq;assert.ok(!seqs.has(key));seqs.add(key);
  assert.ok(state.history.some(r=>r.id===e.causeRecordId&&r.year===e.year&&r.buildingId===e.blockId));
  if(e.kind==='built'){
   born.set(e.blockId,e.after);assert.ok(!housingAt(state.housing,e.year-1).blocks.some(b=>b.blockId===e.blockId));
  }else{const first=born.get(e.blockId);for(const k of ['footprint','styleId','styleSeed','builtYear','siteId'])assert.deepEqual(e.after[k],first[k]);}
 }
});
test('a save claiming untracked (unknown) housing is refused',async()=>{
 const packet=await prepareWorldSaveV11(await advanceCivilizationV2World(await createCivilizationV2World(42),300,'automatic'));
 await readText(JSON.stringify(await resealed(packet,()=>{})));
 await assert.rejects(readText(JSON.stringify(await resealed(packet,d=>{d.world.state.housing.legacyUntracked=true;}))));
});
