/**
 * Issue #122 D1 実動試作: 川辺の観測地点の街並みを、その世界の進行（地区人口・知識・文化の確定履歴）から描く。
 *
 * 見た目だけの試作（プロトタイプ）。保存・文明RNG・履歴・中核シミュレーションには一切触れず、観測結果と描画器を
 * 描画の直前に差し替えるだけ。同じ世界・年・地点からは常に同じ絵になる（決定的）。
 * 規則・閾値・配置はすべて仮のもので、本番仕様として固定しない（docs/issue122-townscape-d1.md）。
 */
import type {WorldSession} from '../story/world-view.js';
import {observeGeneratedWorldSession,worldRuinContext,drawArchitecture,drawMiniature,drawWeatheredArchitecture,ruinAppearanceOf,settledRuinAppearance,type RectTarget} from '../story/world-view.js';
import {metricsAt,observationAt} from '../story/observations.js';
import type {GeneratedSceneObservation} from '../scene/generated-scene-review.js';
import {drawSceneTree,type GeneratedStructurePainter} from '../scene/draw-generated-review.js';
import {readOwnedRecordPhysics} from '../terrain/owned-record-physics.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Spec=any;
type Draw=(c:CanvasRenderingContext2D)=>void;
export type TownscapeMode='off'|'d1'|'d2'|'d3';
let mode:TownscapeMode='off';
/** The prototype switch (the scene's 「街並み試作」 selector). Off, the scene is drawn exactly as before. */
export function setTownscapeMode(m:TownscapeMode){mode=m;}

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
const layoutCache=new WeakMap<object,Map<string,Layout>>();
/** `origin` (D2): the town grows from this point (the first real settlement); omitted (D1), from the densest dry ground. */
/** Walking distance over dry ground from (sx,sy); water costs `water` per pixel, vertical steps cost 2 (foreshortened). */
function walk(wet:(x:number,y:number)=>boolean,sx:number,sy:number,water:number):Float64Array {
 const dist=new Float64Array(57600).fill(Infinity),cost=(x:number,y:number)=>wet(x,y)?water:1;
 const buckets:number[][]=[];const push=(i:number,d:number)=>{if(d<dist[i]!){dist[i]=d;(buckets[d]??=[]).push(i);}};
 push(sy*320+sx,0);
 for(let d=0;d<buckets.length;d++){const q=buckets[d];if(!q)continue;for(const i of q){if(dist[i]!==d)continue;const x=i%320,y=(i-x)/320;
  for(const [dx,dy,k] of [[1,0,1],[-1,0,1],[0,1,2],[0,-1,2]] as const){const nx=x+dx,ny=y+dy;if(nx<0||nx>=320||ny<96||ny>=180)continue;push(ny*320+nx,d+k*cost(nx,ny));}}}
 return dist;
}
/** `packed` (D3): lots are packed up to each cross lane (the lane becomes an alley between facades) instead of dropping the lot on it. */
function layoutOf(physics:any,origin?:{x:number;y:number}|null,packed=false):Layout {
 const okey=(origin?`${origin.x},${origin.y}`:'')+(packed?':p':'');let byOrigin=layoutCache.get(physics);if(!byOrigin){byOrigin=new Map();layoutCache.set(physics,byOrigin);}
 let L=byOrigin.get(okey);if(L)return L;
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
 // the core: the lot with the most buildable ground around it (the densest dry area), stable for the whole history
 let best=raw[0],bestScore=-1;
 for(const a of raw){let s=0;for(const b of raw){const dx=a.x-b.x,dy=(a.y-b.y)*2;s+=Math.exp(-(dx*dx+dy*dy)/(2*55*55));}
  // the riverside is preferred a little (towns face their river)
  let water=99;for(let dx=-40;dx<=40;dx+=4)for(let dy=-12;dy<=12;dy+=4)if(wet(a.x+dx,a.y+dy)&&a.y+dy>=96)water=Math.min(water,Math.abs(dx)+Math.abs(dy)*2);
  s*=water<99?1.15:1;if(a.row===0)s*=.6;if(a.row>=4)s*=.7;
  if(origin)s=1/(1+Math.abs(a.x-origin.x)+2*Math.abs(a.y-origin.y))+(a.row===0||a.row>=4?-1:0);
  if(s>bestScore){bestScore=s;best=a;}}
 if(!best){L={wet,slots:[],core:{x:160,row:1},lanes:[]};byOrigin.set(okey,L);return L;}
 const dist=walk(wet,best.x,best.y,origin?4:9);
 // walking distance over dry ground; water can be crossed at a cost (a ford or ferry; real bridges are drawn as they are)
 // cross lanes every ~48 px from the core; lots never stand on them
 const lanes:number[]=[];for(let x=best.x-24;x>0;x-=44+Math.floor(hash('lane',x)*12))lanes.push(x);for(let x=best.x+24;x<320;x+=44+Math.floor(hash('lane',x)*12))lanes.push(x);
 const coreRow=Math.min(best.row,ROWS.length-3);
 let kept=raw.filter(s=>!lanes.some(l=>Math.abs(l-s.x)<s.w/2+2));
 if(packed){kept=[];
  for(const [row,y] of ROWS.entries()){let x=2;
   while(x<318){const d=depthOf(y),w=d==='far'?7+Math.floor(hash('w',row,x)*3):d==='middle'?12+Math.floor(hash('w',row,x)*5):14+Math.floor(hash('w',row,x)*6);
    if(x+w>318)break;
    const lane=lanes.find(l=>l+2>x&&l-2<x+w);if(lane!==undefined){x=lane+3;continue;}
    if(dry(x-1,x+w,y-3,y+3)){kept.push({x:x+Math.floor(w/2),y,w,row});x+=w;}else x+=3;}}}
 const ranked=kept.map(s=>({...s,d:(dist[s.y*320+s.x]??Infinity)+hash('j',s.x,s.y)*14})).filter(s=>Number.isFinite(s.d)).sort((a,b)=>a.d-b.d);
 const slots=ranked.map((s,rank)=>({...s,id:s.row*1000+s.x,rank,period:Math.round(160+hash('period',s.x,s.y)*340+s.d*1.2)}));
 L={wet,slots,core:{x:best.x,row:coreRow},lanes};byOrigin.set(okey,L);return L;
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
  house:base,workshop:birth('workshop'),row:birth('rowhouse'),court:birth('courtyard'),hall:birth('hall'),market:birth('market'),granary:birth('granary'),
  thatch:mk({structure:'S01',wall:'wattle',roofMaterial:'thatch',roofFamily:'R02',pitch:'high',foundation:'F1',storeys:1}),
  timber:mk({structure:'S02',wall:'plank',roofMaterial:'shingle',roofFamily:'R01',pitch:'mid',foundation:'F1',storeys:1}),
  brick:mk({structure:'S05',wall:'ashlar',roofMaterial:'tile',palette:'P02',storeys:2,roofFamily:'R01',pitch:'mid'}),
  brick1:mk({structure:'S05',wall:'ashlar',roofMaterial:'tile',palette:'P02',storeys:1,roofFamily:'R01',pitch:'mid'}),
  stone1:mk({structure:'S05',wall:'ashlar',roofMaterial:'slate',palette:'P03',storeys:1,roofFamily:'R03'}),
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
interface Look {readonly spec:Spec;readonly w:number;readonly h:number;readonly brick?:boolean;readonly floors?:number;readonly mini?:boolean;readonly units?:readonly Look[]}
function building(t:RectTarget,L:Look,x:number,y:number){
 // D2: a terrace of narrow houses sharing walls, drawn left to right across the lot
 if(L.units){let x0=x-L.w/2;for(const u of L.units){building(t,u,Math.round(x0+u.w/2),y);x0+=u.w;}return;}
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
type Kind='dirt'|'path'|'brick'|'sett'|'slab'|'garden'|'yard'|'park'|'found'|'curb'|'meadow'|'urban'|'street'|'gutter';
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
  // D3: the ground of the blocks is dark, warm and flat; the streets are light setts edged by gutters
  case 'urban':return (Y%4===0&&(X+(Y>>2))%3!==0)?'#877f72':(h<.1?'#9d9588':'#928a7c');
  case 'street':return (X%3===0&&Y%2===0)?'#bcb5a3':(h<.1?'#e0dbcc':'#d3cdbc');
  case 'gutter':return '#6d685e';
  case 'curb':return '#d3ccb6';
  case 'meadow':return h<.3?'#8fa06c':h<.5?'#9aa874':null;
 }
}

