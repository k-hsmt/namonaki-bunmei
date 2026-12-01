import test from 'node:test';
import assert from 'node:assert/strict';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {recheckSocietyEpisodes} from '../scripts/lib/history40-society.mjs';
import {EPISODE_SOCIETY_D3D} from '../dist/story/episode-society-d3d-review.js';

// Issue #40 D3d: the social-change system on the episode frame (review-only), checked against the Society's records,
// the captured supply, the confirmed cohesion and the settlement ledger.
const POLICY='hardship-linked+decisions-d2b+episodes-society-d3d';
async function to(seed,years,policy=POLICY){
 const captures=[],o={economy:c=>captures.push(c)};let w=await createReviewWorld(seed,policy);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,years-s.year,'stop',o);}
 return {w,s:w.terrain.review.state,captures};
}
const memo=new Map(),once=(seed,years)=>{const k=seed+':'+years;if(!memo.has(k))memo.set(k,to(seed,years));return memo.get(k);};
const record=(s,id)=>s.history.find(r=>r.id===id);
const reasons=e=>e.transitions.map(t=>t.kind+':'+(t.reason??''));

test('society episodes: a split carried on, failed and eased; the communities end apart and stable', async () => {
 const {s,captures}=await once(23,2500);
 checkEpisodeHistory(s);
 assert.deepEqual(recheckSocietyEpisodes(s,captures),[]);
 const e=episodesAt(s,2500).find(e=>e.id==='society-1265');assert.ok(e);
 assert.equal(record(s,e.originRecordIds[0]).title,'丘陵が別の寄り合いを持つ');
 for(const k of ['response-started:inheritance','reassessed:further-split','reassessed:more-inheritance','response-failed:practice-lost',
  'reassessed:burden-eased','reassessed:burden-returned','response-started:institution','resolved:stable-apart'])assert.ok(reasons(e).includes(k),k);
 // a split is not a failure: the episode resolves with both communities still apart
 assert.equal(e.status,'resolved');assert.equal(e.endedYear,1655);
 assert.ok(s.history.every(r=>r.title!=='丘陵が再び共同の寄り合いに加わる'||r.year>e.endedYear));
 // the failure is an inherited practice lapsing: the lapse cites the inheritance the episode answered with
 const failed=e.transitions.find(t=>t.kind==='response-failed'),carried=new Set(e.transitions.filter(t=>/inheritance/.test(t.reason??'')).flatMap(t=>t.evidence.map(x=>x.id)));
 assert.ok(failed.evidence.map(x=>record(s,x.id)).some(r=>r&&/が途絶える$/.test(r.title)&&carried.has(r.relatedIds[0])));
});

test('society episodes: a lapsed practice alone starts one; it settles after the burden eases', async () => {
 const {s}=await once(23,2500);
 const e=episodesAt(s,2500).find(e=>e.id==='society-2362');assert.ok(e);
 assert.match(record(s,e.originRecordIds[0]).title,/が途絶える$/);
 assert.equal(e.transitions.at(-1).reason,'settled');
 // a taking root alone never starts one
 for(const x of episodesAt(s,2500))assert.ok(!/が根づく$/.test(record(s,x.originRecordIds[0]).title));
});

test('society episodes: the re-check rejects a claim the sources do not support', async () => {
 const {s,captures}=await once(23,2500);
 const clone=()=>structuredClone(s);
 // burden-free years that the captured supply denies
 {const eased=s.episodes.transitions.find(t=>t.reason==='burden-eased'),cohesion=s.observation.metrics.values[eased.year][1];assert.ok(cohesion<52);
  const dented=captures.map(c=>c.year!==eased.year?c:{...c,economy:{...c.economy,districts:c.economy.districts.map(d=>({...d,coverage:.5}))}});
  assert.ok(recheckSocietyEpisodes(s,dented).some(p=>p.includes('burden-eased')&&p.includes('not burden-free')));}
 // a split the supply does not support
 {const split=s.history.find(r=>r.title==='丘陵が別の寄り合いを持つ');
  const easy=captures.map(c=>c.year!==split.year?c:{...c,economy:{...c.economy,districts:c.economy.districts.map(d=>({...d,coverage:1}))}});
  assert.ok(recheckSocietyEpisodes(s,easy).some(p=>p.includes(split.id)&&p.includes('derived strain')));}
 // stable apart claimed as settled
 {const t=clone(),end=t.episodes.transitions.find(x=>x.reason==='stable-apart');end.reason='settled';
  assert.ok(recheckSocietyEpisodes(t,captures).some(p=>p.includes('settled')&&p.includes('a split is cited')));}
 // a failure claimed for a lapse that the running response did not carry
 {const t=clone(),lapse=t.episodes.transitions.find(x=>x.kind==='reassessed'&&x.reason==='practice-lost');lapse.kind='response-failed';
  assert.ok(recheckSocietyEpisodes(t,captures).some(p=>p.includes('response-failed:practice-lost')));}
 // a lapse no episode cites
 {const t=clone(),i=t.episodes.transitions.findIndex(x=>x.reason==='practice-lost'),missed=t.episodes.transitions[i].evidence[0].id;t.episodes.transitions.splice(i,1);
  assert.ok(recheckSocietyEpisodes(t,captures).some(p=>p.includes(missed)&&p.includes('cited 0 times')));}
});

