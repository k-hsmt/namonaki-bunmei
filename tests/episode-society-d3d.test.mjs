import test from 'node:test';
import assert from 'node:assert/strict';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episodes.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';
import {recheckSocietyEpisodes} from '../scripts/lib/history40-society.mjs';
import {EPISODE_SOCIETY_D3D} from '../dist/story/episode-society.js';

// Issue #40 D3d: the social-change system on the episode frame, checked against the Society's records, the captured supply,
// the confirmed cohesion and the settlement ledger. D5-1b: production worlds of civilization-rule-v2. Of its 71 surveyed
// worlds only seeds 3, 30 and 45 split, once each, and none had a further split, more inheritance, a practice lost, an
// institution as the response or an episode started by a lapse: the assertions on the former society-1265 and society-2362
// (seed 23) for those were removed. Seed 45's society-1283 is the split: inheritance, burden eased, stable apart.
async function to(seed,years){
 const captures=[],o={economy:c=>captures.push(c)};let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random',o):await advanceRuleWorld(w,years-s.year,'stop',o);}
 return {w,s:w.terrain.review.state,captures};
}
const memo=new Map(),once=(seed,years)=>{const k=seed+':'+years;if(!memo.has(k))memo.set(k,to(seed,years));return memo.get(k);};
const record=(s,id)=>s.history.find(r=>r.id===id);
const reasons=e=>e.transitions.map(t=>t.kind+':'+(t.reason??''));

test('society episodes: a split carried on by inheritance and eased; the communities end apart and stable', async () => {
 const {s,captures}=await once(45,3000);
 checkEpisodeHistory(s);
 assert.deepEqual(recheckSocietyEpisodes(s,captures),[]);
 const e=episodesAt(s,3000).find(e=>e.id==='society-1283');assert.ok(e);
 assert.equal(record(s,e.originRecordIds[0]).title,'入り江が別の寄り合いを持つ');
 assert.deepEqual(reasons(e),['started:','response-started:inheritance','reassessed:burden-eased','resolved:stable-apart']);
 // a split is not a failure: the episode resolves with the community still apart (it rejoins only in 2011)
 assert.equal(e.status,'resolved');assert.equal(e.endedYear,1309);
 const rejoined=s.history.filter(r=>r.title==='入り江が再び共同の寄り合いに加わる');
 assert.ok(rejoined.length&&rejoined.every(r=>r.year>e.endedYear));
 // the inheritance cites the practices carried over from the split
 const inherit=e.transitions.find(t=>t.reason==='inheritance');
 assert.ok(inherit.evidence.map(x=>record(s,x.id)).filter(Boolean).some(r=>/を受け継ぐ$/.test(r.title)&&r.relatedIds?.length));
});

test('society episodes: a taking root alone never starts one', async () => {
 const {s}=await once(45,3000);
 for(const x of episodesAt(s,3000))assert.ok(!/が根づく$/.test(record(s,x.originRecordIds[0]).title));
});

test('society episodes: the re-check rejects a claim the sources do not support', async () => {
 const {s,captures}=await once(45,3000);
 const clone=()=>structuredClone(s);
 // burden-free years that the sources deny: the burden is low supply and low cohesion together. D5-1b: in seed 45 the
 // coast's supply is low in that year and its cohesion is not (the former case, seed 23, was the other way round), so the
 // cohesion is the source tampered with; with the supply restored as well, the year is burden-free again
 {const eased=s.episodes.transitions.find(t=>t.reason==='burden-eased'),t=clone();t.observation.metrics.values[eased.year][1]=40;
  assert.ok(captures.find(c=>c.year===eased.year).economy.districts[2].coverage<.85);
  assert.ok(recheckSocietyEpisodes(t,captures).some(p=>p.includes('burden-eased')&&p.includes('not burden-free')));
  const fed=captures.map(c=>c.year!==eased.year?c:{...c,economy:{...c.economy,districts:c.economy.districts.map(d=>({...d,coverage:1}))}});
  assert.ok(!recheckSocietyEpisodes(t,fed).some(p=>p.includes('burden-eased')));}
 // a split the supply does not support
 {const split=s.history.find(r=>r.title==='入り江が別の寄り合いを持つ');
  const easy=captures.map(c=>c.year!==split.year?c:{...c,economy:{...c.economy,districts:c.economy.districts.map(d=>({...d,coverage:1}))}});
  assert.ok(recheckSocietyEpisodes(s,easy).some(p=>p.includes(split.id)&&p.includes('derived strain')));}
 // stable apart claimed as settled
 {const t=clone(),end=t.episodes.transitions.find(x=>x.reason==='stable-apart');end.reason='settled';
  assert.ok(recheckSocietyEpisodes(t,captures).some(p=>p.includes('settled')&&p.includes('a split is cited')));}
 // (D5-1b: the two tampered lapses were removed: no production world loses a practice inside an episode)
});

