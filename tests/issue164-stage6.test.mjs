// Issue #164 (D5-3b-2, Human decisions Q1-Q7 on D5-3b-1, docs/issue40-d5-design.md §41): stage 6 of the fallback chain is
// the minimal form, tried only when stages 1-5 are all refused by the air-space test. These tests run the PRODUCTION
// grammar and air-space measure on synthetic inputs around the 4828 rebuild (tests/helpers/issue164-cases.mjs); the
// decisions of the code before stage 6 were frozen in tests/fixtures/issue164-stage6-before.json
// (scripts/fixture-issue164-stage6.mjs), so "unchanged" below is checked against that code, not against itself.
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {deriveBirthStyle,ENVELOPE_STAGES} from '../dist/architecture/grammar-v1.js';
import {facilityAirspace,withExcess,airspaceConflict,minimalForm as minimalFromAirspace} from '../dist/architecture/airspace-v1.js';
import {minimalForm,isMinimalForm,MINIMAL_FORM_AXES} from '../dist/architecture/minimal-form-v1.js';
import {stage6LeftExcessInternal,diagnoseBirthHoldInternal,ArchitectureBirthHold} from '../dist/architecture/production-v1.js';
import {roofFamilies,eavesKinds,pitches} from '../dist/architecture/vocab-v1.js';
import {issue164Cases} from './helpers/issue164-cases.mjs';

const fx=JSON.parse(await readFile(new URL('./fixtures/issue164-4828.json',import.meta.url),'utf8'));
const before=JSON.parse(await readFile(new URL('./fixtures/issue164-stage6-before.json',import.meta.url),'utf8'));
const cases=issue164Cases(fx),land={surface:new Uint8Array(320*180)};
const rectOf=spec=>facilityAirspace(spec,fx.plotRect),measure=spec=>withExcess(rectOf(spec),rectOf(minimalForm(spec)));
const why=earlier=>e=>airspaceConflict(e,{earlier,decks:fx.decks,raster:land,plot:fx.plotRect});
const derive=(c,log)=>deriveBirthStyle(c.input,(e,stage)=>{const w=why(c.earlier)(e);log?.push({stage,why:w});return w===null;},measure);
const byName=name=>cases.find(c=>c.name===name)??assert.fail('no case '+name);
const envelopeSubs=r=>r.substitutions.filter(s=>s.reason==='envelope').map(s=>`${s.axis}:${s.from}→${s.to}`);

test('the minimal form has one definition, unchanged by moving it out of airspace-v1',()=>{
 assert.equal(minimalFromAirspace,minimalForm,'airspace-v1 re-exports the shared definition');
 const all=[];
 for(const use of ['house','hall','granary','workshop','market'])for(const roofFamily of roofFamilies)for(const eaves of eavesKinds)for(const pitch of pitches)
  for(const roofMaterial of ['thatch','shingle','tile'])for(const storeys of [1,2])for(const entrance of ['E1','E3','E4'])for(const foundation of ['F4','F5'])
   all.push(JSON.stringify(minimalForm({...fx.input.inherit.features,use,roofFamily,eaves,pitch,roofMaterial,storeys,entrance,foundation})));
 assert.equal(all.length,before.minimal.count);
 assert.equal(createHash('sha256').update(all.join('\n')).digest('hex'),before.minimal.sha256,'same minimal form for every combination as before D5-3b-2');
 assert.deepEqual([...MINIMAL_FORM_AXES],['roofFamily','eaves','pitch','roofMaterial','storeys','entrance']);
 assert.deepEqual([...ENVELOPE_STAGES],[1,2,3,4,5,6]);
});

test('every birth the code before stage 6 confirmed is byte-identical now (138 synthetic inputs, 124 neighbour layouts)',()=>{
 assert.equal(before.results.length,cases.length);
 let same=0,six=0;
 for(const [i,c] of cases.entries()){
  const b=before.results[i];assert.equal(b.name,c.name);
  const r=derive(c);
  if(b.status==='ok'){assert.equal(JSON.stringify(r),b.birth,c.name);same++;continue;}
  // before: held. Now either stage 6 (the air space was the only reason) or the same hold
  if(b.reason==='envelope'){assert.equal(r.status,'ok',c.name);assert.equal(r.envelopeStage,6,c.name);six++;}
  else{assert.equal(r.status,'hold',c.name);assert.equal(r.reason,b.reason,c.name);}
 }
 assert.ok(same>=80&&six>=40,`both branches covered (unchanged ${same}, stage 6 ${six})`);
});

