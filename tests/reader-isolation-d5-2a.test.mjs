/**
 * Issue #40 D5-2a (docs/issue40-d5-design.md §23.3, §24.1, §24.7): the readers are separate from the generation.
 *
 *  - S2: a valid v2 world has its memory on every path (a new world, the yearly advance, a save read back); the readers'
 *    memoryOf never writes one, and legacyStrength / legacySummary read it without creating it. A state without memory
 *    is refused, not filled.
 *  - Non-interference: opening a save, the past observation (the targets and their history), the status and the graphs,
 *    the scene and the painter leave the world as it was (its state, the civilization's RNG and the records).
 *  - Isolation: in a process that refuses to load the generation modules (static or dynamic) and whose RNG refuses to
 *    draw, a v11 file is opened and the same past observation is built, with the same result as in a normal process.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {memoryOf,legacyStrength,legacySummary,legacyNames} from '../dist/story/civilization-state-read.js';
import {validateGeneratedState} from '../dist/story/generated-state-review.js';
import {fileText,readText} from './helpers/world-save-v11.mjs';
import {readerDigest} from './helpers/reader-digest.mjs';

const fresh=(await createNewArchitectureWorld(42)).architecture;
const world=await advanceArchitectureWorld(fresh,400,'automatic');
const stateOf=w=>w.terrain.review.state;
const hasMemory=s=>Object.hasOwn(s,'memory')&&s.memory&&typeof s.memory.legacies==='object'&&!Array.isArray(s.memory.legacies)&&Array.isArray(s.memory.log);

test('D5-2a S2: memory is present on a new world, after the yearly advance and after a save is read back',async()=>{
 assert.ok(hasMemory(stateOf(fresh)),'new world');
 assert.ok(hasMemory(stateOf(world)),'advanced world');
 assert.ok(memoryOf(stateOf(world)).log.length>0,'the advanced world has institution records (the case is not empty)');
 const restored=await readText(await fileText(world));
 assert.ok(hasMemory(stateOf(restored)),'restored world');
 assert.deepEqual(stateOf(restored).memory,stateOf(world).memory);
});

test('D5-2a S2: memoryOf, legacyStrength and legacySummary read without writing; a state without memory is refused',()=>{
 const s=stateOf(world),before=JSON.stringify(s);
 for(const k of Object.keys(legacyNames))assert.equal(legacyStrength(s,k),s.memory.legacies[k]?.strength??0,k);
 assert.deepEqual(legacySummary(s).map(x=>x.kind).sort(),Object.keys(s.memory.legacies).sort());
 assert.equal(JSON.stringify(s),before,'reading the memory changed the state');
 const bare=structuredClone(s);delete bare.memory;
 for(const read of [()=>memoryOf(bare),()=>legacyStrength(bare,'granary'),()=>legacySummary(bare)])assert.throws(read,/no valid memory/);
 assert.ok(!Object.hasOwn(bare,'memory'),'a reader filled the missing memory');
 for(const broken of [{legacies:[],log:[]},{legacies:{},log:{}},null]){const t=structuredClone(s);t.memory=broken;assert.throws(()=>memoryOf(t),/no valid memory/);}
 // The saved state's check requires the memory (it is not filled in on reading).
 assert.throws(()=>validateGeneratedState(bare,s.seed));
});

test('D5-2a: reading the world (save, past observation, status, graphs, scene) leaves its state, RNG and records unchanged',async()=>{
 const s=stateOf(world),before={state:JSON.stringify(s),rng:s.rngState,records:s.history.length,decisions:s.decisions.length};
 const digest=await readerDigest(world);
 await fileText(world);
 assert.equal(JSON.stringify(s),before.state,'the state changed');
 assert.equal(s.rngState,before.rng);assert.equal(s.history.length,before.records);assert.equal(s.decisions.length,before.decisions);
 assert.ok(digest.targets>0&&digest.subjects>0&&digest.scenes>0,'the observation read something: '+JSON.stringify(digest));
});

test('D5-2a: with the generation modules and RNG draws blocked, a v11 file opens and gives the same past observation',async()=>{
 const expected=await readerDigest(await readText(await fileText(world)));
 const dir=await mkdtemp(join(tmpdir(),'reader-isolation-')),file=join(dir,'world.json');
 await writeFile(file,await fileText(world));
 try{
  // Blocked: the yearly rule and its parts, the advance and its batches, the placement and waterway searches, the old saves and
  // their migrations, the session's progression and the new world. The RNG module loads (its hash and the recorded-draw check
  // are the reader's) but a draw throws.
  const blocked=String.raw`/\/(story\/(engine|civilization-events|civilization-rule|civilization-rule-v2|civilization-decisions|institution-rules|memory-rule|indicator-support|experience-weights|economy-observer|world-session|world-save|world-storage|legacy-terrain-save|housing-save|housing-persistence|housing-lifecycle|new-world|society|settlement-recovery|generated-facility-batch-internal|generated-land-batch-internal|generated-facility-review|generated-civic-review|generated-housing-review|generated-public-space-review|generated-bridge-review|generated-bridge-batch-internal|civic-progression|housing-progression|public-space-progression)|terrain\/(placement-search-review|facility-plan-review|initial-access-review|terrain-production-progression-v1|terrain-evolution-progression-internal|terrain-evolution-events-internal|terrain-cut-selection-internal|world-prototype)|irrigation\/(annual-baseline-internal|production-progression-v1|economic-production-progression-v1|progression-v1|economy-progression-v1|coupled-progression-v1)|environment\/(progression-v1|annual-land-sources-internal)|vegetation\/initial-v1)\.js$/`;
  const code=String.raw`import{registerHooks}from'node:module';import{readFileSync}from'node:fs';
  const blocked=__BLOCKED__,seen=[];
  registerHooks({resolve(s,c,n){const r=n(s,c);if(blocked.test(r.url))throw Error('blocked producer '+r.url);seen.push(r.url);return r;},
   load(u,c,n){const r=n(u,c);if(!u.endsWith('/engine/rng.js'))return r;const s=String(r.source),m=s.replace(/next\(\) \{/,'$& throw Error("blocked RNG next");');if(m===s)throw Error('Missing native RNG guard');return {...r,source:m};}});
  const{readText}=await import(__HELPER__),{readerDigest}=await import(__DIGEST__);
  const world=await readText(readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(await readerDigest(world)));`;
  const script=code.replace('__BLOCKED__',blocked).replace('__HELPER__',JSON.stringify(new URL('./helpers/reader-open.mjs',import.meta.url).href)).replace('__DIGEST__',JSON.stringify(new URL('./helpers/reader-digest.mjs',import.meta.url).href));
  const out=execFileSync(process.execPath,['--input-type=module','-e',script,file],{encoding:'utf8',maxBuffer:64*1024*1024}).trim();
  assert.deepEqual(JSON.parse(out),expected);
  // Control: the same hooks refuse the session module and a draw, so the result above is not a hook that blocks nothing.
  const control=code.replace('__BLOCKED__',blocked).split('const{readText}')[0];
  for(const tail of [`await import(${JSON.stringify(new URL('../dist/story/world-session.js',import.meta.url).href)});`,
   `const{SeededRng}=await import(${JSON.stringify(new URL("../dist/engine/rng.js",import.meta.url).href)});new SeededRng(1).next();`])
   assert.throws(()=>execFileSync(process.execPath,['--input-type=module','-e',control+tail],{encoding:'utf8',stdio:'pipe'}),/blocked (producer|RNG next)/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
