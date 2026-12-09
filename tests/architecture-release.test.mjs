/** Issue #35 D2-d/D3 release (v0.7): the normal new world is v9. Issue #40 D5-3a: its save is v11; earlier saves are not opened. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainDigest} from './helpers/save-unavailable.mjs';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createNewArchitectureWorld,createNewTerrainWorld} from '../dist/story/new-world.js';
import {advanceWorldSession,advanceWorldSessionAsync,chooseWorldSessionAsync,prepareWorldSessionSave,restoreWorldSession,improveWorldEnvironment,slowWorldClimate,enableWorldTerrainDevelopment,worldTerrainDevelopmentAtYear,observeGeneratedWorldSession} from '../dist/story/world-session.js';
import {parseWorldSaveAsync,validateWorldSave} from '../dist/story/world-save.js';
import {encodeWorldSave,decodeWorldSave} from '../dist/story/world-storage.js';
import {WORLD_SAVE_V11_KEY,OLD_WORLD_SAVE_KEYS,inspectWorldSlots,prepareCheckedWorldSave,writeCheckedWorldSave,openWorldSaveText,declaredWorldSaveVersion,OldWorldSaveError,UnreadableWorldSaveError} from '../dist/story/production-storage.js';

const v9=await createNewArchitectureWorld(42),v8=await createNewTerrainWorld(42);

test('release: 新しい世界はv9で、同じseedのv8と社会・地形が同じ',async()=>{
 assert.equal(v9.architecture.format,'architecture-production-world-v1');
 assert.equal(v9.review,v9.architecture.terrain);assert.equal(v9.state,v9.review.review.state);
 assert.equal(terrainDigest(v9.review),terrainDigest(v8.review));// D5-1b: content digest
 for(let site=0;site<3;site++)assert.deepEqual(observeGeneratedWorldSession(v9,0,site).snapshot,observeGeneratedWorldSession(v8,0,site).snapshot);
 assert.deepEqual(worldTerrainDevelopmentAtYear(v9,0),worldTerrainDevelopmentAtYear(v8,0));
 // explicit opt-ins never drop the architecture record
 for(const f of [improveWorldEnvironment,slowWorldClimate])assert.equal(f(v9),v9);
 assert.equal(await enableWorldTerrainDevelopment(v9),v9);
});

test('release: v9の進行と選択はv9のまま、v8と同じ歴史をたどる',async()=>{
 assert.throws(()=>advanceWorldSession(v9),/asynchronous/);
 let a=v9,b=v8;
 for(let i=0;i<40;i++){
  if(a.state.pending){a=await chooseWorldSessionAsync(a,'random');b=await chooseWorldSessionAsync(b,'random');}
  else{a=await advanceWorldSessionAsync(a);b=await advanceWorldSessionAsync(b);}
  assert.ok(a.architecture,'still v9');assert.equal(a.state.year,b.state.year);
 }
 assert.ok(a.state.year>0);
 assert.equal(terrainDigest(a.review),terrainDigest(b.review));
 assert.equal(a.architecture.architecture.interaction.confirmedThrough>=a.state.year-1,true);
});

// D5-3a (§21): the current save is the single v11 packet, in its own slot. It is read back from the stored (compressed)
// text and from the JSON file; writing it never touches an earlier-version slot.
test('release: 現行の保存（v11）は専用の場所に入り、圧縮しても元に戻り、以前の版の保存には触れない',async()=>{
 const packet=await prepareWorldSessionSave(v9);
 assert.equal(packet.version,11);assert.equal(packet.civilizationRule,'civilization-rule-v2');assert.equal(validateWorldSave(packet),packet);
 const checked=await prepareCheckedWorldSave(v9.architecture);assert.ok(checked.stored);assert.notEqual(checked.stored,checked.file,'compressed');
 const back=restoreWorldSession(await decodeWorldSave(checked.stored));assert.ok(back.architecture);
 assert.deepEqual(await prepareWorldSessionSave(back),packet);
 assert.deepEqual(await prepareWorldSessionSave(restoreWorldSession(await parseWorldSaveAsync(checked.file))),packet,'JSON export / file import');
 const data=new Map(OLD_WORLD_SAVE_KEYS.map(k=>[k,'old '+k]));
 assert.equal(writeCheckedWorldSave({setItem:(k,v)=>data.set(k,v)},checked),'saved');
 assert.equal(data.get(WORLD_SAVE_V11_KEY),checked.stored);
 for(const k of OLD_WORLD_SAVE_KEYS)assert.equal(data.get(k),'old '+k,'an earlier slot is kept');
 assert.deepEqual(inspectWorldSlots(k=>data.get(k)??null).old.map(o=>o.key),[...OLD_WORLD_SAVE_KEYS]);
 // an external v11 packet must go through the asynchronous reader
 assert.throws(()=>validateWorldSave(JSON.parse(JSON.stringify(packet))),/asynchronous/);
});

// D5-3a (§21, Human review Q2): earlier saves (v10 and before) are no longer opened, converted or decompressed; only
// their declared version is read. The values are left as they are.
test('release: 以前の版の保存（v10以前）は開かず、変換しない',async()=>{
 const headers=[{format:'namonaki-world-save-gzip',version:10,schemaVersion:1,mode:'generated',encoding:'gzip-base64-v1',uncompressedBytes:1,data:'not decompressed'},
  {format:'namonaki-world-save',version:9,schemaVersion:1},{format:'namonaki-world-save',version:8,schemaVersion:1},{version:5,state:{}}];
 for(const h of headers){const text=JSON.stringify(h);assert.equal(declaredWorldSaveVersion(text),h.version);await assert.rejects(openWorldSaveText(text),OldWorldSaveError);}
 await assert.rejects(openWorldSaveText('{"version":12}'),UnreadableWorldSaveError);
 await assert.rejects(openWorldSaveText('broken'),UnreadableWorldSaveError);
});

test('release: 通常画面は新しい世界をv9で作り、版（v0.9）と説明を表示する',async()=>{
 const main=await readFile('src/main.ts','utf8'),html=await readFile('index.html','utf8');
 assert.equal((main.match(/createNewArchitectureWorld/g)??[]).length,3);assert.ok(!main.includes('createNewTerrainWorld'));
 assert.ok(html.includes('A LIFE OF A CIVILIZATION · v0.9')&&html.includes('名もなき文明 / v0.9')&&!html.includes('v0.8')&&!html.includes('v0.7'),'D5: v0.9');
 assert.ok(html.includes('廃墟になった建物は、暮らしが戻るとその土地で建て直され、もとの様式で再現されることも、その時の様式や新しい技術で建て直されることもあります。'));
 assert.ok(html.includes('建物は建った年の伝統で建ち、その後に伝統が変わっても姿は変わりません。'));
});

test('release: 現行の保存（v11）は、歴史を進めるコードを読み込まずに読める',async()=>{
 const world=await advanceWorldSessionAsync(v9),packet=await prepareWorldSessionSave(world),dir=await mkdtemp(join(tmpdir(),'architecture-native-')),file=join(dir,'world.json');
 await writeFile(file,(await encodeWorldSave(packet)).json);
 try{
  const code=String.raw`import{registerHooks}from'node:module';import{readFileSync}from'node:fs';
  registerHooks({resolve(s,c,n){const r=n(s,c);if(/(terrain-production-progression-v1|terrain-evolution-progression-internal|economic-production-progression-v1|annual-baseline-internal|environment\/progression-v1|vegetation\/initial-v1|terrain\/world-prototype|story\/new-world|story\/civilization-rule-v2)\.js$/.test(r.url))throw Error('blocked producer '+r.url);return r;}});
  const{openWorldSaveText}=await import(__STORAGE__),{prepareWorldSaveV11,restoreWorldSaveV11}=await import(__V11__);const p=await openWorldSaveText(readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(await prepareWorldSaveV11(restoreWorldSaveV11(p))).length);`;
  const script=code.replace('__STORAGE__',JSON.stringify(new URL('../dist/story/production-storage.js',import.meta.url).href)).replace('__V11__',JSON.stringify(new URL('../dist/story/world-save-v11.js',import.meta.url).href));
  assert.equal(Number(execFileSync(process.execPath,['--input-type=module','-e',script,file],{encoding:'utf8'}).trim()),JSON.stringify(packet).length);
 }finally{await rm(dir,{recursive:true,force:true});}
});
