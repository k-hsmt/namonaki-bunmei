// Issue #40 D5-3c-2 (P2, docs/issue40-d5-3c-design.md §3.2.2 and §13.1): the frozen result verifier v1 rasterizes with a
// per-row crossing list instead of a per-cell point-in-polygon test. What is frozen is the result, its meaning and what it
// accepts or rejects. This file keeps the previous per-cell implementation as the reference (test side only; production
// never imports it) and requires the four arrays to be identical byte for byte, and the RLE encoding identical, on the real
// shapes of generated worlds and of the saved fixtures and on random and constructed polygons (concave, self-crossing,
// horizontal edges, vertices on cell centres, half-integer and quarter coordinates, out-of-range and degenerate edges,
// overlapping shapes with applyTo, and profiles).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {rasterizeRecordShapes,encodeRecordPhysics,emptyRecordRaster} from '../dist/terrain/terrain-record-raster-v1.js';
import {validateTerrainRecord,TerrainRecordError} from '../dist/terrain/terrain-record.js';
import {generateWorldPrototype} from '../dist/terrain/world-prototype.js';
import {captureTerrainRecord} from '../dist/terrain/capture-terrain-record.js';
import {openWorldSaveText} from '../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../dist/story/world-save-v11.js';

// The implementation before D5-3c-2, copied verbatim (types removed).
function legacyContains(p,x,y){let on=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])on=!on;}return on;}
function legacyRasterize(shapes,hillGrade){
 const r=emptyRecordRaster();
 for(const s of shapes){
  const minX=Math.max(0,Math.floor(Math.min(...s.polygon.map(p=>p[0])))),maxX=Math.min(320,Math.ceil(Math.max(...s.polygon.map(p=>p[0]))));
  const minY=Math.max(95,Math.floor(Math.min(...s.polygon.map(p=>p[1])))),maxY=Math.min(180,Math.ceil(Math.max(...s.polygon.map(p=>p[1]))));
  for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
  if(!legacyContains(s.polygon,x+.5,y+.5))continue;
  const i=y*320+x;if(s.applyTo==='land'&&r.surface[i]!==1||s.applyTo==='freshwater'&&r.surface[i]!==2)continue;
  let elevation=s.elevation;
  if(s.profile){const q=s.profile.axis==='x'?x+.5:y+.5,k=s.profile.knots;elevation=k[k.length-1][1];
   for(let n=1;n<k.length;n++){const a=k[n-1],b=k[n];if(q<=b[0]){elevation=Math.round(a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,(q-a[0])/(b[0]-a[0]))));break;}}}
  r.surface[i]=s.kind==='freshwater'?2:s.kind==='sea'?3:1;
  r.bearing[i]=s.kind==='cliff'?2:s.kind==='sandbar'?1:0;r.elevation[i]=elevation;
 }}
 for(let y=95;y<180;y++)for(let x=0;x<320;x++){
  const i=y*320+x;if(r.bearing[i]===2){r.grade[i]=2;continue;}
  if(!hillGrade||r.surface[i]!==1||y<96)continue;
  let difference=0;for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(nx<0||nx>=320||ny<96||ny>=180)continue;difference=Math.max(difference,Math.abs(r.elevation[i]-r.elevation[ny*320+nx]));}
  r.grade[i]=Math.min(2,difference);
 }return r;
}
const KEYS=['surface','grade','bearing','elevation'];
function assertSame(shapes,hill,from){
 const a=legacyRasterize(shapes,hill),b=rasterizeRecordShapes(shapes,hill);
 for(const k of KEYS){assert.equal(b[k].length,a[k].length,`${from} ${k} length`);assert.ok(Buffer.from(a[k].buffer).equals(Buffer.from(b[k].buffer)),`${from} ${k} differs`);}
 assert.equal(JSON.stringify(encodeRecordPhysics(b)),JSON.stringify(encodeRecordPhysics(a)),`${from} RLE`);
}
const recordCases=(record,label)=>{const out=[];for(const [site,s] of Object.entries(record.sites)){out.push({from:`${label} ${site} all`,shapes:s.shapes,hill:site==='hill-side'});for(const shape of s.shapes)out.push({from:`${label} ${site} ${shape.id}`,shapes:[shape],hill:false});}return out;};

test('P2: real terrain shapes of generated worlds and of the saved fixtures rasterize identically to the per-cell implementation',async()=>{
 const cases=[];
 for(const seed of [1,2,3,4,5,6,7,10,12,21,24,29,42,85,131,198])cases.push(...recordCases(captureTerrainRecord(generateWorldPrototype(seed).world,'test-v1'),'seed '+seed));
 cases.push(...recordCases(validateTerrainRecord(JSON.parse(await readFile(new URL('./fixtures/terrain-record-v1-seed42.json',import.meta.url),'utf8'))),'fixture seed42'));
 for(const name of ['seed3-3000','seed3-10000','seed3-pending']){
  const w=restoreWorldSaveV11(await openWorldSaveText(await readFile(new URL(`./fixtures/issue40-d5-2c-v11/${name}.txt`,import.meta.url),'utf8')));
  cases.push(...recordCases(w.terrain.review.terrain,name),...recordCases(w.terrain.terrainHistory.initial,name+' history'));
 }
 assert.ok(cases.length>=250,`only ${cases.length} cases`);
 for(const c of cases)assertSame(c.shapes,c.hill,c.from);
});

