import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {housingAt} from '../dist/story/housing-history.js';
import {recordedEnvironmentStateInternal} from '../dist/irrigation/production-history-v1.js';
import {links} from '../dist/story/regional-economy.js';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episode-d2c-review.js';
import {phasesAt,linksAt} from '../dist/story/episode-phases-d3e-review.js';
import {checkObservation} from '../scripts/lib/history40-observation.mjs';
import {recheckFoodEpisodes} from '../scripts/lib/history40-food.mjs';
import {recheckTradeEpisodes} from '../scripts/lib/history40-trade.mjs';
import {recheckRecoveryEpisodes} from '../scripts/lib/history40-recovery.mjs';
import {recheckSocietyEpisodes} from '../scripts/lib/history40-society.mjs';

// Issue #40 D4b (comparison review Q5): controlled cases on the full path (never natural runs, never counted with them).
// One district's land yields nothing in the years 300..899: it shrinks, empties, stays empty while its land cannot
// feed anyone, and is settled again once it can. Seed 11 (steppe-1).
const P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-',NAMES=['川辺','丘陵','入り江'],SITES=['river-bank','hill-side','coast-inlet'];

async function run(policy,until,stopAt,SEED=11){
 const captures=[],o={economy:x=>captures.push(x)};let w=await createReviewWorld(SEED,policy),snapshot=null;
 const go=async to=>{while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,to-s.year,'automatic',o);}};
 if(stopAt){await go(stopAt);const s=w.terrain.review.state;snapshot={year:s.year,observation:JSON.stringify(observationAt(s.observation,s.year)),episodes:JSON.stringify(episodesAt(s,s.year)),
  history:JSON.stringify(s.history.filter(h=>h.year<=s.year)),world:w};}
 await go(until);return {w,s:w.terrain.review.state,captures,snapshot};
}
const recordsOf=(s,re)=>s.history.filter(h=>re.test(h.title));

test('controlled case (the reviewed rounding): a district losing its whole harvest stops at 20 people and never empties', async () => {
 const {s}=await run(P+'p134-control-hills',950);
 // round(20 × 0.975) = round(19.5) = 20: under 20 is never reached by P1 alone, so P4's emptying cannot follow
 const hills=Array.from({length:300},(_,k)=>observationAt(s.observation,600+k).residents[1].population);
 assert.ok(Math.min(...hills)===20&&Math.max(...hills)<=25,JSON.stringify([Math.min(...hills),Math.max(...hills)]));// events may add a person or two; nothing takes it under 20
 assert.equal(recordsOf(s,/に人が住まなくなる$/).length,0);
});

