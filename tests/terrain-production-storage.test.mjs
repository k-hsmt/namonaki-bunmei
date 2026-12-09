// Issue #40 D5-3a (docs/issue40-d5-design.md §21): the v8 packet is no longer written or read; its terrain production
// world is saved inside the v11 packet (`world`). These tests are the v8 tests carried over to v11: the writer without
// the trial modules, plain/gzip dispatch, the proofs behind the commitment, the browser slots and the native reader.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {terrainRevisionHash} from '../dist/terrain/terrain-revision-wire-v1.js';
import {prepareWorldSaveV11,readWorldSaveV11,restoreWorldSaveV11} from '../dist/story/world-save-v11.js';
import {parseWorldSaveAsync,validateWorldSave,ECONOMIC_WORLD_SAVE_KEY,TERRAIN_WORLD_SAVE_KEY} from '../dist/story/world-save.js';
import {encodeWorldSave,decodeWorldSave} from '../dist/story/world-storage.js';
import {WORLD_SAVE_V11_KEY,inspectWorldSlots,prepareCheckedWorldSave,writeCheckedWorldSave,openWorldSaveText,OldWorldSaveError} from '../dist/story/production-storage.js';
import {resealed} from './helpers/world-save-v11.mjs';
const world=await advanceArchitectureWorld((await createNewArchitectureWorld(42)).architecture,101,'automatic');
const packet=await prepareWorldSaveV11(world),text=JSON.stringify(packet);

