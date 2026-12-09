// Issue #40 D5-3a pre-design probe (NOT the v11 save; docs/issue40-d5-design.md §20.2). Read-only: nothing is stored.
// For a civilization-rule-v2 world, every STEP years: the size of the content a v11 save would carry (the v8 wire body
// + the architecture ledger), gzip and base64 estimates, serialization time, and whether the architecture ledger equals
// its recompute from (terrain, interaction). Usage: npm run build; node scripts/probe-issue40-d5-3a-save-size.mjs SEED [END] [STEP]
import {gzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
const D=new URL('../dist',import.meta.url).href;
const {createCivilizationV2World,advanceCivilizationV2World}=await import(D+'/story/civilization-rule-v2.js');
const {terrainProductionWireInternal}=await import(D+'/terrain/terrain-production-wire-v1.js');
const {expectedArchitectureLedger}=await import(D+'/architecture/production-v1.js');
const {sameWire}=await import(D+'/story/generated-state-review.js');
const seed=Number(process.argv[2]),end=Number(process.argv[3]??10000),step=Number(process.argv[4]??1000);
const enc=new TextEncoder(),size=o=>enc.encode(JSON.stringify(o)).length;
let t0=performance.now(),w=await createCivilizationV2World(seed),gen=performance.now()-t0;
const rows=[];
for(let y=step;y<=end;y+=step){
 t0=performance.now();w=await advanceCivilizationV2World(w,y-w.terrain.review.state.year,'automatic');gen+=performance.now()-t0;
 const s=w.terrain.review.state;
 t0=performance.now();
 const wire=terrainProductionWireInternal(w.terrain),payload={wire,architecture:w.architecture};
 const json=JSON.stringify(payload),bytes=enc.encode(json);
 const tWire=performance.now()-t0;t0=performance.now();
 const gz=gzipSync(bytes),b64=Math.ceil(gz.length/3)*4,tGzip=performance.now()-t0;
 t0=performance.now();
 const ledgerSame=sameWire(JSON.parse(JSON.stringify(expectedArchitectureLedger(w.terrain,w.architecture.interaction))),JSON.parse(JSON.stringify(w.architecture)));
 const tLedger=performance.now()-t0;
 const st=s;const parts={
  state:size(st),history:size(st.history),observation:size(st.observation),memory:size(st.memory),episodes:size(st.episodes??null),housing:size(st.housing),
  economicCoupling:size(wire.economicCoupling),environment:size(wire.environment),vegetation:size(wire.vegetation),landHistory:size(wire.landHistory),
  terrainHistory:size(wire.terrainHistory),terrainDevelopment:size(wire.terrainDevelopment),initialTerrain:size(wire.initialTerrain),irrigation:size(wire.irrigation),
  architecture:size(w.architecture),interaction:size(w.architecture.interaction)};
 rows.push({seed,year:s.year,pending:!!s.pending,records:s.history.length,transitions:st.episodes?.transitions.length??0,
  plainMB:+(bytes.length/1048576).toFixed(2),gzipKB:Math.round(gz.length/1024),storedKB:Math.round((b64+300)/1024),
  serializeMs:Math.round(tWire),gzipMs:Math.round(tGzip),ledgerRecomputeMs:Math.round(tLedger),ledgerSame,genS:+(gen/1000).toFixed(1),
  heapMB:Math.round(process.memoryUsage().heapUsed/1048576),partsKB:Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,Math.round(v/1024)]))});
 console.log(JSON.stringify(rows.at(-1)));
}
