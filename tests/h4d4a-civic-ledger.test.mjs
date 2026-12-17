import test from 'node:test';
import assert from 'node:assert/strict';
import {existingGround} from '../dist/scene/housing-ground.js';
import {validateCivicBuilding} from '../dist/story/civic-architecture.js';

// D5-2a-2 a2-5: the fixed-terrain construction gate (reviewCivicConstruction, appendConfirmedCivicConstruction)
// and its v4 save were removed with the landless engine branch. What stays is the civic building validator and
// the ground of a civic building, which the generated world reads (docs/issue40-d5-2a2-tests.md §7.5).
const json=x=>JSON.parse(JSON.stringify(x));
const foundation={architectureStyle:'great-hall',
 footprint:{x:5,y:60,width:44,depth:22},constructionRecordId:'10-communal'};
const build=(overrides={})=>({
 id:'civic-river-bank-10-communal',kind:'hall',x:27,y:75,builtYear:10,
 condition:'intact',recordId:foundation.constructionRecordId,civic:json(foundation),...overrides,
});
test('H4-D4-A: A/Bの新築様式を持ち、旧hallと城は許可しない',()=>{
 const a=build();
 const b=build({id:'civic-river-bank-10-courtyard',
  civic:{architectureStyle:'courtyard-hall',
   footprint:{x:5,y:55,width:56,depth:30},constructionRecordId:'10-communal'},
  x:30,y:70});
 assert.ok(validateCivicBuilding(a));assert.ok(validateCivicBuilding(b));
 assert.equal(validateCivicBuilding(build({civic:{...foundation,architectureStyle:'fortress'}})),false);
 assert.equal(validateCivicBuilding(build({civic:{...foundation,constructionRecordId:''}})),false);
 assert.equal(validateCivicBuilding(build({civic:{...foundation,footprint:{x:300,y:160,width:56,depth:30}}})),false);
 assert.equal(validateCivicBuilding(build({x:100})),false);
 assert.equal(validateCivicBuilding(build({id:'civic-hill-side-10-communal'})),false);
 assert.equal(validateCivicBuilding({id:'river-bank-3',kind:'hall',x:197,y:121,builtYear:24,condition:'intact'}),false);
});
test('H4-D4-A: 大型公共建築の地表は様式の敷地、旧施設の物理敷地は変えない',()=>{
 const c=build();
 assert.equal(existingGround(c).width,44);
 assert.equal(existingGround(c).depth,22);
 assert.deepEqual(existingGround({id:'legacy',kind:'hall',x:27,y:75,builtYear:0,condition:'intact'}),
  {x:18,y:71,width:18,depth:7},'旧施設の物理敷地は変更しない');
});
