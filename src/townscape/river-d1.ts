/**
 * Issue #122 D1 実動試作: 川辺の観測地点の街並みを、その世界の進行（地区人口・知識・文化の確定履歴）から描く。
 *
 * 見た目だけの試作（プロトタイプ）。保存・文明RNG・履歴・中核シミュレーションには一切触れず、観測結果と描画器を
 * 描画の直前に差し替えるだけ。同じ世界・年・地点からは常に同じ絵になる（決定的）。
 * 規則・閾値・配置はすべて仮のもので、本番仕様として固定しない（docs/issue122-townscape-d1.md）。
 */
import type {WorldSession} from '../story/world-view.js';
import {worldRuinContext,drawArchitecture,drawMiniature,drawWeatheredArchitecture,ruinAppearanceOf,settledRuinAppearance,type RectTarget} from '../story/world-view.js';
import {metricsAt,observationAt} from '../story/observations.js';
import type {GeneratedSceneObservation} from '../scene/generated-scene-review.js';
import type {GeneratedStructurePainter} from '../scene/draw-generated-review.js';
import {readOwnedRecordPhysics} from '../terrain/owned-record-physics.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Spec=any;
type Draw=(c:CanvasRenderingContext2D)=>void;
let enabled=false;
/** The prototype switch (the scene's 「街並み試作」 checkbox). Off, the scene is drawn exactly as before. */
export function setTownscapeD1(on:boolean){enabled=on;}
export function townscapeD1Enabled(){return enabled;}

const STEP=25;
const ROWS=[104,116,128,141,155,170] as const;
const hash=(...a:(string|number)[])=>{let x=2166136261;for(const ch of a.join(',')){x^=ch.charCodeAt(0);x=Math.imul(x,16777619);}return (x>>>0)/4294967296;};
const depthOf=(y:number)=>y<106?'far':y<132?'middle':'near';
const target=(c:CanvasRenderingContext2D):RectTarget=>({rect:(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);}});

/* ------------------------------------------------------------------ history: extent and quality ---- */
/** Per 25-year step: the site's residents and the cumulative "built capital" K (仮). */
interface Series {readonly people:number[];readonly k:number[];readonly maxPeople:number[];readonly lots:number[]}
const seriesCache=new WeakMap<object,Series>();
function seriesOf(ledger:any,site:number,year:number):Series {
 let s=seriesCache.get(ledger);if(!s){s={people:[],k:[],maxPeople:[],lots:[]};seriesCache.set(ledger,s);}
 const need=Math.floor(year/STEP);
 for(let i=s.people.length;i<=need;i++){
  const t=i*STEP,o=observationAt(ledger,t),m=metricsAt(ledger,t);
  const p=o?.residents[site]?.population??0;s.people.push(p);s.maxPeople.push(Math.max(p,i?s.maxPeople[i-1]!:0));
  // 知識と文化が一定を超えた分だけ、人口に応じて少しずつ積み上がる（年数だけでは上がらない）。
  const surplus=m?Math.max(0,(m[2]+m[3])/200-.35):0,gain=surplus*Math.sqrt(Math.min(1,p/30000))*STEP/1000;
  s.k.push((i?s.k[i-1]!:0)+gain);
  // 建てる速さには限りがある（1区画/25年＋人口に応じて少し）。人が減ると空き家はすぐ出る（仮）。
  const recent=s.people.slice(Math.max(0,i-3),i+1),want=lotsFor(recent.reduce((u,v)=>u+v,0)/recent.length),prev=i?s.lots[i-1]!:0;s.lots.push(want<=prev?want:Math.min(want,prev+1+Math.floor(p/40000)));
 }
 return s;
}
/** Occupied lot count from residents (仮). */
const lotsFor=(p:number)=>p<=0?0:Math.round(Math.sqrt(p)/2.6);
/** Quality tier from K and residents (仮): 0 草葺きの村, 1 木造の村, 2 煉瓦の町, 3 石の町, 4 成熟した都市. */
function tierOf(k:number,p:number){
 const byK=k<.06?0:k<.55?1:k<1.5?2:k<2.5?3:4,byP=p<2500?1:p<9000?2:p<35000?3:4;return Math.min(byK,byP);
}
export const TIER_NAMES=['草葺きの村','木造の村','煉瓦の町','石の町','成熟した都市'] as const;

