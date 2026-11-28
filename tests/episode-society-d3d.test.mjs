import test from 'node:test';
import assert from 'node:assert/strict';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {recheckSocietyEpisodes} from '../scripts/lib/history40-society.mjs';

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
