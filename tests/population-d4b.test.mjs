import test from 'node:test';
import assert from 'node:assert/strict';
import {districtGrowth,grown,applyFloor,supplyFoodTarget,knowledgeYield,districtMoves,POPULATION_SETTINGS_D4B,P4} from '../dist/story/population-d4b-review.js';
import {updateRegionalEconomy,createRegionalEconomy} from '../dist/story/regional-economy.js';
import {createEventPolicyD2a} from '../dist/story/event-policy-d2a-review.js';
import {INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support-d4a-review.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-all-d3e-review.js';
import {step,clone,chooseAutomatically} from '../dist/story/engine.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';

// Issue #40 D4b: the districts' population from their own supply (review-only).
const T=POPULATION_SETTINGS_D4B,P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-',XKC='hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-xkc';
// river (0) neighbours hills (1) and coast (2); hills and coast neighbour the river only
const N=[[1,2],[0],[0]];

test('P1: growth from the coverage of the year before; the epidemic before the bounds; nobody grows from nobody', () => {
 assert.equal(districtGrowth(undefined,T.p1,false),0);// no confirmed year yet
 assert.ok(Math.abs(districtGrowth(1,T.p1,false)-.012)<1e-12);assert.equal(districtGrowth(.95,T.p1,false),0);
 assert.ok(Math.abs(districtGrowth(.85,T.p1,false)+.024)<1e-12);assert.equal(districtGrowth(.5,T.p1,false),-.025);
 // the epidemic's term is added before the bounds (as production's rate)
 assert.ok(Math.abs(districtGrowth(1,T.p1,true)-(.012-.0012))<1e-12);assert.equal(districtGrowth(.84,T.p1,true),-.025);
 // c0 = 1.00: the coverage (at most 1) never makes people grow
 assert.equal(districtGrowth(1,T['p1-c100'],false),0);assert.ok(districtGrowth(.99,T['p1-c100'],false)<0);
 assert.equal(grown(0,.012),0);assert.equal(grown(1000,.012),1012);
 // a small district stands still by rounding (measured in the trial)
 assert.equal(grown(40,.012),40);
});

test('P1: the floor 60 goes to the most populated inhabited district only, never to an empty one', () => {
 const a=[0,30,20,0];assert.equal(applyFloor(a,3),10);assert.deepEqual(a,[0,40,20,0]);
 const b=[5000,0,0,0];assert.equal(applyFloor(b,3),0);assert.deepEqual(b,[5000,0,0,0]);
});

test('P2 and P3: the knowledge factor of the harvest, and the food target from the supply', () => {
 assert.equal(knowledgeYield(0),.85);assert.ok(Math.abs(knowledgeYield(100)-1.15)<1e-12);assert.ok(Math.abs(knowledgeYield(50)-1)<1e-12);
 // coverage: each district's 5-year mean, weighted by its people; stores over the people
 const t=supplyFoodTarget([[1,1],[.5,.7],[1]],[100,100,0],[10,5,0]);
 assert.ok(Math.abs(t.coverage-.8)<1e-12);assert.ok(Math.abs(t.reserveShare-.075)<1e-12);assert.ok(Math.abs(t.target-(80-20+3))<1e-9);
 assert.equal(supplyFoodTarget([[],[1],[1]],[1,1,1],[0,0,0]),null);
});

// room: what each district can still take this year; land: the people each district's land feeds at a factor of 1
const ROOM=[1e6,1e6,1e6],LAND=[55000,17500,38000];
const M=(people,coverage,settle,busy=new Set(),room=ROOM,land=LAND)=>districtMoves(people,coverage,settle,N,busy,room,land);
test('P4: emptying moves everybody to the better inhabited neighbour with room, and is refused when none can take them', () => {
 // the hills (1) with 15 people move to the river (their only neighbour)
 assert.deepEqual(M([500,15,300],[.9,.9,.9],[1,1,1]),[{from:1,to:0,amount:15,kind:'emptied'}]);
 // the river with 10 people: to the inhabited neighbour with the higher coverage
 assert.deepEqual(M([10,300,300],[.9,.8,.95],[1,1,1]),[{from:0,to:2,amount:10,kind:'emptied'}]);
 // the last inhabited district is never emptied; no inhabited neighbour: nothing
 assert.deepEqual(M([0,15,0],[1,.9,1],[1,1,1]),[]);
 assert.deepEqual(M([15,0,0],[.9,1,1],[1,1,1]),[]);
 // a district already moving this year (any move) is not used, as source or as the one taking them
 assert.deepEqual(M([500,15,300],[.9,.9,.9],[1,1,1],new Set([1])),[]);
 assert.deepEqual(M([500,15,300],[.9,.9,.9],[1,1,1],new Set([0])),[]);
 // 20 or more: not emptied
 assert.deepEqual(M([500,P4.emptyBelow,300],[.9,.9,.9],[1,1,1]),[]);
 // room (D4b-2 review): the better neighbour has no room for all of them: the other one with room takes them
 assert.deepEqual(M([10,300,300],[.9,.8,.95],[1,1,1],new Set(),[0,50,9]),[{from:0,to:1,amount:10,kind:'emptied'}]);
 // nobody has room for all of them: they stay (not forced, not split)
 assert.deepEqual(M([10,300,300],[.9,.8,.95],[1,1,1],new Set(),[0,9,9]),[]);
 assert.deepEqual(M([500,15,300],[.9,.9,.9],[1,1,1],new Set(),[14,0,1e6]),[]);
});

test('P4: resettlement needs a source under pressure of 2000 or more, land that can feed them and take them', () => {
 // the coast (2) is empty; the river (0) has coverage under 0.95: 1% of 5000 = 50 move
 assert.deepEqual(M([5000,800,0],[.9,1,1],[1,1,1.1]),[{from:0,to:2,amount:50,kind:'resettled'}]);
 // D4b-2 review: at least 20, at most 1% of the source, at most 120: a source under 2000 sends nobody
 assert.equal(M([2000,800,0],[.9,1,1],[1,1,1.1])[0].amount,20);
 assert.deepEqual(M([1999,800,0],[.9,1,1],[1,1,1.1]),[]);
 assert.deepEqual(M([900,800,0],[.9,1,1],[1,1,1.1]),[]);
 assert.equal(M([50000,800,0],[.9,1,1],[1,1,1.1])[0].amount,120);
 // the source has enough food: no move (an empty district's own coverage 1 is never a reason)
 assert.deepEqual(M([5000,800,0],[.97,1,1],[1,1,1]),[]);
 // the land of the empty district cannot feed them this year (yield × factor under 1)
 assert.deepEqual(M([5000,800,0],[.9,1,1],[1,1,.9]),[]);
 // the empty district's land is smaller than the people who would come: no move
 assert.deepEqual(M([5000,800,0],[.9,1,1],[1,1,1.1],new Set(),ROOM,[55000,17500,49]),[]);
 assert.equal(M([5000,800,0],[.9,1,1],[1,1,1.1],new Set(),ROOM,[55000,17500,50])[0].amount,50);
 // a district emptied this year is not settled again the same year, nor used as a source (no chain, no double move)
 assert.deepEqual(M([5000,15,0],[.9,.9,1],[1,1.1,1.1]),[{from:1,to:0,amount:15,kind:'emptied'}]);// the river took the hills: it does not also settle the coast
 assert.deepEqual(M([5000,800,0],[.9,1,1],[1,1,1.1],new Set([2])),[]);
 assert.deepEqual(M([5000,800,0],[.9,1,1],[1,1,1.1],new Set([0])),[]);
});

test('P4 in the regional economy: the moves keep the total, every one is recorded with its people and districts', () => {
 const e=createRegionalEconomy(),people=[5000,15,0,0],records=[];
 for(let k=0;k<5;k++)e.districts.forEach(d=>d.coverage.push(.9));
 const totals=updateRegionalEconomy(e,people,100,{harvestFactors:[1,1,1],blockedRegions:new Set(),reviewDistrictMoves:true},r=>{records.push(r);return 'r'+records.length;});
 assert.equal(people.reduce((a,b)=>a+b,0),5015);assert.equal(people[1],0);
 assert.deepEqual(totals.moves.filter(x=>x.kind),[{from:1,to:0,amount:15,kind:'emptied'}]);
 const r=records.find(x=>x.title==='丘陵に人が住まなくなる');assert.ok(r);assert.match(r.body,/15人が、川辺へ/);
 assert.equal(e.vacated[1],'r'+(records.indexOf(r)+1));
 // the next year the empty hills are settled again from the river (under 0.95) and the record cites the emptying
 const t2=updateRegionalEconomy(e,people,101,{harvestFactors:[1,1,1],blockedRegions:new Set(),reviewDistrictMoves:true},x=>{records.push(x);return 'r'+records.length;});
 const back=t2.moves.find(x=>x.kind==='resettled');
 if(back){assert.equal(back.to,1);assert.ok(back.amount>=20&&back.amount<=120);const rec=records.find(x=>x.title==='丘陵に再び人が住む');assert.ok(rec.relatedIds.includes(e.vacated[1]));}
 assert.equal(people.reduce((a,b)=>a+b,0),5015);
 // without the review option nothing of this happens (production)
 const p=[5000,15,0,0],e2=createRegionalEconomy();for(let k=0;k<5;k++)e2.districts.forEach(d=>d.coverage.push(.9));
 assert.ok(!updateRegionalEconomy(e2,p,100,{harvestFactors:[1,1,1],blockedRegions:new Set()},()=>'x').moves.some(x=>x.kind));assert.equal(p[1],15);
});

test('a population setting needs its own indicator setting', () => {
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A.xkc,population:{...T.p1}}),/population/);
 assert.throws(()=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A.xkc,population:T['p1-nofloor']}),/population/);
 createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A['xkc-nofloor-k'],population:T['p1-nofloor']});
});