/* ------------------------------------------------------------------ static layout of the site ------ */
interface Slot {readonly id:number;readonly x:number;readonly y:number;readonly w:number;readonly row:number;readonly d:number;readonly rank:number;readonly period:number}
interface Layout {readonly wet:(x:number,y:number)=>boolean;readonly slots:readonly Slot[];readonly core:{x:number;row:number};readonly lanes:readonly number[]}
const layoutCache=new WeakMap<object,Layout>();
function layoutOf(physics:any):Layout {
 let L=layoutCache.get(physics);if(L)return L;
 const r=readOwnedRecordPhysics(physics);
 const wet=(x:number,y:number)=>x<0||x>=320||y<96||y>=180||r.surface[y*320+x]===2||r.surface[y*320+x]===3;
 const dry=(x0:number,x1:number,y0:number,y1:number)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(wet(x,y))return false;return true;};
 // candidate lots along each street row (the building stands on the row, the street runs just below it)
 const raw:{x:number;y:number;w:number;row:number}[]=[];
 for(const [row,y] of ROWS.entries()){
  let x=2;
  while(x<318){
   const d=depthOf(y),w=d==='far'?7+Math.floor(hash('w',row,x)*3):d==='middle'?12+Math.floor(hash('w',row,x)*7):14+Math.floor(hash('w',row,x)*8);
   if(x+w>318)break;
   if(dry(x-1,x+w,y-3,y+3)){raw.push({x:x+Math.floor(w/2),y,w,row});x+=w+(hash('g',row,x)<.25?2:0);}else x+=3;
  }
 }
 // walking distance over dry ground; water can be crossed at a cost (a ford or ferry; real bridges are drawn as they are)
 const dist=new Float64Array(57600).fill(Infinity),cost=(x:number,y:number)=>wet(x,y)?(y<96?Infinity:9):1;
 // the core: the lot with the most buildable ground around it (the densest dry area), stable for the whole history
 let best=raw[0],bestScore=-1;
 for(const a of raw){let s=0;for(const b of raw){const dx=a.x-b.x,dy=(a.y-b.y)*2;s+=Math.exp(-(dx*dx+dy*dy)/(2*55*55));}
  // the riverside is preferred a little (towns face their river)
  let water=99;for(let dx=-40;dx<=40;dx+=4)for(let dy=-12;dy<=12;dy+=4)if(wet(a.x+dx,a.y+dy)&&a.y+dy>=96)water=Math.min(water,Math.abs(dx)+Math.abs(dy)*2);
  s*=water<99?1.15:1;if(a.row===0)s*=.6;if(a.row>=4)s*=.7;if(s>bestScore){bestScore=s;best=a;}}
 if(!best){L={wet,slots:[],core:{x:160,row:1},lanes:[]};layoutCache.set(physics,L);return L;}
 // Dijkstra with small integer costs (bucket queue); vertical steps cost 2 (the view is foreshortened)
 const buckets:number[][]=[];const push=(i:number,d:number)=>{if(d<dist[i]!){dist[i]=d;(buckets[d]??=[]).push(i);}};
 push(best.y*320+best.x,0);
 for(let d=0;d<buckets.length;d++){const q=buckets[d];if(!q)continue;for(const i of q){if(dist[i]!==d)continue;const x=i%320,y=(i-x)/320;
  for(const [dx,dy,k] of [[1,0,1],[-1,0,1],[0,1,2],[0,-1,2]] as const){const nx=x+dx,ny=y+dy;if(nx<0||nx>=320||ny<96||ny>=180)continue;push(ny*320+nx,d+k*cost(nx,ny));}}}
 // cross lanes every ~48 px from the core; lots never stand on them
 const lanes:number[]=[];for(let x=best.x-24;x>0;x-=44+Math.floor(hash('lane',x)*12))lanes.push(x);for(let x=best.x+24;x<320;x+=44+Math.floor(hash('lane',x)*12))lanes.push(x);
 const coreRow=Math.min(best.row,ROWS.length-3);
 const kept=raw.filter(s=>!lanes.some(l=>Math.abs(l-s.x)<s.w/2+2));
 const ranked=kept.map(s=>({...s,d:(dist[s.y*320+s.x]??Infinity)+hash('j',s.x,s.y)*14})).filter(s=>Number.isFinite(s.d)).sort((a,b)=>a.d-b.d);
 const slots=ranked.map((s,rank)=>({...s,id:s.row*1000+s.x,rank,period:Math.round(160+hash('period',s.x,s.y)*340+s.d*1.2)}));
 L={wet,slots,core:{x:best.x,row:coreRow},lanes};layoutCache.set(physics,L);return L;
}

