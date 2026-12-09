/** Issue #47 B2a: the world's initial climate in new worlds. Issue #40 D5-3a: saved as a hash in v11; earlier saves are not opened. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {architectureDigest} from './helpers/save-unavailable.mjs';
import {readWorldSaveV11,resealed} from './helpers/world-save-v11.mjs';
import {canonicalHashInternal} from '../dist/story/world-save-v11.js';
import {WORLD_SAVE_V11_KEY,inspectWorldSlots,prepareCheckedWorldSave,writeCheckedWorldSave,openWorldSaveText,rawSlotFile,OldWorldSaveError} from '../dist/story/production-storage.js';
import {generateClimateBaseline,BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {CLIMATE_WORLD_SAVE_KEY} from '../dist/climate/climate-world-v1.js';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {architectureProductionSession,advanceWorldSessionAsync,prepareWorldSessionSave,restoreWorldSession} from '../dist/story/world-session.js';
import {ARCHITECTURE_WORLD_SAVE_KEY,parseWorldSaveAsync,serializeWorldSave,validateWorldSave} from '../dist/story/world-save.js';
import {decodeWorldSave} from '../dist/story/world-storage.js';
import * as Prototype from '../scripts/lib/climate-prototype.mjs';

const world=await createNewArchitectureWorld(42);

test('B2a: the game climate is the reviewed B1c climate for every seed checked',()=>{
 for(let seed=1;seed<=1000;seed++)assert.deepEqual(generateClimateBaseline(seed),Prototype.generateClimateBaseline(seed),'seed '+seed);
 for(const seed of [4294967295,2147483648,88])assert.deepEqual(generateClimateBaseline(seed),Prototype.generateClimateBaseline(seed));
 assert.deepEqual([...BIOME_KINDS],[...Prototype.BIOMES]);
 for(const bad of [0,-1,1.5,4294967296])assert.throws(()=>generateClimateBaseline(bad),/Invalid world seed/);
});

test('B2a: a new world carries the climate of its seed, unchanged as it advances',async()=>{
 assert.deepEqual(world.climate,generateClimateBaseline(42));
 assert.equal(world.climate.ruleId,'initial-climate-v1');
 const later=await advanceWorldSessionAsync(world,60);
 assert.ok(later.state.year>0);assert.deepEqual(later.climate,world.climate);
});

test('B2a: the climate does not touch the civilisation — the v9 world inside v10 equals the world advanced without sessions',async()=>{
 const direct=await advanceArchitectureWorld((await createNewArchitectureWorld(42)).architecture,300,'automatic');
 // Computing climates in between must not change anything (no shared random state).
 for(let s=1;s<200;s++)generateClimateBaseline(s);
 const viaSession=architectureProductionSession(await advanceArchitectureWorld(world.architecture,300,'automatic'));
 // D5-1b: the content the v10 packet carried, compared without saving (saving unavailable until v11)
 assert.equal(architectureDigest(viaSession.architecture),architectureDigest(direct));
 assert.deepEqual(viaSession.climate,generateClimateBaseline(42));
});

// D5-3a (§21): the climate is rebuilt from the seed and checked by its hash in the v11 save.
test('B2a: v11 saves round-trip through storage, compression and JSON export with the climate rebuilt',async()=>{
 const packet=await prepareWorldSessionSave(world);
 assert.equal(packet.version,11);assert.equal(validateWorldSave(packet),packet);assert.equal(packet.climate,undefined);
 assert.equal(packet.derivedHashes.climate,await canonicalHashInternal(world.climate));
 const checked=await prepareCheckedWorldSave(world.architecture);
 const back=restoreWorldSession(await decodeWorldSave(checked.stored));
 assert.ok(back.architecture);assert.deepEqual(back.climate,world.climate);
 assert.deepEqual(await prepareWorldSessionSave(back),packet);
 assert.deepEqual(await prepareWorldSessionSave(restoreWorldSession(await parseWorldSaveAsync(serializeWorldSave(packet)))),packet,'JSON export / file import');
 const data=new Map([[CLIMATE_WORLD_SAVE_KEY,'{"version":10}']]);
 assert.equal(writeCheckedWorldSave({setItem:(k,v)=>data.set(k,v)},checked),'saved');
 assert.deepEqual([...data.keys()].sort(),[CLIMATE_WORLD_SAVE_KEY,WORLD_SAVE_V11_KEY].sort());
 assert.equal(data.get(CLIMATE_WORLD_SAVE_KEY),'{"version":10}','the earlier slot is kept');
 assert.deepEqual(inspectWorldSlots(k=>data.get(k)??null),{current:checked.stored,old:[{key:CLIMATE_WORLD_SAVE_KEY,bytes:14}]});
});

// D5-3a (§21.2): a save claiming another climate (changed, from another seed, another rule) is rejected; so is a
// missing or malformed derived hash, an extra field and another schema version.
test('B2a: a changed, missing or unknown climate record is rejected',async()=>{
 const packet=await prepareWorldSessionSave(world);
 assert.ok(await readWorldSaveV11(JSON.parse(JSON.stringify(packet))));
 const climates=[
  c=>{c.temperatureIndex+=1;},
  c=>{c.dominantBiome=c.dominantBiome==='desert'?'tundra':'desert';},
  c=>{c.ruleId='initial-climate-v2';},
  c=>{c.transition={biome:'desert',distance:9};},
 ];
 for(const change of climates){const c=JSON.parse(JSON.stringify(world.climate));change(c);const hash=await canonicalHashInternal(c);
  await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.derivedHashes.climate=hash;})),/rebuilt climate differs/,change.toString());}
 // A climate copied from another seed does not fit this world.
 const other=await canonicalHashInternal(generateClimateBaseline(43));
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.derivedHashes.climate=other;})),/rebuilt climate differs/);
 const packets=[d=>{delete d.derivedHashes.climate;},d=>{d.derivedHashes.climate=null;},d=>{d.derivedHashes=null;},d=>{d.extra=1;},d=>{d.schemaVersion=2;},d=>{d.climate=JSON.parse(JSON.stringify(world.climate));}];
 for(const change of packets)await assert.rejects(readWorldSaveV11(await resealed(packet,change)),/Invalid|Unknown|unknown|Missing|missing|unexpected|keys/,change.toString());
});

// D5-3a (§21, Human review Q2): earlier saves (v9, v10) are reported as an earlier version by their declared version
// alone; they are not decompressed, opened or converted, and the stored value is left as it is.
test('B2a: earlier saves (v9, v10) are reported, not opened, and the saved value is left alone',async()=>{
 // The old writers no longer run (D5-1b); a v9-shaped value stands for the slot an earlier version wrote.
 const v9=JSON.stringify({format:'namonaki-world-save',version:9,schemaVersion:1,world:{},architecture:{}});
 const v10=JSON.stringify({format:'namonaki-world-save-gzip',version:10,schemaVersion:1,mode:'generated',encoding:'gzip-base64-v1',uncompressedBytes:1,data:'x'});
 for(const json of [v9,v10]){
  await assert.rejects(openWorldSaveText(json),OldWorldSaveError);
  const data=new Map([[ARCHITECTURE_WORLD_SAVE_KEY,json]]);
  assert.deepEqual(inspectWorldSlots(k=>data.get(k)??null).old.map(o=>o.key),[ARCHITECTURE_WORLD_SAVE_KEY]);
  assert.equal(rawSlotFile(k=>data.get(k)??null,ARCHITECTURE_WORLD_SAVE_KEY),json,'exported as stored');
  assert.equal(data.get(ARCHITECTURE_WORLD_SAVE_KEY),json,'reading does not remove or rewrite the old save');
 }
 // A v11 packet built from the same world is accepted.
 assert.equal((await prepareWorldSessionSave(world)).version,11);
});
