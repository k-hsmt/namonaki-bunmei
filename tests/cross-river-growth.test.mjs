/**
 * Growth across the river once a walkable bridge stands (organic-v3), on the current world (civilization-rule-v2).
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): moved to the v2 world. The pinned state of the older placement
 * policy and the opt-in upgrade of an older world were dropped (the policy is fixed).
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';import {housingAt} from '../dist/story/housing-history.js';
import {generatedPublicSpaceExtension} from '../dist/story/generated-public-space-review.js';import {withGeneratedBridgeAccess} from '../dist/story/generated-bridge-history-review.js';import {findPlacementReview} from '../dist/terrain/placement-search-review.js';import {reviewNeighborEntrances} from '../dist/terrain/facility-plan-review.js';
const old=(await advanceCivilizationV2World(await createCivilizationV2World(42),1000,'automatic')).terrain;
const blocks=(r,year)=>housingAt(r.review.state.housing,year,'river-bank').blocks;
test('seed 42 natural growth reaches the empty opposite bank after a walkable bridge',()=>{
 const bridge=old.review.bridgeReview.bridges[0];assert.ok(bridge);assert.equal(old.review.growthPattern,'organic-v3');
 const far=blocks(old,1000).filter(b=>b.footprint.x>=bridge.geometry.deck.x+bridge.geometry.deck.width);
 assert.ok(far.length>0);assert.ok(far.every(b=>b.builtYear>bridge.builtYear));
 assert.equal(blocks(old,bridge.builtYear).filter(b=>b.footprint.x>=bridge.geometry.deck.x+bridge.geometry.deck.width).length,0,'nothing stands on the far bank before the bridge');
});
test('opposite-bank search agrees with exhaustive scoring and stops when a deck is broken or obstructed',async()=>{
 // year 100: the bridge stands (66) and the far bank is still empty (the first house there is built in 120)
 const r=(await advanceCivilizationV2World(await createCivilizationV2World(42),100,'automatic')).terrain.review,s=r.state,site='river-bank',p=r.plans[site],actual=[...r.placements.filter(p=>p.site===site).map(p=>({id:p.objectId,kind:p.kind,plot:p.plot,entrance:p.entrance})),...generatedPublicSpaceExtension.additionalOccupancy(r,s,site)];
 const ctx=withGeneratedBridgeAccess(r,{terrain:r.terrain,site,year:100,confirmedYear:100,historyStatus:'known',primaryRoot:p.primaryRoot,occupancy:actual,reservations:[{id:'west',plot:{x:0,y:96,width:200,depth:84}},{id:'east',plot:{x:260,y:96,width:60,depth:84}},{id:'south',plot:{x:200,y:134,width:60,depth:46}}]});
 const req={objectId:'new-bank-house-9',purpose:'housing',width:18,depth:8,nucleus:p.nucleus,neighborEntrances:reviewNeighborEntrances('housing',actual),growthPattern:'organic-v3'};
 const fast=findPlacementReview(ctx,req),slow=findPlacementReview(ctx,req,'exhaustive');assert.equal(fast.status,'review-only');for(const k of ['plot','entrance','score','access'])assert.deepEqual(fast[k],slow[k],k);
 assert.equal(findPlacementReview({...ctx,crossings:[]},req).status,'hold');
 const deck=ctx.crossings[0].deck,cut={x:deck.x+Math.floor(deck.width/2),y:deck.y,width:2,depth:4};
 assert.equal(findPlacementReview({...ctx,occupancy:[...ctx.occupancy,{id:'blocked',plot:cut,entrance:[cut.x,cut.y+4]}]},req).status,'hold');
 assert.deepEqual(findPlacementReview(ctx,req).plot,fast.plot,'a previously broken or obstructed crossing must not poison an intact search');
});
