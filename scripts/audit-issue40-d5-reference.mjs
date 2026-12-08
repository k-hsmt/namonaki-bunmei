// Issue #40 D5-1a補足 (docs/issue40-d5-design.md §15.2, §16): the fixed regression reference of civilization-rule-v2.
//
// Depends only on the production entry (src/story/civilization-rule-v2.ts) and the readers (world session, E1), never on
// the review modules, so the same script checks the code after D5-1b removes them.
//
//  MODE=record : run the entry and write the reference (tests/fixtures/issue40-d5-reference/<SET>.json on merge).
//                The merge also ties the reference to the D5-1a identity audit (artifacts/history40-d5-1a/<SET>/report.json:
//                the final state, world and rng of A/B; the step counts of C) and, for A, to the D4d selection run.
//  MODE=check  : run the entry and compare every record with the committed reference; any difference fails.
//
//  SET=A : acceptance 1..10 per biome (70), 5000 years one go with marks every 1000: the parts of each mark.
//  SET=B : tuning 1..10 per biome (70), the same.
//  SET=C : the first tuning world of each biome (7), 3000 years (the operations of the D5-1a audit, recorded):
//          C1 one go (parts at 0,100,500,1000,...,2500) and chunked (the seeded steps; each step's size, year and digest);
//          C2 'stop' at every choice (pending, then the observer's index and the people's choice in turn; parts of each);
//          C3 'stop' with stopAtNewRecord (each step's operation, year and digest);
//          C4 past observation at 0 and the marks: the scenes of the 3 districts and E1, from the final world, which must
//             equal those from the world stopped at that year.
//
// Parts: the world split as in the D5-1a audit. state and world are full sha256; the others the first 32 hex digits.
// A digest is the sha256 of the parts. Excluded, declared before any D5-1b change (§13.2, §16.2): the review-only mark
// (held outside the world, in a WeakMap). Nothing in the world is excluded.
//
// Env: MODE=record|check, SET=A|B|C, HISTORY40_D5_SHARD=i/n, HISTORY40_D5_MERGE=n, HISTORY40_D5_OUT
// (default artifacts/history40-d5-reference), HISTORY40_D5_FIXTURE (check against another file). Exit 1 on any failure; the merge refuses a missing or duplicated world and
// shards of another commit, set, mode or horizon.
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {allocateSeeds} from './lib/history40-measures.mjs';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World,CIVILIZATION_RULE_V2_ID} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession,observeWorldSession} from '../dist/story/world-session.js';
import {associationsE1} from '../dist/story/association-e1-review.js';

const MODE=process.env.MODE??'check',SET=process.env.SET??'C',OUT=process.env.HISTORY40_D5_OUT??'artifacts/history40-d5-reference';
if(!['record','check'].includes(MODE))throw Error('MODE must be record or check');
if(!['A','B','C'].includes(SET))throw Error('SET must be A, B or C');
const [shard,shards]=(process.env.HISTORY40_D5_SHARD??'0/1').split('/').map(Number),MERGE=process.env.HISTORY40_D5_MERGE?Number(process.env.HISTORY40_D5_MERGE):null;
const HORIZON=SET==='C'?3000:5000,FIXTURE=process.env.HISTORY40_D5_FIXTURE??`tests/fixtures/issue40-d5-reference/${SET}.json`;// override: tests of the check itself
const MARKS=SET==='C'?[100,500,1000,1500,2000,2500]:[1000,2000,3000,4000,5000];
const H=s=>createHash('sha256').update(s).digest('hex'),h=s=>H(s).slice(0,32),J=x=>JSON.stringify(x);
const fails=[];const check=(ok,m)=>{if(!ok){fails.push(m);if(fails.length<=30)console.error('FAIL',m);}return ok;};
const allocation=allocateSeeds({tuning:10,acceptance:20});
const group=SET==='A'?'acceptance':'tuning',per=SET==='C'?1:10;
const cases=BIOME_KINDS.flatMap(b=>allocation.biomes[b][group].slice(0,per).map((seed,rank)=>({id:`${b}-${rank+1}`,seed})));
const conditions={set:SET,rule:CIVILIZATION_RULE_V2_ID,horizon:HORIZON,marks:MARKS,group,cases,
 parts:'rng, state(64), chronicle, episodes, housing, publicSpaces, observation, economy, society, memory, decisions, pending, architecture, vegetation, environment, economicCoupling, terrainHistory, terrainDevelopment, irrigation, reviewRest, world(64)',
 excluded:['the review-only mark (outside the world)'],
 operations:SET==='C'?{c1:'automatic one go to the marks; chunked by xorshift32(seed) steps 1+x%97, people choose',c2:"'stop'; at a choice: index (year % options) and 'random' in turn",c3:"'stop' with stopAtNewRecord, choices as C2",c4:'scenes of districts 0..2 and associationsE1 at 0 and the marks'}:{ab:'automatic one go, stopping at the marks; people choose'}};

