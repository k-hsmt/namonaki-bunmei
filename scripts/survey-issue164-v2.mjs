// Issue #164 (D5-3b-0 §7.2): does the current production rule (civilization-rule-v2) reach the conditions of the stop?
// Worlds: the fixed seeds of references A and B (acceptance / tuning 1..10 per biome, 140 worlds, 5000 years, advanced
// as reference A/B advance them: automatic, the people choose) and two long worlds (seed 147 and seed 3, 10000 years).
// The worlds of reference C, D1a-v2 and the save base are tuning seeds 1..3, i.e. inside set B (shorter horizons).
// For each world the births are re-derived with traces by scripts/lib/issue164-birth-trace.mjs (checked against the
// recorded ledger first) and counted: reuses, rebuild generations, fallback stages used, candidates refused (and why),
// rebuilds that reproduce an upper storey the chain cannot give up, and births whose last stage is not the minimal form.
// Read-only; no reference is recorded or changed.
//   SET=AB|LONG HISTORY40_SHARD=i/n node scripts/survey-issue164-v2.mjs      -> artifacts/issue164/survey-<SET>-<i>.json
//   SET=AB HISTORY40_MERGE=n node scripts/survey-issue164-v2.mjs            -> artifacts/issue164/survey-AB.json
import {writeFile,mkdir,readFile} from 'node:fs/promises';import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {allocateSeeds} from './lib/history40-measures.mjs';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import {loadArchitecture,tracedBirths,checkReplica} from './lib/issue164-birth-trace.mjs';
const SET=process.env.SET??'AB',OUT='artifacts/issue164';await mkdir(OUT,{recursive:true});
const [shard,shards]=(process.env.HISTORY40_SHARD??'0/1').split('/').map(Number),MERGE=process.env.HISTORY40_MERGE?Number(process.env.HISTORY40_MERGE):null;
const commit=execSync('git rev-parse --short HEAD').toString().trim();
if(MERGE){const rows=[];for(let i=0;i<MERGE;i++)rows.push(...JSON.parse(await readFile(`${OUT}/survey-${SET}-${i}.json`,'utf8')).worlds);
 const sum=k=>rows.reduce((a,r)=>a+(r[k]??0),0),out={set:SET,commit,worlds:rows.length,totals:Object.fromEntries(['facilityBirths','housingBirths','abandoned','reused','rebuiltFacilities','rebuiltHousing','generation3plus','refused','refusedNeighbour','refusedWater','refusedBridge','stage2plus','inheritedUpperStorey','inheritedUpperStoreyStage2plus','irreducible','residual','residualMeets','holds','replicaMismatch'].map(k=>[k,sum(k)])),
  stage6:rows.flatMap(r=>(r.stage6??[]).map(x=>({world:r.id,seed:r.seed,...x}))),stages:[1,2,3,4,5,6].map(s=>rows.reduce((a,r)=>a+(r.stages[s-1]??0),0)),cases:rows.flatMap(r=>r.cases.map(c=>({world:r.id,seed:r.seed,...c}))),rows};
 await writeFile(`${OUT}/survey-${SET}.json`,JSON.stringify(out,null,1));console.log(JSON.stringify({worlds:out.worlds,totals:out.totals,stages:out.stages}));process.exit(0);}
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=SET==='AB'?['acceptance','tuning'].flatMap(g=>BIOME_KINDS.flatMap(b=>allocation.biomes[b][g].slice(0,10).map((seed,rank)=>({id:`${g==='acceptance'?'A':'B'}:${b}-${rank+1}`,seed,horizon:5000}))))
 :[{id:'seed147',seed:147,horizon:10000},{id:'seed3',seed:3,horizon:10000}];
const mine=cases.filter((_,i)=>i%shards===shard);
const A=await loadArchitecture(process.cwd());
const keyOf=c=>c.ref.kind==='facility'?'F:'+c.ref.id:'H:'+c.ref.blockId;
async function run(seed,to){let w=await createCivilizationV2World(seed);
 while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseCivilizationV2World(w,'random'):await advanceCivilizationV2World(w,to-s.year,'automatic');}
 return w;}
