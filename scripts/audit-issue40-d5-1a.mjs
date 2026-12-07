// Issue #40 D5-1a (docs/issue40-d5-design.md §3.3, §14): the production entry civilization-rule-v2 against the review
// path of the same rule (createReviewWorld / advanceReviewWorld / chooseReviewWorld with the adopted review name).
//
// Compared (Human review §13.2): the world's parts one by one — rng state, civilization state, chronicle, episodes,
// housing, public spaces, observation ledgers, regional economy, society, memory, decisions, architecture ledger,
// vegetation / environment, economic coupling, terrain history and development, irrigation, the rest of the review world —
// and the whole world; the review-only key the world carries. Nothing else is excluded. The only thing that differs by
// construction is the review save's operation log, which lives in the review module and is not part of the world.
//
//  SET=A : acceptance 1..10 per biome (70, the D4d worlds), to 5000, both paths, every 1000 years; the entry's final
//          state hash also against the D4d selection run (artifacts/history40-d4d-gallery/select/selection.json).
//  SET=B : tuning 1..10 per biome (70), the same.
//  SET=C : the first tuning world of each biome (7), to 3000, in detail:
//          C1 one go ('automatic', stopping only at the marks) and chunked (seeded uneven steps of 1..97 years), both
//             paths: at the marks, and for the chunked run after every step;
//          C2 'stop' at every choice: the pending state, then the observer's choice (an index) and the people's own
//             ('random') in turn, the state after each, both paths;
//          C3 'stop' with stopAtNewRecord (the UI's stepping), against the review event policy with the same options;
//          C4 past observation: the scenes (3 districts) and E1 at sample years, from the final world and from the world
//             stopped there, for both paths.
// Env: SET=A|B|C, HISTORY40_D5_SHARD=i/n, HISTORY40_D5_MERGE=n, HISTORY40_D5_OUT (default artifacts/history40-d5-1a),
//      HISTORY40_D5_QUICK=1 (1 world per biome, short).
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {allocateSeeds} from './lib/history40-measures.mjs';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,reviewEventPolicyInternal} from '../dist/story/review-save-d2b.js';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World,CIVILIZATION_RULE_V2_REVIEW_NAME,CIVILIZATION_RULE_V2_ID} from '../dist/story/civilization-rule-v2.js';
import {advanceArchitectureWorld,chooseArchitectureWorld} from '../dist/architecture/production-v1.js';
import {reviewOnlyWorldKeyInternal} from '../dist/story/event-policy-d2a-review.js';
import {architectureProductionSession,observeWorldSession} from '../dist/story/world-session.js';
import {associationsE1} from '../dist/story/association-e1-review.js';

const SET=process.env.SET??'C',quick=process.env.HISTORY40_D5_QUICK==='1',OUT=process.env.HISTORY40_D5_OUT??'artifacts/history40-d5-1a';
if(!['A','B','C'].includes(SET))throw Error('SET');
const [shard,shards]=(process.env.HISTORY40_D5_SHARD??'0/1').split('/').map(Number),MERGE=process.env.HISTORY40_D5_MERGE?Number(process.env.HISTORY40_D5_MERGE):null;
const HORIZON=quick?600:SET==='C'?3000:5000,STEP=quick?200:1000,NAME=CIVILIZATION_RULE_V2_REVIEW_NAME;
const sha=s=>createHash('sha256').update(s).digest('hex'),J=x=>JSON.stringify(x);
const fails=[];const check=(ok,m)=>{if(!ok){fails.push(m);if(fails.length<=30)console.error('FAIL',m);}return ok;};
const allocation=allocateSeeds({tuning:10,acceptance:20});
const group=SET==='A'?'acceptance':'tuning',per=quick?1:SET==='C'?1:10;
const cases=BIOME_KINDS.flatMap(b=>allocation.biomes[b][group].slice(0,per).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));

