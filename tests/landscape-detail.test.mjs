/**
 * The detailed landscape (landscape-v3) of the current world: rooted tufts, shrubs and trees.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): moved to the v2 world. The opt-in of the detailed landscape for an
 * older world was dropped (the v2 world always has it).
 */
import test from 'node:test';import assert from 'node:assert/strict';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeGeneratedWorldSession} from '../dist/story/world-view.js';
import {projectVegetation} from '../dist/vegetation/presentation-v1.js';import {decodeRecordPhysics} from '../dist/terrain/terrain-record-raster-v1.js';
const scene=(w,year,site)=>observeGeneratedWorldSession(architectureProductionSession(w),year,site);
const current=await advanceCivilizationV2World(await createCivilizationV2World(42),1000,'automatic');
test('detailed tufts, shrubs and trees are rooted on clear ground and belong to the recorded growth stage',()=>{
 assert.equal(current.terrain.environmentAppearance,'landscape-v3');
 let trees=0,shrubs=0;const before=JSON.stringify(current);
 for(const year of [0,300,1000])for(let site=0;site<3;site++){const o=scene(current,year,site),v=projectVegetation(o),r=decodeRecordPhysics(o.ground.terrain.sites[o.ground.site].physics),stages=new Map(o.ground.vegetation.map(p=>[p.index,p.stage])),live=new Set(o.snapshot.objects.filter(b=>b.kind!=='field'||b.condition!=='ruined').map(b=>b.id)),occupied=[...o.ground.facilities.filter(f=>live.has(f.id)).map(f=>f.plot),...o.composition.residentialBlocks.map(b=>b.footprint),...(o.snapshot.publicSpaces??[]).filter(p=>p.condition==='used').map(p=>p.footprint),...o.ground.bridges.flatMap(b=>[b.deck,...b.bankSupports])];assert.deepEqual(v,projectVegetation(o));
  for(const [kind,marks] of [['grass',v.grass],['shrubs',v.shrubs],['trees',v.trees]])for(const mark of marks){const [x,y]=mark.point,index=Math.floor((y-96)/8)*40+Math.floor(x/8),stage=stages.get(index);if(kind==='trees'){trees++;assert.ok(stage>=3);}if(kind==='shrubs'){shrubs++;assert.equal(stage,2);}for(let dy=0;dy<2;dy++)for(let dx=0;dx<(kind==='shrubs'?3:2);dx++){const a=x+dx,b=y+dy,i=b*320+a;assert.equal(r.surface[i],1);assert.equal(r.bearing[i],0);assert.ok(r.grade[i]<=1);assert.equal(occupied.some(p=>a>=p.x&&a<p.x+p.width&&b>=p.y&&b<p.y+p.depth),false);}}
  assert.ok(v.trees.length<=24&&v.shrubs.length<=36);
 }assert.ok(trees>0&&shrubs>0);assert.equal(JSON.stringify(current),before);
});