const memo=new Map();
async function run(policy,years,observe){const k=policy+years+!!observe;if(!observe&&memo.has(k))return memo.get(k);
 const rec=[],caps=[];const w=await advanceReviewWorld(await createReviewWorld(23,policy),years,'automatic',{economy:c=>caps.push(c),...(observe?{indicators:r=>rec.push(r)}:{})});
 const out={w,s:w.terrain.review.state,rec,caps};if(!observe)memo.set(k,out);return out;}

test('in a world: the districts sum to the civilization; each grows from its coverage of the year before', async () => {
 let w=await createReviewWorld(23,P+'p1234');
 for(let y=0;y<300;y++){
  const s0=w.terrain.review.state,cov=s0.economy?s0.economy.districts.map(d=>d.coverage.at(-1)):undefined,rec=[];
  w=await advanceReviewWorld(w,1,'automatic',{indicators:r=>rec.push(r)});
  const s=w.terrain.review.state,d=rec.find(r=>r.kind==='year').districts;
  assert.deepEqual(d.coverage,cov??[]);
  d.growth.forEach((g,i)=>assert.equal(g,districtGrowth(cov?.[i],T.p1234,g!==districtGrowth(cov?.[i],T.p1234,false))));
  assert.equal(s.observation.people.reduce((a,b)=>a+b,0),s.population);
 }
});