test('P2: constructed boundary polygons (vertices on centres, half-integers, horizontal edges, concave, self-crossing, out of range, degenerate) are identical',()=>{
 const base={id:'base',kind:'land',polygon:[[0,95],[320,95],[320,180],[0,180]],elevation:50};
 const polys=[
  [[10.5,100.5],[20.5,100.5],[20.5,110.5],[10.5,110.5]],// every vertex on a cell centre
  [[10,100],[20,100],[20,110],[10,110]],// on cell corners
  [[10.5,100],[20.5,100],[15.5,110.5]],// horizontal top edge through corners, apex on a centre
  [[0,95.5],[320,95.5],[320,179.5],[0,179.5]],// horizontal edges on the centre rows
  [[5,100],[50,100.5],[50,100.5],[5,120]],// repeated vertex (degenerate edge)
  [[30,100],[60,130],[30,130],[60,100]],// self-crossing bow tie
  [[40,100],[80,100],[80,140],[60,120],[40,140]],// concave notch with a vertex on a half-integer row
  [[-30,60],[400,60],[400,250],[-30,250]],// covers more than the field
  [[100,120],[100,140],[100,160]],// zero-area vertical line
  [[100,120.5],[140,120.5],[180,120.5]],// zero-area horizontal line on a centre row
  [[200.25,150.75],[210.75,150.25],[205.5,170.5]],// quarter coordinates
  [[319.5,179.5],[320,180],[319,180]],// corner of the field
  [[0,94.5],[10,94.5],[10,96],[0,96]],// straddles the top row limit
 ];
 const kinds=['land','freshwater','sea','cliff','sandbar'];let n=0;
 for(const polygon of polys)for(const kind of kinds)for(const extra of [{},{applyTo:'land'},{applyTo:'freshwater'},{profile:{axis:'x',knots:[[0,10],[15.5,120],[320,30]]}},{profile:{axis:'y',knots:[[95,0],[120.5,200],[180,40]]}}])for(const hill of [false,true]){
  const shape={id:'c'+n++,kind,polygon,elevation:77,...extra};
  assertSame([shape],hill,'alone '+shape.id);assertSame([base,shape],hill,'over base '+shape.id);
  assertSame([base,{id:'w',kind:'freshwater',polygon:[[0,130],[320,130],[320,150],[0,150]],elevation:20},shape],hill,'over water '+shape.id);
 }
});

test('P2: random polygons (400; P2_RANDOM=n for more) are identical',()=>{
 let seed=987654321;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/2**32;
 const coord=(lo,hi)=>{const r=rnd(),v=lo+rnd()*(hi-lo);return r<.3?Math.round(v):r<.5?Math.round(v)+.5:r<.6?Math.round(v*4)/4:v;};
 const base={id:'base',kind:'land',polygon:[[0,95],[320,95],[320,180],[0,180]],elevation:50};
 for(let n=0;n<Number(process.env.P2_RANDOM??400);n++){const k=3+Math.floor(rnd()*38),poly=[];
  for(let i=0;i<k;i++){if(i&&rnd()<.08){poly.push([...poly[i-1]]);continue;}if(i&&rnd()<.08){poly.push([poly[i-1][0]+coord(-20,20),poly[i-1][1]]);continue;}poly.push([coord(-20,340),coord(80,200)]);}
  const kinds=['land','freshwater','sea','cliff','sandbar'],kind=kinds[Math.floor(rnd()*5)];
  const shape={id:'r'+n,kind,polygon:poly,elevation:Math.floor(rnd()*200),...(rnd()<.3?{applyTo:rnd()<.5?'land':'freshwater'}:{}),...(rnd()<.4?{profile:{axis:rnd()<.5?'x':'y',knots:[[0,10],[coord(0,320),Math.floor(rnd()*200)],[320,Math.floor(rnd()*200)]].sort((a,b)=>a[0]-b[0])}}:{})};
  assertSame(rnd()<.5?[base,shape]:[shape],rnd()<.5,'random '+n);
 }
});

test('P2: the verifier still accepts the valid record and rejects physics that differ from the shapes by one cell',async()=>{
 const raw=JSON.parse(await readFile(new URL('./fixtures/terrain-record-v1-seed42.json',import.meta.url),'utf8'));
 const ok=validateTerrainRecord(structuredClone(raw));assert.ok(ok);
 for(const site of Object.keys(raw.sites)){
  const broken=structuredClone(raw),rows=broken.sites[site].physics.rows,y=rows.findIndex((row,i)=>i>=100&&row.length>1);
  const run=rows[y][0];rows[y].splice(0,1,[1,run[1],run[2],run[3],run[4]===0?1:run[4]-1],...(run[0]>1?[[run[0]-1,run[1],run[2],run[3],run[4]]]:[]));
  assert.throws(()=>validateTerrainRecord(broken),TerrainRecordError,site);
 }
});
