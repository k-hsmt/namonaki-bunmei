// Issue #164 (D5-3b-0): the birth that stopped the D4a comparison model, replayed through the CURRENT architecture code.
// The inputs (tests/fixtures/issue164-4828.json) were taken from the tag issue40-d4-final by
// scripts/investigate-issue164.mjs. This test records today's behaviour: the current code holds the same birth (fail
// closed), and only because of the inherited second storey and the hall rebuilt two storeys high in 4782.
// It is a synthetic input for the current code (the current rule has not produced this case). D5-3b-2 (Human approval,
// docs/issue40-d5-design.md §41) added stage 6, the minimal form: the first expectation is now that stage.
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {deriveBirthStyle} from '../dist/architecture/grammar-v1.js';
import {facilityAirspace,minimalForm,withExcess,airspaceConflict} from '../dist/architecture/airspace-v1.js';

const fx=JSON.parse(await readFile(new URL('./fixtures/issue164-4828.json',import.meta.url),'utf8'));
const land={surface:new Uint8Array(320*180)};
const rectOf=spec=>facilityAirspace(spec,fx.plotRect);
const measure=spec=>withExcess(rectOf(spec),rectOf(minimalForm(spec)));
function birth({standing=fx.standing,inherit=fx.input.inherit}={}){
 const earlier=standing.map(s=>s.rect),stages=[];
 const r=deriveBirthStyle({...fx.input,grammar:fx.grammar,inherit},e=>{const why=airspaceConflict(e,{earlier,decks:fx.decks,raster:land,plot:fx.plotRect});stages.push(why);return why===null;},measure);
 return {r,stages};
}

test('the 4828 rebuild: stages 1-5 all meet the hall rebuilt in 4782; stage 6 builds the minimal form (D5-3b-2)',()=>{
 const {r,stages}=birth();
 // stage 1 is tested twice (deriveBirthStyle asks once more before giving up a storey added for the town's scale)
 assert.deepEqual(stages,[...Array(6).fill('neighbour'),null]);
 assert.equal(r.status,'ok');assert.equal(r.envelopeStage,6);
 assert.equal(r.features.storeys,1);assert.equal(r.features.roofFamily,'R05');
 assert.deepEqual({use:r.use,...r.features},minimalForm({use:r.use,...r.features}));assert.deepEqual(r.envelope.excess,[]);
 assert.ok(r.substitutions.some(s=>s.axis==='storeys'&&s.from===2&&s.to===1&&s.reason==='envelope'),'the storey given up is recorded');
 assert.deepEqual(fx.recorded.stages.map(s=>s.with.join()),Array(5).fill('F:coast-inlet-3@4782'),'the recorded traces name the hall rebuilt in 4782');
});
test('the inherited second storey is never given up by stages 1-5: every one keeps two storeys and leaves an excess',()=>{
 assert.equal(fx.input.inherit.mode,'old');assert.equal(fx.input.inherit.features.storeys,2);
 assert.deepEqual(fx.recorded.stages.map(s=>s.storeys),[2,2,2,2,2]);
 // the stage-5 form is not the minimal form: the second storey stays above it (what stage 6 now gives up)
 const last={use:fx.input.use,...fx.input.inherit.features,roofFamily:'R05',eaves:'normal',pitch:'low'};
 assert.notDeepEqual(last,minimalForm(last));assert.ok(measure(last).excess.length>0);
});
test('either condition alone removed, the same birth fits (investigation inputs, not rules)',()=>{
 const hall=birth({standing:fx.standing.map(s=>s.key==='F:coast-inlet-3'?{...s,rect:fx.recorded.hall4264}:s)});
 assert.equal(hall.r.status,'ok');assert.equal(hall.r.envelopeStage,1);assert.equal(hall.r.features.storeys,2);
 const one=birth({inherit:{...fx.input.inherit,features:{...fx.input.inherit.features,storeys:1}}});
 assert.equal(one.r.status,'ok');assert.equal(one.r.envelopeStage,4);
});