test('no extra RNG: from the same state, a year draws the same with every population setting and with xkc', async () => {
 const land=p=>({mode:'generated-review-only',eventPolicyInternal:p,placeFacility:()=>({status:'hold'}),afterFacilities:()=>{}});
 const policy=x=>createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A[x?.indicators??'xkc'],...(x?{population:x}:{})});
 for(const [p,y] of [[P+'p1234',400],[P+'p1',1500],[XKC,900]]){
  const {s:at}=await run(p,y);const a=clone(at);step(a,land(policy()));
  for(const setting of Object.values(T)){if(setting.indicators!=='xkc')continue;const b=clone(at);step(b,land(policy(setting)));assert.equal(b.rngState,a.rngState,`${y} ${setting.id}`);}
 }
});

test('famine without its loss of people (cause analysis): drawn and recorded as before, the people unchanged by it', async () => {
 // seed 11 has a famine in 282 under p1 (seed 23 has none in 3000 years)
 const go=async policy=>{const rec=[];const w=await advanceReviewWorld(await createReviewWorld(11,policy),400,'automatic',{indicators:r=>rec.push(r)});return {s:w.terrain.review.state,rec};};
 const a=await go(P+'p1'),b=await go(P+'p1-nofamine');
 const fam=s=>s.history.filter(h=>h.kind==='famine').map(h=>h.year);
 const first=fam(a.s)[0];assert.ok(first);
 // with the effect the people fall in the famine's year beyond the districts' growth; without it they do not
 const at=(x,y)=>x.rec.find(r=>r.kind==='year'&&r.year===y).districts.after.reduce((p,q)=>p+q,0),end=(x,y)=>x.rec.find(r=>r.kind==='year'&&r.year===y+1).districts.before.reduce((p,q)=>p+q,0);
 assert.ok(end(a,first)<at(a,first));assert.equal(end(b,first),at(b,first));
 // the same world until the first famine (the same draw), then the people differ
 assert.equal(fam(b.s)[0],first);
 const before=x=>JSON.stringify(x.s.history.filter(h=>h.year<=first).map(h=>h.title));assert.equal(before(b),before(a));
});