/** The parts of a world, each hashed (the comparison units; §13.2). */
export function parts(w){const t=w.terrain,s=t.review.state,{state:_s,...reviewRest}=t.review;
 return {rng:String(s.rngState),state:sha(J(s)),chronicle:sha(J(s.history)),episodes:sha(J(s.episodes??null)),housing:sha(J(s.housing??null)),publicSpaces:sha(J(s.publicSpaces??null)),
  observation:sha(J(s.observation??null)),economy:sha(J(s.economy??null)),society:sha(J(s.society??null)),memory:sha(J(s.memory??null)),decisions:sha(J(s.decisions)),pending:sha(J(s.pending)),
  architecture:sha(J(w.architecture)),vegetation:sha(J(t.vegetation??null)),environment:sha(J(t.environment??null)),economicCoupling:sha(J(t.economicCoupling??null)),
  terrainHistory:sha(J(t.terrainHistory??null)),terrainDevelopment:sha(J(t.terrainDevelopment??null)),irrigation:sha(J(t.irrigation??null)),reviewRest:sha(J(reviewRest)),
  world:sha(J(w)),reviewKey:keyOf(w,s.year),year:s.year,pendingYear:!!s.pending};}
// The review-only mark is held on the terrain world (terrain-production-progression-v1). An advanced world must carry it.
function keyOf(w,year){const k=reviewOnlyWorldKeyInternal(w.terrain)??null;if(year>0)check(typeof k==='string'&&k.length>0,`the world of year ${year} carries no review-only key`);return k;}
const diff=(a,b)=>Object.keys(a).filter(k=>a[k]!==b[k]);
const pend=w=>w.terrain.review.state.pending;

// the two paths as the same set of operations
const REVIEW={create:s=>createReviewWorld(s,NAME),advance:(w,n,c)=>advanceReviewWorld(w,n,c),choose:(w,i)=>chooseReviewWorld(w,i)};
const ENTRY={create:s=>createCivilizationV2World(s),advance:(w,n,c,o)=>advanceCivilizationV2World(w,n,c,o??{}),choose:(w,i)=>chooseCivilizationV2World(w,i)};
// the review event policy with options the review module does not pass (stopAtNewRecord): the same policy object kind
const REVIEW_POLICY={create:s=>createReviewWorld(s,NAME),advance:(w,n,c,o)=>advanceArchitectureWorld(w,n,c,o??{},undefined,reviewEventPolicyInternal(NAME)),choose:(w,i)=>chooseArchitectureWorld(w,i,reviewEventPolicyInternal(NAME))};

/** Automatic (the people choose), to `to`, recording every mark; `steps` gives the advance sizes (one go when absent). */
async function automatic(P,seed,to,marks,steps){let w=await P.create(seed);const rec=[[0,parts(w)]],at=new Map([[0,w]]),all=[];let k=0;
 const want=new Set(marks);
 while(w.terrain.review.state.year<to||pend(w)){const s=w.terrain.review.state;
  if(s.pending){w=await P.choose(w,'random');continue;}
  const nextMark=[...want].filter(m=>m>s.year).sort((a,b)=>a-b)[0]??to;let n=Math.min(to,nextMark)-s.year;if(steps)n=Math.min(n,steps(k++));
  w=await P.advance(w,n,'automatic');const y=w.terrain.review.state.year;if(steps)all.push([y,parts(w)]);if(!pend(w)&&want.has(y)&&!at.has(y)){rec.push([y,parts(w)]);at.set(y,w);}}
 return {w,rec,at,all};}
/** 'stop' at every choice: the pending state, then alternately the observer's index and the people's choice. */
async function stopping(P,seed,to,options){let w=await P.create(seed);const rec=[['create',0,parts(w)]];let n=0;
 while(w.terrain.review.state.year<to||pend(w)){const s=w.terrain.review.state;
  if(s.pending){const idx=n++%2===0?(s.year%s.pending.options.length):'random';rec.push(['pending',s.year,parts(w)]);w=await P.choose(w,idx);rec.push(['chosen:'+(idx==='random'?'people':'observer'),w.terrain.review.state.year,parts(w)]);continue;}
  w=await P.advance(w,to-s.year,'stop',options);rec.push(['advance',w.terrain.review.state.year,parts(w)]);}
 return {w,rec};}
