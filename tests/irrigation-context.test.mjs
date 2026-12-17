/**
 * The as-of context of an irrigation cause (what a natural route proposal may read), on the current world.
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.1): moved from the standalone baseline world to the inner world of the
 * v2 world (`world.terrain`), with a v11 save in place of the plain JSON restore.
 */
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {resolve,dirname} from 'node:path';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {roundTrip} from './helpers/world-save-v11.mjs';
import {irrigationContextAt} from '../dist/irrigation/context-v1.js';import {proposeIrrigation,validateIrrigationGeometry} from '../dist/irrigation/geometry-v1.js';
const v2=await createCivilizationV2World(42),v2World=await advanceCivilizationV2World(v2,1000,'automatic');
const initial=v2.terrain,world=v2World.terrain,cause=world.review.state.history.find(r=>r.kind==='irrigation');
test('confirmed as-of contexts and route proposals match at the original year, after later development and after a v11 save',async()=>{
 assert.ok(cause);const before=JSON.stringify(world),ctx=irrigationContextAt(world,cause.id),proposal=proposeIrrigation(ctx),prefix=(await advanceCivilizationV2World(v2,cause.year,'automatic')).terrain,early=irrigationContextAt(prefix,cause.id);
 assert.deepEqual({...ctx.ground,confirmedYear:cause.year},early.ground);assert.deepEqual(ctx.fields,early.fields);assert.deepEqual(proposeIrrigation(early),proposal);assert.equal(proposal.status,'proposed');assert.deepEqual(validateIrrigationGeometry(proposal.geometry,early),proposal.geometry);
 const {restored}=await roundTrip(v2World);assert.deepEqual(proposeIrrigation(irrigationContextAt(restored.terrain,cause.id)),proposal);assert.equal(JSON.stringify(world),before);assert.ok(ctx.ground.occupancy.every(o=>!world.review.placements.some(p=>p.objectId===o.id&&p.builtYear>cause.year)));
});
test('unknown, non-irrigation, future and unconfirmed causes cannot create a natural proposal',async()=>{
 assert.throws(()=>irrigationContextAt(world,'invented'));assert.throws(()=>irrigationContextAt(world,world.review.state.history[0].id));assert.throws(()=>irrigationContextAt(initial,cause.id));
 const pending=(await advanceCivilizationV2World(v2,1000,'stop')).terrain;assert.ok(pending.review.state.pending);assert.throws(()=>irrigationContextAt(pending,cause.id));
 const corrupt={...world,review:{...world.review,state:{...world.review.state,history:[...world.review.state.history,cause]}}};assert.throws(()=>irrigationContextAt(corrupt,cause.id));
 const record=ctx=>({...ctx,review:{...ctx.review,placements:ctx.review.placements.map(p=>p.kind==='field'?{...p,sourceRecordId:'invented'}:p)}});assert.throws(()=>irrigationContextAt(record(world),cause.id));
});
test('the runtime geometry import graph has no civilization, generators, storage, scene or random-number producer',async()=>{
 const seen=new Set();async function visit(file){if(seen.has(file))return;seen.add(file);const text=await readFile(file,'utf8');for(const match of text.matchAll(/(?:from\s*|import\s*)['"]([^'"]+\.js)['"]/g)){const child=resolve(dirname(file),match[1]);assert.doesNotMatch(child,/\/(story|scene|engine)\/|prototype|capture|initial-v1|progression|world-storage/);await visit(child);}}await visit(resolve('dist/irrigation/geometry-v1.js'));assert.ok(seen.size>=5);
});