for(const [name,d,seed] of [['river-up',0,11],['hills-up',1,11],['coast-up',2,11],['river-up',0,23]])test(`controlled case ${name} (seed ${seed}): emptying, the long empty years and resettlement through every layer`, async () => {
 const H=1300;
 const probe=await run(P+`p134-control-${name}`,H,undefined,seed);
 const emptied=recordsOf(probe.s,new RegExp(`^${NAMES[d]}に人が住まなくなる$`)),resettled=recordsOf(probe.s,new RegExp(`^${NAMES[d]}に再び人が住む$`));
 assert.equal(emptied.length,1);assert.equal(resettled.length,1);
 const E=emptied[0].year,R=resettled[0].year,M=Math.floor((E+R)/2);
 assert.ok(E>300&&E<900&&R>=900&&R-E>=300,`emptied ${E}, resettled ${R}`);
 // the same world again, stopping in the middle of the empty years (past observation and determinism)
 const r=await run(P+`p134-control-${name}`,H,M,seed),{s,w,captures}=r;
 assert.equal(JSON.stringify(s),JSON.stringify(probe.s),'deterministic');
 const at=y=>observationAt(s.observation,y).residents.map(x=>x.population);
 const capture=y=>captures.find(c=>c.year===y);

 // --- people: every year the districts sum to the civilization; the district is 0 exactly from E to R−1 ---
 const totals=populationTotalsBetween(s.observation,0,H);
 for(let y=1;y<=H;y++)assert.equal(at(y).slice(0,3).reduce((a,b)=>a+b,0),totals[y].population,`sum ${y}`);
 for(let y=E;y<R;y++)assert.equal(at(y)[d],0,`empty ${y}`);
 assert.ok(at(E-1)[d]>0);// the year before: still inhabited (the year E's growth takes it under 20)
 const out=capture(E).moves.filter(m=>m.kind==='emptied'),back=capture(R).moves.filter(m=>m.kind==='resettled');
 assert.equal(out.length,1);assert.equal(out[0].from,d);assert.ok(out[0].amount>0&&out[0].amount<20);assert.equal(back.length,1);assert.equal(back[0].to,d);
 assert.ok(back[0].amount>=20&&back[0].amount<=120);assert.equal(at(R)[d],back[0].amount);
 assert.ok(emptied[0].body.includes(`${out[0].amount}人`)&&emptied[0].body.includes(NAMES[out[0].to]));
 assert.ok(resettled[0].body.includes(`${back[0].amount}人`)&&resettled[0].body.includes(NAMES[back[0].from]));
 assert.ok(resettled[0].relatedIds.includes(emptied[0].id),'the resettlement cites the emptying');
 // nobody arrives in an empty district by an ordinary move, and nothing grows from 0
 for(let y=E+1;y<R;y++)assert.equal(capture(y).moves.filter(m=>m.to===d).length,0,`move into the empty district ${y}`);

 // --- economy: no harvest while the land yields nothing; nothing produced, imported or traded while empty ---
 for(let y=300;y<900;y++)assert.equal(capture(y).economy.harvest[d],0,`harvest ${y}`);
 for(let y=E+1;y<R;y++){const c=capture(y);assert.equal(c.economy.imports[d],0);links.forEach((l,i)=>{if(l.from===d||l.to===d)assert.equal(c.traded[i],0,`trade ${y}`);});}
 // the architecture's interaction ledger keeps both moves (people moving between districts)
 const mig=w.architecture.interaction.migrations;
 assert.ok(mig.some(([y,f,t,n])=>y===E&&f===d&&n===out[0].amount)&&mig.some(([y,f,t,n])=>y===R&&t===d&&n===back[0].amount));

 // --- settlement, buildings, practices: nothing in use while empty; reuse only after people return ---
 const site=siteAt(s.observation.sites,d,R-1);
 assert.equal(site.inhabited,false);assert.equal(site.scale,0);
 assert.ok(site.buildings.length>0&&site.buildings.every(b=>b.condition==='ruined'),'every building out of use');
 assert.ok(s.society.sites[d]&&siteAt(s.observation.sites,d,R-1).practices.every(p=>!p.active),'no active practice while empty');
 const local=s.history.filter(h=>h.title.startsWith(NAMES[d]));
 assert.equal(local.filter(h=>h.year>E&&h.year<R&&['building-built','building-reused','building-repaired'].includes(h.kind)).length,0);
 assert.equal(local.filter(h=>h.year>E&&h.year<R&&/が根づく$/.test(h.title)).length,0,'no practice takes root while empty');
 assert.ok(local.some(h=>h.year>R&&h.kind==='building-reused'),'buildings reused after resettlement');
 if(d===0)assert.ok(local.some(h=>h.year<E&&/が途絶える$/.test(h.title)),'the river\'s practices ended before it emptied');
 // D4b-2 review Q2: no rejoining, no practice taking root, no inheritance while nobody lives there; the burden and the
 // recovery are not counted (the society recheck re-derives the burden as 0 in an empty district)
 assert.equal(local.filter(h=>h.year>=E&&h.year<R&&/(再び共同の寄り合いに加わる|が根づく|を受け継ぐ|別の寄り合いを持つ)$/.test(h.title)).length,0,'no community decided while empty');
 // no event whose text needs the empty district (D2a requirements read only inhabited districts' buildings and community)
 const NEEDS=d===0?['first_port','flood','irrigation','dike','fish','fishing_ban','ferry']:d===2?['navigation']:[];
 assert.equal(s.history.filter(h=>h.year>E&&h.year<=R&&NEEDS.includes(h.kind)).length,0,'an event that needs the empty district');

 // --- housing: no occupied block while empty, nothing built or reused before people return ---
 assert.equal(housingAt(s.housing,R-1,SITES[d]).blocks.filter(b=>b.use==='occupied').length,0);
 assert.equal(s.housing.events.filter(e=>e.year>E&&e.year<R&&e.after.siteId===SITES[d]&&['built','reused','repaired'].includes(e.kind)).length,0);

 // --- vegetation and land use (#34's coupled environment): nothing cleared or newly used while empty; the patches
 //     of the district grow through the empty years ---
 const veg=w.terrain.vegetation,env=w.terrain.environment;
 assert.equal(veg.events.filter(e=>e.site===SITES[d]&&e.year>E&&e.year<R).length,0);
 assert.equal(env.uses.filter(u=>u.site===SITES[d]&&u.year>E&&u.year<R&&u.active).length,0);
 // the growth itself follows #34's long-term climate (it can fall in a drying century), so what is checked is the land
 // use: its accumulated effect on the patches (patch[2]) wears off while nobody farms there
 // the full path's environment is environment-irrigated-v1: read through its own reader (the coupled reader does not apply)
 const used=y=>recordedEnvironmentStateInternal(w.terrain,y).patches[SITES[d]].filter(Boolean).reduce((a,x)=>a+x[2],0);
 assert.ok(used(E)>0&&used(R-1)<used(E),`the land recovers from its use while nobody lives there (${used(E)} → ${used(R-1)})`);

 // --- the independent rechecks and the observation's checks ---
 checkEpisodeHistory(s);
 for(const [k,ps] of Object.entries({food:recheckFoodEpisodes(s,captures),trade:recheckTradeEpisodes(s,captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,captures)}))assert.deepEqual(ps,[],k);
 assert.deepEqual(checkObservation(s,H,phasesAt(s,H),linksAt(s,H),captures),[]);

 // --- past observation: the middle of the empty years reads the same after the resettlement ---
 const snap=r.snapshot;assert.equal(snap.year,M);
 assert.equal(JSON.stringify(observationAt(s.observation,M)),snap.observation);
 assert.equal(JSON.stringify(episodesAt(s,M)),snap.episodes);
 assert.equal(JSON.stringify(s.history.filter(h=>h.year<=M)),snap.history);

 // --- save and restore in the empty years, and after the resettlement: the same world, the same continuation ---
 for(const world of [snap.world,w]){
  const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(world))));
  assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(world.terrain.review.state));
  const next=async x=>{if(x.terrain.review.state.pending)x=await chooseReviewWorld(x,'random');return JSON.stringify((await advanceReviewWorld(x,60,'automatic')).terrain.review.state);};
  assert.equal(await next(restored),await next(world));
 }
});