/* ------------------------------------------------------------------ styles -------------------------- */
interface Styles {readonly [k:string]:Spec}
const styleCache=new WeakMap<object,Styles>();
const noop:RectTarget={rect(){}};
function stylesOf(births:readonly any[]):Styles {
 let S=styleCache.get(births);if(S)return S;
 const birth=(u:string)=>{const b=births.find(x=>x.use===u)??births.find(x=>x.use==='house')??births[0];return b?{use:u,...b.features}:{use:u};};
 const base=birth('house');
 const mk=(o:Spec)=>{const s={...base,ornaments:[],...o};try{drawArchitecture(noop,s,40,40);return s;}catch{return {...base,use:o.use??'house'};}};
 S={
  house:base,row:birth('rowhouse'),court:birth('courtyard'),hall:birth('hall'),market:birth('market'),granary:birth('granary'),
  thatch:mk({structure:'S01',wall:'wattle',roofMaterial:'thatch',roofFamily:'R02',pitch:'high',foundation:'F1',storeys:1}),
  timber:mk({structure:'S02',wall:'plank',roofMaterial:'shingle',roofFamily:'R01',pitch:'mid',foundation:'F1',storeys:1}),
  brick:mk({structure:'S05',wall:'ashlar',roofMaterial:'tile',palette:'P02',storeys:2,roofFamily:'R01',pitch:'mid'}),
  brickHip:mk({structure:'S05',wall:'ashlar',roofMaterial:'tile',palette:'P02',storeys:2,roofFamily:'R03'}),
  stone:mk({structure:'S05',wall:'ashlar',roofMaterial:'slate',palette:'P03',storeys:2,roofFamily:'R03'}),
  stoneHall:mk({use:'hall',structure:'X2',wall:'ashlar',roofMaterial:'slate',palette:'P03',foundation:'F4',storeys:2}),
  flat:mk({structure:'S03',wall:'earth',roofMaterial:'plaster',roofFamily:'R05',foundation:'F1',palette:'P04',storeys:1}),
  terrace:mk({structure:'S05',wall:'ashlar',roofMaterial:'plaster',roofFamily:'R06',palette:'P04',storeys:2}),
  eave:mk({structure:'S06',wall:'mixed',roofMaterial:'tile',roofFamily:'R03',eaves:'deep',entrance:'E3',palette:'P01',storeys:2}),
  eave1:mk({structure:'S06',wall:'mixed',roofMaterial:'tile',roofFamily:'R03',eaves:'deep',entrance:'E3',palette:'P01',storeys:1,foundation:'F1'}),
 };
 styleCache.set(births,S);return S;
}
const LIFT:Record<string,number>={F1:0,F2:2,F3:2,F4:4,F5:6,F6:3};
// brick: low-saturation light wall tones become fired brick (roof tile, timber and windows keep their colours)
const brickMemo=new Map<string,string>();
function brickCol(col:string){let v=brickMemo.get(col);if(v)return v;v=col;
 if(/^#[0-9a-f]{6}$/i.test(col)){const n=parseInt(col.slice(1),16),R=n>>16,G=n>>8&255,B=n&255,mx=Math.max(R,G,B),mn=Math.min(R,G,B),l=(mx+mn)/510,s=mx===mn?0:(mx-mn)/(255-Math.abs(mx+mn-255));
  if(!(s>.28||l<.42||l>.85)){const k=l/.62,f=(u:number)=>Math.max(0,Math.min(255,Math.round(u*k)));v='#'+[f(166),f(120),f(100)].map(u=>u.toString(16).padStart(2,'0')).join('');}}
 brickMemo.set(col,v);return v;}
