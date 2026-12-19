// 景観設計 D0（Issue #122・#121）: 手動配置モックアップの描画器。ブラウザで dist のモジュールを使う。
// 本番の生成規則・保存には一切触れない。実在の世界の地形・植生・季節・雲・動物を本番の描画処理で描き、
// 建物は「観測から外した上で」既存の建築部品（drawMiniature / drawArchitecture / 風化）を手で置く。
const S=await import('/story/production-storage.js'),W=await import('/story/world-save-v11.js'),V=await import('/story/world-view.js');
const D=await import('/scene/draw-generated-review.js'),F=await import('/scene/flora-draw.js');
const M=await import('/architecture/miniature-v1.js'),A=await import('/architecture/draw-v1.js'),R=await import('/ruin/ruin-weathering-v1.js');
const P=await import('/terrain/owned-record-physics.js');

export async function load(url){
 const world=W.restoreWorldSaveV11(await S.openWorldSaveText(await (await fetch(url)).text()));
 const session=V.architectureProductionSession(world),painter=V.worldStructurePainter(session),ruins=V.worldRuinContext(world);
 return {world,session,painter,ruins,births:world.architecture.births};
}
export const target=c=>({rect:(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);}});
/** Spec from a recorded birth of this world (the world's own building style). */
export function specOf(env,pick){const b=env.births.find(pick);if(!b)throw Error('no birth');return {use:b.use,...b.features};}
/** Drawers take a RectTarget: H a housing miniature, B a facility/civic building. */
export const H=(spec,x,y,depth)=>t=>M.drawMiniature(t,spec,x,y,depth);
export const B=(spec,x,y,size)=>t=>A.drawArchitecture(t,spec,x,y,size);
export const now=fn=>c=>fn(target(c));
export const tree=(x,y,k,palette,foliage)=>c=>D.drawSceneTree(c,x,y,k,0,palette,foliage);
/** A weathered building (the game's own ruin weathering): abandoned/ruined years; ruinedYears 'settled' = long-settled ruin. */
export function weathered(env,key,spec,fn,abandonedYears,ruinedYears=null){
 return c=>{const ap=ruinedYears==='settled'?R.settledRuinAppearance(spec,env.ruins.climate):R.ruinAppearanceOf(spec,{abandonedYears,ruinedYears},env.ruins.climate);
  R.drawWeatheredArchitecture(target(c),key,fn,ap,env.ruins.look);};
}
export function surface(env,year,site){const o=V.observeGeneratedWorldSession(env.session,year,site);return P.readOwnedRecordPhysics(o.ground.terrain.sites[o.ground.site].physics);}

/**
 * scene: {
 *  keep: ids of real objects to keep (e.g. the bridge) — everything else of the generated settlement is removed,
 *  canal: keep the generated canal,
 *  ground(c): hand-painted ground (fields, paths, plazas, yards), after the world's soil tint and before plants,
 *  clear: plots [x,y,w,h] where no plant grows (fields, plazas, streets),
 *  items: [{x,y,depth?,draw(c)}] standing things; y is the ground line (depth order and plant split follow it),
 *  people: [[x,y],...] (replaces the generated people), real: true draws the real generated scene untouched
 * }
 */