/* ------------------------------------------------------------------ the scene of one year ----------- */
interface Item {readonly x:number;readonly y:number;readonly draw:Draw;readonly key:string;readonly ruined?:boolean}
interface Area {readonly x:number;readonly y:number;readonly w:number;readonly h:number;readonly kind:Kind;readonly wild:number}
export interface TownscapeD1Summary {readonly tier:number;readonly lots:number;readonly ruins:number;readonly k:number;readonly people:number;readonly zones?:{core:number;inner:number;edge:number};readonly slots?:number;readonly reach?:number;readonly lotsWanted?:number;readonly districts?:number}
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

/* ================================================================== D2: 都市形成（街路を骨格にした街） ===== */
/**
 * D2（仮）: 実在の最初の集落を起点に、中心からの歩行距離で「中心部・中心の周辺・周縁・農地・自然」を分ける。
 * 中心部は通りに面して隙間なく並ぶ連棟と商店、周辺は庭のある家と工房、周縁は低い家と畑、外側は手を付けない。
 * 通りは中心ほど広く舗装され、外へ行くほど土の道、踏み跡へと薄れる。広場は建物で囲み、橋と通りを結び、川辺は護岸する。
 */
type Zone='core'|'inner'|'edge';
const originCache=new WeakMap<object,{x:number;y:number}|null>();
/** The first recorded settlement of the site (its houses' centre): stable once the history has it. */
function originOf(world:any,site:number):{x:number;y:number}|null {
 const key=world.state;if(originCache.has(key))return originCache.get(key)!;
 let found:{x:number;y:number}|null=null;const last=world.state?.observation?.lastYear??0;
 for(let y=0;y<=last&&!found;y+=y<200?25:100){
  let o:GeneratedSceneObservation;try{o=observeGeneratedWorldSession(world,y,site);}catch{continue;}
  const pts=[...o.snapshot.objects.filter(x=>x.kind==='house'||x.kind==='hall'||x.kind==='market'||x.kind==='granary'||x.kind==='workshop').map(x=>[x.x,x.y] as const),
   ...o.composition.residentialBlocks.map(b=>[b.footprint.x+b.footprint.width/2,b.footprint.y+b.footprint.depth] as const)];
  if(pts.length)found={x:Math.round(pts.reduce((a,p)=>a+p[0],0)/pts.length),y:Math.round(pts.reduce((a,p)=>a+p[1],0)/pts.length)};
 }
 originCache.set(key,found);return found;
}
const bridgeCache=new WeakMap<object,number|null>();
/** The street row of the site's first bridge (its deck), stable once the history has one. */
function bridgeRowOf(world:any,site:number):number|null {
 const key=world.state;if(bridgeCache.has(key))return bridgeCache.get(key)!;
 let row:number|null=null;const last=world.state?.observation?.lastYear??0;
 for(let y=0;y<=last&&row===null;y+=100){let o:GeneratedSceneObservation;try{o=observeGeneratedWorldSession(world,y,site);}catch{continue;}
  const b=o.ground.bridges[0];if(b){const yb=b.deck.y+2;row=ROWS.reduce((m,r,i)=>Math.abs(r-yb)<Math.abs(ROWS[m]!-yb)?i:m,0);}}
 bridgeCache.set(key,row);return row;
}
function lookD2(S:Styles,s:Slot,zone:Zone,tier:number,k:number,front=false,v3=false):Look {
 const v=hash('v2',s.id),u=hash('u2',s.id);
 if(s.y<106){const spec=tier>=3?(v<.5?S.stone:S.brick):tier===2?(v<.5?S.brick:S.timber):tier===1?(v<.5?S.timber:S.house):(v<.5?S.thatch:S.house);
  return zone==='core'&&tier>=2?{spec,w:s.w,h:9,brick:spec===S.brick}:{spec,w:s.w*.7,h:7,mini:true,brick:spec===S.brick};}
 if(zone==='core'){
  // 連棟: 区画いっぱいに建ち、隣と軒を接する。高さは列ごとにほぼ揃う（増やさない）。
  // 間口の狭い家が壁を接して並ぶ（区画を2〜3戸に割る）。高さは列でほぼ揃え、少しだけ揺らす。
  const parts=Math.max(1,Math.round(s.w/8)),uw=s.w/parts,side=hash('side',Math.floor(s.x/70))<.5,units:Look[]=[];
  for(let i=0;i<parts;i++){const q=hash('unit',s.id,i),dh=q<.25?-1:q>.8?1:0;
   // 大通りより手前の列は低い店並み（奥の高い家並みと通りが見える）
   if(front){units.push(tier===2?{spec:S.brick1,w:uw,h:10+dh,brick:true}:q<.5?{spec:S.stone1,w:uw,h:10+dh}:{spec:tier>=4&&!side?S.flat:S.brick1,w:uw,h:10+dh,brick:tier<4||side});continue;}
   units.push(tier===2?{spec:q<.6?S.brick:S.brickHip,w:uw,h:14+dh,brick:true}
    :tier===3?(q<.4?{spec:S.stone,w:uw,h:16+dh}:{spec:q<.8?S.brick:S.brickHip,w:uw,h:15+dh,brick:true})
    :side?(q<.5?{spec:S.stone,w:uw,h:17+dh}:{spec:S.brickHip,w:uw,h:16+dh,brick:true}):{spec:q<.5?S.terrace:S.eave,w:uw,h:15+dh});}
  void v;void u;return {spec:units[0]!.spec,w:s.w,h:16,units};
 }
 const fill=zone==='inner'?(v3?.85:Math.min(.8,.62+k*.08)):v3?.65:.55,w=s.w*fill;
 if(zone==='inner'){
  if(u<.16&&tier>=1)return {spec:S.workshop,w:Math.max(w,s.w*.75),h:11};
  // D3: the residential districts keep the world's own houses (the town's character); some are rebuilt in brick
  if(v3&&tier>=2)return v<.3?{spec:S.brick,w,h:13,brick:true}:v<.8?{spec:S.house,w,h:10+(tier>=3&&v<.55?1:0)}:{spec:tier>=3?S.court:S.row,w,h:11};
  switch(tier){
   case 0:return {spec:v<.55?S.house:S.thatch,w:Math.max(10,w),h:9};
   case 1:return {spec:v<.4?S.timber:v<.8?S.house:S.court,w,h:10};
   case 2:return {spec:v<.45?S.timber:v<.75?S.house:S.brick,w,h:v>=.75?13:10,brick:v>=.75};
   case 3:return {spec:v<.5?S.brick:v<.8?S.timber:S.eave1,w,h:v<.5?13:10,brick:v<.5};
   default:return {spec:v<.4?S.brick:v<.7?S.eave1:S.flat,w,h:v<.4?13:10,brick:v<.4};
  }
 }
 // 周縁: 低い家。材料は中心より一段古いまま残りやすい。
 const t=Math.max(0,tier-1);
 return {spec:t===0?(v<.5?S.thatch:S.house):t===1?(v<.5?S.timber:S.house):(v<.5?S.timber:S.eave1),w:Math.max(9,w),h:9};
}
function shopfront(t:RectTarget,x:number,y:number,w:number,col:string){
 const x0=Math.round(x-w/2)+1,ww=Math.round(w)-2;if(ww<4)return;
 for(let i=0;i<ww;i++)t.rect(x0+i,y-6,1,2,i%2?col:'#e7dcc2');
 t.rect(x0,y-4,ww,1,'#5f4c3d');t.rect(x0+1,y-3,Math.max(1,ww-2),2,'#3e423d');t.rect(x0+2,y-3,1,1,'#c79a4a');if(ww>6)t.rect(x0+ww-3,y-3,1,1,'#b0553f');
}
/* ---- D3: street furniture and decoration (all small sprites; deterministic from the plan) ---- */
function hangingSign(t:RectTarget,x:number,y:number,col:string){t.rect(x,y,3,1,'#3e3a33');t.rect(x+2,y+1,1,1,'#3e3a33');t.rect(x+1,y+2,3,2,col);t.rect(x+1,y+4,3,1,'#5f4c3d');}
function streetLamp(t:RectTarget,x:number,y:number,iron:boolean){
 if(iron){t.rect(x,y-7,1,7,'#3a3d39');t.rect(x-1,y-1,3,1,'#3a3d39');t.rect(x-1,y-9,3,2,'#f4dc8e');t.rect(x-1,y-10,3,1,'#2f322f');t.rect(x,y-11,1,1,'#2f322f');}
 else{t.rect(x,y-6,1,6,'#6d5642');t.rect(x,y-7,2,1,'#6d5642');t.rect(x+1,y-6,1,2,'#e39a4a');}}
