// Issue #40 D5-3c-1: identity and time of prototype P2 (raster-scanline.mjs) against the production rasterizer (dist/).
//   node prototypes/d5-3c/compare-raster.mjs SAVE.txt ...   [RANDOM=2000]
// Inputs: every way the production code rasterizes — each site's whole shape list (validateTerrainRecord, with hillGrade for
// the hill side) and each shape alone (river reaches and irrigation geometry) — of the initial terrain of each save, plus
// RANDOM random polygons (3–40 vertices, coordinates on, off and between the cell centres, out of range, degenerate edges).
// Output: artifacts/issue40-d5-3c/proto-raster.json
import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {performance} from 'node:perf_hooks';
import {rasterizeRecordShapesScanline} from './raster-scanline.mjs';
const D=path.resolve('dist'),imp=p=>import(path.join(D,p));
const {rasterizeRecordShapes}=await imp('terrain/terrain-record-raster-v1.js');
const {openWorldSaveText}=await imp('story/production-storage.js'),{restoreWorldSaveV11}=await imp('story/world-save-v11.js');
const same=(a,b)=>['surface','grade','bearing','elevation'].every(k=>a[k].length===b[k].length&&a[k].every((v,i)=>v===b[k][i]));
const cases=[];
for(const file of process.argv.slice(2)){const w=restoreWorldSaveV11(await openWorldSaveText(await readFile(file,'utf8')));const record=w.terrain.review.terrain;
 for(const [site,s] of Object.entries(record.sites)){cases.push({from:`${path.basename(file)} ${site} all`,shapes:s.shapes,hill:site==='hill-side'});for(const shape of s.shapes)cases.push({from:`${path.basename(file)} ${site} ${shape.id}`,shapes:[shape],hill:false});}}
let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/2**32;
const coord=(lo,hi)=>{const r=rnd();const v=lo+rnd()*(hi-lo);return r<.3?Math.round(v):r<.5?Math.round(v)+.5:r<.6?Math.round(v*4)/4:v;};
for(let n=0;n<Number(process.env.RANDOM??2000);n++){const k=3+Math.floor(rnd()*38),poly=[];for(let i=0;i<k;i++){if(i&&rnd()<.08){poly.push([...poly[i-1]]);continue;}if(i&&rnd()<.08){poly.push([poly[i-1][0]+coord(-20,20),poly[i-1][1]]);continue;}poly.push([coord(-20,340),coord(80,200)]);}
 const kinds=['land','freshwater','sea','cliff','sandbar'],kind=kinds[Math.floor(rnd()*5)];
 const shape={id:'r'+n,kind,polygon:poly,elevation:Math.floor(rnd()*200),...(rnd()<.3?{applyTo:rnd()<.5?'land':'freshwater'}:{}),...(rnd()<.4?{profile:{axis:rnd()<.5?'x':'y',knots:[[0,10],[coord(0,320),Math.floor(rnd()*200)],[320,Math.floor(rnd()*200)]].sort((a,b)=>a[0]-b[0])}}:{})};
 const base={id:'base',kind:'land',polygon:[[0,95],[320,95],[320,180],[0,180]],elevation:50};
 cases.push({from:'random '+n,shapes:rnd()<.5?[base,shape]:[shape],hill:rnd()<.5});}
let mismatches=[],tp=0,tq=0;
for(const c of cases){let t0=performance.now();const a=rasterizeRecordShapes(c.shapes,c.hill);tp+=performance.now()-t0;t0=performance.now();const b=rasterizeRecordShapesScanline(c.shapes,c.hill);tq+=performance.now()-t0;if(!same(a,b))mismatches.push(c.from);}
// time on the real inputs only, 5 rounds
const real=cases.filter(c=>!c.from.startsWith('random')),round=f=>{const t=[];for(let r=0;r<5;r++){const t0=performance.now();for(const c of real)f(c.shapes,c.hill);t.push(performance.now()-t0);}return t.sort((x,y)=>x-y)[2];};
const out={cases:cases.length,realCases:real.length,mismatches,productionAllMs:+tp.toFixed(1),prototypeAllMs:+tq.toFixed(1),realMedianMs:{production:+round(rasterizeRecordShapes).toFixed(1),prototype:+round(rasterizeRecordShapesScanline).toFixed(1)}};
await mkdir('artifacts/issue40-d5-3c',{recursive:true});await writeFile('artifacts/issue40-d5-3c/proto-raster.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out));
