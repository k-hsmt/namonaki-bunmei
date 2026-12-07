/**
 * Issue #40 D1a-v2 (docs/issue40-d5-design.md §14.6, §15.5, §16): the D1a regression base, measured on civilization-rule-v2.
 *
 *   npm run build && MODE=record node scripts/audit-issue40-d1a-v2.mjs   →  tests/fixtures/issue40-d5-reference/d1a-v2.json
 *   npm run build && node scripts/audit-issue40-d1a-v2.mjs               →  compared with that reference (exit 1 on a difference)
 *   Report: artifacts/history40-d1a-v2/report.json. Env: MODE=record|check (default check), HISTORY40_D1A_QUICK=1 (3 worlds
 *   to year 300; never recorded or compared).
 *
 * The same seeds (tuning 1..3 per biome, 21 worlds), the same horizon (1000), the same measures and the same exchange
 * sampling (every 25 years by chunked advance) as D1a's full model, on the production entry of civilization-rule-v2
 * (people choose: 'automatic'). Checks (exit 1 on failure): one go = chunked (state and world); every world is confirmed up
 * to the horizon with nothing pending; the measures and hashes equal the recorded reference (check mode).
 * Not here, by design: D1a's engine-only model (the old rule's engine without land; civilization-rule-v2 needs the land),
 * and the save → restore check, which waits for the v11 save (D5-3a). The old D1a stays reproducible at issue40-d4-final.
 * A world that fails is reported as failed, never dropped or replaced.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS,generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {createCivilizationV2World,advanceCivilizationV2World,CIVILIZATION_RULE_V2_ID} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession} from '../dist/story/world-session.js';
import {lastObservedYear} from '../dist/story/engine.js';
import {MEASURE_ID,ANALYSIS,allocateSeeds} from './lib/history40-measures.mjs';
import {measureCivilization,acrossWorlds,D1A_SCALARS,TRAJECTORY_EVERY,POPULATION_FLOOR} from './lib/history40-civilization.mjs';

const out='artifacts/history40-d1a-v2',FIXTURE='tests/fixtures/issue40-d5-reference/d1a-v2.json';
const quick=process.env.HISTORY40_D1A_QUICK==='1',MODE=process.env.MODE??'check';
if(!['record','check'].includes(MODE))throw Error('MODE must be record or check');
const HORIZON=quick?300:1000,PER_BIOME=quick?1:3,EXCHANGE_EVERY=25;
const QUICK_BIOMES=['desert','temperate_forest','tundra'];
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),J=x=>JSON.stringify(x);
const ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();

const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=(quick?QUICK_BIOMES:BIOME_KINDS).flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));

async function fullWorld(c){
 const timing={};let t=performance.now();
 const created=await createCivilizationV2World(c.seed);timing.createMs=ms(t);
 t=performance.now();const oneGo=await advanceCivilizationV2World(created,HORIZON,'automatic');timing.advanceOneGoMs=ms(t);
 t=performance.now();let chunked=created;const exchange=[{year:0,value:architectureProductionSession(created).state.exchange}];
 for(let y=EXCHANGE_EVERY;y<=HORIZON;y+=EXCHANGE_EVERY){
  chunked=await advanceCivilizationV2World(chunked,EXCHANGE_EVERY,'automatic');const s=architectureProductionSession(chunked).state;
  if(check(!s.pending&&lastObservedYear(s)===y,`${c.id}: year ${y} not confirmed at a chunk boundary`))exchange.push({year:y,value:s.exchange});
 }
 timing.advanceChunkedMs=ms(t);
 const A=architectureProductionSession(oneGo);
 check(J(A.state)===J(architectureProductionSession(chunked).state),`${c.id}: one-go and chunked states differ`);
 check(J(oneGo)===J(chunked),`${c.id}: one-go and chunked worlds differ`);
 t=performance.now();
 const m=measureCivilization(A.state,HORIZON,exchange,{exchangeSampling:`every ${EXCHANGE_EVERY} years`,exchangeTrajectoryEvery:EXCHANGE_EVERY,check});timing.measureMs=ms(t);
 return {result:{...m,stateSha256:sha(J(A.state)),worldSha256:sha(J(oneGo)),rng:String(A.state.rngState),
  size:{worldJsonBytes:Buffer.byteLength(J(oneGo)),historyRecords:A.state.history.length,memoryLog:A.state.memory.log.length},save:'not performed: the v11 save is D5-3a'},timing};
}

const worlds=[];
for(const c of cases){
 const climate=generateClimateBaseline(c.seed),row={...c,climate:{dominantBiome:climate.dominantBiome,transition:climate.transition,effectiveTemperature:climate.effectiveTemperature,effectiveMoisture:climate.effectiveMoisture}};
 const t=performance.now();
 try{const r=await fullWorld(c);row.full={status:'ok',...r.result};row.fullTiming={...r.timing,totalMs:ms(t)};}
 catch(e){check(false,`${c.id} full: ${e.message}`);row.full={status:'failed',error:String(e.message)};row.fullTiming={totalMs:ms(t)};}
 worlds.push(row);console.log(c.id,'seed',c.seed,J(row.fullTiming));
}

let commit=null,dirty=null;
try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain -- src scripts',{encoding:'utf8'}).trim().length>0;}catch{}
const results={issue:40,stage:'D1a-v2',rule:CIVILIZATION_RULE_V2_ID,measureId:MEASURE_ID,analysis:ANALYSIS,quick,horizon:HORIZON,
 models:{full:'createCivilizationV2World + advanceCivilizationV2World(automatic)'},
 choicePolicy:'the people choose (automatic) under civilization-rule-v2 (experience weights A)',
 exchangeSampling:{full:`every ${EXCHANGE_EVERY} years (chunked advance)`},trajectoryEvery:TRAJECTORY_EVERY,populationFloor:POPULATION_FLOOR,
 seedAllocation:allocation,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 notPerformed:['save → restore (v11, D5-3a)','the engine-only model of D1a (the old rule without land)'],
 missing:[
  'exchange outside the sampled years (not in the #29 ledger; never inferred)',
  'per-district values of the six metrics: the metrics are civilization-wide only',
 ],
 worlds:worlds.map(({fullTiming,...w})=>w),
 across:{full:acrossWorlds(worlds,'full',D1A_SCALARS,quick?QUICK_BIOMES:BIOME_KINDS)},
};
const resultsSha256=sha(J(results));
// the reference (committed): the sha256 of the whole results (every measure) and each world's hashes; the results
// themselves stay in the report (about 1 MB, not committed). Recorded from a clean worktree.
const reference={reference:'issue40-d1a-v2',resultsSha256,worlds:results.worlds.map(w=>({id:w.id,seed:w.seed,status:w.full.status,stateSha256:w.full.stateSha256??null,worldSha256:w.full.worldSha256??null,rng:w.full.rng??null}))};
if(!quick&&MODE==='record'){check(!dirty,'the reference is recorded from a clean worktree (src, scripts)');
 if(!failures.length){await mkdir('tests/fixtures/issue40-d5-reference',{recursive:true});await writeFile(FIXTURE,J({...reference,recordedAt:{commit,node:process.version}},null,1)+'\n');}}
if(!quick&&MODE==='check'){
 if(check(existsSync(FIXTURE),`${FIXTURE} is missing`)){const ref=JSON.parse(await readFile(FIXTURE,'utf8'));
  for(const w of reference.worlds){const r=ref.worlds.find(x=>x.id===w.id);check(J(r)===J(w),`${w.id}: ${J(r)} vs ${J(w)}`);}
  check(resultsSha256===ref.resultsSha256,`results ${resultsSha256} differ from the reference ${ref.resultsSha256}`);}}
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,mode:MODE,
 platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpus:os.cpus().length,
 failedWorlds:worlds.filter(w=>w.full.status!=='ok').map(w=>w.id),perWorld:worlds.map(w=>({id:w.id,seed:w.seed,full:w.fullTiming,size:w.full.size??null}))};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,J({status:failures.length?'FAILED':'PASSED',resultsSha256,runtime,results,failures},null,1)+'\n');
console.log(J({type:'issue40-d1a-v2',mode:MODE,status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256,totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
