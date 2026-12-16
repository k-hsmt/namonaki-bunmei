// Issue #40 D5-4a (docs/issue40-d5-design.md §48, §9, §13.6): the long-world acceptance audit of civilization-rule-v2.
//
// Production path only: the entry (src/story/civilization-rule-v2.ts), the save (production-storage + world-save-v11), the
// readers (world session, observations, E1). No review module, no rule setting, no reference is recorded or changed.
//
// Worlds
//  SET=L     : L1 = acceptance 11..20 and L2 = acceptance 21..30 of each biome (140 worlds), the fixed table of §9.1
//              (checked against allocateSeeds before anything runs; no world is replaced or left out).
//  SET=PILOT : the first tuning world of each biome (7 worlds already used by references B and C): run time, size and the
//              behaviour of this script before set L.
// Each world, to 10000 years (people choose, 'random', at every choice):
//  B  advance in 25-year steps ('automatic'); at every 1000 years: save (prepareCheckedWorldSave), open the saved text
//     (openWorldSaveText + restoreWorldSaveV11), require the opened world to equal the saved one, and continue FROM THE
//     OPENED WORLD; heap after collection; the past-observation facts of that year (scenes of the 3 districts, E1,
//     observationAt, the records up to that year); exchange every 25 years (not in the ledger; for the D1 measures).
//  A  one go: advanceCivilizationV2World(w, 10000 - year, 'automatic') with the people's choices.
//  C  'stop' in seeded steps of 1..400 years; at the first 3 choices the pending world is saved and opened and the
//     choice is made in the opened world; the past-observation facts at some step ends (years that are not round).
//  The final worlds of A, B, C must be equal (every part); the facts of B and C must equal the same facts read from the
//  final world of A (past observation from the present).
//  Measures (no composite score, no rule change): measureCivilization (D1), the D4d selection measures over 1001..10000,
//  the #164 births (stage 6, same-year stage 6, holds) by the birth replica (checked against the ledger first), sizes,
//  times, the R1 key size at 10000 years, a few cross-checks of the state (records, institutions, population).
//  A failure (an exception, e.g. ArchitectureBirthHold) is recorded with its run, year and message; the world stays in the
//  report as failed and is never left out.
//
//   SET=PILOT|L HISTORY40_D54_SHARD=i/n node --expose-gc scripts/audit-issue40-d5-4-long.mjs
//   SET=PILOT|L HISTORY40_D54_MERGE=n   node scripts/audit-issue40-d5-4-long.mjs   -> artifacts/issue40-d5-4/<SET>/report.json
//  HISTORY40_D54_RESUME=1 keeps the worlds an earlier run of the same shard finished (its shard file) and runs the rest;
//  HISTORY40_D54_BUDGET_MIN=m starts no new world after m minutes. Each run of a shard is recorded in meta.runs (commit,
//  the tree of src, worlds); the merge requires one tree of src and one set of conditions over all runs. A world cut off
//  by a stopped process is not in the shard file and is run again from its start (the run is deterministic).
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {allocateSeeds} from './lib/history40-measures.mjs';
import {measureCivilization} from './lib/history40-civilization.mjs';
import {loadArchitecture,tracedBirths,checkReplica} from './lib/issue164-birth-trace.mjs';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World,CIVILIZATION_RULE_V2_ID} from '../dist/story/civilization-rule-v2.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../dist/story/world-save-v11.js';
import {architectureProductionSession,observeWorldSession} from '../dist/story/world-session.js';
import {observeGeneratedWorldSession,worldStructurePainter} from '../dist/story/world-view.js';
import {sceneMotionVisualKey} from '../dist/scene/motion-frame.js';
import {associationsE1} from '../dist/story/association-e1.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {lastObservedYear} from '../dist/story/civilization-state-read.js';

const SET=process.env.SET??'PILOT',OUT=`${process.env.HISTORY40_D54_OUT??'artifacts/issue40-d5-4'}/${SET}`;
if(!['PILOT','L'].includes(SET))throw Error('SET must be PILOT or L');
const [shard,shards]=(process.env.HISTORY40_D54_SHARD??'0/1').split('/').map(Number),MERGE=process.env.HISTORY40_D54_MERGE?Number(process.env.HISTORY40_D54_MERGE):null;
const HORIZON=Number(process.env.HISTORY40_D54_HORIZON??10000),STEP=25,MARK=1000,W0=1001;
const MARKS=Array.from({length:Math.floor(HORIZON/MARK)},(_,i)=>(i+1)*MARK);
const H=s=>createHash('sha256').update(s).digest('hex'),h=s=>H(s).slice(0,32);
// canonical JSON (keys sorted), the form the save commits to (compareRestoredWorldInternal): an opened world gives some
// objects their keys in another order, which is not part of the world's content
const J=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,ms=t=>Math.round(performance.now()-t);
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const fails=[];const check=(ok,m)=>{if(!ok){fails.push(m);if(fails.length<=40)console.error('FAIL',m);}return ok;};

