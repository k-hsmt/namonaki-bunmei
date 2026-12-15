// Issue #164 (D5-3b-2, docs/issue40-d5-design.md §41.3, §41.5): a stage-6 birth in the verification layers.
// No v2 world surveyed produces a stage-6 birth naturally (docs §42), so a ledger holding one is built here from the
// 4828 input (tests/fixtures/issue164-4828.json) run through the production grammar and measure. What each test reaches:
//  - mergeBirths: the check every advance runs (each recorded birth must reappear byte-identical);
//  - canonicalHashInternal: the hash v11 commits to (derivedHashes.architecture) covers every field of a stage-6 birth;
//  - the v11 reader: a save claiming a ledger with a stage-6 birth its history does not imply is rejected, by the
//    payload commitment when only the hash is edited and by the full recompute when the packet is resealed.
// A v11 save whose own history yields a stage-6 birth could not be made (no natural case): that round trip is unverified.
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {deriveBirthStyle} from '../dist/architecture/grammar-v1.js';
import {facilityAirspace,withExcess,airspaceConflict,minimalForm} from '../dist/architecture/airspace-v1.js';
import {mergeBirths} from '../dist/architecture/production-v1.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {prepareWorldSaveV11,readWorldSaveV11,canonicalHashInternal} from '../dist/story/world-save-v11.js';
import {savedClaiming,resealed} from './helpers/world-save-v11.mjs';

const fx=JSON.parse(await readFile(new URL('./fixtures/issue164-4828.json',import.meta.url),'utf8'));
const land={surface:new Uint8Array(320*180)},rectOf=spec=>facilityAirspace(spec,fx.plotRect);
const b6=deriveBirthStyle({...fx.input,grammar:fx.grammar},e=>airspaceConflict(e,{earlier:fx.standing.map(s=>s.rect),decks:fx.decks,raster:land,plot:fx.plotRect})===null,
 spec=>withExcess(rectOf(spec),rectOf(minimalForm(spec))));
const tampers={
 'envelopeStage 6→5':b=>{b.envelopeStage=5;},
 'envelopeStage 6→7 (not a stage)':b=>{b.envelopeStage=7;},
 'envelopeStage 6→"6" (wrong type)':b=>{b.envelopeStage='6';},
 'storeys 1→2':b=>{b.features.storeys=2;},
 'storey substitution removed':b=>{b.substitutions=b.substitutions.filter(s=>s.axis!=='storeys');},
 'roof back to R04':b=>{b.features.roofFamily='R04';},
};
const copy=x=>JSON.parse(JSON.stringify(x));

test('the stage-6 birth used below is the production result for the 4828 input',()=>{
 assert.equal(b6.status,'ok');assert.equal(b6.envelopeStage,6);assert.equal(b6.features.storeys,1);
});

test('mergeBirths (every advance): a recorded stage-6 birth must reappear byte-identical; each tamper is rejected',()=>{
 const other={...copy(b6),ref:{...b6.ref,id:'coast-inlet-99'}};
 assert.deepEqual(mergeBirths([b6,other],[copy(b6),copy(other)]).map(b=>b.envelopeStage),[6,6]);
 for(const [name,edit] of Object.entries(tampers)){
  const t=copy(b6);edit(t);
  assert.throws(()=>mergeBirths([t],[copy(b6)]),/a recorded birth style changed/,name);
 }
 assert.throws(()=>mergeBirths([b6],[]),/a recorded construction disappeared/);
});

test('the v11 commitment covers a stage-6 birth: the same ledger hashes the same, every tamper changes the hash',async()=>{
 const w=await advanceCivilizationV2World(await createCivilizationV2World(3),120,'automatic');
 const withSix=L=>({...L,births:[...L.births,copy(b6)]});
 const base=await canonicalHashInternal(withSix(copy(w.architecture)));
 assert.equal(await canonicalHashInternal(withSix(copy(w.architecture))),base,'deterministic');
 assert.notEqual(base,await canonicalHashInternal(copy(w.architecture)),'the stage-6 birth is part of the hash');
 for(const [name,edit] of Object.entries(tampers)){
  const L=withSix(copy(w.architecture));edit(L.births.at(-1));
  assert.notEqual(await canonicalHashInternal(L),base,name);
 }
});

test('the v11 reader rejects a save claiming a stage-6 birth its history does not imply (which layer, recorded)',async()=>{
 const w=await advanceCivilizationV2World(await createCivilizationV2World(3),120,'automatic');
 const packet=await prepareWorldSaveV11(w),L=copy(w.architecture);
 const i=L.births.findIndex(b=>b.ref.kind==='facility');assert.ok(i>=0);
 L.births[i]={...copy(b6),ref:L.births[i].ref,source:L.births[i].source};
 // resealed: the payload commitment matches, so the full recompute of the ledger is what rejects it
 await assert.rejects(readWorldSaveV11(await savedClaiming(packet,L)),/the rebuilt architecture differs from the saved world/);
 // only the hash edited: the payload commitment rejects it first
 const edited=copy(packet);edited.derivedHashes.architecture=await canonicalHashInternal(L);
 await assert.rejects(readWorldSaveV11(edited),/payload commitment does not match/);
 // the untouched save still reads
 const again=await readWorldSaveV11(copy(packet));assert.equal(again.derivedHashes.architecture,packet.derivedHashes.architecture);
 // a stage value edited in the stored hash of an otherwise valid save (resealed) is rejected by the recompute too
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.derivedHashes.architecture=d.derivedHashes.climate;})),/the rebuilt architecture differs/);
});
