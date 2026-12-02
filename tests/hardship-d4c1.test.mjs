import test from 'node:test';
import assert from 'node:assert/strict';
import {HARDSHIP_SETTINGS_D4C1,BURDEN,W1_KINDS,burdenOf,hardshipD4c1,cohesionChangeD4c1,w1Factor} from '../dist/story/hardship-d4c1-review.js';
import {hardship} from '../dist/story/event-policy-d2a-review.js';
import {observationAt} from '../dist/story/observations.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';

// Issue #40 D4c-1 (review-only): the districts' burden, the hardship and cohesion settings, W1.
const T=HARDSHIP_SETTINGS_D4C1,BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2',P=BASE+'+hardship-d4c1-';
const fake=(coverage,shortage,people,extra={})=>({year:10,food:70,cohesion:80,drought:0,epidemic:0,population:people.reduce((a,b)=>a+b,0),...extra,
 economy:{districts:coverage.map((c,i)=>({coverage:[c],shortageYears:shortage[i]}))},
 observation:{lastYear:9,legacy:null,people:[...people,0],residents:null,metrics:null,__at:people}});

test('the burden: depth, duration, the people; an empty district has none; the trial values', () => {
 assert.deepEqual([BURDEN.threshold,BURDEN.span,BURDEN.years,BURDEN.floor,BURDEN.one,BURDEN.half],[.90,.40,5,.5,.5,.2]);
 assert.deepEqual(W1_KINDS,['famine','migration','dispute']);
 assert.equal(w1Factor('famine',.5),2);assert.equal(w1Factor('disease',.5),1);assert.equal(w1Factor('song',1),1);
});

test('in a world: B, the hardship and the cohesion change recomputed from the confirmed state of the year before', async () => {
 const draws=[],caps=new Map();let w=await createReviewWorld(3,P+'h1w');
 while(w.terrain.review.state.year<900||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',{economy:c=>caps.set(c.year,c)}):await advanceReviewWorld(w,900-s.year,'automatic',{draw:r=>draws.push(r),economy:c=>caps.set(c.year,c)});}
 const s=w.terrain.review.state;let crisis=0;
 for(const r of draws){if(r.year<3)continue;const c=caps.get(r.year-1),people=observationAt(s.observation,r.year-1).residents.slice(0,3).map(x=>x.population),total=people.reduce((a,b)=>a+b,0);
  // B from the economy confirmed at the end of the year before (an independent recomputation)
  const b=c.economy.districts.map((d,i)=>people[i]>0&&d.coverage!==null?Math.min(1,Math.max(0,(.9-d.coverage)/.4))*(.5+.5*Math.min(1,d.shortageYears/5)):0);
  const B=b.reduce((a,v,i)=>a+v*people[i]/total,0);assert.ok(Math.abs(B-r.burden)<1e-12,`B ${r.year}`);if(B>=.2)crisis++;
  // H1: the burden's quarter in place of the food's; the rest as production's; probability 0.07 + 0.40 h
  const h=((B>=.5?1:B>=.2?.5:0)+(r.inputs.cohesion<40?1:r.inputs.cohesion<55?.5:0)+(r.inputs.drought>2?1:r.inputs.drought>0?.5:0)+(r.inputs.epidemic>0?1:0))/4;
  assert.ok(Math.abs(r.probability-(.07+.40*h))<1e-12,`probability ${r.year}`);
  if(r.w1){assert.equal(r.w1.burden,r.burden);assert.ok(r.w1.shareAfter>=r.w1.shareBefore-1e-12);}}
 assert.ok(crisis>0,'the dry century of 700 raises the burden');
 // the saved world restores and continues the same
 const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(w))));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(s));
});

test('the settings: h0 is production\'s hardship; c0 production\'s cohesion; c1n drops the people term; c2b the long shortage; h1c-x drops the cohesion quarter', async () => {
 let w=await createReviewWorld(3,P+'h1c');while(w.terrain.review.state.year<800||w.terrain.review.state.pending){const st=w.terrain.review.state;w=st.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,800-st.year,'automatic');}
 const s=w.terrain.review.state,h0={...T.h1,hardship:'h0',cohesion:'c0'};
 assert.equal(hardshipD4c1(s,h0),hardship(s));
 for(const food of [20,45,70])for(const cohesion of [30,50,90])for(const population of [30000,80000]){const x={...s,food,cohesion,population};
  assert.equal(cohesionChangeD4c1(x,h0),(food<30?-.25:.035)-(population>50000?.035:0));
  assert.equal(cohesionChangeD4c1(x,T.c1n),food<30?-.25:.035);
  assert.ok(Math.abs(cohesionChangeD4c1(x,T['c2b-only'])-((food<30?-.25:.035)-.1*(burdenOf(x)?.longShare??0)))<1e-12);
  const withC=hardshipD4c1(x,T.h1c),without=hardshipD4c1(x,T['h1c-x']);assert.ok(Math.abs(withC-without-(cohesion<40?1:cohesion<55?.5:0)/4)<1e-12);}
});