// ---- the worlds ----
// §9.1 of docs/issue40-d5-design.md (L1 | L2), written out so that a change of the allocation is seen, never followed
const TABLE={desert:[[240,257,262,267,283,288,313,317,341,352],[357,363,385,421,439,452,459,473,496,500]],
 steppe:[[237,246,326,342,371,389,469,491,494,504],[517,539,542,574,590,592,612,635,651,664]],
 grassland:[[297,300,322,337,348,353,367,391,404,428],[448,470,489,522,537,584,598,613,619,626]],
 temperate_forest:[[150,153,175,185,198,217,226,244,255,272],[278,293,321,331,343,354,364,375,403,414]],
 tropical_rainforest:[[113,133,144,181,195,207,212,242,247,254],[280,301,320,370,379,386,408,416,434,458]],
 boreal_forest:[[221,224,231,241,264,282,291,305,308,335],[347,390,396,435,440,450,460,474,490,524]],
 tundra:[[284,307,329,339,366,382,418,445,476,487],[512,553,570,586,606,645,680,713,736,757]]};
const allocation=allocateSeeds({tuning:10,acceptance:30});
for(const b of BIOME_KINDS){const acc=allocation.biomes[b].acceptance;
 if(!TABLE[b]||J(acc.slice(10,20))!==J(TABLE[b][0])||J(acc.slice(20,30))!==J(TABLE[b][1]))throw Error(`${b}: the allocation differs from the fixed table of §9.1`);}
const CASES=SET==='L'?BIOME_KINDS.flatMap(b=>[0,1].flatMap(g=>TABLE[b][g].map((seed,i)=>({id:`L${g+1}:${b}-${11+g*10+i}`,group:`L${g+1}`,biome:b,seed}))))
 :BIOME_KINDS.map(b=>({id:`P:${b}-t1`,group:'P',biome:b,seed:allocation.biomes[b].tuning[0]}));
const conditions={set:SET,rule:CIVILIZATION_RULE_V2_ID,horizon:HORIZON,step:STEP,marks:MARKS,window:[W0,HORIZON],cases:CASES,
 runs:{B:`'automatic' in ${STEP}-year steps; save, open and continue from the opened world every ${MARK} years`,A:"'automatic' one go",C:"'stop' in seeded steps 1..400; the first 3 choices made in a saved and opened world"},
 choices:"'random' (the people) at every choice",excluded:['review.diagnostics (run-time counters, not saved, not read by the game)'],json:'canonical (keys sorted)'};

// ---- the parts of a world (as the references, audit-issue40-d5-reference.mjs, in canonical JSON) ----
// Excluded: review.diagnostics, run-time counters of holds and searches (written by the land review, read by nothing in
// the game, not in the save; an opened world counts again from zero). Everything else of the world is compared.
const withoutDiagnostics=w=>({...w,terrain:{...w.terrain,review:{...w.terrain.review,diagnostics:null}}});
function parts(w){const t=w.terrain,s=t.review.state,{state:_s,diagnostics:_d,...reviewRest}=t.review;
 return {year:s.year,pending:!!s.pending,rng:String(s.rngState),state:H(J(s)),chronicle:h(J(s.history)),episodes:h(J(s.episodes??null)),housing:h(J(s.housing??null)),publicSpaces:h(J(s.publicSpaces??null)),
  observation:h(J(s.observation??null)),economy:h(J(s.economy??null)),society:h(J(s.society??null)),memory:h(J(s.memory??null)),decisions:h(J(s.decisions)),pendingState:h(J(s.pending)),
  architecture:h(J(w.architecture)),vegetation:h(J(t.vegetation??null)),environment:h(J(t.environment??null)),economicCoupling:h(J(t.economicCoupling??null)),
  terrainHistory:h(J(t.terrainHistory??null)),terrainDevelopment:h(J(t.terrainDevelopment??null)),irrigation:h(J(t.irrigation??null)),reviewRest:h(J(reviewRest)),world:H(J(withoutDiagnostics(w)))};}
