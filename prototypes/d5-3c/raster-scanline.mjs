// Issue #40 D5-3c-1 prototype P2 (docs/issue40-d5-3c-design.md): rasterizeRecordShapes with the point-in-polygon test done
// once per row instead of once per cell. NOT production code; src/ is unchanged.
//
// The production test (src/terrain/terrain-record-raster-v1.ts `contains`) is, for a cell centre (x+.5, y+.5):
//   inside = parity of the edges (a,b) with (a.y>Y)!==(b.y>Y) && X < (b.x-a.x)*(Y-a.y)/(b.y-a.y)+a.x
// For one row Y the right-hand side xc of each crossing edge does not depend on X. The prototype computes the same xc with
// the same expression, in the same floating-point order, once per row, and the parity for a cell is the number of those
// xc greater than X. The set of edges counted for every cell is therefore exactly the production set, so the result is
// identical bit for bit (checked by compare-raster.mjs on every shape of the measured worlds and on random polygons).
export function containsRow(p,Y){const xs=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>Y)!==(b[1]>Y))xs.push((b[0]-a[0])*(Y-a[1])/(b[1]-a[1])+a[0]);}return xs;}
export function emptyRecordRaster(){return {surface:new Uint8Array(57600),grade:new Uint8Array(57600),bearing:new Uint8Array(57600),elevation:new Uint8Array(57600)};}
export function rasterizeRecordShapesScanline(shapes,hillGrade){
 const r=emptyRecordRaster();
 for(const s of shapes){
  const minX=Math.max(0,Math.floor(Math.min(...s.polygon.map(p=>p[0])))),maxX=Math.min(320,Math.ceil(Math.max(...s.polygon.map(p=>p[0]))));
  const minY=Math.max(95,Math.floor(Math.min(...s.polygon.map(p=>p[1])))),maxY=Math.min(180,Math.ceil(Math.max(...s.polygon.map(p=>p[1]))));
  for(let y=minY;y<maxY;y++){const xs=containsRow(s.polygon,y+.5);if(!xs.length)continue;
   for(let x=minX;x<maxX;x++){
    const X=x+.5;let on=false;for(const xc of xs)if(X<xc)on=!on;if(!on)continue;
    const i=y*320+x;if(s.applyTo==='land'&&r.surface[i]!==1||s.applyTo==='freshwater'&&r.surface[i]!==2)continue;
    let elevation=s.elevation;
    if(s.profile){const q=s.profile.axis==='x'?x+.5:y+.5,k=s.profile.knots;elevation=k[k.length-1][1];
     for(let n=1;n<k.length;n++){const a=k[n-1],b=k[n];if(q<=b[0]){elevation=Math.round(a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,(q-a[0])/(b[0]-a[0]))));break;}}}
    r.surface[i]=s.kind==='freshwater'?2:s.kind==='sea'?3:1;r.bearing[i]=s.kind==='cliff'?2:s.kind==='sandbar'?1:0;r.elevation[i]=elevation;
   }}
 }
 for(let y=95;y<180;y++)for(let x=0;x<320;x++){
  const i=y*320+x;if(r.bearing[i]===2){r.grade[i]=2;continue;}
  if(!hillGrade||r.surface[i]!==1||y<96)continue;
  let difference=0;for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(nx<0||nx>=320||ny<96||ny>=180)continue;difference=Math.max(difference,Math.abs(r.elevation[i]-r.elevation[ny*320+nx]));}
  r.grade[i]=Math.min(2,difference);
 }return r;
}
