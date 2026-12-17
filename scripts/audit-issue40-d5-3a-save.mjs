/**
 * Issue #40 D5-3a (docs/issue40-d5-design.md §21.10): the regression base of the production save (v11), kept apart from
 * the generation references (A・B・C, D1a-v2), which it never changes.
 *
 *   npm run build && MODE=record node scripts/audit-issue40-d5-3a-save.mjs  →  tests/fixtures/issue40-d5-3a-save/save-v11.json
 *   npm run build && node scripts/audit-issue40-d5-3a-save.mjs              →  compared with that file (exit 1 on a difference)
 *
 * D1a-v2's worlds (tuning 1..3 per biome, 21 worlds, people choose). For each world:
 *  1. at year 500: the checked save (prepareCheckedWorldSave: encode, read back from the stored string, restore, compare);
 *     the packet's payloadHash, derived hashes and plain size are the save base;
 *  2. the restored world is advanced to 1000; its state hash must equal D1a-v2's recorded one
 *     (tests/fixtures/issue40-d5-reference/d1a-v2.json, read only): the save → restore item of D1a-v2, checked here as a
 *     separate item from the generation base. D1a-v2's world hash (JSON of the whole world) is checked on the
 *     uninterrupted world only: it includes the per-session placement search counters (review.diagnostics, never
 *     saved) and key order, which a restored world does not reproduce. The continued world is compared with the
 *     uninterrupted one in full without those counters (canonical JSON);
 *  3. at year 1000: the checked save of the uninterrupted world, and its packet equals the packet of the continued one.
 * The stored (gzip) string is not part of the base: its bytes depend on the compressor of the platform.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {architectureProductionSession} from '../dist/story/world-session.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../dist/story/world-save-v11.js';
import {terrainRevisionCanonical} from '../dist/terrain/terrain-revision-wire-v1.js';
import {allocateSeeds} from './lib/history40-measures.mjs';

const MODE=process.env.MODE??'check',FIXTURE='tests/fixtures/issue40-d5-3a-save/save-v11.json',D1A='tests/fixtures/issue40-d5-reference/d1a-v2.json';
if(!['record','check'].includes(MODE))throw Error('MODE must be record or check');
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),J=x=>JSON.stringify(x);
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOME_KINDS.flatMap(b=>allocation.biomes[b].tuning.slice(0,3).map((seed,rank)=>({id:`${b}-${rank+1}`,seed})));
const d1a=JSON.parse(await readFile(D1A,'utf8'));
// The whole world compared without the placement search counters (review.diagnostics: per-session, never saved; a
// restored world starts them at 0 because the reader runs no search) and without key order (canonical JSON).
const persistent=w=>{const x=JSON.parse(J(w));delete x.terrain.review.diagnostics;return terrainRevisionCanonical(x);};
const point=async w=>{const c=await prepareCheckedWorldSave(w);return {checked:c,base:{payloadHash:c.packet.payloadHash,derivedHashes:c.packet.derivedHashes,plainBytes:Buffer.byteLength(c.file),pending:!!w.terrain.review.state.pending}};};

const worlds=[];
for(const c of cases){
 const t=performance.now();
 try{
  const w500=await advanceCivilizationV2World(await createCivilizationV2World(c.seed),500,'automatic');
  const at500=await point(w500);
  const restored=restoreWorldSaveV11(await openWorldSaveText(at500.checked.stored??at500.checked.file));
  const continued=await advanceCivilizationV2World(restored,500,'automatic');
  const direct=await advanceCivilizationV2World(w500,500,'automatic');
  const ref=d1a.worlds.find(x=>x.id===c.id);
  check(ref&&sha(J(architectureProductionSession(continued).state))===ref.stateSha256,`${c.id}: save at 500 → restore → 1000: the state differs from D1a-v2`);
  check(ref&&sha(J(architectureProductionSession(direct).state))===ref.stateSha256&&sha(J(direct))===ref.worldSha256,`${c.id}: the uninterrupted world differs from D1a-v2`);
  check(persistent(continued)===persistent(direct),`${c.id}: the continued world differs from the uninterrupted one`);
  const at1000=await point(direct),again=await point(continued);
  check(J(at1000.base)===J(again.base),`${c.id}: the year-1000 save of the continued world differs`);
  worlds.push({id:c.id,seed:c.seed,at500:at500.base,at1000:at1000.base,d1aV2SaveRestore:'equal'});
 }catch(e){check(false,`${c.id}: ${e.stack??e}`);worlds.push({id:c.id,seed:c.seed,status:'failed',error:String(e.message)});}
 console.log(c.id,'seed',c.seed,Math.round(performance.now()-t),'ms');
}
let commit=null,dirty=null;
try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain -- src scripts',{encoding:'utf8'}).trim().length>0;}catch{}
const base={reference:'issue40-d5-3a-save-v11',format:'namonaki-world-save v11 schemaVersion 1',worlds};
if(MODE==='record'){check(!dirty,'the base is recorded from a clean worktree (src, scripts)');
 if(!failures.length){await mkdir('tests/fixtures/issue40-d5-3a-save',{recursive:true});await writeFile(FIXTURE,J({...base,baseSha256:sha(J(base)),recordedAt:{commit,node:process.version}},null,1)+'\n');}}
if(MODE==='check'&&check(existsSync(FIXTURE),`${FIXTURE} is missing`)){
 const ref=JSON.parse(await readFile(FIXTURE,'utf8'));
 for(const w of worlds){const r=ref.worlds.find(x=>x.id===w.id);check(J(r)===J(w),`${w.id}: the save base differs`);}
 check(sha(J(base))===ref.baseSha256,'the save base differs');
}
console.log(J({type:'issue40-d5-3a-save',mode:MODE,status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length}));
process.exit(failures.length?1:0);