const diffParts=(a,b)=>Object.keys(a).filter(k=>a[k]!==b[k]);
const st=w=>w.terrain.review.state,pend=w=>!!st(w).pending;
/** What a viewer of year y reads (past observation): the scenes of the 3 districts, E1, the ledger, the records to y. */
function facts(w,y){const s=st(w),sess=architectureProductionSession(w);
 return {year:y,scenes:[0,1,2].map(i=>h(J(observeWorldSession(sess,y,i)))),e1:h(J(associationsE1(s,y))),ledger:h(J(observationAt(s.observation,y))),records:h(J(s.history.filter(r=>r.year<=y)))};}
const used=()=>{if(globalThis.gc){globalThis.gc();globalThis.gc();}return process.memoryUsage().heapUsed;};
const stepper=seed=>{let x=(seed*2654435761)>>>0||1;return ()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return x;};};

async function saveOpen(w,where){const t=performance.now(),saved=await prepareCheckedWorldSave(w),saveMs=ms(t),text=saved.stored??saved.file;
 const t2=performance.now(),opened=restoreWorldSaveV11(await openWorldSaveText(text)),openMs=ms(t2);
 const a=parts(w),b=parts(opened),d=diffParts(a,b);check(d.length===0,`${where}: the opened world differs from the saved one (${d.join(',')})`);
 return {opened,row:{year:st(w).year,pending:pend(w),form:saved.stored?'slot':'file',chars:text.length,saveMs,openMs,equal:d.length===0}};}

/** Run B: 25-year steps, save/open/continue every 1000 years. */
async function runB(c,row){let w=await createCivilizationV2World(c.seed);const marks=[],exchange=[{year:0,value:st(w).exchange}],t=performance.now();row.B={at:0};
 while(st(w).year<HORIZON||pend(w)){
  if(pend(w)){w=await chooseCivilizationV2World(w,'random');continue;}
  const y0=st(w).year,to=Math.min(HORIZON,(Math.floor(y0/STEP)+1)*STEP);row.B.at=y0;
  w=await advanceCivilizationV2World(w,to-y0,'automatic');const y=st(w).year;
  if(!pend(w)&&y%STEP===0&&check(lastObservedYear(st(w))===y,`${c.id} B: year ${y} not confirmed at a step end`))exchange.push({year:y,value:st(w).exchange});
  if(y%MARK===0&&y>0&&!marks.some(m=>m.year===y)){
   const so=await saveOpen(w,`${c.id} B ${y}`);w=so.opened;// continue from the opened world
   while(pend(w))w=await chooseCivilizationV2World(w,'random');
   check(st(w).year===y,`${c.id} B: a choice at ${y} moved the year`);
   marks.push({...so.row,records:st(w).history.length,worldChars:J(w).length,heap:used(),facts:facts(w,y)});
   console.error(c.id,'B',y,'chars',so.row.chars,'save',so.row.saveMs,'open',so.row.openMs,'heapMB',Math.round(marks.at(-1).heap/2**20),'t',ms(t));}}
 row.B={ms:ms(t),marks};return {w,exchange};}

/** Run A: one go. */
async function runA(c,row){let w=await createCivilizationV2World(c.seed);const t=performance.now();let advances=0,choices=0;row.A={at:0};
 while(st(w).year<HORIZON||pend(w)){row.A.at=st(w).year;if(pend(w)){w=await chooseCivilizationV2World(w,'random');choices++;continue;}
  w=await advanceCivilizationV2World(w,HORIZON-st(w).year,'automatic');advances++;}
 row.A={ms:ms(t),advances,choices};return w;}

/** Run C: 'stop' in seeded steps; the first 3 choices made in a saved and opened world. */
async function runC(c,row){let w=await createCivilizationV2World(c.seed);const next=stepper(c.seed),t=performance.now(),pendingSaves=[],observed=[];let steps=0,choices=0;row.C={at:0};
 while(st(w).year<HORIZON||pend(w)){row.C.at=st(w).year;
  if(pend(w)){if(pendingSaves.length<3){const so=await saveOpen(w,`${c.id} C pending ${st(w).year}`);check(pend(so.opened)&&J(st(so.opened).pending)===J(st(w).pending),`${c.id} C: the opened world lost its choice`);
    pendingSaves.push(so.row);w=so.opened;}
   w=await chooseCivilizationV2World(w,'random');choices++;continue;}
  const n=Math.min(HORIZON-st(w).year,1+next()%400);w=await advanceCivilizationV2World(w,n,'stop');steps++;
  const y=st(w).year;if(!pend(w)&&steps%4===0&&y%100!==0&&observed.length<12)observed.push(facts(w,y));}
 row.C={ms:ms(t),steps,choices,pendingSaves,observedYears:observed.map(f=>f.year)};return {w,observed};}