/** The parts of a world (the comparison units of the D5-1a audit, without the review-only mark). */
function parts(w){const t=w.terrain,s=t.review.state,{state:_s,...reviewRest}=t.review;
 return {year:s.year,pending:!!s.pending,rng:String(s.rngState),state:H(J(s)),chronicle:h(J(s.history)),episodes:h(J(s.episodes??null)),housing:h(J(s.housing??null)),publicSpaces:h(J(s.publicSpaces??null)),
  observation:h(J(s.observation??null)),economy:h(J(s.economy??null)),society:h(J(s.society??null)),memory:h(J(s.memory??null)),decisions:h(J(s.decisions)),pendingState:h(J(s.pending)),
  architecture:h(J(w.architecture)),vegetation:h(J(t.vegetation??null)),environment:h(J(t.environment??null)),economicCoupling:h(J(t.economicCoupling??null)),
  terrainHistory:h(J(t.terrainHistory??null)),terrainDevelopment:h(J(t.terrainDevelopment??null)),irrigation:h(J(t.irrigation??null)),reviewRest:h(J(reviewRest)),world:H(J(w))};}
const digest=w=>H(J(parts(w)));
const pend=w=>w.terrain.review.state.pending;
const stepper=seed=>{let x=seed>>>0||1;return ()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return 1+x%97;};};

async function automatic(seed,to,marks,steps){let w=await createCivilizationV2World(seed);const rec=[parts(w)],at=new Map([[0,w]]),all=[];let k=0;const want=new Set(marks);
 while(w.terrain.review.state.year<to||pend(w)){const s=w.terrain.review.state;
  if(s.pending){w=await chooseCivilizationV2World(w,'random');if(steps)all.push(['chosen:people',w.terrain.review.state.year,digest(w)]);continue;}
  const next=[...want].filter(m=>m>s.year).sort((a,b)=>a-b)[0]??to;let n=Math.min(to,next)-s.year;if(steps)n=Math.min(n,steps(k++));
  w=await advanceCivilizationV2World(w,n,'automatic');const y=w.terrain.review.state.year;if(steps)all.push(['advance:'+n,y,digest(w)]);
  if(!pend(w)&&want.has(y)&&!at.has(y)){rec.push(parts(w));at.set(y,w);}}
 if(!want.has(w.terrain.review.state.year))rec.push(parts(w));
 return {w,rec,at,all};}
async function stopping(seed,to,options,full){let w=await createCivilizationV2World(seed);const rec=[['create',0,full?parts(w):digest(w)]];let n=0;
 const put=(op,w)=>rec.push([op,w.terrain.review.state.year,full?parts(w):digest(w)]);
 while(w.terrain.review.state.year<to||pend(w)){const s=w.terrain.review.state;
  if(s.pending){const idx=n++%2===0?(s.year%s.pending.options.length):'random';put('pending',w);w=await chooseCivilizationV2World(w,idx);put(idx==='random'?'chosen:people':'chosen:observer:'+idx,w);continue;}
  w=await advanceCivilizationV2World(w,to-s.year,'stop',options??{});put('advance',w);}
 return {w,rec};}
const sceneOf=(w,y)=>{const sess=architectureProductionSession(w);return [0,1,2].map(i=>h(J(observeWorldSession(sess,y,i))));};