test('the known 4828 rebuild: stage 6, one storey, R05, exactly the minimal form, no excess, the storey given up recorded',()=>{
 const log=[],r=derive(byName('4828'),log);
 assert.equal(r.status,'ok');assert.equal(r.envelopeStage,6);
 assert.equal(r.features.storeys,1);assert.equal(r.features.roofFamily,'R05');assert.equal(r.features.pitch,'low');assert.equal(r.features.eaves,'normal');
 assert.ok(isMinimalForm({use:r.use,...r.features}));assert.deepEqual({use:r.use,...r.features},minimalForm({use:r.use,...r.features}));
 assert.deepEqual(r.envelope.excess,[]);assert.equal(stage6LeftExcessInternal(r),false);
 assert.deepEqual(envelopeSubs(r),['pitch:high→mid','roofFamily:R04→R05','pitch:mid→low','storeys:2→1']);
 assert.equal(r.substitutions.find(s=>s.axis==='storeys').from,2,'storeys keep their numeric type');
 // stage 6 is asked only after stages 1-5 were refused (a refused stage 1 is always asked twice: the scale-storey check
 // evaluates the test before it looks at the adjustments)
 assert.deepEqual(log.map(x=>x.stage),[1,1,2,3,4,5,6]);assert.deepEqual(log.map(x=>x.why),[...Array(6).fill('neighbour'),null]);
});

test('previous outline fits / a later stage 1-5 fits / neighbours change: stage 6 is never asked',()=>{
 for(const name of ['4828 hall as in 4264','4828 nothing standing','stage 3 fits (blocker above y95)','4828 one storey inherited','4828 mode current']){
  const log=[],r=derive(byName(name),log);
  assert.equal(r.status,'ok',name);assert.ok(r.envelopeStage<=5,name);assert.ok(log.every(x=>x.stage<=5),name);
 }
 assert.equal(derive(byName('4828 hall as in 4264')).features.storeys,2,'the inherited outline is kept where it fits');
 assert.equal(derive(byName('only the minimal form fits (blocker above y106)')).envelopeStage,6);
 // same input, same birth: the verdict depends on the neighbours only through the test
 assert.equal(JSON.stringify(derive(byName('4828'))),JSON.stringify(derive(byName('4828'))));
});

test('boundaries: thatch and E3 are given up by stages 1-5 already; only an inherited non-hall storey reaches stage 6',()=>{
 const one=derive(byName('thatch+E3 one storey, all air taken'));
 assert.equal(one.status,'ok');assert.ok(one.envelopeStage<=5);assert.notEqual(one.features.roofMaterial,'thatch');assert.notEqual(one.features.entrance,'E3');
 const two=derive(byName('thatch+E3 two storeys, all air taken'));
 assert.equal(two.envelopeStage,6);assert.ok(isMinimalForm({use:two.use,...two.features}));assert.equal(two.features.storeys,1);
 // S01 cannot carry two storeys: repair drops it at stage 1 (a constraint substitution), no stage 6
 const s01=derive(byName('thatch+E3 S01/F5 two storeys, all air taken'));
 assert.ok(s01.envelopeStage<=5);assert.equal(s01.features.storeys,1);assert.ok(s01.substitutions.some(s=>s.axis==='storeys'&&s.reason==='constraint'));
 // F5: the entrance chosen is E5, never E1 (repair and the minimal form agree)
 const s07=derive(byName('thatch+E3 S07/F5 two storeys, all air taken'));
 assert.equal(s07.status,'ok');assert.equal(s07.features.foundation,'F5');assert.equal(s07.features.entrance,'E5');
});

test('a hall keeps its second storey: it is part of the hall minimal form',()=>{
 // all the air above the plot taken: the hall fits once its roof leaves no excess (here stage 4), keeping two storeys
 const r=derive(byName('hall two storeys, all air taken'));
 assert.equal(r.status,'ok');assert.equal(r.features.storeys,2);assert.deepEqual(r.envelope.excess,[]);
 assert.equal(minimalForm({use:'hall',...r.features}).storeys,2);
 // even forced to stage 6, a hall keeps both storeys
 const six=deriveBirthStyle(byName('hall two storeys, all air taken').input,(_e,stage)=>stage===6,measure);
 assert.equal(six.envelopeStage,6);assert.equal(six.features.storeys,2);assert.ok(isMinimalForm({use:six.use,...six.features}));
 assert.ok(!six.substitutions.some(s=>s.axis==='storeys'));
});

