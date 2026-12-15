// Issue #164 (D5-3b-2): freezes what the code BEFORE stage 6 decided, so tests/issue164-stage6.test.mjs can check that
// stage 6 changes no birth that stages 1-5 decided, and that moving minimalForm to minimal-form-v1 changed nothing.
//   BEFORE=<a directory holding the dist built from the commit before D5-3b-2> node scripts/fixture-issue164-stage6.mjs
// Output: tests/fixtures/issue164-stage6-before.json (committed). Inputs: tests/fixtures/issue164-4828.json.
import {readFile,writeFile} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
const BEFORE=path.resolve(process.env.BEFORE??'');if(!process.env.BEFORE)throw Error('set BEFORE to the pre-stage-6 build');
const G=await import(BEFORE+'/dist/architecture/grammar-v1.js'),AS=await import(BEFORE+'/dist/architecture/airspace-v1.js');
const V=await import(BEFORE+'/dist/architecture/vocab-v1.js');
const fx=JSON.parse(await readFile('tests/fixtures/issue164-4828.json','utf8'));
const cases=(await import('../tests/helpers/issue164-cases.mjs')).issue164Cases(fx);
const land={surface:new Uint8Array(320*180)};
const rectOf=spec=>AS.facilityAirspace(spec,fx.plotRect),measure=spec=>AS.withExcess(rectOf(spec),rectOf(AS.minimalForm(spec)));
const results=cases.map(c=>{
 const r=G.deriveBirthStyle(c.input,e=>AS.airspaceConflict(e,{earlier:c.earlier,decks:fx.decks,raster:land,plot:fx.plotRect})===null,measure);
 return {name:c.name,status:r.status,...(r.status==='ok'?{birth:JSON.stringify(r)}:{reason:r.reason})};
});
// minimalForm over every combination of the axes it reads or changes (others kept as in the fixture's features)
const minimal=[];
for(const use of ['house','hall','granary','workshop','market'])for(const roofFamily of V.roofFamilies)for(const eaves of V.eavesKinds)for(const pitch of V.pitches)
 for(const roofMaterial of ['thatch','shingle','tile'])for(const storeys of [1,2])for(const entrance of ['E1','E3','E4'])for(const foundation of ['F4','F5']){
  const spec={...fx.input.inherit.features,use,roofFamily,eaves,pitch,roofMaterial,storeys,entrance,foundation};
  minimal.push(JSON.stringify(AS.minimalForm(spec)));
 }
await writeFile('tests/fixtures/issue164-stage6-before.json',JSON.stringify({note:'Decisions of the code before stage 6 (D5-3b-2), from scripts/fixture-issue164-stage6.mjs',
 commit:(await readFile(BEFORE+'/COMMIT','utf8').catch(()=>'unknown')).trim(),results,
 minimal:{count:minimal.length,sha256:createHash('sha256').update(minimal.join('\n')).digest('hex')}},null,1)+'\n');
console.log(results.filter(r=>r.status==='ok').length,'ok',results.filter(r=>r.status!=='ok').length,'hold',minimal.length,'minimal forms');