async function runAB(c){const r=await automatic(c.seed,HORIZON,MARKS);return {id:c.id,seed:c.seed,marks:r.rec};}
async function runC(c){const one=await automatic(c.seed,HORIZON,MARKS),chunk=await automatic(c.seed,HORIZON,MARKS,stepper(c.seed));
 check(J(one.rec)===J(chunk.rec),`${c.id}: chunked and one-go differ at the marks`);
 const c2=await stopping(c.seed,HORIZON,undefined,true),c3=await stopping(c.seed,HORIZON,{stopAtNewRecord:true},false);
 const c4=[];for(const y of [0,...MARKS]){const scenes=sceneOf(one.w,y),e1=h(J(associationsE1(one.w.terrain.review.state,y)));
  check(J(scenes)===J(sceneOf(one.at.get(y),y))&&e1===h(J(associationsE1(one.at.get(y).terrain.review.state,y))),`${c.id} C4 ${y}: the final world and the world stopped there disagree`);c4.push({year:y,scenes,e1});}
 return {id:c.id,seed:c.seed,c1:{oneGo:one.rec,chunked:chunk.all},c2:c2.rec,c3:c3.rec,c4};}

const adv=r=>r.c1.chunked.filter(x=>x[0].startsWith('advance')).length;// the D5-1a audit counted the advances
/** First difference between two JSON values, as a path. */
function firstDiff(a,b,path=''){if(J(a)===J(b))return null;
 if(a&&b&&typeof a==='object'&&typeof b==='object'){if(Array.isArray(a)!==Array.isArray(b))return path+' (kind)';
  const keys=Array.isArray(a)?[...Array(Math.max(a.length,b.length)).keys()]:[...new Set([...Object.keys(a),...Object.keys(b)])];
  for(const k of keys){const d=firstDiff(a[k],b[k],`${path}/${k}`);if(d)return d;}}
 return `${path}: ${J(a)?.slice(0,120)} vs ${J(b)?.slice(0,120)}`;}

const git=()=>{const commit=execSync('git rev-parse HEAD').toString().trim(),dirty=execSync('git status --porcelain -- src scripts').toString().trim().length>0;return {commit,dirty};};

