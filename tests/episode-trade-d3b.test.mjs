import test from 'node:test';
import assert from 'node:assert/strict';
import {TRADE_EPISODE_D3B,EPISODE_TRADE_D3B} from '../dist/story/episode-trade.js';
import {links} from '../dist/story/regional-economy.js';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episodes.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';
import {recheckTradeEpisodes,TRADE_RECHECK} from '../scripts/lib/history40-trade.mjs';

// Issue #40 D3b: the trade system on the episode frame, checked against what it cites. D5-1b: production worlds of
// civilization-rule-v2 (all four episode systems run together). In 71 of its worlds (seeds 1–70 and 186, 2500–3000 years)
// no trade episode failed with supply-still-short and none ran the quiet open-route course of the former trade-153: those
// assertions were removed. Seed 66 has the other kinds; seed 11's trade-244 is a joint upkeep that lapsed.
async function to(seed,years){
 const captures=[],o={economy:c=>captures.push(c)};let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<years||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random',o):await advanceRuleWorld(w,years-s.year,'stop',o);}
 return {w,s:w.terrain.review.state,captures};
}
const memo=new Map(),once=(seed,years)=>{const k=seed+':'+years;if(!memo.has(k))memo.set(k,to(seed,years));return memo.get(k);};
const kindsOf=s=>new Set(s.episodes.transitions.map(t=>t.kind+(t.reason?':'+t.reason:'')));

test('trade episodes: the re-check uses the same thresholds as the definition', () => {
 const D=TRADE_EPISODE_D3B;
 assert.deepEqual(TRADE_RECHECK,{recent:D.recentTradeYears,stable:D.stableYears,failure:D.failureYears,convert:D.convertYears,abandon:D.abandonYears,coverage:D.coverage,recovery:D.recoveryYears});
});

test('trade episodes: a closure reopens, trade resumes and the relation settles; another means is tried', async () => {
 const {s,captures}=await once(66,3000);
 checkEpisodeHistory(s);
 assert.deepEqual(recheckTradeEpisodes(s,captures,links),[]);
 const kinds=kindsOf(s);
 for(const k of ['started','reassessed:route-closed','reassessed:route-reopened','reassessed:trade-resumed','resolved:relation-stable','response-started:local-storage'])assert.ok(kinds.has(k),k);
 const episodes=episodesAt(s,3000).filter(e=>e.kind==='trade');
 assert.ok(episodes.some(e=>e.status==='resolved'&&!e.transitions.some(t=>t.kind.startsWith('response'))),'a relation settles without a response');
 const origins=episodes.flatMap(e=>e.originRecordIds);assert.equal(new Set(origins).size,origins.length);
});

test('trade episodes: joint upkeep starts an episode, is the response, and its lapse is the failure', async () => {
 const {s,captures}=await once(11,700);
 checkEpisodeHistory(s);
 assert.deepEqual(recheckTradeEpisodes(s,captures,links),[]);
 const e=episodesAt(s,700).find(e=>e.id==='trade-244');assert.ok(e);
 // the upkeep is tried twice: each lapse is a failure, the trade resumes after each, and the relation settles
 assert.deepEqual(e.transitions.map(t=>t.kind+':'+(t.reason??'')),['started:','response-started:joint-upkeep','response-failed:upkeep-lapsed','reassessed:trade-resumed',
  'response-started:joint-upkeep','response-failed:upkeep-lapsed','reassessed:trade-resumed','resolved:relation-stable']);
 assert.match(s.history.find(r=>r.id===e.originRecordIds[0]).title,/が交易路を共同で維持する$/);
});

test('trade episodes: the re-check rejects a claim its sources do not support', async () => {
 const {s,captures}=await once(66,3000);
 const tamper=(year,f)=>captures.map(c=>c.year!==year?c:f(c));
 const reopened=s.episodes.transitions.find(t=>t.reason==='route-reopened');
 assert.ok(recheckTradeEpisodes(s,tamper(reopened.year,c=>({...c,routes:c.routes.map(r=>({...r,blocked:true}))})),links).some(p=>p.includes('route-reopened')));
 const resumed=s.episodes.transitions.find(t=>t.reason==='trade-resumed'),episode=resumed.episodeId;
 const since=s.episodes.transitions.filter(t=>t.episodeId===episode&&t.year<resumed.year).at(-1).year;
 const silent=captures.map(c=>c.year>=since&&c.year<=resumed.year?{...c,traded:c.traded.map(()=>0)}:c);
 assert.ok(recheckTradeEpisodes(s,silent,links).some(p=>p.includes('trade-resumed')));
 // (D5-1b: the tampered supply-still-short failure was removed: no production world has one)
 const started=s.episodes.transitions.find(t=>t.kind==='started'&&/往来が途絶える$/.test(s.history.find(r=>r.id===t.evidence[0].id).title));
 const never=captures.map(c=>c.year>started.year-20&&c.year<=started.year?{...c,traded:c.traded.map(()=>0)}:c);
 assert.ok(recheckTradeEpisodes(s,never,links).some(p=>p.includes('no trade in 20 years')));
});

// D5-1b: removed 'trade episodes write nothing else' (compared with a world without episodes; no such rule exists any more,
// and under v2 the episodes' experiences weigh the candidates).