const wrap=(t:RectTarget,map:(c:string)=>string):RectTarget=>({rect:(x,y,w,h,col)=>t.rect(x,y,w,h,map(col))});
interface Look {readonly spec:Spec;readonly w:number;readonly h:number;readonly brick?:boolean;readonly floors?:number;readonly mini?:boolean}
function building(t:RectTarget,L:Look,x:number,y:number){
 const tt=L.brick?wrap(t,brickCol):t;
 if(L.mini){drawMiniature(tt,L.spec,x,y,'far');return;}
 const storeys=L.spec.storeys??1,hh=Math.max(8,L.h-(storeys-1)*8);drawArchitecture(tt,L.spec,x,y,{width:Math.min(120,Math.max(8,Math.round(L.w))),height:Math.min(120,hh)});
 if((L.floors??0)>2){const lift=LIFT[L.spec.foundation]??0,top=y-lift-Math.max(8+(storeys-1)*8,L.h),fh=Math.floor((y-lift-top)/L.floors!),w=Math.round(L.w);
  for(let f=1;f<L.floors!;f++){const yy=top+f*fh;tt.rect(x-(w>>1),yy,w,1,'#7a7366');for(let xx=x-(w>>1)+2;xx<x+(w>>1)-1;xx+=3)tt.rect(xx,yy+Math.max(2,fh>>1)-1,1,1,'#3e423d');}}
}
function pagoda(t:RectTarget,spec:Spec,x:number,y:number,tiers:number){let gy=y,w=22,h=12;
 for(let i=0;i<tiers;i++){const s=i?{...spec,foundation:'F1',storeys:1}:spec;drawArchitecture(t,s,x,gy,{width:Math.max(8,Math.round(w)),height:Math.max(8,Math.round(h))});gy-=h+(i?2:5);w*=.78;h=Math.max(7,h*.82);}}
/** The look of a lot rebuilt at `tier`; q is 1 at the core and 0 at the edge of the town; side picks a district tradition. */
function lookOf(S:Styles,s:Slot,tier:number,q:number,k:number):Look {
 const far=s.y<106,v=hash('v',s.id),fill=Math.min(1,.6+k*.35+(tier>=3?.2:0)),w=s.w*fill;
 const side=hash('side',Math.floor(s.x/80))<.5;
 if(far){const spec=tier>=3?(v<.5?S.stone:S.brick):tier===2?(v<.5?S.brick:S.timber):tier===1?(v<.5?S.timber:S.house):(v<.5?S.thatch:S.house);
  return tier>=3&&q>.5?{spec,w:s.w,h:9+Math.floor(v*5),brick:spec===S.brick}:{spec,w,h:7,mini:true,brick:spec===S.brick};}
 switch(tier){
  case 0:return {spec:v<.55?S.house:v<.8?S.thatch:S.row,w:Math.max(10,w),h:9};
  case 1:return k>.3&&q>.4&&v<.45?{spec:v<.25?S.row:S.court,w:Math.max(w,s.w*.9),h:10+Math.floor(k*4)}:{spec:v<.4?S.timber:v<.75?S.house:S.row,w,h:9+Math.floor(v*3+k*3)};
  case 2:return q>.45&&v<.75?{spec:v<.4?S.brick:S.brickHip,w,h:14+Math.floor(v*4),brick:true}:{spec:v<.5?S.timber:S.house,w,h:10};
  case 3:return q>.75&&v<.7?{spec:v<.5?S.stone:S.brickHip,w,h:18+Math.floor(v*6),floors:3,brick:v>=.5}:q>.25?{spec:v<.5?S.brick:S.stone,w,h:15,brick:v<.5}:{spec:v<.6?S.timber:S.brick,w,h:11,brick:v>=.6};
  default:return q>.65&&v<.75?{spec:side?(v<.6?S.stone:S.brickHip):(v<.5?S.eave:S.stone),w,h:24+Math.floor(v*8),floors:4,brick:side&&v>=.6}
   :q>.3?{spec:side?(v<.5?S.brick:S.stone):(v<.5?S.terrace:S.flat),w,h:side?17:13,floors:side?3:0,brick:side&&v<.5}
   :{spec:side?(v<.5?S.eave1:S.timber):S.flat,w,h:11};
 }
}