async function merge(){
 const dir=`${OUT}/${MODE}/${SET}`,shardsData=[];
 for(let i=0;i<MERGE;i++){const f=`${dir}/shard-${i}.json`;if(!check(existsSync(f),`shard ${i} is missing`))continue;shardsData.push(JSON.parse(await readFile(f,'utf8')));}
 const meta=shardsData[0]?.meta;
 for(const [i,s] of shardsData.entries()){
  check(s.meta.shards===MERGE&&s.meta.shard===i,`shard ${i}: written as ${s.meta.shard}/${s.meta.shards}, merged as ${i}/${MERGE}`);
  for(const k of ['commit','dirty','mode','node']) check(J(s.meta[k])===J(meta[k]),`shard ${i}: ${k} ${J(s.meta[k])} differs from shard 0 (${J(meta[k])})`);
  check(J(s.meta.conditions)===J(conditions),`shard ${i}: the conditions differ from this script's`);
  fails.push(...s.fails);}
 const rows=shardsData.flatMap(s=>s.rows),ids=rows.map(r=>r.id);
 for(const c of cases)check(ids.filter(x=>x===c.id).length===1,`${c.id}: ${ids.filter(x=>x===c.id).length} rows (exactly one expected)`);
 for(const id of new Set(ids))check(cases.some(c=>c.id===id),`${id}: not a world of set ${SET}`);
 for(const r of rows){const c=cases.find(c=>c.id===r.id);if(c)check(r.seed===c.seed,`${r.id}: seed ${r.seed}, expected ${c.seed}`);if(r.status==='failed')check(false,`${r.id}: ${r.error}`);}
 rows.sort((a,b)=>cases.findIndex(c=>c.id===a.id)-cases.findIndex(c=>c.id===b.id));
 const body={conditions,rows};
 if(MODE==='record'){
  check(!meta.dirty,'the reference is recorded from a clean worktree (src, scripts)');
  // tie the reference to the D5-1a identity audit and the D4d selection run
  const d51=`artifacts/history40-d5-1a/${SET}/report.json`;
  if(check(existsSync(d51),`${d51} is needed to tie the reference to the D5-1a audit`)){const rep=JSON.parse(await readFile(d51,'utf8'));
   check(rep.fails.length===0,'the D5-1a audit had failures');
   for(const r of rows){const x=rep.rows.find(y=>y.id===r.id);if(!check(!!x,`${r.id}: not in the D5-1a audit`))continue;
    if(SET!=='C'){const fin=r.marks.at(-1);check(fin.year===HORIZON&&fin.state===x.final.state&&fin.world===x.final.world&&fin.rng===x.final.rng,`${r.id}: the final world differs from the D5-1a audit`);
     check(J(r.marks.map(m=>m.year))===J(x.marks),`${r.id}: marks differ from the D5-1a audit`);}
    else{check(r.c2.length===x.c2.steps&&r.c3.length===x.c3.steps&&adv(r)===x.c1.chunkedEveryStep.steps,`${r.id}: step counts differ from the D5-1a audit (${r.c2.length}/${x.c2.steps}, ${r.c3.length}/${x.c3.steps}, ${adv(r)}/${x.c1.chunkedEveryStep.steps})`);}}}
  if(SET==='A'){const sel='artifacts/history40-d4d-gallery/select/selection.json';
   if(check(existsSync(sel),`${sel} is needed for set A`)){const m=new Map(JSON.parse(await readFile(sel,'utf8')).worlds.map(r=>[r.id,r.stateSha]));
    for(const r of rows)check(r.marks.at(-1).state===m.get(r.id),`${r.id}: the 5000-year state differs from the D4d selection run`);}}
  const out={reference:'issue40-d5-reference',sha256:H(J(body)),recordedAt:{commit:meta.commit,node:meta.node},tiedTo:{d51:SET,d4d:SET==='A'},...body};
  if(!fails.length){await mkdir('tests/fixtures/issue40-d5-reference',{recursive:true});
   await writeFile(FIXTURE,J(out).replace(/,"rows":\[/,',"rows":[\n').replace(/\},\{"id":/g,'},\n{"id":')+'\n');}
  console.log(SET,'record',rows.length,'rows, fails',fails.length,'sha256',out.sha256,fails.length?'(not written)':FIXTURE);}
 else{
  const ref=JSON.parse(await readFile(FIXTURE,'utf8'));
  check(J(ref.conditions)===J(conditions),`the conditions differ from the reference: ${firstDiff(ref.conditions,conditions)}`);
  check(H(J({conditions:ref.conditions,rows:ref.rows}))===ref.sha256,'the reference file does not match its own sha256');
  // §17: the reference side is held to the same rules as the run (no world may be skipped)
  const refIds=ref.rows.map(r=>r.id);
  for(const c of cases)check(refIds.filter(x=>x===c.id).length===1,`reference: ${c.id} has ${refIds.filter(x=>x===c.id).length} rows (exactly one expected)`);
  for(const id of new Set(refIds))check(cases.some(c=>c.id===id),`reference: ${id} is not a world of set ${SET}`);
  for(const c of cases){const a=ref.rows.find(r=>r.id===c.id),b=rows.find(r=>r.id===c.id);
   if(!check(!!a&&!!b,`${c.id}: missing in the ${a?'run':'reference'}`))continue;
   check(a.seed===c.seed,`reference: ${c.id} seed ${a.seed}, expected ${c.seed}`);
   const d=firstDiff(a,b);check(d===null,`${c.id}: first difference ${d}`);}
  const report={reference:FIXTURE,referenceSha256:ref.sha256,commit:meta.commit,dirty:meta.dirty,node:meta.node,worlds:rows.length,same:fails.length===0,fails};
  await mkdir(dir,{recursive:true});await writeFile(`${dir}/report.json`,J(report,null,1));
  console.log(SET,'check',rows.length,'rows, fails',fails.length,'reference',ref.sha256);}
 if(fails.length)process.exitCode=1;}

async function main(){
 if(MERGE!==null)return merge();
 const dir=`${OUT}/${MODE}/${SET}`;await mkdir(dir,{recursive:true});
 const rows=[];
 for(const [k,c] of cases.entries()){if(k%shards!==shard)continue;const t0=performance.now();
  try{rows.push(SET==='C'?await runC(c):await runAB(c));console.log(c.id,'ok',Math.round(performance.now()-t0));}
  catch(e){check(false,`${c.id} failed: ${e?.stack??e}`);rows.push({id:c.id,seed:c.seed,status:'failed',error:String(e?.stack??e)});}}
 await writeFile(`${dir}/shard-${shard}.json`,J({meta:{...git(),mode:MODE,node:process.version,shard,shards,conditions},rows,fails}));
 console.log('shard',shard,'fails',fails.length);if(fails.length)process.exitCode=1;}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split('/').pop()))await main();