// ---- measures ----
const SPLIT=/^(川辺|丘陵|入り江)が別の寄り合いを持つ$/,REJOIN=/^(川辺|丘陵|入り江)が再び共同の寄り合いに加わる$/;
/** The D4d selection measures (scripts/gallery-issue40-d4d.mjs, removed in D5-1b; dike-in needs review receipts and is not here) over W0..HORIZON. */
function d4dMeasures(s){
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const dist=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population));
 const late=pop.slice(W0,HORIZON+1),civ=s.history.filter(x=>x.tag!=='地域'&&x.year>=W0&&x.year<=HORIZON);
 let maxFall=0,maxFallAt=null;for(let y=1100;y<=HORIZON;y++){const peak=Math.max(...pop.slice(y-100,y)),f=1-pop[y]/peak;if(f>maxFall){maxFall=f;maxFallAt=y;}}
 let recoverIn=null;if(maxFallAt!==null){const peak=Math.max(...pop.slice(maxFallAt-100,maxFallAt)),j=pop.slice(maxFallAt).findIndex(v=>v>=.95*peak);recoverIn=j<0?null:j;}
 const civYears=new Set(civ.map(x=>x.year));let run=0,gap=0,gapEnd=null;for(let y=W0;y<=HORIZON;y++){if(civYears.has(y))run=0;else{run++;if(run>gap){gap=run;gapEnd=y;}}}
 const lives=[],open=new Map();for(const l of s.memory.log){if(l.action==='formed')open.set(l.kind,{kind:l.kind,formed:l.year,lost:null});else if(l.action==='lost'&&open.has(l.kind)){const x=open.get(l.kind);x.lost=l.year;lives.push(x);open.delete(l.kind);}}
 lives.push(...open.values());const livesIn=lives.filter(x=>x.formed<=HORIZON&&(x.lost===null||x.lost>=W0));
 const byId=new Map(s.history.map(x=>[x.id,x])),pairs=[];
 for(const x of s.history){const m=REJOIN.exec(x.title);if(!m)continue;for(const id of x.relatedIds??[]){const p=byId.get(id),n=p&&SPLIT.exec(p.title);if(n&&n[1]===m[1])pairs.push({site:m[1],split:p.year,rejoin:x.year});}}
 const splits=s.history.filter(x=>SPLIT.test(x.title)).length;
 let firstUp=null;for(let y=1;y<=HORIZON&&firstUp===null;y++)for(const i of [0,1,2]){const a=siteAt(s.observation.sites,i,y-1),b=siteAt(s.observation.sites,i,y);if(a&&b&&b.scale>a.scale){firstUp={year:y,district:i};break;}}
 const per1000=Object.fromEntries([0,...MARKS].map(y=>[y,pop[y]])),civPer1000=MARKS.map(y=>s.history.filter(x=>x.tag!=='地域'&&x.year>y-MARK&&x.year<=y).length);
 return {popLate:Math.round(mean(late)),popAt:per1000,end:pop[HORIZON],density:r3(civ.length/((HORIZON-W0+1)/100)),civLate:civ.length,civPer1000,
  districtMin:Math.min(...dist.slice(W0).flatMap(p=>p)),lateMin:[0,1,2].map(i=>Math.min(...dist.slice(W0).map(p=>p[i]))),
  maxFall100:r3(maxFall),maxFallAt,recoverIn,civGap:gap,civGapEnd:gapEnd,lives:livesIn.length,livesAll:lives.length,openInstitutions:[...open.keys()],
  splitRejoinPairs:pairs.length,splits,firstUp};}