// D5-1b: removed 'write nothing else' (no rule without episodes; under v2 their experiences weigh the candidates).

test('society episodes: a reunification before the end resolves the episode reunified (no world has one)', async () => {
 // D3d §6.4: the Society lets a community rejoin only after the years that already settle the episode apart, so the worlds
 // never rejoin inside one. Given seed 45 in 1300 (society-1283 running on its inheritance) and the rejoining in 1301, the
 // definition and the re-check must take it as the response and the ending. (D5-1b: was seed 23's society-1265 with two
 // splits; the case of one of two rejoining gives the episode a second split, 丘陵's, made up here.)
 const {s,captures}=await once(45,1300);
 const active=s.episodes.active.society;assert.equal(active.id,'society-1283');assert.deepEqual(active.state.splits,['1283-555']);
 const rejoin=(id,site,split)=>({id,year:1301,tag:'地域',title:`${site}が再び共同の寄り合いに加わる`,body:'',causes:[],important:true,relatedIds:[split]});
 const rs=[rejoin('1301-r1','入り江','1283-555')],second={id:'1300-s2',year:1300,tag:'地域',title:'丘陵が別の寄り合いを持つ',body:'',causes:[],important:true};
 const byId=new Map([...s.history,...rs,second,rejoin('1301-r2','丘陵','1300-s2')].map(r=>[r.id,r])),year=(y,records)=>({year:y,state:s,records,record:id=>byId.get(id)});
 const def=EPISODE_SOCIETY_D3D.definitions.find(d=>d.kind==='society');
 // a rejoining of a split the episode does not cite is no part of it
 assert.ok(!/reunification/.test(def.advance(year(1301,[rejoin('1301-r0','川辺','0-0')]),active)?.reason??''));
 const started=def.advance(year(1301,rs),active);
 // the inheritance is running: the reunification is the change of response
 assert.equal(active.response,'running');assert.equal(started.kind,'response-changed');assert.equal(started.reason,'to-reunification');
 const ended=def.advance(year(1302,[]),{...active,response:'running',state:started.state});
 assert.equal(ended.kind,'resolved');assert.equal(ended.reason,'reunified');
 // one of two rejoined only: not reunified
 const two={...active,state:{...active.state,sites:[...active.state.sites,1],splits:[...active.state.splits,'1300-s2']}};
 const one=def.advance(year(1301,rs),two),after=def.advance(year(1302,[]),{...two,response:'running',state:one.state});
 assert.notEqual(after?.reason,'reunified');
 // the re-check accepts the history with it
 const history=(transitions,records=rs)=>{const t=structuredClone(s);t.history.push(...records);t.episodes.transitions.push(...transitions);t.episodes.committedThrough=1302;delete t.episodes.active.society;return t;};
 const tr=(n,y,p)=>({id:'x'+n,episodeId:'society-1283',episodeKind:'society',year:y,kind:p.kind,reason:p.reason,evidence:p.evidence,state:p.state});
 assert.deepEqual(recheckSocietyEpisodes(history([tr(1,1301,started),tr(2,1302,ended)]),captures),[]);
 // and rejects a reunification without the rejoining record
 assert.ok(recheckSocietyEpisodes(history([tr(1,1301,started),tr(2,1302,ended)],[]),captures).length>0);
});

// D5-1b: removed 'a practice inherited again from a site that rejoined' (seed 186 under indicators-d4a-l, an unadopted
// setting). Whether a production world has such an inheritance was not searched (unverified).
