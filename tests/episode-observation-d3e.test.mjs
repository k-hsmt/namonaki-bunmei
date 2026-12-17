import test from 'node:test';
import assert from 'node:assert/strict';
import {phasesAt,linksAt,transitionRole} from '../dist/story/episode-phases-d3e-review.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';
import {checkObservation} from '../scripts/lib/history40-observation.mjs';

// Issue #40 D3e stage 2: phases and links derived from the confirmed episodes (read-only), checked independently. D5-1b:
// production worlds of civilization-rule-v2; of its 71 surveyed worlds only seed 45 has all four kinds of link by 3000 (and
// a society phase with oscillations), so seed 45 / 3000 replaces seed 23 / 2500 (the years read move with it).
async function to(seed,years){
 const captures=[],o={economy:c=>captures.push(c)};let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random',o):await advanceRuleWorld(w,years-s.year,'stop',o);}
 return {w,s:w.terrain.review.state,captures};
}
const memo=new Map(),once=(seed,years)=>{const k=seed+':'+years;if(!memo.has(k))memo.set(k,to(seed,years));return memo.get(k);};

// D5-1b: the save's unchanged hash was checked here too (v11, D5-3a); the world's review state is compared instead
test('observation: phases and links hold against their sources and change nothing (world, history)', async () => {
 const {w,s,captures}=await once(45,3000);
 const state=JSON.stringify(s),world=JSON.stringify(w.terrain.review);
 for(const y of [800,1300,2000,3000]){const p=phasesAt(s,y),l=linksAt(s,y);assert.deepEqual(checkObservation(s,y,p,l,captures),[],String(y));}
 assert.equal(JSON.stringify(s),state);assert.equal(JSON.stringify(w.terrain.review),world);
 const p=phasesAt(s,3000),kinds=new Set(linksAt(s,3000).map(l=>l.kind));
 for(const k of ['common-origin','common-response','contemporaneous','later'])assert.ok(kinds.has(k),k);
 // oscillations stay inside a phase; a trade route reopening is an actual change: a boundary
 assert.ok(p.some(x=>x.kind==='food'&&x.oscillations>0)&&p.some(x=>x.kind==='society'&&x.oscillations>0));
 assert.equal(transitionRole({episodeKind:'trade',reason:'route-reopened'}),'boundary');
 assert.equal(transitionRole({episodeKind:'food',reason:'supply-relapsed'}),'oscillation');
 // every confirmed transition is readable in exactly one phase
 const listed=p.flatMap(x=>x.transitions);assert.equal(listed.length,new Set(listed).size);
 assert.equal(listed.length,s.episodes.transitions.length);
});

test('observation: a past year shows only what was confirmed by then, the same when read later', async () => {
 const {s:then}=await once(45,1300),{s:later}=await once(45,3000);
 assert.equal(JSON.stringify(phasesAt(later,1300)),JSON.stringify(phasesAt(then,1300)));
 assert.equal(JSON.stringify(linksAt(later,1300)),JSON.stringify(linksAt(then,1300)));
 for(const x of phasesAt(later,1300))assert.ok(x.from<=1300&&(x.to===null||x.to<=1300));
 const ids=new Map(later.history.map(r=>[r.id,r.year]));
 for(const l of linksAt(later,1300)){assert.ok(l.year<=1300);for(const id of l.records)assert.ok(ids.get(id)<=1300);}
 // a link known only later is not shown before its year
 const first=linksAt(later,3000).find(l=>l.kind==='later');assert.ok(first);
 assert.ok(!linksAt(later,first.year-1).some(l=>JSON.stringify(l)===JSON.stringify(first)));
});

test('observation: the check rejects a link through a wrong source, object, district or year, and a wrong label', async () => {
 const {s,captures}=await once(45,3000),Y=3000,p=phasesAt(s,Y),l=linksAt(s,Y);
 const swap=(f)=>{const ls=l.map(x=>({...x,episodes:[...x.episodes],records:[...x.records]}));f(ls);return checkObservation(s,Y,p,ls,captures);};
 const history=s.history;
 // wrong source: a common origin through another disaster
 {const k=l.findIndex(x=>x.kind==='common-origin'),other=history.find(r=>r.kind==='flood'&&!l[k].records.includes(r.id));
  assert.ok(swap(ls=>{ls[k].records=[other.id];}).some(m=>m.includes('not supported')));}
 // wrong object: a later restoration of another object
 {const k=l.findIndex(x=>x.kind==='later'&&/^(building|housing)-/.test(history.find(r=>r.id===x.records[1])?.kind??'')),rec=history.find(r=>r.id===l[k].records[1]);
  const other=history.find(r=>r.kind===rec.kind&&r.buildingId!==rec.buildingId&&r.year<=Y);
  assert.ok(swap(ls=>{ls[k].records[1]=other.id;}).some(m=>m.includes('not supported')));}
 // wrong district: the shortage record of another district
 {const k=l.findIndex(x=>x.kind==='contemporaneous'),split=history.find(r=>r.id===l[k].records[0]),site=split.title.slice(0,split.title.indexOf('が'));
  const other=history.filter(r=>r.year<=split.year&&/の食糧不足が続く$/.test(r.title)&&!r.title.startsWith(site)).at(-1);
  assert.ok(swap(ls=>{ls[k].records[1]=other.id;}).some(m=>m.includes('not supported')));
  // and a shortage not in force in the year of the split (the captures say so)
  const dented=captures.map(c=>c.year!==split.year?c:{...c,economy:{...c.economy,districts:c.economy.districts.map(d=>({...d,shortageYears:0}))}});
  assert.ok(checkObservation(s,Y,p,l,dented).some(m=>m.includes('not in force')));}
 // wrong year: shown before it can be known, or claimed in the future
 {const k=l.findIndex(x=>x.kind==='later');
  assert.ok(swap(ls=>{ls[k].year-=1;}).some(m=>m.includes('not supported')||m.includes('missing')));
  assert.ok(checkObservation(s,l[k].year-1,phasesAt(s,l[k].year-1),l.filter(x=>x.year<=l[k].year),captures).some(m=>m.includes('beyond')));}
 // a missing link
 assert.ok(swap(ls=>{ls.splice(0,1);}).some(m=>m.includes('missing')));
 // a span label the state does not support
 {const q=p.map(x=>({...x,spans:x.spans.map(sp=>({...sp}))})),k=q.findIndex(x=>x.kind==='recovery'&&x.spans.some(sp=>sp.label==='damage'));
  q[k].spans.find(sp=>sp.label==='damage').label='awaiting-repair';
  assert.ok(checkObservation(s,Y,q,l,captures).some(m=>m.includes('the state says')));}
});

test('observation: awaiting repair needs a restoration that passed the damaged object; a lone damage is not awaiting', async () => {
 const {s}=await once(45,3000),p=phasesAt(s,3000),byId=new Map(s.history.map(r=>[r.id,r]));
 for(const x of p.filter(x=>x.kind==='recovery'))for(const sp of x.spans){
  const t=s.episodes.transitions.find(t=>t.id===sp.transition),os=Object.values(t.state.objects),damaged=os.filter(o=>o.status==='damaged');
  if(sp.label==='awaiting-repair')assert.ok(damaged.length&&os.some(o=>o.status!=='damaged'&&byId.get(o.last).year>Math.max(...damaged.map(o=>byId.get(o.damage).year))));
  if(os.length===1&&damaged.length===1)assert.equal(sp.label,'damage');
 }
});