test('a save restores a world with P1–P4 at a branch and in an ordinary year (nothing of it is stored but the districts)', async () => {
 let w=await createReviewWorld(23,P+'p1234');w=await advanceReviewWorld(w,1200,'stop');
 while(!w.terrain.review.state.pending)w=await advanceReviewWorld(w,1600-w.terrain.review.state.year,'stop');
 for(const x of [w,await chooseReviewWorld(w,'random')]){
  const json=JSON.stringify(await prepareReviewSave(x)),restored=await restoreReviewSave(JSON.parse(json));
  assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(x.terrain.review.state));
  const on=async y=>{const d=[];const z=(await advanceReviewWorld(y,200,'automatic',{indicators:r=>d.push(r)})).terrain.review.state;return JSON.stringify({z,d});};
  assert.equal(await on(restored),await on(x));
 }
});

test('boundaries (D4b-2 final review Q2): the last person, the floor 60 after the growth, and no one put into an empty district', async () => {
 // the loss rounded up takes the last person; the reviewed rounding keeps them; a gain never rounds up (1 stays 1)
 assert.equal(grown(1,-.001,'up'),0);assert.equal(grown(1,-.001,'round'),1);assert.equal(grown(1,.012,'up'),1);
 assert.equal(grown(20,-.025,'up'),19);assert.equal(grown(20,-.025,'round'),20);assert.equal(grown(0,.012,'up'),0);
 // the floor goes to the most populated inhabited district, after the growth; never to an empty one
 const a=[0,1,0];assert.equal(applyFloor(a,3),59);assert.deepEqual(a,[0,60,0]);
 // nobody anywhere: unreachable (at least 60 at the start of a year; a year's growth leaves some district at 19 or more), refused
 assert.throws(()=>applyFloor([0,0,0],3),/unreachable/);
 for(let n=20;n<=60;n++)assert.ok(grown(n,-.025,'up')>=19&&grown(n,-.025,'round')>=19);
 // in a world: two empty districts and 30 people in the hills; the year's growth, then the floor in the hills only
 const land=p=>({mode:'generated-review-only',eventPolicyInternal:p,placeFacility:()=>({status:'hold'}),afterFacilities:()=>{}});
 const setting=T['p134-L1-up'],policy=createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,indicators:INDICATOR_SETTINGS_D4A.xkc,population:setting});
 const {s:at}=await run(P+'p134-L1-up',400);const s=clone(at);
 s.observation.people.splice(0,4,0,30,0,0);s.population=30;
 for(let k=0;k<3;k++){step(s,land(policy));if(s.pending)chooseAutomatically(s,land(policy));
  assert.equal(s.observation.people[0],0,`river ${k}`);assert.equal(s.observation.people[2],0,`coast ${k}`);assert.ok(s.observation.people[1]>=60,`hills ${k}`);
  assert.equal(s.population,s.observation.people.reduce((x,y)=>x+y,0));}
 // the two districts that became empty without a move are recorded as emptied by decline, once each
 const out=s.history.filter(h=>/に人が住まなくなる$/.test(h.title));
 assert.deepEqual(out.map(h=>h.title).sort(),['入り江に人が住まなくなる','川辺に人が住まなくなる']);
 assert.ok(out.every(h=>h.causes.includes('人口の減少')&&/移り住んだ記録はない/.test(h.body)));
});
