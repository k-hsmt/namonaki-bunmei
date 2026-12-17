import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSceneComposition} from '../dist/scene/composition.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
import {fileText,readText} from './helpers/world-save-v11.mjs';
// D5-2a-2 a2-5 (docs/issue40-d5-2a2-tests.md §7.5): composeScene (the fixed-terrain entry, which checked the fixed river)
// was removed. The synthetic cases call the projection directly with a placeholder ground: the projection only carries
// the ground, whose own check (generated-ground-review) is tested in generated-scene-review.
const ground={};
const composeScene=snapshot=>projectSceneComposition(snapshot,undefined,ground);
const base={
 year:50,population:1200,phase:'fixture',atmosphere:'',sceneEvent:null,eventYear:null,scars:[],
 local:{index:0,population:1200},
 visual:{scale:3,trend:'contracting',roadLevel:3,squareLevel:3,riversideLevel:3,activityLevel:1,densityLevel:3,heightLevel:3}
};
const house={id:'old-home',kind:'house',x:55,y:114,builtYear:3,condition:'intact'};
test('composition respects authoritative buildings even at city scale',()=>{
 const snapshot={...base,objects:[house]};
 const result=composeScene(snapshot);
 assert.deepEqual(result.structures.map(o=>o.id),['old-home']);
 assert.equal(result.riverUse,'natural');
 assert.equal(result.blocks.length,1);
 assert.deepEqual([result.structures[0].x,result.structures[0].builtYear],[55,3]);
});
test('damaged, ruined and recycled footprints remain at their old coordinates',()=>{
 const past=composeScene({...base,objects:[house]});
 const ruined=composeScene({...base,year:80,visual:{...base.visual,scale:1},objects:[{...house,condition:'ruined'}]});
 const repaired=composeScene({...base,year:95,visual:{...base.visual,scale:1},objects:[{...house,condition:'intact'}]});
 assert.deepEqual([past.structures[0].x,ruined.structures[0].x,repaired.structures[0].x],[55,55,55]);
 assert.equal(ruined.blocks[0].treatment,'overgrown');
 assert.equal(repaired.blocks[0].treatment,'path');
 assert.equal(ruined.structures[0].builtYear,3);
});
test('only an actual usable market or workshop enables working river bank',()=>{
 const market={...house,id:'trade',kind:'market',x:256,y:109};
 assert.equal(composeScene({...base,objects:[house,market]}).riverUse,'working');
 assert.equal(composeScene({...base,objects:[house,{...market,condition:'ruined'}]}).riverUse,'natural');
});
// The history case moves from the fixed-terrain world to a v2 world (seed 42, the world of the other v2 scene tests;
// it already has structures at year 400), and the restoration from JSON to the v11 file.
test('confirmed past composition is pure and identical after a millennium and v11 restoration',async()=>{
 const view=(world,year,site)=>observeGeneratedWorldSession(architectureProductionSession(world),year,site).composition;
 const world=await advanceCivilizationV2World(await createCivilizationV2World(42),500,'automatic');
 const before=JSON.stringify(world);
 const original=[0,1,2].map(i=>view(world,400,i));
 assert.ok(original.every(c=>c.structures.length>0));
 assert.equal(JSON.stringify(world),before);
 const later=await advanceCivilizationV2World(world,800,'automatic');
 assert.equal(later.terrain.review.state.year,1300);
 assert.deepEqual([0,1,2].map(i=>view(later,400,i)),original);
 const restored=await readText(await fileText(later));
 assert.deepEqual([0,1,2].map(i=>view(restored,400,i)),original);
});
