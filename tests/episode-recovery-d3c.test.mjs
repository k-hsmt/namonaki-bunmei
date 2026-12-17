import test from 'node:test';
import assert from 'node:assert/strict';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episodes.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';
import {recheckRecoveryEpisodes} from '../scripts/lib/history40-recovery.mjs';

// Issue #40 D3c: the disaster-recovery system on the episode frame, checked against the chronicle. D5-1b: production worlds
// of civilization-rule-v2. In its 71 surveyed worlds no recovery waited 60 years or more (the former recovery-125 waited 244);
// seed 23 has every kind by 2500, seed 13's recovery-1737 is left in ruin.
async function to(seed,years){
 let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random'):await advanceRuleWorld(w,years-s.year,'stop');}
 return {w,s:w.terrain.review.state};
}
const memo=new Map(),once=(seed,years)=>{const k=seed+':'+years;if(!memo.has(k))memo.set(k,to(seed,years));return memo.get(k);};
const kindsOf=s=>new Set(s.episodes.transitions.map(t=>t.kind+(t.reason?':'+t.reason:'')));
const record=(s,id)=>s.history.find(r=>r.id===id);

test('recovery episodes: damage from a disaster starts one; repairs restore the objects; more damage widens it', async () => {
 const {s}=await once(23,2500);
 checkEpisodeHistory(s);
 assert.deepEqual(recheckRecoveryEpisodes(s),[]);
 const kinds=kindsOf(s);
 for(const k of ['started','response-started:repair','reassessed:object-repaired','reassessed:further-damage','resolved:restored'])assert.ok(kinds.has(k),k);
 for(const e of episodesAt(s,2500).filter(e=>e.kind==='recovery')){
  // the origin is a disaster and the damage it caused, never the disaster alone
  const origin=e.originRecordIds.map(id=>record(s,id));
  assert.ok(origin.some(r=>/-damaged$/.test(r.kind)),e.id);
  for(const d of origin.filter(r=>/-damaged$/.test(r.kind)))assert.ok(d.relatedIds.some(id=>origin.some(r=>r.id===id&&['flood','earthquake','fire','storm'].includes(r.kind))),d.id);
 }
 // (D5-1b: the 244-year wait of the former recovery-125 was removed; every resolved episode ends restored)
 for(const e of episodesAt(s,2500).filter(e=>e.kind==='recovery'&&e.status==='resolved'))assert.equal(e.transitions.at(-1).reason,'restored',e.id);
});

test('recovery episodes: a damaged object goes out of use; during a response that is the failure; a ruin left ends it', async () => {
 const {s}=await once(13,1900);
 checkEpisodeHistory(s);
 assert.deepEqual(recheckRecoveryEpisodes(s),[]);
 const e=episodesAt(s,1900).find(e=>e.id==='recovery-1737');assert.ok(e);
 const reasons=e.transitions.map(t=>t.kind+':'+(t.reason??''));
 for(const k of ['response-failed:object-abandoned','reassessed:object-abandoned','abandoned:left-in-ruin'])assert.ok(reasons.includes(k),k);
 assert.equal(e.status,'abandoned');
 // the abandonment cites the damage it follows
 const failed=e.transitions.find(t=>t.kind==='response-failed');
 const cited=failed.evidence.map(x=>record(s,x.id));
 assert.ok(cited.some(r=>/abandoned|ruined$/.test(r.kind))&&cited.some(r=>/-damaged$/.test(r.kind)));
});

test('recovery episodes: the re-check rejects a claim the chronicle does not support', async () => {
 const {s}=await once(23,2500);
 const clone=()=>structuredClone(s);
 // a damage without its disaster
 {const t=clone(),start=t.episodes.transitions.find(x=>x.kind==='started');const d=t.history.find(r=>r.id===start.evidence.find(x=>/-damaged$/.test(t.history.find(r=>r.id===x.id).kind)).id);d.relatedIds=[];
  assert.ok(recheckRecoveryEpisodes(t).some(p=>p.includes('does not cite a disaster')));}
 // a repair that the chronicle does not hold
 {const t=clone(),rep=t.episodes.transitions.find(x=>x.reason==='object-repaired');const r=t.history.find(r=>r.id===rep.evidence[0].id);r.kind='housing-underused';
  assert.ok(recheckRecoveryEpisodes(t).some(p=>p.includes('object-repaired')));}
 // a repair the episode never cites: it is missed
 {const t=clone(),i=t.episodes.transitions.findIndex(x=>x.reason==='object-repaired');const missed=t.episodes.transitions[i].evidence[0].id;t.episodes.transitions.splice(i,1);
  assert.ok(recheckRecoveryEpisodes(t).some(p=>p.includes(missed)&&p.includes('not cited')));}
 // restored while an object is still damaged
 {const t=clone(),i=t.episodes.transitions.findIndex(x=>x.reason==='object-repaired');t.episodes.transitions.splice(i,1);
  assert.ok(recheckRecoveryEpisodes(t).some(p=>p.includes('restored')&&p.includes('not every object')));}
});

// D5-1b: removed 'write nothing else' (no rule without episodes; under v2 their experiences weigh the candidates) and the save in
// an ordinary year (v11, D5-3a); what stays is that such a year is committed and the world continues the same.
test('recovery episodes: an ordinary year (no branch pending) with one active is committed; the world continues the same', async () => {
 let w=await createRuleWorld(23);
 while(!(w.terrain.review.state.episodes?.active?.recovery&&!w.terrain.review.state.pending))w=w.terrain.review.state.pending?await chooseRuleWorld(w,'random'):await advanceRuleWorld(w,1,'automatic');
 const s=w.terrain.review.state;assert.equal(s.episodes.committedThrough,s.year);
 const on=async x=>(await advanceRuleWorld(x,200,'automatic')).terrain.review.state;
 assert.equal(JSON.stringify(await on(w)),JSON.stringify(await on(w)));
});