/* ------------------------------------------------------------------ ground ------------------------- */
type Kind='dirt'|'path'|'brick'|'sett'|'slab'|'garden'|'yard'|'park'|'found';
function pat(kind:Kind,X:number,Y:number,wild:number):string|null {
 if(wild&&hash('w',X>>1,Y>>1)<wild)return hash('w2',X,Y)<.5?'#7a9065':'#8fa173';
 const h=hash(kind,X,Y);
 switch(kind){
  case 'path':return h<.45?'#b3a37f':h<.7?'#a99b74':'#93a06f';
  case 'dirt':return h<.08?'#a39470':'#b3a37f';
  case 'yard':return h<.15?'#a8996f':'#b8a985';
  case 'brick':return Y%2?'#9b6250':(h<.15?'#c0846a':'#ad6f57');
  case 'sett':return (X%3===0&&Y%2===0)?'#9e988a':(h<.1?'#c9c3b2':'#bab4a3');
  case 'slab':return (X%4===0||Y%3===0)?'#aea78f':'#c9c1a8';
  case 'garden':return X%3===0?'#73874f':'#9c9568';
  case 'park':return h<.2?'#6f8a58':'#86995f';
  case 'found':return '#8f8b7b';
 }
}

/* ------------------------------------------------------------------ the scene of one year ----------- */
interface Item {readonly x:number;readonly y:number;readonly draw:Draw;readonly key:string;readonly ruined?:boolean}
interface Area {readonly x:number;readonly y:number;readonly w:number;readonly h:number;readonly kind:Kind;readonly wild:number}
export interface TownscapeD1Summary {readonly tier:number;readonly lots:number;readonly ruins:number;readonly k:number;readonly people:number}
interface Plan {readonly items:Item[];readonly areas:Area[];readonly key:string;readonly summary:TownscapeD1Summary}

