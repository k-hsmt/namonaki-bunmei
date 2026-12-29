/**
 * Issue #122 (docs/issue122-production-plan.md): the river-bank townscape in production.
 * The townscape is derived from the confirmed history at each observation; it is never saved. These tests check that
 * it is deterministic, survives a save round trip, never changes a past year when the history goes on, and leaves the
 * other sites as they were.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../dist/architecture/production-v1.js';
import {createCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession,worldStructurePainter,observeWorldScene,worldStreetscapeAt} from '../dist/story/world-view.js';
import {townscapeScene,townscapeSummaryOf,isTownscapeBlockId} from '../dist/townscape/townscape.js';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {roundTrip} from './helpers/world-save-v11.mjs';

const YEARS=[0,100,400,800,1000];
const w1000=await P.advanceArchitectureWorld(await createCivilizationV2World(88),1000,'automatic');
/** Everything the townscape decides for a year: its summary, its plan key and what it puts in the scene. */
function view(world,year){
 const s=architectureProductionSession(world),o=observeGeneratedWorldSession(s,year,0),{observation,painter}=observeWorldScene(s,year,0);
 // the townscape's own part of the layer key (the world painter's part is a cache key of the whole ledger)
 return {summary:townscapeSummaryOf(s,o),plan:painter.layerKey(year).split('\u0000town:')[1],
  blocks:observation.composition.residentialBlocks.map(b=>[b.blockId,b.footprint,b.roofParts.map(p=>p.styleId)]),objects:observation.snapshot.objects.map(x=>x.id)};
}

test('#122: 川辺の街並みは同じ世界・同じ年から常に同じになり、年とともに育つ',()=>{
 for(const y of YEARS)assert.deepEqual(view(w1000,y),view(w1000,y),`year ${y}`);
 const late=view(w1000,1000).summary;
 assert.ok(late.lots>0&&late.tier>=1,'a village of timber houses by year 1000: '+JSON.stringify(late));
 assert.ok(view(w1000,100).summary.lots<late.lots,'the town grows');
 // the town's blocks replace the ledger's houses in the drawn scene; only the bridges stay
 const o=observeWorldScene(architectureProductionSession(w1000),1000,0).observation;
 assert.ok(o.composition.residentialBlocks.length>0&&o.composition.residentialBlocks.every(b=>isTownscapeBlockId(b.blockId)));
 assert.ok(o.snapshot.objects.every(x=>x.kind==='bridge'));
 assert.equal(worldStreetscapeAt(architectureProductionSession(w1000),1000,0),`木造の村・${late.lots}軒${late.ruins?`・空き家・廃墟${late.ruins}軒`:''}`);
});

test('#122: 保存して開き直しても、街並みは同じ',async()=>{
 const {restored}=await roundTrip(w1000);
 for(const y of YEARS)assert.deepEqual(view(restored,y),view(w1000,y),`year ${y}`);
});

test('#122: 歴史を先へ進めても、過去の年の街並みは変わらない',async()=>{
 const later=await P.advanceArchitectureWorld(w1000,1600,'automatic');
 for(const y of YEARS)assert.deepEqual(view(later,y),view(w1000,y),`year ${y}`);
});

test('#122: 丘陵と入り江は街並みを使わず、これまでどおり描く',()=>{
 const s=architectureProductionSession(w1000),painter=worldStructurePainter(s);
 for(const site of [1,2]){const o=observeGeneratedWorldSession(s,1000,site),r=townscapeScene(s,o,painter);
  assert.equal(r.observation,o);assert.equal(r.painter,painter);assert.equal(townscapeSummaryOf(s,o),null);}
});

/** A 2D context that accepts every call (the sprites only paint rectangles, paths and images). */
const anyContext=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>undefined,set:(o,k,v)=>(o[k]=v,true)});
function drawEveryItem(world,year){
 const s=architectureProductionSession(world),{observation,painter}=observeWorldScene(s,year,0),c=anyContext();
 for(const depth of ['far','middle','near'])painter.residentialRoofs(c,observation.composition,depth);
 return observation.composition.residentialBlocks.length;
}
test('#122: どの世界の様式でも、街並みの小物はすべて描ける（高床の世界の成熟した都市を含む）',async()=>{
 const T=await import('../dist/townscape/townscape.js');T.drawFailures.clear();
 for(const y of YEARS)drawEveryItem(w1000,y);
 // seed 1 (createNewArchitectureWorld): stilt houses (S07 needs F5); its mature city's tower once failed to draw and stopped opening the world
 const stilts=await P.advanceArchitectureWorld((await createNewArchitectureWorld(1)).architecture,10000,'automatic');
 const s=architectureProductionSession(stilts);assert.equal(townscapeSummaryOf(s,observeGeneratedWorldSession(s,10000,0)).tier,4,'a mature city by 10000');
 assert.ok(drawEveryItem(stilts,10000)>0);
 assert.deepEqual([...T.drawFailures],[],'no sprite was left out');
});

// The scan is carried only while the choices up to the scanned year agree. In the worlds tried (seeds 88-95, three choices
// each), the scan's answers never depended on a choice, so this test does not by itself catch a missing choice check:
// it checks that carrying never changes the view of either branch.
test('#122: 同じ seed で選択の違う2つの世界でも、探索を持ち越した街並みと世界ごとに一から調べた街並みは一致する',async()=>{
 const T=await import('../dist/townscape/townscape.js');
 const atChoice=await P.advanceArchitectureWorld(await createCivilizationV2World(88),1000,'stop');
 assert.ok(atChoice.terrain.review.state.pending,'the world stops at its first choice');
 const branch=async i=>P.advanceArchitectureWorld(await P.chooseArchitectureWorld(atChoice,i),600,'automatic');
 const a=await branch(0),b=await branch(1);
 const ys=[100,300,600].map(y=>y+atChoice.terrain.review.state.year);
 // carried: a first, then b (b may reuse a's scan only up to the choice)
 T.forgetTownscapeScans();const carried=[...ys.map(y=>view(a,y)),...ys.map(y=>view(b,y))];
 // fresh: each branch scanned on its own
 T.forgetTownscapeScans();const freshA=ys.map(y=>view(a,y));T.forgetTownscapeScans();const freshB=ys.map(y=>view(b,y));
 assert.deepEqual(carried.map(v=>JSON.stringify(v)),[...freshA,...freshB].map(v=>JSON.stringify(v)));
});
