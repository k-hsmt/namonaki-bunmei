/**
 * Issue #40 D5-3a (docs/issue40-d5-design.md §21): the v11 world save contract.
 *
 * Covered here: the packet's keys and rule ID, the derived hashes (targets and normalization), year 0, a pending choice
 * (the state's year against the last confirmed year; resolved afterwards by the observer and by the people), the
 * civilization-rule-v2 state checks (S1 counters, episodes, decisions, vacated districts) as state-validation units, the
 * browser/file size bounds and the pre-write check. Controlled worlds have no production save path; the vacated-district
 * check is exercised on a state unit only (reported apart from the full-path checks, §21.6).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceWorldSessionAsync,chooseWorldSessionAsync,architectureProductionSession} from '../dist/story/world-session.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {worldClimate,worldFlora} from '../dist/climate/climate-world-v1.js';
import {lastObservedYear} from '../dist/story/engine.js';
import {validateCivilizationV2State} from '../dist/story/civilization-state-v2.js';
import {UnknownCivilizationRuleError,DERIVED_HASH_RULE,WORLD_SAVE_V11_MAX_BYTES,compareRestoredWorldInternal} from '../dist/story/world-save-v11.js';
import {decodeWorldSaveText} from '../dist/story/world-save-envelope.js';
import {prepareCheckedWorldSave,writeCheckedWorldSave,openWorldSaveText,UnreadableWorldSaveError,WorldSaveCheckError} from '../dist/story/production-storage.js';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {prepareWorldSaveV11,readWorldSaveV11,restoreWorldSaveV11,resealed,roundTrip,fileText,readText} from './helpers/world-save-v11.mjs';

const KEYS=['civilizationRule','derivedHashes','format','interaction','payloadHash','schemaVersion','version','world'];
// The normalization the save contract names (§21.2): the value's JSON form, object keys sorted, then SHA-256 (hex).
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const sha=v=>createHash('sha256').update(canonical(JSON.parse(JSON.stringify(v)))).digest('hex');

let world=(await createNewArchitectureWorld(42)).architecture;
const fresh=world;
world=await advanceArchitectureWorld(world,700,'automatic');
let pendingSession=await createNewArchitectureWorld(42);
for(let i=0;i<400&&!pendingSession.state.pending;i++)pendingSession=await advanceWorldSessionAsync(pendingSession,36);
const pending=pendingSession.architecture;

test('v11: one packet with the rule ID and the derived hashes of the rebuilt values (contract §21.2)',async()=>{
 const packet=await prepareWorldSaveV11(world);
 assert.deepEqual(Object.keys(packet).sort(),KEYS);
 assert.equal(packet.format,'namonaki-world-save');assert.equal(packet.version,11);assert.equal(packet.schemaVersion,1);assert.equal(packet.civilizationRule,'civilization-rule-v2');
 for(const absent of ['climate','flora','architecture'])assert.equal(Object.hasOwn(packet,absent),false,absent+' is rebuilt, not stored');
 assert.deepEqual(packet.derivedHashes,{rule:DERIVED_HASH_RULE,climate:sha(worldClimate(world)),flora:sha(worldFlora(world)),architecture:sha(world.architecture)});
 const {payloadHash,...content}=packet;assert.equal(payloadHash,sha(content),'the commitment covers the derived hashes');
 // The stored parts the review named (Q1): interaction, vegetation, environment, terrain history, regional economy.
 assert.deepEqual(packet.interaction,JSON.parse(JSON.stringify(world.architecture.interaction)));
 for(const k of ['vegetation','environment','terrainHistory','economicCoupling'])assert.ok(packet.world[k],k);
 assert.ok(packet.world.state.economy,'regional economy in the state');
 // Not stored: the experience weights' E1 view (it is derived from the record at reading time).
 assert.equal(JSON.stringify(packet).includes('experienceWeights'),false);
});

test('v11: the rule ID is required and only civilization-rule-v2 is read',async()=>{
 const packet=await prepareWorldSaveV11(world);
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.civilizationRule='civilization-rule-v3';})),UnknownCivilizationRuleError);
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{delete d.civilizationRule;})));
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.civilizationRule='production-mixed-v1';})),UnknownCivilizationRuleError);
});

test('v11: year 0 is saved with the rule ID and nothing of the rule state; a reinterpreted year 0 is rejected',async()=>{
 const packet=await prepareWorldSaveV11(fresh);assert.equal(packet.world.state.year,0);assert.equal(packet.civilizationRule,'civilization-rule-v2');
 assert.equal(packet.world.state.episodes,undefined);
 const {restored}=await roundTrip(fresh);assert.equal(restored.terrain.review.state.year,0);
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{delete d.civilizationRule;})));
 const s=JSON.parse(JSON.stringify(fresh.terrain.review.state));
 assert.ok(validateCivilizationV2State(s,s.seed));
 assert.throws(()=>validateCivilizationV2State({...s,episodes:{ruleId:'x'}},s.seed),/episode store at year 0/);
 assert.throws(()=>validateCivilizationV2State({...s,observation:{...s.observation,sites:s.observation.sites.map(x=>({...x,growthRule:'s1',growthCount:0}))}},s.seed),/growth counter at year 0/);
});

test('v11: a pending choice is saved at its year, after the last confirmed year, and resumes by the observer and by the people',async()=>{
 const s=pending.terrain.review.state;assert.ok(s.pending);
 assert.equal(s.pending.year,s.year,'the pending branch belongs to the state year');
 assert.equal(lastObservedYear(s),s.year-1,'the last confirmed year is the year before');
 assert.equal(s.observation.metrics.values.length,s.year,'no metric row for the pending year');
 const {restored}=await roundTrip(pending);assert.deepEqual(restored.terrain.review.state.pending,s.pending);
 for(const choice of [0,'random']){
  const a=await chooseWorldSessionAsync(architectureProductionSession(pending),choice),b=await chooseWorldSessionAsync(architectureProductionSession(restored),choice);
  assert.deepEqual(b.state,a.state,'resumed '+choice);assert.equal(a.state.decisions.at(-1).chooser,choice==='random'?'people':'observer');
  // and the resolved choice is itself saved and read back
  const after=await roundTrip(a.architecture);assert.deepEqual(after.restored.terrain.review.state.decisions,a.state.decisions);
 }
 const packet=await prepareWorldSaveV11(pending),review=packet.world.state.pending.review;
 const n=review.weights.length;assert.ok(n>1);
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{const r=d.world.state.pending.review;r.autonomousIndex=(r.autonomousIndex+1)%n;})),/draw|differs/);
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{const w=d.world.state.pending.review.weights;w[0]+=1;})),/weights|differs/);
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.world.state.pending.year-=1;})));
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{delete d.world.state.pending.review;})));
});

test('v11: state units — S1 counters, episodes and decisions (civilization-rule-v2 invariants, §21.4)',async()=>{
 const s=JSON.parse(JSON.stringify(world.terrain.review.state)),seed=s.seed;
 assert.ok(validateCivilizationV2State(s,seed));
 const sites=s.observation.sites,site=sites.findIndex(x=>x.view.inhabited);assert.ok(site>=0,'an inhabited site');
 const withSite=f=>{const t=structuredClone(s);f(t.observation.sites[site],t);return ()=>validateCivilizationV2State(t,seed);};
 assert.throws(withSite(x=>{x.growthCount=22;}),/at or above the rise/);
 assert.throws(withSite(x=>{x.growthRule='s3';}),/another rule/);
 assert.throws(withSite(x=>{delete x.growthRule;delete x.growthCount;}),/without the S1 counter/);
 assert.throws(withSite(x=>{x.growthCount=-1;}),/another rule/);
 assert.throws(withSite(x=>{x.growthCount=1.5;}),/another rule/);
 assert.throws(withSite(x=>{x.shrinkYears=1;x.growthCount=1;}));
 // The counter cannot be older than the last scale change of the site (found from its recorded changes).
 let since=s.year;const ch=sites[site].changes;for(let k=ch.length-1;k>0;k--)if(ch[k].view.scale!==ch[k-1].view.scale){since=s.year-ch[k].year;break;}
 if(since<21)assert.throws(withSite(x=>{x.growthCount=since+1;}),/older than the last scale change/);
 const big=sites.findIndex(x=>x.view.scale===3);if(big>=0){const t=structuredClone(s);t.observation.sites[big].growthCount=1;assert.throws(()=>validateCivilizationV2State(t,seed),/largest scale/);}
 const empty=sites.findIndex(x=>!x.view.inhabited&&Object.hasOwn(x,'growthCount'));if(empty>=0){const t=structuredClone(s);t.observation.sites[empty].growthCount=1;assert.throws(()=>validateCivilizationV2State(t,seed),/uninhabited/);}
 const ep=f=>{const t=structuredClone(s);f(t.episodes);return ()=>validateCivilizationV2State(t,seed);};
 assert.throws(ep(e=>{e.ruleId='episode-framework-x';}),/another rule/);
 assert.throws(ep(e=>{e.definitionSet='all-d3d';}),/another rule/);
 const t=structuredClone(s);delete t.episodes;assert.throws(()=>validateCivilizationV2State(t,seed),/missing episode store/);
 assert.ok(s.decisions.length>0);
 const dec=f=>{const t=structuredClone(s);f(t.decisions[0]);return ()=>validateCivilizationV2State(t,seed);};
 for(const f of [d=>{d.chooser='robot';},d=>{d.actionId='no-such-action';},d=>{d.templateId='no-such-template';}])assert.throws(dec(f),/outside the rule's branches/);
});

test('v11: a vacated district needs its own record (state unit; controlled worlds have no production save, §21.6)',()=>{
 const s=JSON.parse(JSON.stringify(world.terrain.review.state)),seed=s.seed;
 const t=structuredClone(s);t.economy.vacated={'0':'no-such-record'};
 assert.throws(()=>validateCivilizationV2State(t,seed),/vacated district without its record|vacated/);
 const u=structuredClone(s);u.economy.vacated={};assert.throws(()=>validateCivilizationV2State(u,seed),/empty vacated record/);
});

test('v11: a restored world is compared part by part before a write; a changed restore is caught',async()=>{
 const {checked,restored}=await roundTrip(world);
 assert.ok(checked.stored&&checked.stored.length<checked.file.length,'stored compressed');
 const other=await advanceArchitectureWorld(world,1,'automatic');
 await assert.rejects(compareRestoredWorldInternal(world,other),/differs from the saved one/);
 await compareRestoredWorldInternal(world,restored);
});

test('v11: size bounds — 4 MiB for the browser slot (also uncompressed), 16 MiB for a file, bounded decompression',async()=>{
 const checked=await prepareCheckedWorldSave(world);
 assert.equal(writeCheckedWorldSave({setItem(){throw Error('unused');}},{...checked,stored:null}),'too-large-for-browser');
 assert.equal(WORLD_SAVE_V11_MAX_BYTES,16*1024*1024);
 // A compressed slot claiming more than it holds, or more than 16 MiB, is not decompressed past the bound.
 const env=d=>JSON.stringify({format:'namonaki-world-save-gzip',version:11,schemaVersion:1,mode:'generated',encoding:'gzip-base64-v1',...d});
 const data=gzipSync(Buffer.from(checked.file)).toString('base64');
 assert.equal((await decodeWorldSaveText(env({uncompressedBytes:Buffer.byteLength(checked.file),data}))).text,checked.file);
 await assert.rejects(decodeWorldSaveText(env({uncompressedBytes:100,data})));
 await assert.rejects(decodeWorldSaveText(env({uncompressedBytes:16*1024*1024+1,data})));
 const bomb=gzipSync(Buffer.alloc(20*1024*1024,32)).toString('base64');
 await assert.rejects(decodeWorldSaveText(env({uncompressedBytes:16*1024*1024,data:bomb})));
 // A text over 16 MiB is not read as a save.
 await assert.rejects(openWorldSaveText(' '.repeat(16*1024*1024+1)),UnreadableWorldSaveError);
 // a v11 file opens through the same reader as the slot
 assert.deepEqual((await readText(await fileText(world))).terrain.review.state,world.terrain.review.state);
});

// D5-1b deferred these to v11 (§21.7 table): the review save's round trips of episodes, experience weights, supports,
// R0, P1–P4 and the save in a climate excursion. v11 stores none of the derived values; the restored world must continue
// to the same history. Seed 11 at 1150 is in a climate excursion (climate-productivity-s2).
test('v11: a world saved mid-episode in a climate excursion continues to the same history (derived values rebuilt)',async()=>{
 const at=await advanceArchitectureWorld((await createNewArchitectureWorld(11)).architecture,1150,'automatic');
 const s=at.terrain.review.state;assert.ok(Object.keys(s.episodes.active).length>0,'an episode in progress');
 const {restored}=await roundTrip(at);
 const a=await advanceArchitectureWorld(at,300,'automatic'),b=await advanceArchitectureWorld(restored,300,'automatic');
 assert.equal(JSON.stringify(b.terrain.review.state),JSON.stringify(a.terrain.review.state),'state, RNG, records, episodes');
 await compareRestoredWorldInternal(a,b);
});

test('v11: the environment climate start is checked behind the commitment',async()=>{
 const packet=await prepareWorldSaveV11(world);assert.equal(typeof packet.world.environment.climateStart,'number');
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{d.world.environment.climateStart+=100;})));
 await assert.rejects(readWorldSaveV11(await resealed(packet,d=>{delete d.world.environment.climateStart;})));
});

// Controlled cases are test-only (§21.6, Human review): the control is not part of the save, so the production reader
// replays the economy without it and a controlled world is not accepted; no production path exports it. Its real state
// with a vacated district is accepted by the state validator (a state-unit check, reported apart from the full path).
test('v11: a controlled world (an emptied district) has no production save; its vacated state passes the state unit',async()=>{
 const o={populationControl:'river'};let w=await createCivilizationV2World(11);
 while(w.terrain.review.state.year<700||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseCivilizationV2World(w,'random',o):await advanceCivilizationV2World(w,700-s.year,'automatic',{},o);}
 const s=w.terrain.review.state;assert.ok(s.economy.vacated&&Object.keys(s.economy.vacated).length>0,'a district is empty');
 assert.ok(validateCivilizationV2State(JSON.parse(JSON.stringify(s)),s.seed));
 await assert.rejects(prepareCheckedWorldSave(w),WorldSaveCheckError);
 await assert.rejects(readWorldSaveV11(JSON.parse(JSON.stringify(await prepareWorldSaveV11(w)))));
});

test('D5-2a (§24.2): a slot that is not a text is reported as such, not as an oversized world',async()=>{
 for(const value of [null,undefined,42,{}])await assert.rejects(decodeWorldSaveText(value),e=>/not a text/.test(e.message)&&!/16MiB/.test(e.message),String(value));
 await assert.rejects(decodeWorldSaveText('x'.repeat(16*1024*1024+1)),/exceeds 16MiB/);
});