function planOf(world:any,o:GeneratedSceneObservation):Plan|null {
 const arch=world.architecture,ledger=world.state?.observation;if(!arch||!ledger)return null;
 const year=o.snapshot.year,site=o.ground.site,s=seriesOf(ledger,o.composition.siteIndex,year),now=Math.floor(year/STEP);
 const physics=o.ground.terrain.sites[site]!.physics,L=layoutOf(physics),S=stylesOf(arch.architecture.births);
 const ruins=worldRuinContext(arch);
 const N=(i:number)=>s.lots[i]!,tierAt=(i:number)=>tierOf(s.k[i]!,s.people[i]!);
 const tier=Math.max(...Array.from({length:now+1},(_,i)=>tierAt(i))),Nnow=N(now),peak=Math.max(...s.lots.slice(0,now+1));
 const items:Item[]=[],areas:Area[]=[];
 const area=(x:number,y:number,w:number,h:number,kind:Kind,wild=0)=>{if(w>0&&h>0)areas.push({x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),kind,wild});};
 // the town centre: the hall on the core row, the square in front of it, and an open band (stalls, later a park) before that
 const plazaOn=tier>=1&&s.people[now]!>=3000,cr=L.core.row,pcx=L.core.x,PW=22;
 const inPlaza=(sl:Slot)=>plazaOn&&(sl.row===cr?Math.abs(sl.x-pcx)<15+sl.w/2:(sl.row===cr+1||sl.row===cr+2)&&Math.abs(sl.x-pcx)<PW+sl.w/2-3);
 const occ=new Map<number,number[]>();
 const rowSpan=new Map<number,[number,number]>(),touch=(row:number,x0:number,x1:number)=>{const r=rowSpan.get(row);rowSpan.set(row,r?[Math.min(r[0],x0),Math.max(r[1],x1)]:[x0,x1]);};
 let ruinCount=0,lots=0;
 const fieldsTo=Math.max(Nnow+6,Math.round(Nnow*1.5));
 for(const sl of L.slots){
  if(inPlaza(sl))continue;
  // the latest run of occupation that started at or before now
  let start=-1,last=-1;
  for(let i=now;i>=0;i--){if(sl.rank<N(i)){if(last<0)last=i;start=i;}else if(last>=0)break;}
  const occupied=last===now;
  if(last<0){
   // never built: fields just beyond the town (not on the far row)
   if(sl.rank<fieldsTo&&sl.y>=116&&Nnow>0){area(sl.x-sl.w/2,sl.y-6,sl.w,6,'garden');touch(sl.row,sl.x-sl.w/2,sl.x+sl.w/2);}
   continue;
  }
  // rebuilt every `period` years since the start of the run: the look of the latest rebuild (older lots keep old looks)
  const built=start*STEP,ageNow=year-built,rebuilt=built+Math.floor(Math.max(0,(occupied?year:last*STEP)-built)/sl.period)*sl.period;
  const bt=tierAt(Math.floor(rebuilt/STEP)),q=Math.max(0,1-sl.rank/Math.max(1,occupied?Nnow:peak));
  const look=lookOf(S,sl,bt,q,s.k[Math.floor(rebuilt/STEP)]!),hw=Math.round(look.w/2);
  if(occupied){
   lots++;touch(sl.row,sl.x-hw,sl.x+hw);(occ.get(sl.row)??occ.set(sl.row,[]).get(sl.row)!).push(sl.x);area(sl.x-hw,sl.y-4,hw*2,4,bt>=3&&q>.5?'sett':'yard');if(tier<=1)area(sl.x-1,sl.y,3,3,'path');
   items.push({x:sl.x,y:sl.y,key:`${sl.id}:${bt}:${look.floors??0}`,draw:c=>building(target(c),look,sl.x,sl.y)});
  }else{
   const a=year-last*STEP-STEP+1;ruinCount++;
   if(a<900){touch(sl.row,sl.x-hw,sl.x+hw);area(sl.x-hw,sl.y-4,hw*2,4,'yard',Math.min(.8,a/500));
    const spec=look.spec,ap=a<300?ruinAppearanceOf(spec,{abandonedYears:a,ruinedYears:a>30?a-30:null},ruins.climate):settledRuinAppearance(spec,ruins.climate);
    items.push({x:sl.x,y:sl.y,ruined:a>30,key:`${sl.id}:r${bt}:${Math.floor(a/20)}`,draw:c=>drawWeatheredArchitecture(target(c),`d1:${sl.id}`,t=>building(t,look,sl.x,sl.y),ap,ruins.look)});
   }else if(a<1800)area(sl.x-hw,sl.y-1,hw*2,1,'found');
  }
  void ageNow;
 }
 // streets: each row from its westmost to eastmost touched lot; paving by tier and distance from the core row
 const decline=Nnow<peak*.75;
 for(const [row,[x0,x1]] of rowSpan){
  const dr=Math.abs(row-L.core.row),y=ROWS[row]!+1,main=dr===0;
  // 村では道はまだ線にならない（家の前の踏み跡だけ）。木造の村で中心の通りが一本、町になると各列に通りができる。
  if(tier===0||(tier===1&&dr>0))continue;
  const kind:Kind=tier===0?'path':tier===1?'dirt':tier===2?(main?'brick':'dirt'):tier===3?(main?'sett':dr===1?'brick':'dirt'):(main?'sett':dr<=2?'brick':'dirt');
  const th=main&&tier>=2?3:2,wild=decline?.45:0;
  area(x0-3,y,x1-x0+6,th,kind,wild);
 }
 // cross lanes between touched rows
 const near=(row:number,x:number)=>(occ.get(row)??[]).filter(u=>Math.abs(u-x)<16).length>=2;
 if(tier>=2)for(const lx of L.lanes.filter(l=>Math.abs(l-L.core.x)<(tier>=3?200:110)))for(let row=0;row+1<ROWS.length;row++){
  if(near(row,lx)&&near(row+1,lx))area(lx-1,ROWS[row]!+1,tier>=3?3:2,ROWS[row+1]!-ROWS[row]!,tier>=3?'brick':'dirt',decline?.5:0);}
 if(plazaOn){const y0=ROWS[cr]!,y1=ROWS[cr+1]!,y2=ROWS[cr+2]!,x0=pcx-PW,cx=pcx;
  area(x0,y0+1,PW*2,y1-y0+1,tier>=3?'slab':tier>=2?'brick':'dirt',decline?.35:0);
  area(x0,y1+2,PW*2,y2-y1-1,tier>=3?'park':'dirt',decline?.5:0);
  const hall=tier>=3?{spec:S.stoneHall,w:30,h:18}:{spec:S.hall,w:26,h:14};
  items.push({x:cx,y:y0,key:`hall${tier>=3}`,draw:c=>building(target(c),hall,cx,y0)});
  const sy=y1-2,stalls:[number,string][]=tier>=2?[[cx-15,'#b0553f'],[cx-7,'#5f7f6a'],[cx+13,'#c79a4a']]:[[cx-11,'#9c7a4f'],[cx+11,'#8f7a55']];
  for(const [x,col] of stalls)items.push({x,y:sy,key:'stall',draw:c=>{const t=target(c);t.rect(x-3,sy-5,7,2,col);t.rect(x-3,sy-3,1,3,'#5f4c3d');t.rect(x+3,sy-3,1,3,'#5f4c3d');t.rect(x-2,sy-2,5,1,'#a58f62');}});
  if(tier>=3){const fy=Math.round((y0+y1)/2)+3;items.push({x:cx+2,y:fy,key:'fountain',draw:c=>{const t=target(c),x=cx+2,y=fy;t.rect(x-5,y-2,11,2,'#a19b8a');t.rect(x-4,y-3,9,1,'#6fa4b0');t.rect(x,y-6,1,3,'#9a9483');t.rect(x,y-8,1,2,'#cfe2e4');t.rect(x-1,y-7,1,1,'#cfe2e4');t.rect(x+1,y-7,1,1,'#cfe2e4');}});}
  if(tier>=4){const tx=cx+PW-6;items.push({x:tx,y:y2-1,key:'tower',draw:c=>pagoda(target(c),S.eave,tx,y2-1,4)});}
 }
 // stone bridges and quay walls in the stone town
 if(tier>=3){for(const b of o.ground.bridges){const obj=o.snapshot.objects.find(x=>x.id===b.bridgeId);if(obj?.condition!=='intact')continue;const d=b.deck,x0=d.x,x1=d.x+d.width,y=d.y;
   items.push({x:Math.round((x0+x1)/2),y:y+d.depth,key:'stonebridge',draw:c=>{const t=target(c),n=3,span=(x1-x0)/n;for(let i=0;i<n;i++){const ax=Math.round(x0+i*span),sw=Math.round(span);t.rect(ax,y,sw,3,'#a8a190');t.rect(ax,y+3,sw,1,'#8d8778');t.rect(ax+1,y+1,sw-2,1,'#bab3a1');t.rect(ax+Math.round(span*.2),y+3,Math.round(span*.6),2,'#4d5b5e');}t.rect(x0,y-1,x1-x0,1,'#8f897a');}});}
  let lo=320,hi=0;for(const [,[a,b]] of rowSpan){lo=Math.min(lo,a);hi=Math.max(hi,b);}
  for(let y=100;y<180;y++){let run=-1;for(let x=Math.max(0,lo-8);x<=Math.min(319,hi+8)+1;x++){
   const edge=x<=Math.min(319,hi+8)&&!L.wet(x,y)&&(L.wet(x-1,y)||L.wet(x+1,y)||L.wet(x,y+1));
   if(edge&&run<0)run=x;if(!edge&&run>=0){area(run,y,x-run,1,'found',decline?.3:0);run=-1;}}}
 }
 items.sort((a,b)=>a.y-b.y||a.x-b.x);
 const summary={tier,lots,ruins:ruinCount,k:Math.round(s.k[now]!*100)/100,people:s.people[now]!};
 return {items,areas,summary,key:JSON.stringify([summary,plazaOn,decline,areas.length,items.map(i=>i.key)])};
}