const rows=[];
for(const c of mine){const t=Date.now();
 const w=await run(c.seed,c.horizon),s=w.terrain.review.state,L=w.architecture;
 const replica=checkReplica(A,w.terrain,L);
 const births=tracedBirths(A,w.terrain,L,{trace:()=>true,stopAtHold:false});
 const row={id:c.id,seed:c.seed,year:s.year,facilityBirths:0,housingBirths:0,rebuiltFacilities:0,rebuiltHousing:0,generation3plus:0,refused:0,refusedNeighbour:0,refusedWater:0,refusedBridge:0,
  stage2plus:0,stages:[0,0,0,0,0,0],stage6:[],residual:0,residualMeets:0,inheritedUpperStorey:0,inheritedUpperStoreyStage2plus:0,irreducible:0,holds:0,replicaMismatch:replica.firstDifference===null?0:1,cases:[]};
 const kindOf=new Map();for(const o of s.observation.sites)for(const ch of o.buildingChanges)kindOf.set(ch.building.id,ch.building.kind);
 row.abandoned=s.history.filter(h=>h.kind==='building-abandoned'&&!['field','bridge'].includes(kindOf.get(h.buildingId))).length;
 row.reused=s.history.filter(h=>h.kind==='building-reused'&&!['field','bridge'].includes(kindOf.get(h.buildingId))).length;
 for(const b of births){
  b.ref.kind==='facility'?row.facilityBirths++:row.housingBirths++;
  if(b.rebuild){b.ref.kind==='facility'?row.rebuiltFacilities++:row.rebuiltHousing++;if(b.rebuild.generation>=3)row.generation3plus++;}
  if(b.status!=='ok'){row.holds++;row.cases.push({kind:'hold',key:keyOf(b),year:b.source.year,reason:b.reason});continue;}
  if(!Number.isInteger(b.envelopeStage)||b.envelopeStage<1||b.envelopeStage>6)throw Error('unknown envelope stage '+b.envelopeStage);
  row.stages[b.envelopeStage-1]++;if(b.envelopeStage>1)row.stage2plus++;
  if(b.envelopeStage===6)row.stage6.push({key:keyOf(b),site:b.ref.siteId,year:b.source.year,generation:b.rebuild?.generation??1,mode:b.rebuild?.mode??null,storeys:b.features.storeys,roof:b.features.roofFamily});
  for(const t of b.trace??[])if(t.why){row.refused++;if(t.why==='neighbour')row.refusedNeighbour++;else if(t.why==='water')row.refusedWater++;else if(t.why==='bridge')row.refusedBridge++;}
  // the upper storey reproduced by an 'old' rebuild (no scale tag): the chain has no stage that gives it up
  const upper=b.inherit?.mode==='old'&&b.features.storeys===2&&b.use!=='hall'&&!b.adjustments.includes('scale:two-storeys');
  if(upper){row.inheritedUpperStorey++;if(b.envelopeStage>1)row.inheritedUpperStoreyStage2plus++;}
  // the form of stage 5 for this birth is not its minimal form: "the last stage always fits" does not hold for it
  const last={use:b.use,...b.features,roofFamily:'R05',eaves:'normal',pitch:'low'},min=A.air.minimalForm(last);
  const irreducible=['storeys','roofMaterial','entrance'].filter(k=>last[k]!==min[k]);
  if(b.residual?.length){row.residual++;row.cases.push({kind:'residual',key:keyOf(b),site:b.ref.siteId,year:b.source.year,generation:b.rebuild?.generation??1,mode:b.rebuild?.mode??null,stage:b.envelopeStage,axes:irreducible,upper,
   pieces:b.residual,meets:b.residualHits.map(h=>h.with+'@'+h.year)});if(b.residualHits.length)row.residualMeets++;}
  if(irreducible.length){row.irreducible++;row.cases.push({kind:'irreducible',key:keyOf(b),site:b.ref.siteId,year:b.source.year,generation:b.rebuild?.generation??1,mode:b.rebuild?.mode??null,stage:b.envelopeStage,axes:irreducible,upper});}
 }
 row.ms=Date.now()-t;rows.push(row);console.error(c.id,row.year,'replica',replica.firstDifference,'reused',row.reused,'rebuilt',row.rebuiltFacilities,'stage2+',row.stage2plus,'upper',row.inheritedUpperStorey,'irreducible',row.irreducible,'residual',row.residual,'meets',row.residualMeets,'holds',row.holds,'stage6',row.stage6.length,row.ms+'ms');
}
await writeFile(`${OUT}/survey-${SET}-${shard}.json`,JSON.stringify({set:SET,commit,shard,shards,worlds:rows},null,1));