test('a storey added for the town scale is still given up at stage 1, as before',()=>{
 // a new building in a city (scale 3) with all the air above y106 taken: the scale storey goes at stage 1
 const c={...byName('4828 new building (no inheritance)'),earlier:[{x0:0,x1:320,y0:0,y1:106,ground:fx.plotRect.y+fx.plotRect.depth}]};
 const r=derive(c),b=before.results[cases.findIndex(x=>x.name==='4828 new building (no inheritance)')];
 assert.equal(r.status,'ok');assert.ok(r.envelopeStage<=5);
 if(r.adjustments.includes('scale:two-storeys'))assert.ok(r.substitutions.some(s=>s.axis==='storeys'&&s.reason==='envelope'));
 assert.equal(b.status,'ok');
});

test('fail closed: a test refusing even the minimal form holds; stage 6 does not hide it',()=>{
 const c=byName('4828');
 const none=deriveBirthStyle(c.input,()=>false,measure);
 assert.equal(none.status,'hold');assert.equal(none.reason,'envelope');assert.match(none.detail,/stage 6/);
 const noSix=deriveBirthStyle(c.input,(e,stage)=>stage<6&&why(c.earlier)(e)===null,measure);
 assert.equal(noSix.status,'hold');
 // a measure that fails is not swallowed
 assert.throws(()=>deriveBirthStyle(c.input,()=>false,spec=>{if(isMinimalForm(spec)&&spec.storeys===1)throw Error('measure failed');return measure(spec);}),/measure failed/);
});

test('the generic measure contract still holds: stage 6 needs no excess field (default D1 measure)',()=>{
 const r=deriveBirthStyle(byName('4828').input,(_e,stage)=>stage===6);
 assert.equal(r.status,'ok');assert.equal(r.envelopeStage,6);assert.ok(isMinimalForm({use:r.use,...r.features}));
});

test('the production checks: a stage 6 with an excess is refused; a hold builds a diagnostic from what the caller holds',()=>{
 const r=derive(byName('4828'));
 assert.equal(stage6LeftExcessInternal(r),false);
 assert.equal(stage6LeftExcessInternal({...r,envelope:{...r.envelope,excess:[{x0:70,x1:80,y0:98,y1:106}]}}),true);
 assert.equal(stage6LeftExcessInternal({...r,envelopeStage:5,envelope:{...r.envelope,excess:[{x0:70,x1:80,y0:98,y1:106}]}}),false,'stages 1-5 test their excess with fits');
 const c=byName('4828'),earlier=fx.standing.map(s=>({key:s.key,year:s.year,rect:s.rect}));
 const d=diagnoseBirthHoldInternal(c.input,e=>e.excess?.length?why(c.earlier)(e):'neighbour',measure,earlier,{seed:147,computing:4828,reason:'envelope',detail:'synthetic'});
 assert.equal(d.seed,147);assert.equal(d.constructionYear,4828);assert.equal(d.site,'coast-inlet');assert.deepEqual(d.ref,c.input.ref);
 assert.deepEqual(d.attempts.map(a=>a.stage),[1,1,2,3,4,5,6]);
 assert.ok(d.attempts.slice(0,6).every(a=>a.why==='neighbour'&&a.excess&&!a.minimalForm&&a.partners.some(p=>p.key==='F:coast-inlet-3'&&p.year===4782)));
 assert.equal(d.attempts[6].minimalForm,true);assert.equal(d.attempts[6].excess,false);
 assert.equal(d.lastConfirmedYear,undefined,'not guessed when the caller does not know it');
 assert.equal(typeof ArchitectureBirthHold,'function');
});

test('same year: two births that both need stage 6 are tested against earlier years only, so neither changes the other',()=>{
 // production (birthsFor) tests a construction only against envelopes of EARLIER years; two births of 4828 that both need
 // stage 6 therefore get the same result whatever their order. Unit level: the production ordering itself is not reached.
 const a=byName('4828'),b={...a,input:{...a.input,ref:{...a.input.ref,id:'coast-inlet-98'}}};
 const ra=derive(a),rb=derive(b);
 // the other same-year birth is NOT among the standing envelopes (same-year rule), in either order
 const rb2=derive(b),ra2=derive(a);
 assert.equal(JSON.stringify(ra),JSON.stringify(ra2));assert.equal(JSON.stringify(rb),JSON.stringify(rb2));
 assert.equal(ra.envelopeStage,6);assert.equal(rb.envelopeStage,6);
 // had the first one been counted as standing, the second would still be the minimal form (minimal forms are exempt)
 const counted={...b,earlier:[...b.earlier,ra.envelope]};assert.equal(derive(counted).envelopeStage,6);
 // a same-year birth that fits at stages 1-5 is unchanged by a stage-6 neighbour of the same year
 const fits=byName('4828 hall as in 4264');assert.equal(JSON.stringify(derive(fits)),before.results[cases.indexOf(fits)].birth);
});