test('controlled case hills-noroom-up (seed 11): the hills empty by their own decline, the river by a move; both paths recorded and resettled', async () => {
 const H=1300,r=await run(P+'p134-control-hills-noroom-up',H,700),{s,captures}=r;
 const capture=y=>captures.find(c=>c.year===y),at=y=>observationAt(s.observation,y).residents.map(x=>x.population);
 const rec=(d,t)=>s.history.filter(h=>h.title===`${NAMES[d]}に${t}`);
 const [river]=rec(0,'人が住まなくなる'),[hills]=rec(1,'人が住まなくなる'),[riverBack]=rec(0,'再び人が住む'),[hillsBack]=rec(1,'再び人が住む');
 assert.ok(river&&hills&&riverBack&&hillsBack);
 // the river: by a move (P4) to the coast; the hills: by decline (no room at the river), with no move of theirs that year
 assert.ok(river.causes.includes('隣の地区への移住')&&capture(river.year).moves.some(m=>m.kind==='emptied'&&m.from===0));
 assert.deepEqual(hills.causes,['人口の減少']);assert.match(hills.body,/移り住んだ記録はない/);
 assert.equal(capture(hills.year).moves.filter(m=>m.from===1||m.to===1).length,0,'no move of the hills in the year they emptied');
 assert.ok(at(hills.year-1)[1]>0&&at(hills.year)[1]===0);
 // each resettlement cites the record of how its district emptied
 assert.ok(riverBack.relatedIds.includes(river.id)&&hillsBack.relatedIds.includes(hills.id));
 // nobody is put into an empty district (no floor, no growth, no move) until its resettlement
 for(let y=hills.year;y<hillsBack.year;y++)assert.equal(at(y)[1],0,`hills ${y}`);
 for(let y=river.year;y<riverBack.year;y++)assert.equal(at(y)[0],0,`river ${y}`);
 for(let y=1;y<=H;y++)assert.equal(at(y).slice(0,3).reduce((a,b)=>a+b,0),populationTotalsBetween(s.observation,y,y)[0].population);
 // the checks, the past and a save in the empty years
 checkEpisodeHistory(s);
 for(const [k,ps] of Object.entries({food:recheckFoodEpisodes(s,captures),trade:recheckTradeEpisodes(s,captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,captures)}))assert.deepEqual(ps,[],k);
 assert.deepEqual(checkObservation(s,H,phasesAt(s,H),linksAt(s,H),captures),[]);
 assert.equal(JSON.stringify(observationAt(s.observation,700)),r.snapshot.observation);
 assert.equal(JSON.stringify(s.history.filter(h=>h.year<=700)),r.snapshot.history);
 const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(r.snapshot.world))));
 assert.equal(JSON.stringify(restored.terrain.review.state),JSON.stringify(r.snapshot.world.terrain.review.state));
});