test('normal writer operates with every public terrain trial module unavailable',()=>{
 const code=String.raw`import{registerHooks}from'node:module';registerHooks({resolve(s,c,n){const r=n(s,c);if(/terrain-trial-(progression|storage|history|owned)-[^/]+\.js$/.test(r.url))throw Error('blocked public terrain trial '+r.url);return r;}});const{createNewArchitectureWorld}=await import(__NEW_WORLD__),{advanceArchitectureWorld}=await import(__PRODUCTION__),{prepareWorldSaveV11}=await import(__V11__);const w=await advanceArchitectureWorld((await createNewArchitectureWorld(42)).architecture,101,'automatic');console.log((await prepareWorldSaveV11(w)).version+':'+w.terrain.terrainHistory.events[0].ruleId);`;
 const script=code.replace('__NEW_WORLD__',JSON.stringify(new URL('../dist/story/new-world.js',import.meta.url).href)).replace('__PRODUCTION__',JSON.stringify(new URL('../dist/architecture/production-v1.js',import.meta.url).href)).replace('__V11__',JSON.stringify(new URL('../dist/story/world-save-v11.js',import.meta.url).href));assert.equal(execFileSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8'}).trim(),'11:terrain-cut-v1');
});

test('normal v11 plain/gzip dispatch retains the complete recorded world and rejects mixed contracts',async()=>{
 assert.equal(validateWorldSave(packet),packet);assert.throws(()=>validateWorldSave(JSON.parse(text)),/asynchronous/);
 assert.deepEqual(await parseWorldSaveAsync(text),packet);const encoded=await encodeWorldSave(packet);assert.equal(JSON.parse(encoded.json).version,11);assert.deepEqual(await decodeWorldSave(encoded.json),packet);
 const loaded=restoreWorldSaveV11(await decodeWorldSave(encoded.json));assert.deepEqual(await prepareWorldSaveV11(loaded),packet);
 for(const mutate of [e=>e.version=10,e=>e.version=12,e=>e.mode='legacy-fixed',e=>e.uncompressedBytes--]){const e=JSON.parse(encoded.json);mutate(e);await assert.rejects(()=>decodeWorldSave(JSON.stringify(e)));await assert.rejects(()=>openWorldSaveText(JSON.stringify(e)));}
 const over=JSON.parse(encoded.json);over.data='x'.repeat(4*1024*1024);await assert.rejects(()=>decodeWorldSave(JSON.stringify(over)),/oversized|4MiB|too large/i);
});

test('native proof detaches before the first hash yield and recomputed hashes cannot hide illegal revisions or policies',async()=>{
 const input=JSON.parse(text),reading=readWorldSaveV11(input);input.world.terrainDevelopment.economicRule.additionalWorkBp=100;input.world.state.history[0].title='changed after call';assert.deepEqual(await reading,packet);
 for(const mutate of [p=>p.terrainDevelopment.economicRule.additionalWorkBp=1,p=>p.terrainDevelopment.runtimeRules.maxCut=3,p=>p.terrainDevelopment.originPrefix.format='terrain-origin-prefix-v1',p=>p.terrainHistory.events.at(-1).cause.fieldBuiltYear++,p=>p.economicCoupling.receipts[0][13][0]++,p=>p.environment.checkpoints[0].patches['hill-side'][0][2]++,p=>p.landHistory.terrainPolicyBoundary='terrain-change-review-v1',p=>p.terrainHistory.events.at(-1).ruleId='terrain-cut-review-v2']){
  await assert.rejects(async()=>readWorldSaveV11(await resealed(packet,d=>mutate(d.world))),mutate.toString());
 }
 const raw=JSON.parse(text),event=raw.world.terrainHistory.events.at(-1);event.cells[0][8]++;const {revisionId,...body}=event;event.revisionId=await terrainRevisionHash({baseHash:raw.world.terrainHistory.baseHash,...body});
 await assert.rejects(async()=>readWorldSaveV11(await resealed(raw,()=>{})));
});

// D5-3a (§21, Human review Q2): no slot precedence. Only the v11 slot is opened; an earlier slot (v7, v8) is not read as
// a world, is kept by a v11 save and stays as it was when the write is refused; the checked JSON is still available.
test('v11 slot is the only one opened, keeps earlier bytes and leaves everything on a refused write',async()=>{
 const old='{"format":"namonaki-world-save-gzip","version":7}',values=new Map([[ECONOMIC_WORLD_SAVE_KEY,old],[TERRAIN_WORLD_SAVE_KEY,'broken']]);
 assert.deepEqual(inspectWorldSlots(k=>values.get(k)??null),{current:null,old:[{key:TERRAIN_WORLD_SAVE_KEY,bytes:6},{key:ECONOMIC_WORLD_SAVE_KEY,bytes:old.length}]});
 await assert.rejects(openWorldSaveText(old),OldWorldSaveError);
 const checked=await prepareCheckedWorldSave(world);
 assert.equal(writeCheckedWorldSave({setItem:(k,v)=>values.set(k,v)},checked),'saved');assert.equal(values.get(ECONOMIC_WORLD_SAVE_KEY),old);assert.equal(values.get(TERRAIN_WORLD_SAVE_KEY),'broken');
 assert.deepEqual(restoreWorldSaveV11(await openWorldSaveText(values.get(WORLD_SAVE_V11_KEY))).terrain.review.state,world.terrain.review.state);
 const previous=new Map(values);assert.equal(writeCheckedWorldSave({setItem:()=>{throw Error('quota');}},checked),'storage-failed');assert.deepEqual(values,previous);
 assert.deepEqual(await readWorldSaveV11(JSON.parse(checked.file)),packet,'the export is the checked packet');
});

test('native v11 read/rewrite blocks trial APIs, all progress/new search and RNG advancement',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'terrain-production-native-')),file=join(dir,'world.json');await writeFile(file,(await encodeWorldSave(packet)).json);
 try{
  const code=String.raw`import{registerHooks}from'node:module';import{readFileSync}from'node:fs';
  registerHooks({resolve(s,c,n){const r=n(s,c);if(/(terrain-trial-(progression|storage|history|owned)-[^/]+|terrain-production-progression-v1|terrain-evolution-progression-internal|terrain-cut-(policy-v1|selection-internal)|economic-production-progression-v1|coupled-progression-v1|annual-baseline-internal|environment\/progression-v1|vegetation\/initial-v1|terrain\/world-prototype|story\/new-world|story\/civilization-rule-v2)\.js$/.test(r.url))throw Error('blocked producer/trial '+r.url);return r;},load(u,c,n){const r=n(u,c);let s=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8'),m=s;
  if(u.endsWith('/engine/rng.js'))m=m.replace(/next\(\) \{/,'$& throw Error("blocked RNG next");');
  if(u.endsWith('/irrigation/geometry-v1.js'))m=m.replace(/export function proposeIrrigation\([^\n]+\) \{/,'$& throw Error("blocked water search");');
  if(u.endsWith('/terrain/placement-search-review.js'))m=m.replace(/export function findPlacementReview\([^\n]+\) \{/,'$& throw Error("blocked placement search");');
  if(u.endsWith('/terrain/terrain-earthwork-v1.js'))m=m.replace(/export async function proposeTerrainCut\([^\n]+\) \{/,'$& throw Error("blocked cut proposal");').replace(/export function commitTerrainCut\([^\n]+\) \{/,'$& throw Error("blocked cut commit");');
  if(['/engine/rng.js','/irrigation/geometry-v1.js','/terrain/placement-search-review.js','/terrain/terrain-earthwork-v1.js'].some(x=>u.endsWith(x))&&m===s)throw Error('Missing native guard '+u);if(u.endsWith('/terrain/terrain-earthwork-v1.js')&&(!m.includes('blocked cut proposal')||!m.includes('blocked cut commit')))throw Error('Missing cut guards');return m===s?r:{...r,source:m};}});
  const{openWorldSaveText}=await import(__STORAGE__),{prepareWorldSaveV11,restoreWorldSaveV11}=await import(__V11__);const packet=await openWorldSaveText(readFileSync(process.argv[1],'utf8'));console.log((await prepareWorldSaveV11(restoreWorldSaveV11(packet))).payloadHash);`;
  const script=code.replace('__STORAGE__',JSON.stringify(new URL('../dist/story/production-storage.js',import.meta.url).href)).replace('__V11__',JSON.stringify(new URL('../dist/story/world-save-v11.js',import.meta.url).href));
  assert.equal(execFileSync(process.execPath,['--input-type=module','-e',script,file],{encoding:'utf8'}).trim(),packet.payloadHash);
 }finally{await rm(dir,{recursive:true,force:true});}
});