const cmpSeq=(id,label,a,b)=>{check(a.length===b.length,`${id} ${label}: ${a.length} vs ${b.length} steps`);let first=null,same=0;
 for(let i=0;i<Math.min(a.length,b.length);i++){const x=a[i].at(-1),y=b[i].at(-1),d=diff(x,y);if(d.length||J(a[i].slice(0,-1))!==J(b[i].slice(0,-1))){first??={i,step:a[i].slice(0,-1),other:b[i].slice(0,-1),parts:d};}else same++;}
 check(first===null,`${id} ${label}: first difference ${J(first)}`);return {steps:a.length,same,first};};
// seeded uneven steps for the chunked run (fixed before the run)
const stepper=seed=>{let x=seed>>>0||1;return ()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return 1+x%97;};};
const sceneOf=(w,y)=>{const sess=architectureProductionSession(w);return [0,1,2].map(i=>sha(J(observeWorldSession(sess,y,i))));};

async function runAB(c,dSel){const marks=Array.from({length:HORIZON/STEP},(_,k)=>(k+1)*STEP),t0=performance.now();
 const r=await automatic(REVIEW,c.seed,HORIZON,marks),e=await automatic(ENTRY,c.seed,HORIZON,marks);
 const cmp=cmpSeq(c.id,'one go',r.rec,e.rec),fin=parts(e.w);
 const d4d=dSel?.get(c.id)??null;if(d4d)check(fin.state===d4d,`${c.id}: the entry's 5000-year state differs from the D4d selection run`);
 return {id:c.id,seed:c.seed,marks:r.rec.map(([y])=>y),cmp,final:{state:fin.state,world:fin.world,rng:fin.rng,reviewKey:fin.reviewKey},d4d:d4d===null?null:fin.state===d4d,ms:Math.round(performance.now()-t0)};}

async function runC(c){const t0=performance.now(),marks=[100,500,1000,1500,2000,2500].filter(y=>y<HORIZON).concat(quick?[]:[]);
 const out={id:c.id,seed:c.seed};
 // C1
 const r1=await automatic(REVIEW,c.seed,HORIZON,marks),e1=await automatic(ENTRY,c.seed,HORIZON,marks),e1c=await automatic(ENTRY,c.seed,HORIZON,marks,stepper(c.seed)),r1c=await automatic(REVIEW,c.seed,HORIZON,marks,stepper(c.seed));
 out.c1={oneGo:cmpSeq(c.id,'C1 one go',r1.rec,e1.rec),chunked:cmpSeq(c.id,'C1 chunked',r1c.rec,e1c.rec),chunkedEveryStep:cmpSeq(c.id,'C1 chunked every step',r1c.all,e1c.all),chunkedVsOneGo:cmpSeq(c.id,'C1 entry chunked vs one go',e1.rec,e1c.rec)};
 out.initial=r1.rec[0][1].world===e1.rec[0][1].world;check(out.initial,`${c.id}: the initial worlds differ`);
 // C2
 const r2=await stopping(REVIEW,c.seed,HORIZON),e2=await stopping(ENTRY,c.seed,HORIZON);
 out.c2={...cmpSeq(c.id,'C2 stop',r2.rec,e2.rec),pendings:e2.rec.filter(x=>x[0]==='pending').length,observer:e2.rec.filter(x=>x[0]==='chosen:observer').length,people:e2.rec.filter(x=>x[0]==='chosen:people').length};
 // C3
 const r3=await stopping(REVIEW_POLICY,c.seed,HORIZON,{stopAtNewRecord:true}),e3=await stopping(ENTRY,c.seed,HORIZON,{stopAtNewRecord:true});
 out.c3={...cmpSeq(c.id,'C3 stopAtNewRecord',r3.rec,e3.rec),pendings:e3.rec.filter(x=>x[0]==='pending').length};
 // C4: past observation (scenes, E1) at the marks, from the final world and from the world stopped there
 const years=[0,...marks];out.c4=[];
 for(const y of years){const sR=sceneOf(r1.w,y),sE=sceneOf(e1.w,y),sStop=sceneOf(e1.at.get(y),y);
  const eR=sha(J(associationsE1(r1.w.terrain.review.state,y))),eE=sha(J(associationsE1(e1.w.terrain.review.state,y))),eStop=sha(J(associationsE1(e1.at.get(y).terrain.review.state,y)));
  const row={year:y,scenesReviewVsEntry:J(sR)===J(sE),scenesFinalVsStopped:J(sE)===J(sStop),e1ReviewVsEntry:eR===eE,e1FinalVsStopped:eE===eStop};out.c4.push(row);
  check(row.scenesReviewVsEntry&&row.scenesFinalVsStopped&&row.e1ReviewVsEntry&&row.e1FinalVsStopped,`${c.id} C4 ${y}: ${J(row)}`);}
 // the stepped worlds end where the one-go world ends
 check(parts(e2.w).year===HORIZON&&parts(e1.w).world===parts(e1c.w).world,`${c.id}: the chunked entry world differs at the end`);
 out.ms=Math.round(performance.now()-t0);return out;}

