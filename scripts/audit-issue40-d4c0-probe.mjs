/**
 * Issue #40 D4c-0 (investigation, read-only) on the base p134-L1-up-C2:
 *  1. crises: two of the largest declines (tundra-6 seed 115 from 4200, cold; desert-1 seed 3 from 2200, dry): year by
 *     year, the people, each district's coverage and shortage years, P3's supply terms (the 5-year, people-weighted
 *     coverage C and the stores R) and its target, the civilization's food and cohesion, the hardship inputs and the
 *     draw probability;
 *  2. the experience weights B: in one world per biome under C2 + A + B, the branches presented by template, the issues
 *     of the B mappings and their experiences (statuses), and the food when "surplus" could have been presented;
 *  3. recovery after the largest declines (the same two worlds): occupied housing blocks, vacant and ruined blocks, the
 *     scale and the intact facilities of each district at the start, the trough and 300 years on.
 * Output: artifacts/history40-d4c0-probe/report.json.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {housingAt} from '../dist/story/housing-history.js';
import {hardship} from '../dist/story/event-policy-d2a-review.js';
import {allocateSeeds} from './lib/history40-measures.mjs';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';

const D3E='hardship-linked+decisions-d2b+episodes-all-d3e',C2=`${D3E}+population-d4b-p134-L1-up-C2`,C2AB=`${D3E}+weights-d3e-ab+population-d4b-p134-L1-up-C2`;
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000;
async function run(seed,policy,to,o={}){let w=await createReviewWorld(seed,policy);
 while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',{economy:o.economy}):await advanceReviewWorld(w,to-s.year,'automatic',o);}return w;}

const out={crises:[],branches:[],recovery:[]};
for(const [id,seed,Y] of [['tundra-6',115,4200],['desert-1',3,2200]]){
 const caps=new Map(),rec=new Map(),draws=new Map();
 const w=await run(seed,C2,Y+300,{economy:c=>caps.set(c.year,c),indicators:r=>{if(r.kind==='year')rec.set(r.year,r);},draw:r=>draws.set(r.year,r)});
 const s=w.terrain.review.state,pop=populationTotalsBetween(s.observation,0,Y+300).map(x=>x.population),m=s.observation.metrics.values;
 const rows=[];for(let y=Y-20;y<=Y+300;y+=10){const c=caps.get(y),d=rec.get(y)?.districts,dr=draws.get(y);
  rows.push({year:y,people:pop[y],coverage:c?.economy.districts.map(x=>r3(x.coverage)),shortageYears:c?.economy.districts.map(x=>x.shortageYears),
   supply:d?.supply?{C:r3(d.supply.coverage),R:r3(d.supply.reserveShare),target:r3(d.supply.target)}:null,food:r3(m[y]?.[0]),cohesion:r3(m[y]?.[1]),
   hardshipInputs:dr?.inputs,probability:r3(dr?.probability),hardship:dr?r3(hardship({...s,...dr.inputs})):null});}
 out.crises.push({id,seed,from:Y,rows});
 // 3: recovery of homes, buildings and scale
 const st=y=>[0,1,2].map(i=>{const site=siteAt(s.observation.sites,i,y),h=housingAt(s.housing,y,['river-bank','hill-side','coast-inlet'][i]);
  return {people:observationAt(s.observation,y).residents[i].population,scale:site?.scale,intact:site?.buildings.filter(b=>b.condition==='intact').length,ruined:site?.buildings.filter(b=>b.condition==='ruined').length,
   blocks:h.blocks.length,occupied:h.blocks.filter(b=>b.use==='occupied').length,underused:h.blocks.filter(b=>b.use==='underused').length,vacant:h.blocks.filter(b=>b.use==='vacant').length,ruinedBlocks:h.blocks.filter(b=>b.condition==='ruined').length};});
 const trough=Y+pop.slice(Y,Y+301).indexOf(Math.min(...pop.slice(Y,Y+301)));
 out.recovery.push({id,seed,start:{year:Y,districts:st(Y)},trough:{year:trough,districts:st(trough)},after:{year:Y+300,districts:st(Y+300)}});
 console.log('crisis',id,'done');
}
// 2: B, one world per biome
const allocation=allocateSeeds({tuning:10,acceptance:20});
for(const b of BIOME_KINDS){const seed=allocation.biomes[b].tuning[0],choices=[];
 const w=await run(seed,C2AB,5000,{choice:r=>choices.push(r)}),s=w.terrain.review.state,m=s.observation.metrics.values;
 const presented={};for(const r of choices)presented[r.templateId]=(presented[r.templateId]??0)+1;
 const statuses={};for(const r of choices)for(const x of r.report)statuses[x.kind+':'+x.status]=(statuses[x.kind+':'+x.status]??0)+1;
 // the food crossing 70 upward (one of the conditions of "surplus"), and the years all districts were covered 5 years
 let crossings=0;for(let y=2;y<=5000;y++)if(m[y][0]>=70&&m[y-1][0]<70)crossings++;
 out.branches.push({biome:b,seed,presented,statuses,foodCrossings70:crossings,foodMin:r3(Math.min(...m.slice(1).map(v=>v[0]))),foodMax:r3(Math.max(...m.slice(1).map(v=>v[0])))});
 console.log('branches',b,JSON.stringify(presented),crossings);
}
await mkdir('artifacts/history40-d4c0-probe',{recursive:true});await writeFile('artifacts/history40-d4c0-probe/report.json',JSON.stringify(out,null,1)+'\n');
console.log('done');