function planter(t:RectTarget,x:number,y:number,flower:string){t.rect(x-1,y-1,4,2,'#8a5d45');t.rect(x-1,y-3,4,2,'#5f8650');t.rect(x,y-4,1,1,flower);t.rect(x+2,y-3,1,1,flower);}
function flag(t:RectTarget,x:number,y:number,col:string,h=12){t.rect(x,y-h,1,h,'#4a4640');t.rect(x+1,y-h,5,3,col);t.rect(x+1,y-h+3,3,1,col);t.rect(x,y-h-1,1,1,'#c9a54a');}
function bunting(t:RectTarget,x0:number,x1:number,y:number,cols:readonly string[]){
 for(let x=x0;x<=x1;x++){const f=(x-x0)/Math.max(1,x1-x0),sag=Math.round(Math.sin(f*Math.PI)*2);t.rect(x,y+sag,1,1,'#5a544b');
  if((x-x0)%3===1){const c=cols[Math.floor((x-x0)/3)%cols.length]!;t.rect(x-1,y+sag+1,3,1,c);t.rect(x,y+sag+2,1,1,c);}}}
function bench(t:RectTarget,x:number,y:number){t.rect(x-3,y-2,7,1,'#7a5a42');t.rect(x-3,y-4,7,1,'#7a5a42');t.rect(x-3,y-3,1,3,'#4a3a2e');t.rect(x+3,y-3,1,3,'#4a3a2e');}
function boat(t:RectTarget,x:number,y:number,awning:string|null){t.rect(x,y-1,9,2,'#6b4d37');t.rect(x+1,y+1,7,1,'#4f3a2b');t.rect(x-1,y-2,1,1,'#6b4d37');t.rect(x+9,y-2,1,1,'#6b4d37');t.rect(x+1,y-1,7,1,'#8a6a4d');
 if(awning){t.rect(x+3,y-4,4,2,awning);t.rect(x+3,y-2,1,1,'#4f3a2b');t.rect(x+6,y-2,1,1,'#4f3a2b');}}