test('trade episodes: after a failure, 50 years without another response while trade has not resumed is the abandonment', async () => {
 // No world of the trials meets this (D3b §6): every failed upkeep was followed by trade or a new agreement. The
 // definition is given the year of a real failure (seed 11, trade-244; was seed 20's trade-606 under the
 // former rule) carried on with nothing recorded after it:
 // the routes concerned stay closed, nothing trades, and no agreement or granary is recorded.
 const {s}=await once(11,700);
 const e=episodesAt(s,700).find(e=>e.id==='trade-244'),failed=e.transitions.find(t=>t.kind==='response-failed');
 const definition=EPISODE_TRADE_D3B.definitions.find(d=>d.kind==='trade');
 const active={id:e.id,kind:'trade',startedYear:e.startedYear,originRecordIds:e.originRecordIds,lastChangedYear:failed.year,response:'failed',transitions:3,state:{...failed.state,phase:'closed',since:failed.year}};
 const routes=new Set(failed.state.routes),history=s.history.filter(r=>r.year<=failed.year);
 const yearOf=year=>{
  const state={...s,year,history,economy:{...s.economy,routes:s.economy.routes.map((r,j)=>routes.has(j)?{...r,blocked:true,tradeYears:r.tradeYears.map(()=>false)}:r),
   districts:s.economy.districts.map(d=>({...d,shortageYears:0}))}};
  const byId=new Map(history.map(r=>[r.id,r]));
  return {year,state,records:[],record:id=>byId.get(id)};
 };
 assert.equal(definition.advance(yearOf(failed.year+TRADE_RECHECK.abandon-1),active),null);
 const p=definition.advance(yearOf(failed.year+TRADE_RECHECK.abandon),active);
 assert.equal(p?.kind,'abandoned');assert.equal(p.reason,'no-response-after-failure');
 // a new agreement on a route concerned is another response: no abandonment
 const j=[...routes][0],agreement={id:'x-1',year:failed.year+10,tag:'交易',title:`${['川辺','丘陵','入り江'][links[j].from]}と${['川辺','丘陵','入り江'][links[j].to]}が交易路を共同で維持する`,body:'',causes:[],important:true};
 const y=yearOf(failed.year+TRADE_RECHECK.abandon);y.state.history=[...history,agreement];
 assert.equal(definition.advance(y,active)?.kind,'response-started');
 // trading again (the phase) is not abandoned either
 assert.equal(definition.advance(yearOf(failed.year+TRADE_RECHECK.abandon),{...active,state:{...active.state,phase:'trading',since:failed.year+TRADE_RECHECK.abandon-5}}),null);
});

test('trade re-check: it accepts a true abandonment and rejects a false one', async () => {
 // the history of seed 11 to the year of trade-244's failure (D5-1b; was seed 20's trade-606), carried on 50 years with nothing recorded: the routes
 // concerned stay blocked and nothing trades (the captures of those years say so)
 const {s:full}=await once(11,700);
 const failed=full.episodes.transitions.find(t=>t.episodeId==='trade-244'&&t.kind==='response-failed'),F=failed.year,A=F+TRADE_RECHECK.abandon;
 const {s,captures}=await to(11,F);
 const routes=new Set(failed.state.routes),last=captures.at(-1);
 const quiet=Array.from({length:A-F},(_,k)=>({...last,year:F+1+k,traded:last.traded.map(()=>0),routes:last.routes.map((r,j)=>routes.has(j)?{...r,blocked:true}:r)}));
 const caps=[...captures.map(c=>c.year>F-1&&c.year<=F?{...c,routes:c.routes.map((r,j)=>routes.has(j)?{...r,blocked:true}:r)}:c),...quiet];
 const abandon=year=>({id:`${s.episodes.transitions.length}`,episodeId:'trade-244',episodeKind:'trade',year,kind:'abandoned',reason:'no-response-after-failure',
  evidence:[{type:'ledger',key:'episode.trade.failed',year:F}],state:failed.state});
 const withEnd=(year,extra=[])=>{const t=structuredClone(s);t.history.push(...extra);t.episodes.transitions.push(abandon(year));return t;};
 const own=ps=>ps.filter(p=>p.includes('no-response-after-failure'));
 const failedPhase=failed.state.phase;
 assert.ok(['closed','open'].includes(failedPhase),failedPhase);
 assert.deepEqual(own(recheckTradeEpisodes(withEnd(A),caps,links)),[]);
 assert.ok(own(recheckTradeEpisodes(withEnd(A-1),caps,links)).some(p=>p.includes('before 50 years')));
 // a new agreement on a route concerned since the failure: the abandonment is false
 const j=[...routes][0],P=['川辺','丘陵','入り江'];
 const agreement={id:`${F+10}-x`,year:F+10,tag:'交易',title:`${P[links[j].from]}と${P[links[j].to]}が交易路を共同で維持する`,body:'',causes:[],important:true};
 assert.ok(own(recheckTradeEpisodes(withEnd(A,[agreement]),caps,links)).some(p=>p.includes('a response was recorded')));
 // the routes reopened and traded again: the abandonment is false
 const open=caps.map(c=>c.year<=F?c:{...c,traded:c.traded.map((v,k)=>routes.has(k)?1:v),routes:c.routes.map(r=>({...r,blocked:false}))});
 assert.ok(own(recheckTradeEpisodes(withEnd(A),open,links)).length>0);
});