/* ------------------------------------------------------------------ the hook ------------------------ */
/** The prototype's year summary (for the caption); null when it does not apply. */
export let lastTownscapeD1:TownscapeD1Summary|null=null;
/**
 * Replaces the observed settlement of the river-bank site (site 0) with the prototype townscape: the real terrain, water,
 * bridges, plants, season, people and animals are kept; buildings, lots, streets and plazas are the prototype's.
 * Returns the observation and painter unchanged when the prototype is off or does not apply.
 */
export function townscapeD1(world:WorldSession,o:GeneratedSceneObservation,painter:GeneratedStructurePainter|undefined):{observation:GeneratedSceneObservation;painter:GeneratedStructurePainter|undefined} {
 lastTownscapeD1=null;
 if(!enabled||!painter||o.ground.site!=='river-bank')return {observation:o,painter};
 const plan=planOf(world,o);if(!plan)return {observation:o,painter};
 lastTownscapeD1=plan.summary;
 const keep=new Set(o.snapshot.objects.filter(x=>x.kind==='bridge').map(x=>x.id));
 const blocks:any[]=[];
 for(const [i,a] of plan.areas.entries())blocks.push({blockId:'d1-area-'+i,footprint:{x:a.x,y:a.y,width:a.w,depth:a.h},roofParts:[],roofPartCount:0,condition:'ruined',use:'vacant',housingCount:0});
 for(const [i,it] of plan.items.entries()){const id='d1-item-'+i;
  blocks.push({blockId:id,footprint:{x:Math.round(it.x)-1,y:it.y-1,width:3,depth:1},roofPartCount:1,condition:it.ruined?'ruined':'sound',use:it.ruined?'vacant':'occupied',housingCount:it.ruined?0:1,
   roofParts:[{partId:id+':0',blockId:id,x:it.x,y:it.y,depth:depthOf(it.y),condition:it.ruined?'ruined':'sound',use:it.ruined?'vacant':'occupied',styleId:it.key,draw:it.draw}]});}
 const snapshot={...o.snapshot,objects:o.snapshot.objects.filter(x=>keep.has(x.id)),publicSpaces:[]};
 const composition={...o.composition,residentialBlocks:blocks};
 const observation={...o,snapshot,composition} as GeneratedSceneObservation;
 const areas=plan.areas,wet=layoutOf(o.ground.terrain.sites[o.ground.site].physics).wet;
 const p:GeneratedStructurePainter={...painter,
  residentialRoofs:(c,scene,depth)=>{for(const part of scene.residentialBlocks.flatMap(b=>b.roofParts).filter(x=>x.depth===depth) as any[])part.draw?.(c);},
  facility:painter.facility,
  flora:x=>({...painter.flora!(x),reclaim:undefined}),
  ground:c=>{for(const a of areas)for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++){if(wet(x,y))continue;const col=pat(a.kind,x,y,a.wild);if(col){c.fillStyle=col;c.fillRect(x,y,1,1);}}},
  layerKey:year=>(painter.layerKey?.(year)??'')+'\u0000d1:'+plan.key};
 return {observation,painter:p};
}