function cargo(t:RectTarget,x:number,y:number,k:number){for(let i=0;i<3;i++){const xx=x+i*3;if((k+i)%2){t.rect(xx,y-3,2,3,'#8b6444');t.rect(xx,y-2,2,1,'#5e4634');}else{t.rect(xx,y-3,3,3,'#a7825a');t.rect(xx,y-3,3,1,'#c29a6c');}}}
function monument(t:RectTarget,x:number,y:number,col:string){t.rect(x-4,y-2,9,2,'#a49e8e');t.rect(x-3,y-4,7,2,'#b8b2a2');t.rect(x-1,y-14,3,10,'#c9c3b2');t.rect(x,y-16,1,2,'#c9c3b2');t.rect(x-1,y-12,1,8,'#a49e8e');t.rect(x-1,y-11,3,1,col);}
const ZRANK:Record<string,number>={none:0,path:1,dirt:2,brick:3,sett:4,street:5,curb:6,gutter:6};
/* ================================================================== D3: 市街地の拡張と連続性 ===== */
/**
 * D3（仮）: 中心が成熟すると（石の町・成熟した都市になって200年）、離れた場所に新しい街区の核（市場の広場）ができ、
 * 街はそこからも広がる。候補は建てられる区画が多く、中心から離れた場所（川の向こう側を少し優先）。
 * 区画は横道の手前まで詰め（横道は建物の間の路地になる）、中心部の建物の間は中庭として舗装する。
 */
