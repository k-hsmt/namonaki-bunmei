/**
 * The river bridge of the current world (civilization-rule-v2): one immutable bridge, past access by its condition, its
 * ledger checks, the record-boundary batch and the HOLD reuse of the proposal.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.4): moved from the standalone generated world (seed 6) to a v2 world
 * (seed 11: built 75, damaged 1653, repaired 1661). No v2 world of seeds 1–42 abandons its bridge within 3000 years, so the
 * closing on abandonment is checked with a synthetic ruin appended to a copy of the ledger. The comparison with the land-less
 * engine was dropped (the civilization values are fixed by references A/B/C). The HOLD reuse keeps its year-0 review (part of
 * the current world's creation chain).
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {generateWorldPrototype} from '../dist/terrain/world-prototype.js';
import {captureTerrainRecord} from '../dist/terrain/capture-terrain-record.js';
import {captureRiverReaches} from '../dist/terrain/river-reaches-review.js';
import {createGeneratedBridgeReview} from '../dist/story/generated-bridge-review.js';
import {validateGeneratedBridgeLedger,withGeneratedBridgeAccess,proposeGeneratedBridge,generatedBridgeProposalMetrics} from '../dist/story/generated-bridge-history-review.js';
import {groundContextWindows,groundDistances,generatedGroundGraphMetrics} from '../dist/terrain/ground-access-review.js';
import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {roundTrip} from './helpers/world-save-v11.mjs';
const initial=await createCivilizationV2World(11),original=JSON.stringify(initial),completed=await advanceCivilizationV2World(initial,1700,'automatic');
const r0=completed.terrain.review,t=r0.terrain;
const copy=r=>({...structuredClone({...r,terrain:null}),terrain:r.terrain});
test('natural construction commits one immutable bridge',()=>{
 assert.equal(JSON.stringify(initial),original);const r=r0,b=r.bridgeReview.bridges[0];
 assert.equal(r.bridgeReview.bridges.length,1);assert.equal(b.builtYear,75);assert.equal(b.geometry.bridgeId,'river-bank-7');
 const changes=r.state.observation.sites[0].buildingChanges.filter(c=>c.building.kind==='bridge');
 assert.deepEqual(changes.map(c=>[c.year,c.building.condition]),[[75,'intact'],[1653,'damaged'],[1661,'intact']]);
 assert.equal(new Set(changes.map(c=>JSON.stringify([c.building.x,c.building.y,c.building.builtYear]))).size,1);
 assert.ok(r.state.history.some(e=>e.id===b.sourceRecordId&&e.year===b.builtYear));validateGeneratedBridgeLedger(r);
});
test('past access opens on construction, closes on damage, reopens on repair and closes on abandonment',()=>{
 const plan=r0.plans['river-bank'],raster=decodeRecordPhysics(t.sites['river-bank'].physics);
 // Empty ordinary occupancy isolates the crossing from later unrelated buildings.
 const context=(r,year,confirmedYear=1700)=>withGeneratedBridgeAccess(r,{terrain:t,site:'river-bank',year,confirmedYear,historyStatus:'known',primaryRoot:plan.primaryRoot,occupancy:[],reservations:[]});
 const b=r0.bridgeReview.bridges[0],before=groundDistances(groundContextWindows(raster,context(r0,74)),plan.primaryRoot),g=b.geometry;
 const far=before[g.bankA[1]*320+g.bankA[0]]<0?g.bankA:g.bankB;
 const check=(r,year,open,confirmedYear)=>{const ctx=context(r,year,confirmedYear);assert.equal(ctx.crossings.length,open?1:0,year);assert.equal(groundDistances(groundContextWindows(raster,ctx),plan.primaryRoot)[far[1]*320+far[0]]>=0,open,year);};
 for(const [year,open] of [[74,false],[75,true],[1652,true],[1653,false],[1660,false],[1661,true],[1700,true]])check(r0,year,open);
 // synthetic: the bridge left to ruin in 1690 (a copy of the ledger; no v2 world of seeds 1–42 abandons its bridge)
 const ruined=copy(r0),site=ruined.state.observation.sites[0],last=site.buildingChanges.filter(c=>c.building.kind==='bridge').at(-1);
 site.buildingChanges.push({year:1690,building:{...structuredClone(last.building),condition:'ruined'}});site.view.buildings=site.view.buildings.map(x=>x.kind==='bridge'?{...x,condition:'ruined'}:x);
 check(ruined,1689,true);check(ruined,1690,false);check(ruined,1700,false);
 assert.equal(withGeneratedBridgeAccess(r0,{...context(r0,1700),site:'hill-side',occupancy:[],crossings:[]}).occupancy.length,0);
});
test('a v11 save and split advancement preserve bridge state and past observations',async()=>{
 const earlier=await advanceCivilizationV2World(initial,1000,'automatic'),past=siteAt(earlier.terrain.review.state.observation.sites,0,800);
 const later=await advanceCivilizationV2World((await roundTrip(earlier)).restored,700,'automatic');
 assert.deepEqual(later.terrain.review.bridgeReview,r0.bridgeReview);assert.deepEqual(later.terrain.review.state,r0.state);assert.deepEqual(siteAt(later.terrain.review.state.observation.sites,0,800),past);
 assert.deepEqual(await advanceCivilizationV2World(completed,0,'automatic'),completed);
});
test('saved hydrology, geometry, immutable anchors, missing sources and condition tampering fail closed',()=>{
 for(const mutate of [r=>delete r.bridgeReview,r=>delete r.bridgeReview.hydrology,r=>r.bridgeReview.bridges=[],
  r=>r.bridgeReview.bridges.push(structuredClone(r.bridgeReview.bridges[0])),r=>r.bridgeReview.bridges[0].geometry.deck.width+=2,
  r=>r.bridgeReview.bridges[0].sourceRecordId='missing',r=>r.bridgeReview.bridges[0].builtYear++,
  r=>r.state.observation.sites[0].buildingChanges.find(c=>c.building.kind==='bridge').building.x++,
  r=>r.state.observation.sites[0].buildingChanges.find(c=>c.building.kind==='bridge'&&c.building.condition==='damaged').building.condition='intact',
  r=>r.state.observation.sites[0].view.buildings.find(b=>b.kind==='bridge').x++]){
  const bad=copy(r0);bad.bridgeReview.hydrology=r0.bridgeReview.hydrology;mutate(bad);assert.throws(()=>validateGeneratedBridgeLedger(bad),String(mutate));
 }
 validateGeneratedBridgeLedger({...copy(r0),bridgeReview:{...copy(r0).bridgeReview,hydrology:r0.bridgeReview.hydrology}});
});
test('a record-boundary batch matches single-year UI advancement and preserves pending choices',async()=>{
 const original=JSON.stringify(completed),length=r0.state.history.length;let repeated=completed;
 for(let i=0;i<36&&!repeated.terrain.review.state.pending;i++){
  repeated=await advanceCivilizationV2World(repeated,1,'stop');if(repeated.terrain.review.state.history.length>length)break;
 }
 const batch=await advanceCivilizationV2World(completed,36,'stop',{stopAtNewRecord:true});assert.deepEqual(batch,repeated);assert.equal(JSON.stringify(completed),original);
 await assert.rejects(advanceCivilizationV2World(completed,1,'stop',{stopAtNewRecord:'yes'}));
 const pending=await advanceCivilizationV2World(initial,1000,'stop');assert.ok(pending.terrain.review.state.pending);
 assert.deepEqual(await advanceCivilizationV2World(pending,36,'stop',{stopAtNewRecord:true}),pending);
});
test('unchanged next-year bridge HOLD rebuilds no graph and occupancy changes invalidate reuse',()=>{
 const terrain=captureTerrainRecord(generateWorldPrototype(21).world,'bridge-hold-reuse-test');
 const initial=createGeneratedBridgeReview(terrain,captureRiverReaches(terrain),'field-only'),review=initial.review,plan=review.plans['river-bank'];
 const ctx={terrain,site:'river-bank',year:0,confirmedYear:0,historyStatus:'known',primaryRoot:plan.primaryRoot,
  occupancy:review.placements.filter(p=>p.site==='river-bank').map(p=>({id:p.objectId,plot:p.plot,entrance:p.entrance})),reservations:[]};
 const original=JSON.stringify(initial),first=proposeGeneratedBridge(review,ctx,'river-bank-7');assert.equal(first.reason,'no-safe-bridge');
 const before=generatedGroundGraphMetrics(),reused=generatedBridgeProposalMetrics().bridgeHoldReuses;
 const next={...ctx,year:1,confirmedYear:1};assert.equal(proposeGeneratedBridge(review,next,'river-bank-7').reason,'no-safe-bridge');
 assert.deepEqual(generatedGroundGraphMetrics(),before);assert.equal(generatedBridgeProposalMetrics().bridgeHoldReuses,reused+1);
 const changed={...next,occupancy:[...next.occupancy,{id:'changed',plot:{x:0,y:100,width:2,depth:2},entrance:[0,102]}]};
 assert.equal(proposeGeneratedBridge(review,changed,'river-bank-7').reason,'no-safe-bridge');
 assert.equal(generatedBridgeProposalMetrics().bridgeHoldReuses,reused+1,'changed occupancy must recalculate');
 assert.equal(JSON.stringify(initial),original,'HOLD must preserve state, IDs, RNG and history');
});
