// Issue #40 D5-3c-2 (S1-D, docs/issue40-d5-3c-design.md §3.2.4 and §13.1): the v6 origin reader validated a draft and then
// restored it with restoreGeneratedSaveDraft, which validated it again. validateAndRestoreGeneratedSaveDraft runs the
// complete validation once and restores from its result. The restore from a validated draft is module-private: every
// public entry validates its raw input, and no entry restores a draft it did not validate (a type is not the proof).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import * as draftModule from '../dist/story/generated-save-draft-review.js';
const {validateGeneratedSaveDraft,restoreGeneratedSaveDraft,validateAndRestoreGeneratedSaveDraft}=draftModule;

const packed=JSON.parse(await readFile(new URL('./fixtures/generated-save-draft-v1-seed42-year0.json',import.meta.url),'utf8'));
const fresh=()=>JSON.parse(gunzipSync(Buffer.from(packed.data,'base64')).toString());
const message=f=>{try{f();return null;}catch(e){return String(e.message);}};

test('S1-D: one validation gives the same draft and the same restored world as validate then restore',()=>{
 const raw=fresh(),before=structuredClone(raw);
 const {draft,world}=validateAndRestoreGeneratedSaveDraft(raw);
 assert.deepEqual(raw,before,'the input is not changed');
 assert.equal(JSON.stringify(draft),JSON.stringify(validateGeneratedSaveDraft(fresh())));
 assert.equal(JSON.stringify(world),JSON.stringify(restoreGeneratedSaveDraft(fresh())));
 assert.equal(JSON.stringify(world),JSON.stringify(restoreGeneratedSaveDraft(draft)),'restoring the validated draft again gives the same world');
 assert.ok(Object.isFrozen(draft)&&Object.isFrozen(draft.state)&&Object.isFrozen(draft.initialTerrain.record));
 // The restored civilization is the world's own mutable copy, never the frozen draft's state.
 assert.notEqual(world.review.state,draft.state);assert.equal(Object.isFrozen(world.review.state),false);
 world.review.state.year+=1;assert.equal(draft.state.year,before.state.year);
 raw.state.year+=5;assert.equal(draft.state.year,before.state.year,'the input is not shared');
});

test('S1-D: tampered drafts are rejected by every public entry with the same message',()=>{
 const changes={
  'state year':d=>{d.state.year+=1;},
  'terrain physics':d=>{const rows=d.initialTerrain.record.sites['river-bank'].physics.rows,y=rows.findIndex((r,i)=>i>=120&&r.length>1),run=rows[y][0];rows[y].splice(0,1,[1,run[1],run[2],run[3],run[4]===0?1:run[4]-1],...(run[0]>1?[[run[0]-1,...run.slice(1)]]:[]));},
  'land history':d=>{d.landHistory.events.splice(1,1);},
  'unknown field':d=>{d.extra=1;},
  'renderer':d=>{d.rendererId='generated-scene-v1';},
  'policy':d=>{d.progressionPolicy.reservationMode='nowhere';},
 };
 for(const [name,change] of Object.entries(changes)){
  const raw=fresh();change(raw);
  const expected=message(()=>validateGeneratedSaveDraft(structuredClone(raw)));assert.ok(expected,`${name} must be rejected`);
  assert.equal(message(()=>validateAndRestoreGeneratedSaveDraft(structuredClone(raw))),expected,name);
  assert.equal(message(()=>restoreGeneratedSaveDraft(structuredClone(raw))),expected,name);
 }
});

test('S1-D: the module exports no restore that skips validation',()=>{
 assert.deepEqual(Object.keys(draftModule).filter(k=>/restore/i.test(k)).sort(),['restoreGeneratedSaveDraft','validateAndRestoreGeneratedSaveDraft']);
 // A forged object shaped like a validated draft (frozen, right fields) is still validated in full.
 const forged=fresh();forged.state.year+=1;Object.freeze(forged);
 assert.throws(()=>restoreGeneratedSaveDraft(forged));assert.throws(()=>validateAndRestoreGeneratedSaveDraft(forged));
});
