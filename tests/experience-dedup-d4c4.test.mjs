import test from 'node:test';
import assert from 'node:assert/strict';
import {experiencesThrough,choiceExperiencesThrough,weightCandidates,strength,EXPERIENCE_WEIGHTS_POLICY_D3E_B} from '../dist/story/experience-weights-d3e-review.js';

// Issue #40 D4c-4 (§12 audit 1): the same source cited by several episodes or transitions makes one experience; its year
// (the first citing transition) and the factor it gives stay the same. A controlled state: no natural run had such a case.
const rec=(id,year,title,tag,kind)=>({id,year,title,tag,...(kind?{kind}:{}),detail:'',causes:[]});
const resp={response:{kind:'decision:share-stores',since:1005,record:'c1'}};
const tr=(id,episodeId,episodeKind,year,kind,ids,state=null)=>({id,episodeId,episodeKind,year,seq:0,kind,evidence:ids.map(id=>({type:'record',id})),state});
const world=(twice,year=1061)=>{
 const t=[tr('r1','e-r1','recovery',1000,'started',['f1']),tr('f1','e-f1','food',1000,'started',['s1']),
  tr('f1-rs','e-f1','food',1005,'response-started',['c1'],resp),tr('f1-rf','e-f1','food',1020,'response-failed',['c1'],resp)];
 // a second recovery episode citing the same flood, a second food episode citing the same shortage and failing on the same choice
 if(twice)t.push(tr('r2','e-r2','recovery',1040,'started',['f1']),tr('f2','e-f2','food',1030,'started',['s1']),
  tr('f2-rs','e-f2','food',1031,'response-started',['c1'],resp),tr('f2-rf','e-f2','food',1050,'response-failed',['c1'],resp));
 t.sort((a,b)=>a.year-b.year);
 return {year,memory:{legacies:{},log:[]},decisions:[{year:1005,label:'蓄えを分け合う',templateId:'scarce-stores',actionId:'share-stores',chooser:'people'}],
  history:[rec('f1',1000,'洪水','災害','flood'),rec('s1',1000,'川辺の食糧不足が続く','経済'),rec('c1',1005,'蓄えを分け合う','選択')],
  episodes:{ruleId:'episode-framework-d2c',definitionSet:'all-d3e',committedThrough:year-1,transitions:t,active:{}}};
};

test('one experience per source, at the first citing year, however many episodes cite it', () => {
 const one=world(false),two=world(true);
 for(const s of [one,two]){
  assert.deepEqual(experiencesThrough(s,1060).map(e=>[e.type,e.root,e.year,e.transition]),[['flood-damage','f1',1000,'r1']]);
  assert.deepEqual(choiceExperiencesThrough(s,1060).map(e=>[e.type,e.root,e.year,e.transition,e.actionId??null]),
   [['food-shortage','s1',1000,'f1',null],['choice-failed','c1',1020,'f1-rf','share-stores']]);
 }
 // before the first failure there is no choice experience; the second failure never renews the year
 assert.deepEqual(choiceExperiencesThrough(two,1019).map(e=>e.type),['food-shortage']);
});

test('the factors are the same with the second citing episode (no double weight, no renewed term)', () => {
 const one=world(false),two=world(true),pool=[{kind:'dike',weight:6},{kind:'harvest',weight:5}];
 const a=weightCandidates(experiencesThrough(one,1060),1061,new Set(),pool,()=>true),b=weightCandidates(experiencesThrough(two,1060),1061,new Set(),pool,()=>true);
 assert.deepEqual(a.factors,b.factors);assert.equal(a.factors[0],1+.5*strength(61));
 const fa=EXPERIENCE_WEIGHTS_POLICY_D3E_B.factors(one,'scarce-stores',['share-stores','local-judgement','seek-new-land'],[1,1,1]);
 const fb=EXPERIENCE_WEIGHTS_POLICY_D3E_B.factors(two,'scarce-stores',['share-stores','local-judgement','seek-new-land'],[1,1,1]);
 assert.deepEqual(fa.factors,fb.factors);assert.equal(fa.factors[0],1-.3*strength(41));assert.deepEqual(fa.factors.slice(1),[1,1]);
 // the experience in force ends 200 years after its first year, not after the later citations
 const late=world(true,1221),gone=weightCandidates(experiencesThrough(late,1220),1221,new Set(),pool,()=>true);
 assert.deepEqual(gone.factors,[1,1]);
});