/** Cross-checks of the final state that no reader does on its own (counted, each failure reported). */
function crossChecks(c,s){const out={};
 const ids=s.history.map(x=>x.id);out.recordIdsUnique=check(new Set(ids).size===ids.length,`${c.id}: duplicated record ids`);
 out.recordsOrdered=check(s.history.every((x,i)=>i===0||s.history[i-1].year<=x.year)&&s.history.every(x=>x.year>=0&&x.year<=HORIZON),`${c.id}: records out of order or outside 0..${HORIZON}`);
 const byId=new Set(ids);out.relatedResolve=check(s.history.every(x=>(x.relatedIds??[]).every(id=>byId.has(id))),`${c.id}: a record refers to a record that does not exist`);
 // the institutions: formed and lost alternate per kind
 const open=new Set();let alt=true;for(const l of s.memory.log){if(l.action==='formed'){if(open.has(l.kind))alt=false;open.add(l.kind);}else if(l.action==='lost'){if(!open.has(l.kind))alt=false;open.delete(l.kind);}}
 out.institutionsAlternate=check(alt,`${c.id}: an institution formed twice or lost while absent`);
 // the population: the 3 districts never exceed the total, nothing negative or not finite (every 10 years)
 let popOk=true;for(let y=0;y<=HORIZON;y+=10){const o=observationAt(s.observation,y),r=o.residents.reduce((a,x)=>a+x.population,0);if(!(Number.isFinite(o.population)&&o.population>=0&&o.residents.every(x=>x.population>=0)&&r<=o.population+1e-9))popOk=false;}
 out.populationSane=check(popOk,`${c.id}: a population that is negative, not finite or above the total`);
 return out;}

/** The R1 key (SceneMotionPlayer.show) at the final year, as scripts/measure-issue40-d5-3c-r1-key.mjs makes it. */
function r1Key(w){const world=architectureProductionSession(w),year=lastObservedYear(world.state),painter=worldStructurePainter(world);
 return [0,1,2].map(site=>{const o=observeGeneratedWorldSession(world,year,site);
  const k=sceneMotionVisualKey(o)+(painter?.flora?(f=>J([f.views.map(v=>v?.stage??-1),f.season??null]))(painter.flora(o)):'')+(painter?.faunaKey?.(o)??'')+'\u0000'+(painter?.layerKey?.(year)??'');return k.length;});}

let ARCH=null;
function births164(c,w,marks){const out={replicaFirstDifference:null,births:0,stages:[0,0,0,0,0,0],stage6:[],sameYearStage6:[],holdsInReplica:0,savedWithStage6:[]};
 const rep=checkReplica(ARCH,w.terrain,w.architecture);out.replicaFirstDifference=rep.firstDifference;
 if(!check(rep.firstDifference===null,`${c.id}: the birth replica disagrees with the ledger (${J(rep.firstDifference)?.slice(0,200)})`))return out;
 for(const b of tracedBirths(ARCH,w.terrain,w.architecture,{trace:()=>false,stopAtHold:false})){out.births++;
  if(b.status!=='ok'){out.holdsInReplica++;continue;}
  out.stages[b.envelopeStage-1]++;
  if(b.envelopeStage===6)out.stage6.push({key:b.ref.kind==='facility'?'F:'+b.ref.id:'H:'+b.ref.blockId,site:b.ref.siteId,year:b.source.year,generation:b.rebuild?.generation??1,mode:b.rebuild?.mode??null});}
 const byYear=new Map();for(const x of out.stage6)byYear.set(x.year,(byYear.get(x.year)??0)+1);
 out.sameYearStage6=[...byYear].filter(([,n])=>n>1).map(([year,n])=>({year,n}));
 // the saves of run B that hold a stage-6 birth (the save is checked on writing and on opening; equality is checked above)
 out.savedWithStage6=marks.filter(m=>out.stage6.some(x=>x.year<=m.year)).map(m=>m.year);
 return out;}

