import test from 'node:test';
import assert from 'node:assert/strict';
import {drawConfirmedPublicSpaces} from '../dist/scene/draw.js';
import {publicSpacesAt} from '../dist/story/public-space-history.js';

// D5-2a-2 a2-5: the fixed-terrain foundation gate, its append functions, the fixed-world natural history and the
// v4 save were removed with the landless engine branch. What stays is the shared painter of a public space and the
// ledger reader (docs/issue40-d5-2a2-tests.md §7.5). The ledgers below are the events the removed append functions
// wrote for these inputs (captured before the removal), so the reader is checked against the same values.
const fixture={
 id:'public-river-bank-test-40',siteId:'river-bank',kind:'assembly-ground',
 footprint:{x:5,y:155,width:24,depth:12},establishedYear:40,
 anchorBuildingId:'hall-left',foundationRecordId:'40-space',condition:'used',
};
const event=(year,kind,causeRecordId,condition)=>({year,seq:0,kind,spaceId:fixture.id,causeRecordId,after:{...fixture,condition}});
const ledger=(...events)=>({schemaVersion:1,introducedYear:0,legacyUntracked:false,events});
test('D7-A: 最小敷地・奇偶座標の公共空地も地表描画が敷地内に収まる',()=>{
 const paint=spaces=>{
  const commands=[];
  const c={fillStyle:'',
   fillRect(...args){commands.push({op:'fillRect',args,color:this.fillStyle});},
   fill(){commands.push({op:'fill',color:this.fillStyle});},
  };
  for(const op of ['beginPath','closePath','lineTo','moveTo'])
   c[op]=(...args)=>commands.push({op,args});
  drawConfirmedPublicSpaces(c,spaces);
  return commands;
 };
 assert.deepEqual(paint([]),[],'公共空地が無ければ何も描かない');
 for(const x of [5,6])for(const width of [12,13,24])for(const depth of [6,7,8,10]){
  for(const kind of ['assembly-ground','market-yard'])for(const condition of ['used','overgrown']){
   const footprint={x,y:155,width,depth};
   const added=paint([{...fixture,footprint,kind,condition}]);
   assert.ok(added.length>0,'公共空地を描画する');
   for(const command of added){
    assert.equal(command.op,'fillRect');
    const [px,py,w,h]=command.args;
    assert.ok(w>0&&h>0&&px>=x&&py>=155&&px+w<=x+width&&py+h<=155+depth,
     JSON.stringify({footprint,kind,condition,command}));
   }
  }
 }
});
test('D7-A: 成立・荒廃・再利用は確定記録でのみ変化し、敷地は不変',()=>{
 const founded=ledger(event(40,'established','40-space','used'));
 const after=ledger(...founded.events,event(70,'overgrown','70-fade','overgrown'));
 const renewed=ledger(...after.events,event(95,'reused','95-renew','used'));
 const before=structuredClone(renewed);
 assert.equal(publicSpacesAt(founded,39,'generated-review-only').spaces.length,0);
 assert.deepEqual(publicSpacesAt(founded,40,'generated-review-only').spaces,[fixture]);
 assert.equal(publicSpacesAt(after,70,'generated-review-only').spaces[0].condition,'overgrown');
 assert.deepEqual(publicSpacesAt(after,40,'generated-review-only').spaces,[fixture]);
 assert.deepEqual(publicSpacesAt(renewed,95,'generated-review-only').spaces,[fixture]);
 assert.deepEqual(publicSpacesAt(founded,95,'generated-review-only').spaces,[fixture]);
 assert.deepEqual(renewed,before,'読み出しは台帳を変えない');
 const invalid=ledger(...founded.events,{
  year:70,seq:0,kind:'overgrown',spaceId:fixture.id,causeRecordId:'70-fade',
  after:{...fixture,footprint:{...fixture.footprint,x:6},condition:'overgrown'},
 });
 assert.throws(()=>publicSpacesAt(invalid,70,'generated-review-only'),/不変属性/);
});