export function render(env,year,site,scene){
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
 const o=V.observeGeneratedWorldSession(env.session,year,site);
 if(scene.real){D.drawGeneratedSceneReview(canvas,o,undefined,undefined,env.painter);return canvas;}
 const keep=new Set(scene.keep??[]);if(scene.keepKinds)for(const x of o.snapshot.objects)if(scene.keepKinds.includes(x.kind))keep.add(x.id);
 const ground={...o.ground,bridges:o.ground.bridges.filter(b=>keep.has(b.bridgeId)),channelView:scene.canal?o.ground.channelView:null};
 const blocks=[];
 const clear=[...(scene.clear??[])];
 // thinning: in [x,y,w,h,p], each 5×4 cell is kept free of plants with probability p
 for(const [x,y,w,h,p,cw=16,ch=8] of scene.thin??[])for(let yy=y;yy<y+h;yy+=ch)for(let xx=x;xx<x+w;xx+=cw){let k=2166136261;for(const ch of xx+','+yy){k^=ch.charCodeAt(0);k=Math.imul(k,16777619);}if((k>>>0)/4294967296<p)clear.push([xx,yy,cw,ch]);}
 for(const [i,p] of clear.entries())blocks.push({blockId:'mock-clear-'+i,footprint:{x:p[0],y:p[1],width:p[2],depth:p[3]},roofParts:[],roofPartCount:0,condition:'sound',use:'occupied',housingCount:0});
 for(const [i,it] of (scene.items??[]).entries()){const id='mock-item-'+i;
  blocks.push({blockId:id,footprint:{x:Math.round(it.x)-1,y:it.y-1,width:3,depth:1},roofPartCount:1,condition:'sound',use:'occupied',housingCount:1,
   roofParts:[{partId:id+':0',blockId:id,x:it.x,y:it.y,depth:it.depth??'near',condition:'sound',use:'occupied',styleId:'mock',draw:it.draw}]});}
 const composition={...o.composition,generatedGround:ground,residentialBlocks:blocks};
 const snapshot={...o.snapshot,objects:o.snapshot.objects.filter(x=>keep.has(x.id)).map(x=>scene.ruinKinds?.includes(x.kind)?{...x,condition:'ruined'}:x),publicSpaces:[]};
 const o2={snapshot,composition,ground};
 const base=env.painter;
 const painter={...base,
  flora:x=>{const f=base.flora(o);return {...f,reclaim:scene.reclaim?f.reclaim:undefined};},
  residentialRoofs:(c,sc,depth)=>{for(const p of sc.residentialBlocks.flatMap(b=>b.roofParts).filter(p=>p.depth===depth).sort((a,b)=>a.y-b.y||a.x-b.x))p.draw(c);},
  fauna:scene.fauna===false?undefined:base.fauna};
 let paint=D.withoutLandscapePlants(D.projectScenePaint(o2));
 paint={...paint,presentation:{...paint.presentation,people:scene.people??[],festival:null,fire:null,cart:null}};
 // ground texture from a pass without clearings (the soil tint and snow skip occupied plots), plants from the pass with them
 const oA={...o2,composition:{...composition,residentialBlocks:[]}};
 D.drawGeneratedSceneReview(canvas,oA,'backdrop',{...paint,observation:oA},painter);
 const structures=document.createElement('canvas');D.drawGeneratedSceneReview(structures,o2,'structures',paint,painter);
 F.prepareSceneFlora(canvas,structures,oA,painter.flora(o2),paint.presentation,D.sceneStructureDrawer(paint,painter));
 const scratch=document.createElement('canvas');scratch.width=320;scratch.height=180;scratch.getContext('2d').drawImage(canvas,0,0);
 const flora=F.prepareSceneFlora(scratch,structures,o2,painter.flora(o2),paint.presentation,D.sceneStructureDrawer(paint,painter));
 const c=canvas.getContext('2d'),mirror=ground.terrain.sites[ground.site].render.mirrorX;
 const flip=()=>{c.save();if(mirror){c.translate(320,0);c.scale(-1,1);}};
 const before=c.getImageData(0,0,320,180);
 flip();scene.ground?.(c);c.restore();
 if(scene.snow!==false){const after=c.getImageData(0,0,320,180),a=after.data,b=before.data;
  for(let i=0;i<57600;i++){const k=i*4;if(b[k]>205&&b[k+1]>205&&b[k+2]>200&&(a[k]!==b[k]||a[k+1]!==b[k+1])&&((i%320)*7+Math.floor(i/320)*13)%5<3){a[k]=b[k];a[k+1]=b[k+1];a[k+2]=b[k+2];}}
  c.putImageData(after,0,0);}
 flip();D.drawClouds(c,paint.presentation);c.restore();
 c.drawImage(flora.behind,0,0);flip();D.drawPeople(c,paint.presentation);c.restore();
 c.drawImage(structures,0,0);c.drawImage(flora.front,0,0);
 if(painter.fauna)painter.fauna(o2,{structures,flora}).draw(canvas,0,false);
 return canvas;
}
export function upscale(canvas,k=4){const u=document.createElement('canvas');u.width=320*k;u.height=180*k;const x=u.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(canvas,0,0,u.width,u.height);return u;}