async function main(){
 await mkdir(`${OUT}/${SET}`,{recursive:true});
 if(MERGE!==null){const rows=[],all=[],metas=[];for(let i=0;i<MERGE;i++){const f=`${OUT}/${SET}/shard-${i}.json`;if(!existsSync(f)){all.push(`shard ${i} is missing`);continue;}const x=JSON.parse(await readFile(f,'utf8'));rows.push(...x.rows);all.push(...x.fails);metas.push(x.meta);}
  // §15.2: refuse a missing or duplicated world and shards of another commit, quick mode or shard count
  for(const [i,m] of metas.entries()){if(!m||J({...m,shard:0})!==J({...metas[0],shard:0})||m.shards!==MERGE)all.push(`shard ${i}: ${J(m)} does not match ${J(metas[0])} merged as ${MERGE}`);}
  for(const c of cases){const n=rows.filter(r=>r.id===c.id).length;if(n!==1)all.push(`${c.id}: ${n} rows (exactly one expected)`);}
  for(const r of rows){if(!cases.some(c=>c.id===r.id))all.push(`${r.id}: not a world of set ${SET}`);if(r.status==='failed')all.push(`${r.id}: failed`);}
  rows.sort((a,b)=>cases.findIndex(c=>c.id===a.id)-cases.findIndex(c=>c.id===b.id));
  const results={set:SET,rule:CIVILIZATION_RULE_V2_ID,reviewName:NAME,horizon:HORIZON,group,cases:cases.map(c=>c.id),rows:rows.map(({ms,...r})=>r),fails:all};
  const json=J(results);
  await writeFile(`${OUT}/${SET}/report.json`,J({resultsSha256:sha(json),commit:execSync('git rev-parse HEAD').toString().trim(),node:process.version,generated:new Date().toISOString(),totalMs:rows.reduce((a,r)=>a+(r.ms??0),0),...results},null,1));
  console.log(SET,'rows',rows.length,'fails',all.length,'resultsSha256',sha(json));if(all.length)process.exitCode=1;return;}
 const dSel=SET==='A'&&!quick&&existsSync('artifacts/history40-d4d-gallery/select/selection.json')?new Map(JSON.parse(await readFile('artifacts/history40-d4d-gallery/select/selection.json','utf8')).worlds.map(r=>[r.id,r.stateSha])):null;
 if(SET==='A'&&!quick&&!dSel)console.error('note: the D4d selection is not here; the entry is compared with the review path only');
 const rows=[];
 for(const [k,c] of cases.entries()){if(k%shards!==shard)continue;
  try{const r=SET==='C'?await runC(c):await runAB(c,dSel);rows.push(r);console.log(c.id,'ok',r.ms);}
  catch(e){check(false,`${c.id} failed: ${e?.stack??e}`);rows.push({id:c.id,status:'failed',error:String(e?.stack??e)});}}
 await writeFile(`${OUT}/${SET}/shard-${shard}.json`,J({meta:{commit:execSync('git rev-parse HEAD').toString().trim(),quick,shard,shards,node:process.version},rows,fails}));console.log('shard',shard,'fails',fails.length);if(fails.length)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop()))await main();