test('controlled case C1 isolate-hills (tundra-7, seed 126): a small district with no trade for 3000 years keeps its people', async () => {
 const H=3400,r=await run(P+'p134-L1-up-C1-control-isolate-hills',H,1800,126),{s,captures}=r;
 const capture=y=>captures.find(c=>c.year===y),at=y=>observationAt(s.observation,y).residents.map(x=>x.population);
 const route=links.findIndex(l=>(l.from===0&&l.to===1)||(l.from===1&&l.to===0));
 for(let y=300;y<3300;y++){const c=capture(y);
  assert.equal(c.traded[route],0,`trade ${y}`);assert.equal(c.economy.imports[1],0,`imports ${y}`);// no aid by trade
  assert.ok(at(y)[1]>=1000,`the hills ${y}: ${at(y)[1]}`);}
 assert.equal(s.history.filter(h=>/^丘陵に人が住まなくなる$/.test(h.title)).length,0);
 assert.ok(s.history.some(h=>h.year===300&&h.title==='川辺と丘陵を結ぶ往来が途絶える'));
 const cov=captures.filter(c=>c.year>=1000&&c.year<3300).map(c=>c.economy.districts[1].coverage);
 assert.ok(cov.reduce((a,b)=>a+b,0)/cov.length>.9,'the hills feed themselves on average');
 // the civilization never needs the floor
 for(let y=1;y<=H;y++)assert.ok(at(y).slice(0,3).reduce((a,b)=>a+b,0)>60);
 checkEpisodeHistory(s);
 for(const [k,ps] of Object.entries({food:recheckFoodEpisodes(s,captures),trade:recheckTradeEpisodes(s,captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,captures)}))assert.deepEqual(ps,[],k);
 assert.deepEqual(checkObservation(s,H,phasesAt(s,H),linksAt(s,H),captures),[]);
 assert.equal(JSON.stringify(s.history.filter(h=>h.year<=1800)),r.snapshot.history);
});