async function world(c){const row={id:c.id,group:c.group,biome:c.biome,seed:c.seed,status:'ok',failures:[],heapStart:used()};const t0=performance.now();// heapStart: what earlier worlds of this process left
 const fail=(run,e)=>{const f={run,year:row[run]?.at??null,name:e?.name??null,message:String(e?.message??e).slice(0,600),lastConfirmedYear:e?.diagnostic?.lastConfirmedYear??null};
  row.failures.push(f);row.status='failed';check(false,`${c.id} ${run}: ${f.name}: ${f.message.slice(0,200)}`);console.error(c.id,run,'FAILED',f.name,f.message.slice(0,300));};
 let B=null,A=null,C=null;
 try{B=await runB(c,row);}catch(e){fail('B',e);}
 try{A=await runA(c,row);}catch(e){fail('A',e);}
 try{C=await runC(c,row);}catch(e){fail('C',e);}
 if(A){const fa=parts(A),s=st(A);row.final={year:s.year,records:s.history.length,state:fa.state,world:fa.world,rng:fa.rng,worldChars:J(A).length};
  if(B){const d=diffParts(fa,parts(B.w));row.bulkEqualsSplit=check(d.length===0,`${c.id}: A (one go) and B (steps, saved and opened) differ at ${HORIZON} (${d.join(',')})`);}
  if(C){const d=diffParts(fa,parts(C.w));row.bulkEqualsStop=check(d.length===0,`${c.id}: A (one go) and C ('stop', choices in opened worlds) differ at ${HORIZON} (${d.join(',')})`);}
  // past observation from the present
  const past=[...(row.B?.marks??[]).map(m=>['B',m.facts]),...(C?.observed??[]).map(f=>['C',f])];let agree=0;const disagree=[];
  for(const [run,f] of past){const g=facts(A,f.year),d=Object.keys(f).filter(k=>J(f[k])!==J(g[k]));if(d.length)disagree.push({run,year:f.year,parts:d});else agree++;}
  row.pastObservation={years:past.length,agree,disagree};check(disagree.length===0,`${c.id}: past observation from ${HORIZON} differs (${J(disagree).slice(0,300)})`);
  for(const m of row.B?.marks??[])delete m.facts;
  try{const ex=B?B.exchange:[];row.d1=measureCivilization(s,HORIZON,ex,{exchangeSampling:`every ${STEP} years (run B)`,exchangeTrajectoryEvery:STEP*4,check:(ok,m)=>check(ok,`${c.id}: ${m}`)});
   delete row.d1.trajectory;}catch(e){fail('measure',e);}
  try{row.d4d=d4dMeasures(s);}catch(e){fail('d4d',e);}
  try{row.checks=crossChecks(c,s);}catch(e){fail('checks',e);}
  try{row.issue164=births164(c,A,row.B?.marks??[]);}catch(e){fail('164',e);}
  try{row.r1KeyChars=r1Key(A);}catch(e){fail('r1',e);}
  const fs=await prepareCheckedWorldSave(A);row.finalSaveChars=(fs.stored??fs.file).length;row.finalSaveForm=fs.stored?'slot':'file';}
 row.ms=ms(t0);row.maxRssMB=Math.round(process.resourceUsage().maxRSS/1024);return row;}

const git=()=>({commit:execSync('git rev-parse HEAD').toString().trim(),dirty:execSync('git status --porcelain -- src scripts').toString().trim().length>0,srcTree:execSync('git rev-parse HEAD:src').toString().trim(),srcDirty:execSync('git status --porcelain -- src').toString().trim().length>0});