interface Centre {readonly x:number;readonly row:number;readonly dist:Float64Array}
const centreCache=new WeakMap<object,Centre[]>();
function centresOf(L:Layout):Centre[] {
 let C=centreCache.get(L);if(C)return C;C=[];
 const pts:{x:number;y:number}[]=[{x:L.core.x,y:ROWS[L.core.row]!}],far=(x:number,y:number)=>pts.every(p=>Math.hypot(x-p.x,(y-p.y)*2)>=95);
 const crosses=(x:number,y:number)=>{let n=0;for(let i=1;i<40;i++){const t=i/40;if(L.wet(Math.round(L.core.x+(x-L.core.x)*t),Math.round(ROWS[L.core.row]!+(y-ROWS[L.core.row]!)*t)))n++;}return n>1;};
 for(let k=0;k<2;k++){let best:Slot|null=null,bs=0;
  for(const a of L.slots){if(a.row<1||a.row>3||!far(a.x,a.y))continue;
   const y0=ROWS[a.row]!+1,y1=ROWS[a.row+1]!;let wet=0;for(let y=y0;y<=y1;y+=2)for(let x=a.x-16;x<=a.x+16;x+=2)if(L.wet(x,y))wet++;if(wet>3)continue;
   let sc=0;for(const b of L.slots){const dx=a.x-b.x,dy=(a.y-b.y)*2;sc+=Math.exp(-(dx*dx+dy*dy)/(2*42*42));}
   sc*=crosses(a.x,a.y)?1.4:1;sc*=1+hash('centre',a.id)*.05;
   if(sc>bs){bs=sc;best=a;}}
  if(!best)break;pts.push({x:best.x,y:best.y});C.push({x:best.x,row:best.row,dist:walk(L.wet,best.x,best.y,4)});}
 centreCache.set(L,C);return C;
}
function planD2(world:any,o:GeneratedSceneObservation):Plan|null {
 const arch=world.architecture,ledger=world.state?.observation;if(!arch||!ledger)return null;
 const year=o.snapshot.year,site=o.ground.site,siteIndex=o.composition.siteIndex,s=seriesOf(ledger,siteIndex,year),now=Math.floor(year/STEP);
 const v3=mode==='d3',physics=o.ground.terrain.sites[site]!.physics,origin=originOf(world,siteIndex),L=layoutOf(physics,origin,v3),S=stylesOf(arch.architecture.births);
 const ruins=worldRuinContext(arch),n=L.slots.length,br=bridgeRowOf(world,siteIndex);
 // 街路が骨格: 中心の通りと橋の通りに沿って先に建つ（距離を通り沿いで短く数える）
 const along=(row:number)=>row===L.core.row?.5:row===br?.65:Math.abs(row-L.core.row)===1?.85:1.15;
 const tierAt=(i:number)=>tierOf(s.k[i]!,s.people[i]!);
 const tiers=Array.from({length:now+1},(_,i)=>tierAt(i)),peakTier=tiers.map((t,i)=>Math.max(t,i?0:0));for(let i=1;i<=now;i++)peakTier[i]=Math.max(peakTier[i-1]!,tiers[i]!);
 const tier=peakTier[now]!;
 // D3: new district centres, each active 200 years after the town first reached the stone town / the mature city
 const centres=v3?centresOf(L):[],firstAt=(t:number)=>{const i=peakTier.findIndex(p=>p>=t);return i<0?Infinity:i;};
 const opens=[firstAt(3)+8,firstAt(4)+8],stage=(i:number)=>centres.filter((_,c)=>i>=opens[c]!).length;
 const jit=(sl:Slot)=>hash('j',sl.x,sl.y)*14,dc=(c:Centre,sl:Slot)=>c.dist[sl.y*320+sl.x]!+jit(sl);
 const eff=(sl:Slot,st:number)=>{let e=sl.d*along(sl.row);for(let c=0;c<st;c++){const C=centres[c]!,a=sl.row===C.row?.6:Math.abs(sl.row-C.row)===1?.85:1.1;e=Math.min(e,dc(C,sl)*a+20);}return e;};
 const ranks=Array.from({length:centres.length+1},(_,st)=>new Map([...L.slots].sort((a,b)=>eff(a,st)-eff(b,st)).map((sl,i)=>[sl.id,i])));
 // a new centre adds lots; it never takes the old ones (the best rank over the active stages)
 const rankAt=(sl:Slot,i:number)=>{let r=Infinity;for(let st=stage(i);st>=0;st--)r=Math.min(r,ranks[st]!.get(sl.id)!);return r;};
 // the town's reach per step: lots needed at the zone densities, never more than ~60% of the buildable lots (nature stays)
 const caps=v3?[.45,.55,.75,.95,1]:[.45,.52,.62,.72,.8];
 const reach=(i:number)=>Math.min(Math.round(s.lots[i]!/(v3&&peakTier[i]!>=3?.6:.8)),Math.floor(n*caps[peakTier[i]!]!)),fieldsReach=(i:number)=>v3?Math.min(Math.round(reach(i)*1.25)+6,n):Math.min(Math.round(reach(i)*1.5)+4,Math.floor(n*.9));
 const coreShare=v3?[0,0,.25,.4,.5]:[0,0,.3,.44,.58];
 const zoneAt=(sl:Slot,i:number):Zone=>{const r=reach(i),f=r?rankAt(sl,i)/r:1;
  if(v3&&f<1)for(let c=0;c<stage(i);c++)if(dc(centres[c]!,sl)<34)return 'core';
  return f<coreShare[peakTier[i]!]!?'core':f<(v3?(peakTier[i]!>=3?.9:.8):.76)?'inner':'edge';};
 const density:Record<Zone,number>=v3?{core:1,inner:1,edge:tier>=3?.9:.7}:{core:1,inner:.9,edge:.55};
 const occupiedAt=(sl:Slot,i:number)=>rankAt(sl,i)<reach(i)&&hash('dens',sl.id)<density[zoneAt(sl,i)];
 const items:Item[]=[],areas:Area[]=[];
 const area=(x:number,y:number,w:number,h:number,kind:Kind,wild=0)=>{if(w>0&&h>0)areas.push({x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),kind,wild});};
 const cr=L.core.row,pcx=L.core.x,PW=26,plazaOn=tier>=1&&s.people[now]!>=3000;
 const overlaps=(sl:Slot,a:number,b:number)=>sl.x+sl.w/2>a&&sl.x-sl.w/2<b;
 const squares=centres.slice(0,stage(now)).filter(c=>c.row+1<ROWS.length);
 const inPlaza=(sl:Slot)=>plazaOn&&(sl.row===cr&&overlaps(sl,pcx-13,pcx+13)||sl.row===cr+1&&overlaps(sl,pcx-13,pcx+13)||sl.row===cr+2&&overlaps(sl,pcx-PW,pcx+PW))
  ||squares.some(c=>sl.row===c.row&&overlaps(sl,c.x-11,c.x+11)||sl.row===c.row+1&&overlaps(sl,c.x-17,c.x+17));
 // D3: the low shop rows in front of the boulevard only where they would hide it
 const bx=v3?L.slots.filter(sl=>sl.row===cr+1&&zoneAt(sl,now)==='core').flatMap(sl=>[sl.x-sl.w/2,sl.x+sl.w/2]):[],bLo=Math.min(...bx,pcx-PW)-14,bHi=Math.max(...bx,pcx+PW)+14;
 // street segments per row: [x0,x1,kind]
 const segs=new Map<number,[number,number,Kind][]>(),seg=(row:number,x0:number,x1:number,kind:Kind)=>{(segs.get(row)??segs.set(row,[]).get(row)!).push([x0,x1,kind]);};
 const zoneLots=new Map<number,{x:number;w:number;zone:Zone}[]>(),zc={core:0,inner:0,edge:0};
 const ground1:Area[]=[],ground2:Area[]=[];// fields/gardens first, yards after
 let ruinCount=0,lots=0;const fieldsTo=fieldsReach(now),boulevard=tier>=2,boulevardSpan:number[]=[];
 const streetKind=(zone:Zone,row:number):Kind=>{
  if(v3&&tier>=3&&zone!=='edge'||v3&&tier>=4)return 'street';
  if(v3&&tier===2&&zone==='core'&&row===cr)return 'street';
  if(zone==='core')return row===cr?(tier>=3?'sett':'brick'):(tier>=3?'brick':'dirt');
  if(zone==='inner')return tier===0?'path':row===cr||tier>=2?'dirt':'path';
  return tier>=1?'path':'none' as Kind;};
 for(const sl of L.slots){
  if(inPlaza(sl))continue;
  // 大通り: 町になると、中心の通りの手前の列（中心部）は建てずに広い舗装の通りにする（奥の家並みが見える）
  if(boulevard&&sl.row===cr+1&&zoneAt(sl,now)==='core'){boulevardSpan.push(sl.x-sl.w/2,sl.x+sl.w/2);continue;}
  let start=-1,last=-1;
  for(let i=now;i>=0;i--){if(occupiedAt(sl,i)){if(last<0)last=i;start=i;}else if(last>=0)break;}
  const occupied=last===now,x0=sl.x-sl.w/2;
  if(!occupied&&(last<0||year-last*STEP>900)){
   // 畑: 町の外側の区画（遠い列は除く）。中にある空き区画は家庭菜園。
   if(rankAt(sl,now)<fieldsTo&&sl.y>=116&&s.lots[now]!>0){(ground1).push({x:Math.round(x0),y:sl.y-9,w:sl.w,h:10,kind:'garden',wild:0});if(rankAt(sl,now)<reach(now))seg(sl.row,x0,x0+sl.w,'path');}
   continue;
  }
  const rb=Math.max(start,Math.min(last,start+Math.floor((Math.max(0,(occupied?now:last)-start)*STEP)/sl.period)*Math.round(sl.period/STEP)));
  const zone=zoneAt(sl,rb),bt=tiers[rb]!,front=boulevard&&sl.row>=cr+2&&(!v3||sl.x>bLo&&sl.x<bHi),look=lookD2(S,sl,zone,bt,s.k[rb]!,front,v3),hw=Math.round(look.w/2);
  if(occupied){
   lots++;zc[zone]++;(zoneLots.get(sl.row)??zoneLots.set(sl.row,[]).get(sl.row)!).push({x:sl.x,w:sl.w,zone});
   const zNow=zoneAt(sl,now);seg(sl.row,x0,x0+sl.w,streetKind(zNow,sl.row));
   if(zone==='core')ground2.push({x:Math.round(x0),y:sl.y-4,w:sl.w,h:4,kind:bt>=3?(v3?'urban':'sett'):'brick',wild:0});
   else if(zone==='inner'&&!v3){ground1.push({x:Math.round(x0),y:sl.y-7,w:sl.w,h:7,kind:'garden',wild:0});ground2.push({x:sl.x-hw,y:sl.y-4,w:hw*2,h:4,kind:'yard',wild:0});}
   else if(zone==='inner'){ground2.push({x:sl.x-hw,y:sl.y-4,w:hw*2,h:4,kind:'yard',wild:0});}
   else {ground1.push({x:Math.round(x0)-2,y:sl.y-9,w:sl.w+4,h:10,kind:'garden',wild:0});ground2.push({x:sl.x-hw,y:sl.y-4,w:hw*2,h:4,kind:'yard',wild:0});}
   // D3: no grass between the houses of the centre: the back of the block is a paved court
   if(v3&&(zone==='core'||zone==='inner')){const yb=sl.row?ROWS[sl.row-1]!+5:98;ground1.push({x:Math.round(x0)-1,y:yb,w:sl.w+2,h:sl.y-4-yb,kind:zone==='core'?(bt>=3?'urban':'yard'):'yard',wild:0});}
   // D3: the far town reaches the horizon (small roofs behind the far row)
   if(v3&&sl.row===0&&zone!=='edge'&&bt>=2){const fx=Math.round(sl.x+(hash('fab',sl.id)-.5)*4);if(!L.wet(fx,99))items.push({x:fx,y:99,key:`fab:${sl.id}:${bt}`,draw:c=>building(target(c),{spec:look.spec,w:6,h:6,mini:true,brick:look.brick},fx,99)});}
   if(tier<=1)ground2.push({x:sl.x-1,y:sl.y,w:3,h:3,kind:'path',wild:0});
   const shop=zone==='core'&&bt>=2&&(sl.row===cr||sl.row===cr+1)&&hash('shop',sl.id)<.75,awn=['#b0553f','#5f7f6a','#c79a4a','#7d6aa0'][Math.floor(hash('awn',sl.id)*4)]!;
   items.push({x:sl.x,y:sl.y,key:`${sl.id}:${zone}:${bt}${shop?'s':''}`,draw:c=>{const t=target(c);building(t,look,sl.x,sl.y);if(shop){shopfront(t,sl.x,sl.y,look.w,awn);if(v3&&bt>=3)hangingSign(t,Math.round(sl.x-look.w/2)+2,sl.y-9,awn);}}});
  }else{
   const a=year-last*STEP-STEP+1;ruinCount++;seg(sl.row,x0,x0+sl.w,'path');
   ground2.push({x:sl.x-hw,y:sl.y-4,w:hw*2,h:4,kind:'yard',wild:Math.min(.8,a/500)});
   const ap=a<300?ruinAppearanceOf(look.spec,{abandonedYears:a,ruinedYears:a>30?a-30:null},ruins.climate):settledRuinAppearance(look.spec,ruins.climate);
   items.push({x:sl.x,y:sl.y,ruined:a>30,key:`${sl.id}:r${bt}:${Math.floor(a/20)}`,draw:c=>drawWeatheredArchitecture(target(c),`d2:${sl.id}`,t=>building(t,look,sl.x,sl.y),ap,ruins.look)});
  }
 }
 areas.push(...ground1,...ground2);
 // D3: the urban ground. Once a town (core) / a stone town (with the houses around it) / a city (everywhere built),
 // the whole block is paved from the street behind to the street in front, gaps between houses included.
 const decline0=s.lots[now]!<Math.max(...s.lots.slice(0,now+1))*.75;
 // the mature city: nothing of the open ground is left (squares' greens and avenue trees are drawn over it)
 if(v3&&tier>=4)areas.unshift({x:0,y:97,w:320,h:83,kind:'urban',wild:decline0?.3:0});
 if(v3&&tier>=2){const zs:Zone[]=tier>=4?['core','inner','edge']:tier>=3?['core','inner']:['core'];
  for(const [row,list] of zoneLots){const xs=list.filter(l=>zs.includes(l.zone)).map(l=>[l.x-l.w/2,l.x+l.w/2] as [number,number]).sort((a,b)=>a[0]-b[0]);
   const runs:[number,number][]=[];for(const [a,b] of xs){const m=runs.at(-1);if(m&&a-m[1]<=26)m[1]=Math.max(m[1],b);else runs.push([a,b]);}
   // the front of the nearest row reaches the bottom of the view; runs near the side of the view reach it
   const y0=row?ROWS[row-1]!+1:97,y1=row===ROWS.length-1?180:ROWS[row]!+1;
   for(let [a,b] of runs){if(a<14)a=0;if(b>306)b=320;area(a-2,y0,b-a+4,y1-y0,tier>=3?'urban':'brick',decline0?.3:0);}}}
 // streets: per row, adjacent segments join (gaps of a few pixels become the lower kind); paved centre, dirt, then footpaths
 const decline=s.lots[now]!<Math.max(...s.lots.slice(0,now+1))*.75,wildSt=decline?.45:0;
 const streetAreas:Area[]=[];
 for(const [row,list] of segs){
  list.sort((a,b)=>a[0]-b[0]);const merged:[number,number,Kind][]=[];
  for(const [a,b,k] of list){const m=merged.at(-1);
   if(m&&a-m[1]<=10){if(m[2]===k)m[1]=Math.max(m[1],b);else{if(a>m[1])merged.push([m[1],a,ZRANK[m[2]]!<ZRANK[k]!?m[2]:k]);merged.push([a,b,k]);}}else merged.push([a,b,k]);}
  const y=ROWS[row]!+1;
  for(const [a,b,k] of merged){if(k==='none' as Kind)continue;
   const th=k==='street'?(row===cr?5:3):k==='sett'?4:k==='brick'?3:k==='dirt'?2:1;
   streetAreas.push({x:Math.round(a)-1,y,w:Math.round(b-a)+2,h:th,kind:k,wild:k==='path'?0:wildSt});
   if(k==='street')streetAreas.push({x:Math.round(a)-1,y:y+th,w:Math.round(b-a)+2,h:1,kind:'gutter',wild:0});
   if(k==='sett'&&row===cr)streetAreas.push({x:Math.round(a)-1,y:y+th,w:Math.round(b-a)+2,h:1,kind:'curb',wild:0});}
 }
 // the order of painting: lower kinds first, so a paved street wins where they meet
 streetAreas.sort((p,q)=>ZRANK[p.kind]!-ZRANK[q.kind]!);areas.push(...streetAreas);
 if(boulevard&&boulevardSpan.length){
  const a=Math.min(...boulevardSpan,plazaOn?pcx-PW:999),b=Math.max(...boulevardSpan,plazaOn?pcx+PW:-999),y0=ROWS[cr]!+1,y1=ROWS[cr+1]!+2;
  area(a,y0,b-a,y1-y0,tier>=3?(v3?'street':'sett'):'brick',wildSt);area(a,y0,b-a,1,'curb');area(a,y1-1,b-a,1,'curb');if(v3&&tier>=3)area(a,y1,b-a,1,'gutter');
  if(tier>=3)for(let x=Math.round(a)+6;x<b-4;x+=17)if(!(plazaOn&&Math.abs(x-pcx)<PW+2)&&!L.wet(x,y1-2))items.push({x,y:y1-2,key:'avenue-tree',draw:c=>drawSceneTree(c,x,y1-2,.42)});
 }
 // cross streets: gaps between blocks where both rows are built up near them (the centre first)
 const builtNear=(row:number,x:number,zones:Zone[])=>(zoneLots.get(row)??[]).filter(l=>Math.abs(l.x-x)<22&&zones.includes(l.zone)).length>=1;
 if(tier>=1)for(const lx of L.lanes)for(let row=0;row+1<ROWS.length;row++){
  const core=builtNear(row,lx,['core'])&&builtNear(row+1,lx,['core']),inner=builtNear(row,lx,['core','inner'])&&builtNear(row+1,lx,['core','inner']);
  if(core&&tier>=2)area(lx-1,ROWS[row]!+1,3,ROWS[row+1]!-ROWS[row]!+1,tier>=3?(v3?'street':'sett'):'brick',wildSt);
  else if(inner&&tier>=2)area(lx-1,ROWS[row]!+1,v3&&tier>=3?3:2,ROWS[row+1]!-ROWS[row]!+1,v3&&tier>=3?'street':'dirt',wildSt);
 }
 // the bridge joins the streets: from each end of a usable deck to the nearest street row
 const xs=[...zoneLots.values()].flat().filter(l=>l.zone!=='edge').map(l=>l.x),lo=xs.length?Math.min(...xs)-14:999,hi=xs.length?Math.max(...xs)+14:-999;
 if(tier>=1)for(const b of o.ground.bridges){const obj=o.snapshot.objects.find(x=>x.id===b.bridgeId);if(obj?.condition!=='intact')continue;const d=b.deck,yb=d.y+1;
  const kind:Kind=tier>=3?(v3?'street':'sett'):tier>=2?'brick':'dirt',th=tier>=2?3:2;
  for(const [end,dir] of [[d.x-1,-1],[d.x+d.width,1]] as const){let x=end,steps=0;while(steps<14&&L.wet(x,yb+1)){x+=dir;steps++;}
   if(L.wet(x,yb+1))continue;const x1=x+dir*4;area(Math.min(end,x1),yb,Math.abs(x1-end)+1,th,kind);
   const rowY=ROWS.reduce((m,r)=>Math.abs(r+1-yb)<Math.abs(m-yb)?r+1:m,ROWS[0]+1);area(x1-1,Math.min(yb,rowY),th,Math.abs(rowY-yb)+th,kind);}}
 // the square: paved, closed by the hall behind and the corner houses at its sides; stalls or a small green before it
 if(plazaOn){const y0=ROWS[cr]!,y1=ROWS[cr+1]!,y2=ROWS[cr+2]!,x0=pcx-PW,cx=pcx;
  area(x0,y0+1,PW*2,y1-y0+2,tier>=3?'slab':tier>=2?'brick':'dirt',decline?.35:0);
  if(tier>=3)area(x0+2,y0+2,PW*2-4,1,'curb');
  area(x0+4,y1+4,PW*2-8,y2-y1-4,tier>=3?'park':'dirt',decline?.5:0);
  const hall=tier>=3?{spec:S.stoneHall,w:28,h:18}:{spec:S.hall,w:26,h:14};
  items.push({x:cx,y:y0,key:`hall${tier>=3}`,draw:c=>building(target(c),hall,cx,y0)});
  const sy=Math.round((y0+y1)/2)+5,stalls:[number,string][]=tier>=2?[[cx-15,'#b0553f'],[cx-7,'#5f7f6a'],[cx+14,'#c79a4a']]:[[cx-11,'#9c7a4f'],[cx+11,'#8f7a55']];
  for(const [x,col] of stalls)items.push({x,y:sy,key:'stall',draw:c=>{const t=target(c);t.rect(x-3,sy-5,7,2,col);t.rect(x-3,sy-3,1,3,'#5f4c3d');t.rect(x+3,sy-3,1,3,'#5f4c3d');t.rect(x-2,sy-2,5,1,'#a58f62');}});
  if(tier>=3){const fy=sy;items.push({x:cx+3,y:fy,key:'fountain',draw:c=>{const t=target(c),x=cx+3,y=fy;t.rect(x-5,y-2,11,2,'#a19b8a');t.rect(x-4,y-3,9,1,'#6fa4b0');t.rect(x,y-6,1,3,'#9a9483');t.rect(x,y-8,1,2,'#cfe2e4');t.rect(x-1,y-7,1,1,'#cfe2e4');t.rect(x+1,y-7,1,1,'#cfe2e4');}});}
  if(tier>=4){const tx=cx+PW-5;items.push({x:tx,y:y2-1,key:'tower',draw:c=>pagoda(target(c),S.eave,tx,y2-1,4)});}
 }
 // D3: the market squares of the new districts (the world's own market building, stalls, later a well)
 for(const c of squares){const y0=ROWS[c.row]!,y1=ROWS[c.row+1]!,cx=c.x;
  area(cx-17,y0+1,34,y1-y0+1,tier>=3?'slab':'brick',decline?.35:0);area(cx-17,y0+1,34,1,'curb');
  const mk={spec:S.market,w:22,h:13};items.push({x:cx,y:y0,key:'market:'+cx,draw:c2=>building(target(c2),mk,cx,y0)});
  const sy=Math.round((y0+y1)/2)+4;for(const [x,col] of [[cx-12,'#c79a4a'],[cx+11,'#b0553f']] as [number,string][])items.push({x,y:sy,key:'stall',draw:c2=>{const t=target(c2);t.rect(x-3,sy-5,7,2,col);t.rect(x-3,sy-3,1,3,'#5f4c3d');t.rect(x+3,sy-3,1,3,'#5f4c3d');t.rect(x-2,sy-2,5,1,'#a58f62');}});
  items.push({x:cx,y:sy+1,key:'well',draw:c2=>{const t=target(c2),y=sy+1;t.rect(cx-3,y-3,7,3,'#9a9483');t.rect(cx-2,y-3,5,1,'#5f7d86');t.rect(cx-3,y-7,1,4,'#6d5a48');t.rect(cx+3,y-7,1,4,'#6d5a48');t.rect(cx-3,y-8,7,1,'#7d5f45');}});}
 // the riverside of the town: a quay walk and, in the stone town, cut-stone embankments (only along the built-up stretch)
 if(tier>=2&&xs.length)for(let y=100;y<180;y++){let run=-1;
  for(let x=Math.max(0,lo);x<=Math.min(320,hi);x++){
   const edge=x<Math.min(320,hi)&&!L.wet(x,y)&&(L.wet(x-1,y)||L.wet(x+1,y)||L.wet(x,y+1)||L.wet(x-2,y)||L.wet(x+2,y)||v3&&tier>=3&&(L.wet(x-4,y)||L.wet(x+4,y)||L.wet(x,y+2)));
   if(edge&&run<0)run=x;if(!edge&&run>=0){area(run,y,x-run,1,tier>=3?'found':'dirt',decline?.3:0);run=-1;}}}
 if(tier>=3)for(const b of o.ground.bridges){const obj=o.snapshot.objects.find(x=>x.id===b.bridgeId);if(obj?.condition!=='intact')continue;const d=b.deck,x0=d.x,x1=d.x+d.width,y=d.y;
  items.push({x:Math.round((x0+x1)/2),y:y+d.depth,key:'stonebridge',draw:c=>{const t=target(c),k=3,span=(x1-x0)/k;for(let i=0;i<k;i++){const ax=Math.round(x0+i*span),sw=Math.round(span);t.rect(ax,y,sw,3,'#a8a190');t.rect(ax,y+3,sw,1,'#8d8778');t.rect(ax+1,y+1,sw-2,1,'#bab3a1');t.rect(ax+Math.round(span*.2),y+3,Math.round(span*.6),2,'#4d5b5e');}t.rect(x0,y-1,x1-x0,1,'#8f897a');}});}
 // D3: the city dressed (lamps, planters, bunting, flags, benches, a monument, boats, cargo); a declining town loses its festivity
 if(v3&&tier>=2){
  const civic=['#b0553f','#3f6fa8','#5f7f6a','#c79a4a','#7d4f8f','#2f7f86'][Math.floor(hash('civic',JSON.stringify(arch.architecture.births[0]?.features??{}))*6)]!;
  const flowers=['#d0504a','#e8c24a','#e7e2d6','#c6609a'],festive=!decline&&tier>=3;
  const deco=(x:number,y:number,key:string,f:(t:RectTarget)=>void)=>{if(!L.wet(x,y-1))items.push({x,y,key,draw:c=>f(target(c))});};
  for(const a of streetAreas){if(a.kind!=='street')continue;const yb=a.y+a.h,row=ROWS.findIndex(r=>r+1===a.y);
   // lamps along the front edge of every paved street; planters between them in the stone town
   for(let x=a.x+4+Math.floor(hash('lamp',a.y,a.x)*8);x<a.x+a.w-3;x+=18){deco(x,yb,'lamp',t=>streetLamp(t,x,yb,tier>=3));
    if(tier>=3&&!decline&&hash('pl',x,a.y)<.55){const px=x+9;if(px<a.x+a.w-3)deco(px,a.y+2,'planter',t=>planter(t,px,a.y+2,flowers[Math.floor(hash('fl',px,a.y)*4)]!));}}
   // bunting over the main street
   if(festive&&row===cr)for(let x=a.x+6;x+16<a.x+a.w;x+=22)if(!(plazaOn&&Math.abs(x+8-pcx)<PW))deco(x,a.y+1,'bunting',t=>bunting(t,x,x+16,a.y-16,[civic,'#e8c24a','#e7e2d6']));}
  if(plazaOn&&tier>=3){const y0=ROWS[cr]!,y1=ROWS[cr+1]!,y2=ROWS[cr+2]!,cx=pcx;
   if(festive)for(const fx of [cx-17,cx+17])deco(fx,y0+1,'flag',t=>flag(t,fx,y0+1,civic,15));
   for(const bx of [cx-14,cx+12])deco(bx,y2-2,'bench',t=>bench(t,bx,y2-2));
   if(tier>=4)deco(cx-8,y1+2,'monument',t=>monument(t,cx-8,y1+2,civic));
   // flower beds in the green before the hall
   if(!decline)for(let i=0;i<10;i++){const fx=cx-PW+6+Math.floor(hash('bed',i)*(PW*2-12)),fy=y1+5+Math.floor(hash('bed2',i)*Math.max(1,y2-y1-7)),col=flowers[i%4]!;items.push({x:fx,y:fy,key:'bed',draw:c=>{const t=target(c);t.rect(fx,fy,1,1,col);t.rect(fx+1,fy+1,1,1,'#4f7a45');}});}}
  for(const c of squares){const y0=ROWS[c.row]!,y1=ROWS[c.row+1]!;
   if(festive)deco(c.x+14,y0+1,'flag',t=>flag(t,c.x+14,y0+1,civic,12));
   deco(c.x-16,y1,'cargo',t=>cargo(t,c.x-16,y1,1));deco(c.x+9,y1,'cargo',t=>cargo(t,c.x+9,y1,0));}
  // boats moored along the built riverside, and lamps at the ends of the stone bridge
  if(tier>=3&&xs.length){let n=0;
   for(let y=120;y<176&&n<5;y+=7){for(let x=Math.max(2,lo);x<Math.min(310,hi);x++){
    if(!L.wet(x-1,y)&&L.wet(x,y)&&L.wet(x+12,y)&&L.wet(x+12,y+2)&&hash('boat',x,y)<.45){const bx=x+1,by=y,aw=hash('aw',x,y)<.5?civic:null;items.push({x:bx,y:by,key:'boat',draw:c=>boat(target(c),bx,by,aw)});n++;y+=9;break;}}}
   for(const b of o.ground.bridges){const obj=o.snapshot.objects.find(x=>x.id===b.bridgeId);if(obj?.condition!=='intact')continue;const d=b.deck;
    for(const lx of [d.x+1,d.x+d.width-2])items.push({x:lx,y:d.y,key:'bridgelamp',draw:c=>streetLamp(target(c),lx,d.y,true)});}}
 }
 items.sort((a,b)=>a.y-b.y||a.x-b.x);
 const summary={tier,lots,ruins:ruinCount,k:Math.round(s.k[now]!*100)/100,people:s.people[now]!,zones:zc,slots:n,reach:reach(now),lotsWanted:s.lots[now]!,districts:1+squares.length};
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
 if(mode==='off'||!painter||o.ground.site!=='river-bank')return {observation:o,painter};
 const plan=mode==='d1'?planOf(world,o):planD2(world,o);if(!plan)return {observation:o,painter};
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
 const areas=plan.areas,wet=layoutOf(o.ground.terrain.sites[o.ground.site].physics).wet,tag=mode;
 const p:GeneratedStructurePainter={...painter,
  residentialRoofs:(c,scene,depth)=>{for(const part of scene.residentialBlocks.flatMap(b=>b.roofParts).filter(x=>x.depth===depth) as any[])part.draw?.(c);},
  facility:painter.facility,
  flora:x=>({...painter.flora!(x),reclaim:undefined}),
  ground:c=>{for(const a of areas)for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++){if(wet(x,y))continue;const col=pat(a.kind,x,y,a.wild);if(col){c.fillStyle=col;c.fillRect(x,y,1,1);}}},
  layerKey:year=>(painter.layerKey?.(year)??'')+'\u0000'+tag+':'+plan.key};
 return {observation,painter:p};
}
