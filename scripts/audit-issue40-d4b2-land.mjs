/**
 * Issue #40 D4b-2 (survey, read-only): what the existing canonical sources of land and environment say about each
 * world and district, over the 70 comparison worlds. Nothing here is used by the economy; it measures the evidence a
 * productivity design could rest on.
 *  - the initial terrain record (#31): per site, the cells of the ground band (rows 96..179) by surface (land,
 *    freshwater, sea), grade (0 flat, 1 slope, 2 cliff) and bearing (0 ground, 1 sandbar, 2 cliff); the land cells
 *    that are flat ground; the environment's water buffer of each patch (max(0, 24 − floor(d/2)), d the distance from
 *    the patch's nearest ground cell to freshwater), as the land within reach of water;
 *  - the world's geography (relief, sea side) and the site variants;
 *  - the initial climate (#47, initial-climate-v1): temperature, moisture supply, range, rainfall concentration, the
 *    effective values and the dominant biome;
 *  - #34's long-term climate targets (humidity, temperature) of the first 5000 years (pure functions of the seed).
 * Output: artifacts/history40-d4b2-land/report.json.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BIOME_KINDS,generateClimateBaseline} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld} from '../dist/story/review-save-d2b.js';
import {readOwnedRecordPhysics} from '../dist/terrain/owned-record-physics.js';
import {waterBuffers} from '../dist/environment/model-v1.js';
import {climateTarget} from '../dist/environment/progression-v1.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const out='artifacts/history40-d4b2-land',SITES=['river-bank','hill-side','coast-inlet'],POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134';
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOME_KINDS.flatMap(b=>allocation.biomes[b].tuning.slice(0,10).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const r3=v=>Math.round(v*1000)/1000,mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const rows=[];
for(const c of cases){
 const w=await createReviewWorld(c.seed,POLICY),review=w.terrain.review,terrain=review.terrain;
 const sites=Object.fromEntries(SITES.map(site=>{
  const r=readOwnedRecordPhysics(terrain.sites[site].physics);let land=0,flat=0,slope=0,cliff=0,fresh=0,sea=0,sandbar=0;
  for(let i=96*320;i<57600;i++){const s=r.surface[i];if(s===2)fresh++;else if(s===3)sea++;else if(s===1){land++;if(r.bearing[i]===1)sandbar++;else if(r.bearing[i]===2||r.grade[i]===2)cliff++;else if(r.grade[i]===1)slope++;else flat++;}}
  const buffers=waterBuffers(review,site),near=buffers.filter(b=>b>0).length,wet=buffers.filter(b=>b>=12).length;
  return [site,{land,flat,slope,cliff,sandbar,fresh,sea,patchesNearWater:near,patchesWet:wet,meanBuffer:r3(mean(buffers)),variants:terrain.sites[site].variants}];
 }));
 const climate=generateClimateBaseline(c.seed);
 const targets=Array.from({length:50},(_,k)=>climateTarget(c.seed,100*k));
 rows.push({id:c.id,biome:c.biome,seed:c.seed,geography:{seaSide:terrain.geography.seaSide,relief:terrain.geography.relief},sites,
  climate:{temperatureIndex:climate.temperatureIndex,moistureSupplyIndex:climate.moistureSupplyIndex,annualTemperatureRangeIndex:climate.annualTemperatureRangeIndex,rainfallConcentrationIndex:climate.rainfallConcentrationIndex,
   effectiveTemperature:climate.effectiveTemperature,effectiveMoisture:climate.effectiveMoisture,dominantBiome:climate.dominantBiome},
  longTerm:{humidityMean:r3(mean(targets.map(t=>t.humidity))),humidityMin:Math.min(...targets.map(t=>t.humidity)),humidityMax:Math.max(...targets.map(t=>t.humidity)),temperatureMean:r3(mean(targets.map(t=>t.temperature)))}});
 console.log(c.id,c.seed,terrain.geography.relief,SITES.map(s=>`${s}:${sites[s].flat}/${sites[s].slope}/${sites[s].fresh}/${sites[s].patchesNearWater}`).join(' '));
}
const pick=f=>distribution(rows.map(f));
const summary={worlds:rows.length,
 sites:Object.fromEntries(SITES.map(s=>[s,Object.fromEntries(['land','flat','slope','cliff','sandbar','fresh','sea','patchesNearWater','patchesWet','meanBuffer'].map(k=>[k,pick(r=>r.sites[s][k])]))])),
 cv:Object.fromEntries(SITES.map(s=>[s,Object.fromEntries(['flat','land','patchesNearWater'].map(k=>{const a=rows.map(r=>r.sites[s][k]),m=mean(a);return [k,r3(Math.sqrt(mean(a.map(v=>(v-m)**2)))/m)];}))])),
 relief:Object.fromEntries(['low','medium','high'].map(k=>[k,rows.filter(r=>r.geography.relief===k).length])),
 variants:Object.fromEntries(SITES.map(s=>[s,Object.entries(rows.reduce((o,r)=>{const v=JSON.stringify(r.sites[s].variants);o[v]=(o[v]??0)+1;return o;},{})).length])),
 climate:Object.fromEntries(['temperatureIndex','moistureSupplyIndex','rainfallConcentrationIndex','effectiveTemperature','effectiveMoisture'].map(k=>[k,pick(r=>r.climate[k])])),
 biomeAgrees:rows.filter(r=>r.climate.dominantBiome===r.biome).length,
 longTerm:{humidityMean:pick(r=>r.longTerm.humidityMean),humidityMin:pick(r=>r.longTerm.humidityMin)},
 byBiome:Object.fromEntries(BIOME_KINDS.map(b=>{const rs=rows.filter(r=>r.biome===b);return [b,Object.fromEntries(SITES.map(s=>[s,{flat:Math.round(mean(rs.map(r=>r.sites[s].flat))),near:Math.round(mean(rs.map(r=>r.sites[s].patchesNearWater)))}]))];}))};
const results={issue:40,stage:'D4b-2-land-survey',cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),summary,worlds:rows};
const json=JSON.stringify(results);await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:createHash('sha256').update(json).digest('hex'),results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4b2-land',worlds:rows.length,out}));
