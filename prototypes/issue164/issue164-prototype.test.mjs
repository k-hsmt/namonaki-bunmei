// D5-3b-1 PROTOTYPE (not production): stage 6 = the minimal form, tried only after stages 1-5 fail (option A').
// Compares the patched dist with the unpatched dist of the branch (UNPATCHED=<dir with dist>, default ../../.. not used).
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {deriveBirthStyle} from '../dist/architecture/grammar-v1.js';
import {facilityAirspace,minimalForm,withExcess,airspaceConflict} from '../dist/architecture/airspace-v1.js';
const UNPATCHED=process.env.UNPATCHED;if(!UNPATCHED)throw Error('set UNPATCHED to a built checkout without the prototype');
const base=await import(UNPATCHED+'/dist/architecture/grammar-v1.js');

const fx=JSON.parse(await readFile(new URL('./fixtures/issue164-4828.json',import.meta.url),'utf8'));
const land={surface:new Uint8Array(320*180)};
const rectOf=spec=>facilityAirspace(spec,fx.plotRect);
const measure=spec=>withExcess(rectOf(spec),rectOf(minimalForm(spec)));
const fitsWith=(earlier,log=[])=>e=>{const why=airspaceConflict(e,{earlier,decks:fx.decks,raster:land,plot:fx.plotRect});log.push(why);return why===null;};
const input=(over={})=>({...fx.input,grammar:fx.grammar,...over});
const both=(inp,fits)=>({p:deriveBirthStyle(inp,fits,measure),u:base.deriveBirthStyle(inp,fits,measure)});
const strip=r=>JSON.stringify(r);
const blocker=(y1,x0=0,x1=320)=>({x0,x1,y0:0,y1,ground:fx.input.plot.ground??127});

test('all stages fail (the 4828 birth): stage 6 fits with exactly the minimal form; unpatched holds',()=>{
 const {p,u}=both(input(),fitsWith(fx.standing.map(s=>s.rect)));
 assert.equal(u.status,'hold');assert.equal(p.status,'ok');assert.equal(p.envelopeStage,6);
 assert.equal(p.features.storeys,1);assert.equal(p.features.roofFamily,'R05');assert.equal(p.features.pitch,'low');assert.equal(p.features.eaves,'normal');
 const spec={use:p.use,...p.features};assert.deepEqual(spec,minimalForm(spec),'stage 6 is the minimal form after repair');
 assert.deepEqual(p.envelope.excess,[]);
 assert.ok(p.substitutions.some(s=>s.axis==='storeys'&&s.from===2&&s.to===1&&s.reason==='envelope'),'the dropped storey is recorded');
});
test('previous outline fits: old mode reproduces the two storeys at stage 1, same as unpatched',()=>{
 const {p,u}=both(input(),()=>true);
 assert.equal(strip(p),strip(u));assert.equal(p.envelopeStage,1);assert.equal(p.features.storeys,2);
});
test('first candidate fails, a later stage fits: identical to unpatched',()=>{
 // a neighbour covering y<95 refuses stages 1-2 (top y92); stage 3 (top y95) fits
 const log=[];const {p,u}=both(input(),fitsWith([blocker(95,60,100)],log));
 assert.equal(strip(p),strip(u));assert.equal(p.status,'ok');assert.ok(p.envelopeStage>1&&p.envelopeStage<6);
});
test('previous outline fails and only the minimal form fits: stage 6; with nothing in the way, stage 1',()=>{
 const tall=both(input(),fitsWith([blocker(106,60,100)]));assert.equal(tall.u.status,'hold');assert.equal(tall.p.envelopeStage,6);
 const none=both(input(),fitsWith([]));assert.equal(strip(none.p),strip(none.u));assert.equal(none.p.envelopeStage,1);
});
test('neighbours change between births: the verdict follows the neighbours only through fits (no hidden state)',()=>{
 const a=deriveBirthStyle(input(),fitsWith(fx.standing.map(s=>s.rect)),measure);
 const b=deriveBirthStyle(input(),fitsWith(fx.standing.map(s=>s.key==='F:coast-inlet-3'?{...s,rect:fx.recorded.hall4264}:s).map(s=>s.rect)),measure);
 const c=deriveBirthStyle(input(),fitsWith(fx.standing.map(s=>s.rect)),measure);
 assert.equal(a.envelopeStage,6);assert.equal(b.envelopeStage,1);assert.equal(strip(a),strip(c),'same input, same birth');
});
test('inherited thatch and E3 alone leave no residual: stages 1-5 repair them away; only the storey reaches stage 6',()=>{
 const inh=fx.input.inherit;
 const feat={...inh.features,roofMaterial:'thatch',entrance:'E3',eaves:'deep',roofFamily:'R01',pitch:'high'};
 const one=both(input({inherit:{...inh,features:{...feat,storeys:1}}}),fitsWith([blocker(180)]));
 assert.equal(one.u.status,'ok','thatch/E3 without an upper storey already reach the minimal form within stages 1-5');
 assert.equal(strip(one.p),strip(one.u));
 let six=0;
 for(const features of [feat,{...feat,foundation:'F5',structure:'S01'},{...feat,foundation:'F5',structure:'S07'}]){
  const {p,u}=both(input({inherit:{...inh,features}}),fitsWith([blocker(180)]));
  // an upper storey the structure cannot carry (S01) is already dropped by repair at stage 1: no residual
  if(u.status==='ok'){assert.equal(strip(p),strip(u));assert.equal(u.features.storeys,1);continue;}
  assert.equal(u.status,'hold');assert.equal(u.reason,'envelope');assert.equal(p.status,'ok');assert.equal(p.envelopeStage,6);
  const spec={use:p.use,...p.features};assert.deepEqual(spec,minimalForm(spec));
  assert.notEqual(p.features.roofMaterial,'thatch');assert.notEqual(p.features.entrance,'E3');six++;
 }
 assert.ok(six>=1,'at least one inherited storey case reaches stage 6');
});
test('a hall keeps its second storey at stage 6 (it is inside the hall minimal form)',()=>{
 const inh=fx.input.inherit;
 const {p,u}=both(input({use:'hall',inherit:{...inh,features:{...inh.features,storeys:2}}}),fitsWith([blocker(180)]));
 // the whole air is taken: a hall's roof excess is refused at stages 1-5 unless its form is already minimal
 if(u.status==='ok'){assert.equal(strip(p),strip(u));}else{assert.equal(p.envelopeStage,6);}
 assert.equal(p.status,'ok');assert.equal(p.features.storeys,2);
});
test('fits refusing even the minimal form still holds (fail closed is kept)',()=>{
 const {p,u}=both(input(),()=>false);assert.equal(u.status,'hold');assert.equal(p.status,'hold');assert.equal(p.reason,'envelope');
});
test('many synthetic neighbour layouts: whenever the unpatched code fits, the prototype gives the identical birth',()=>{
 let same=0,six=0;
 for(let top=60;top<=120;top+=2)for(const [x0,x1] of [[0,320],[60,80],[80,100],[68,95]]){
  const {p,u}=both(input(),fitsWith([blocker(top,x0,x1)]));
  if(u.status==='ok'){assert.equal(strip(p),strip(u));same++;}else{assert.equal(p.envelopeStage,6);six++;}
 }
 assert.ok(same>0&&six>0,`both branches covered (same ${same}, stage6 ${six})`);
});