test('society episodes write nothing else: the world is the one without episodes', async () => {
 const {w}=await once(23,2500),{w:without}=await to(23,2500,'hardship-linked+decisions-d2b');
 const {episodes,...rest}=w.terrain.review.state;
 assert.equal(JSON.stringify(rest),JSON.stringify(without.terrain.review.state));
 assert.equal(JSON.stringify(w.architecture),JSON.stringify(without.architecture));
});

test('society episodes: a reunification before the end resolves the episode reunified (no trial world has one)', async () => {
 // D3d §6.4: the Society lets a community rejoin only after the years that already settle the episode apart, so the
 // trials never rejoin inside one. Given seed 23 in 1300 (society-1265 running, both splits cited) and the two
 // rejoinings in 1301, the definition and the re-check must take them as the response and the ending.
 const {s,captures}=await once(23,1300);
 const active=s.episodes.active.society;assert.equal(active.id,'society-1265');assert.deepEqual(active.state.splits,['1265-683','1299-739']);
 const rejoin=(id,site,split)=>({id,year:1301,tag:'地域',title:`${site}が再び共同の寄り合いに加わる`,body:'',causes:[],important:true,relatedIds:[split]});
 const rs=[rejoin('1301-r1','丘陵','1265-683'),rejoin('1301-r2','入り江','1299-739')];
 const byId=new Map([...s.history,...rs].map(r=>[r.id,r])),year=(y,records)=>({year:y,state:s,records,record:id=>byId.get(id)});
 const def=EPISODE_SOCIETY_D3D.definitions.find(d=>d.kind==='society');
 // a rejoining of a split the episode does not cite is no part of it
 assert.ok(!/reunification/.test(def.advance(year(1301,[rejoin('1301-r0','川辺','0-0')]),active)?.reason??''));
 const started=def.advance(year(1301,rs),active);
 // the inheritance is running: the reunification is the change of response
 assert.equal(active.response,'running');assert.equal(started.kind,'response-changed');assert.equal(started.reason,'to-reunification');
 const ended=def.advance(year(1302,[]),{...active,response:'running',state:started.state});
 assert.equal(ended.kind,'resolved');assert.equal(ended.reason,'reunified');
 // one of the two rejoined only: not reunified
 const one=def.advance(year(1301,rs.slice(0,1)),active),after=def.advance(year(1302,[]),{...active,response:'running',state:one.state});
 assert.notEqual(after?.reason,'reunified');
 // the re-check accepts the history with them, and rejects a reunification with a split still apart
 const history=(transitions,records=rs)=>{const t=structuredClone(s);t.history.push(...records);t.episodes.transitions.push(...transitions);t.episodes.committedThrough=1302;delete t.episodes.active.society;return t;};
 const tr=(n,y,p)=>({id:'x'+n,episodeId:'society-1265',episodeKind:'society',year:y,kind:p.kind,reason:p.reason,evidence:p.evidence,state:p.state});
 assert.deepEqual(recheckSocietyEpisodes(history([tr(1,1301,started),tr(2,1302,ended)]),captures),[]);
 const false_=history([tr(1,1301,one),tr(2,1302,{...ended,evidence:[{type:'record',id:'1301-r1'}]})],rs.slice(0,1));
 assert.ok(recheckSocietyEpisodes(false_,captures).some(p=>p.includes('reunified')&&p.includes('has not rejoined')));
});

test('society episodes: a practice inherited again from a site that rejoined cites the earlier inherit record as its source', async () => {
 // Issue #40 D4a (setting l, steppe-8): the coast split in 1927 and inherited the council and the records; it rejoined;
 // the hills split in 2933 and inherited them from the coast: the new inherit records cite the 1927 inherit records as
 // the practices they carry on. Those are sources, not the transition's own records (the re-check took them as its own).
 const {s,captures}=await to(186,2960,'hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-l');
 const byId=new Map(s.history.map(r=>[r.id,r])),inherit=/を受け継ぐ$/;
 const again=s.history.filter(r=>inherit.test(r.title)&&(r.relatedIds??[]).some(id=>inherit.test(byId.get(id)?.title??'')));
 assert.ok(again.length>0);
 assert.deepEqual(recheckSocietyEpisodes(s,captures),[]);
});