if(MERGE){const rows=[],metas=[];await mkdir(OUT,{recursive:true});
 for(let i=0;i<MERGE;i++){const f=`${OUT}/shard-${i}.json`;if(!check(existsSync(f),`shard ${i} is missing`))continue;const d=JSON.parse(await readFile(f,'utf8'));metas.push(d.meta);rows.push(...d.rows);fails.push(...d.fails);}
 const runs=metas.flatMap(m=>m.runs??[{commit:m.commit,dirty:m.dirty,srcTree:m.srcTree??null,srcDirty:m.srcDirty??m.dirty,shard:m.shard,worlds:null}]);
 for(const [i,m] of metas.entries()){check(m.shard===i&&m.shards===MERGE,`shard ${i}: written as ${m.shard}/${m.shards}`);check(J(m.conditions)===J(conditions),`shard ${i}: other conditions`);}
 for(const r of runs){check(!r.srcDirty,`shard ${r.shard}: a run with src changed in the working tree`);if(r.srcTree)check(r.srcTree===runs.find(q=>q.srcTree)?.srcTree,`shard ${r.shard}: a run on another tree of src`);
  else check(execSync(`git rev-parse ${r.commit}:src`).toString().trim()===runs.find(q=>q.srcTree)?.srcTree||runs.every(q=>!q.srcTree&&q.commit===runs[0].commit),`shard ${r.shard}: a run on another tree of src`);}
 for(const c of CASES)check(rows.filter(r=>r.id===c.id).length===1,`${c.id}: ${rows.filter(r=>r.id===c.id).length} rows (exactly one expected)`);
 rows.sort((a,b)=>CASES.findIndex(c=>c.id===a.id)-CASES.findIndex(c=>c.id===b.id));
 const ok=rows.filter(r=>r.status==='ok');
 const summary={worlds:rows.length,ok:ok.length,failed:rows.filter(r=>r.status!=='ok').map(r=>({id:r.id,failures:r.failures})),
  bulkEqualsSplit:rows.filter(r=>r.bulkEqualsSplit).length,bulkEqualsStop:rows.filter(r=>r.bulkEqualsStop).length,
  pastObservation:{years:rows.reduce((a,r)=>a+(r.pastObservation?.years??0),0),disagree:rows.flatMap(r=>(r.pastObservation?.disagree??[]).map(d=>({id:r.id,...d})))},
  saves:{count:rows.reduce((a,r)=>a+(r.B?.marks?.length??0)+(r.C?.pendingSaves?.length??0),0),notEqual:rows.flatMap(r=>[...(r.B?.marks??[]),...(r.C?.pendingSaves??[])].filter(m=>!m.equal).map(m=>({id:r.id,year:m.year}))),
   pendingSaves:rows.reduce((a,r)=>a+(r.C?.pendingSaves?.length??0),0),files:rows.flatMap(r=>(r.B?.marks??[]).filter(m=>m.form==='file').map(m=>({id:r.id,year:m.year,chars:m.chars})))},
  stage6:{worlds:rows.filter(r=>r.issue164?.stage6?.length).length,births:rows.reduce((a,r)=>a+(r.issue164?.stage6?.length??0),0),sameYear:rows.flatMap(r=>(r.issue164?.sameYearStage6??[]).map(x=>({id:r.id,...x}))),
   savedWithStage6:rows.filter(r=>r.issue164?.savedWithStage6?.length).length,stages:[0,1,2,3,4,5].map(i=>rows.reduce((a,r)=>a+(r.issue164?.stages?.[i]??0),0)),holdsInReplica:rows.reduce((a,r)=>a+(r.issue164?.holdsInReplica??0),0),
   holdsInRuns:rows.flatMap(r=>r.failures.filter(f=>f.name==='ArchitectureBirthHold').map(f=>({id:r.id,...f})))}};
 const meta={...git(),node:process.version,set:SET,conditions,runs};
 await writeFile(`${OUT}/report.json`,J({meta,summary,fails,rows},null,1));
 console.log(J(summary).slice(0,3000));console.log('fails',fails.length);process.exitCode=fails.length?1:0;}
else{
 await mkdir(OUT,{recursive:true});ARCH=await loadArchitecture(process.cwd());
 const mine=CASES.filter((_,i)=>i%shards===shard),f=`${OUT}/shard-${shard}.json`,t0=performance.now(),budget=Number(process.env.HISTORY40_D54_BUDGET_MIN??Infinity)*60000;
 const prev=process.env.HISTORY40_D54_RESUME&&existsSync(f)?JSON.parse(await readFile(f,'utf8')):null;
 if(prev){if(J(prev.meta.conditions)!==J(conditions)||prev.meta.shard!==shard||prev.meta.shards!==shards)throw Error(`${f}: written under other conditions`);fails.push(...prev.fails);}
 const rows=prev?prev.rows.filter(r=>mine.some(c=>c.id===r.id)):[],runs=[...(prev?.meta.runs??(prev?[{commit:prev.meta.commit,dirty:prev.meta.dirty,srcTree:prev.meta.srcTree??null,srcDirty:prev.meta.srcDirty??prev.meta.dirty,shard,worlds:prev.rows.map(r=>r.id)}]:[])),{...git(),shard,worlds:[]}];
 for(const c of mine){if(rows.some(r=>r.id===c.id))continue;if(performance.now()-t0>budget){console.error('budget reached');break;}
  const r=await world(c);rows.push(r);runs.at(-1).worlds.push(c.id);
  console.error(c.id,r.status,'ms',r.ms,'A',r.A?.ms,'B',r.B?.ms,'C',r.C?.ms,'eqB',r.bulkEqualsSplit,'eqC',r.bulkEqualsStop,'past',r.pastObservation?.agree+'/'+r.pastObservation?.years,'stage6',r.issue164?.stage6?.length,'saveChars',r.finalSaveChars);
  await writeFile(f,J({meta:{...git(),node:process.version,shard,shards,conditions,runs},fails,rows}));}
 console.log('shard',shard,'worlds',rows.length,'of',mine.length,'fails',fails.length);}
