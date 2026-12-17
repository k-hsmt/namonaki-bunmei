/**
 * H4-D7-A: 公共の空地を、実在する建築とは独立した確定土地利用として扱う。
 * 本工程では自然進行から生成しない。既存の道路・前庭の推測から記録を作らない。
 */
import type {HousingPlot} from './housing-history.js';

export type PublicSpaceKind='assembly-ground'|'market-yard';
export type PublicSpaceCondition='used'|'overgrown';
export type PublicSpaceTransition='established'|'overgrown'|'reused';

export interface PublicSpace {
 readonly id:string;
 readonly siteId:'river-bank'|'hill-side'|'coast-inlet';
 readonly kind:PublicSpaceKind;
 readonly footprint:HousingPlot;
 readonly establishedYear:number;
 readonly anchorBuildingId:string;
 readonly foundationRecordId:string;
 readonly condition:PublicSpaceCondition;
}
export interface PublicSpaceEvent {
 readonly year:number;
 readonly seq:number;
 readonly kind:PublicSpaceTransition;
 readonly spaceId:string;
 readonly after:PublicSpace;
 readonly causeRecordId:string;
}
export interface PublicSpaceHistory {
 readonly schemaVersion:1;
 /** この年より前の未記録は「空地が存在しない」を意味しない。 */
 readonly introducedYear:number;
 readonly legacyUntracked:boolean;
 readonly events:readonly PublicSpaceEvent[];
}
export interface PublicSpaceView {
 readonly status:'unknown'|'partial'|'known';
 readonly spaces:readonly PublicSpace[];
}

const err=(reason:string):never=>{throw Error('公共空地履歴: '+reason);};
const object=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nat=(x:unknown)=>Number.isSafeInteger(x)&&Number(x)>=0;
const overlaps=(a:HousingPlot,b:HousingPlot)=>
 a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.depth&&b.y<a.y+a.depth;
const validBox=(x:unknown):x is HousingPlot=>{
 if(!object(x))return false;
 return Object.keys(x).every(k=>['x','y','width','depth'].includes(k))&&
  [x.x,x.y,x.width,x.depth].every(nat)&&
  Number(x.width)>=12&&Number(x.depth)>=6&&
  Number(x.width)<=64&&Number(x.depth)<=32&&
  Number(x.x)+Number(x.width)<=320&&Number(x.y)+Number(x.depth)<=180;
};
export function validatePublicSpace(x:unknown,mode:'generated-review-only'):x is PublicSpace{
 if(!object(x)||!validBox(x.footprint))return false;
 const value=x;
 return Object.keys(value).every(k=>['id','siteId','kind','footprint','establishedYear',
  'anchorBuildingId','foundationRecordId','condition'].includes(k))&&
  typeof value.id==='string'&&value.id.startsWith('public-'+String(value.siteId)+'-')&&
  mode==='generated-review-only'&&['river-bank','hill-side','coast-inlet'].includes(String(value.siteId))&&
  (value.kind==='assembly-ground'||value.kind==='market-yard')&&
  nat(value.establishedYear)&&
  typeof value.anchorBuildingId==='string'&&value.anchorBuildingId.length>0&&
  typeof value.foundationRecordId==='string'&&value.foundationRecordId.length>0&&
  (value.condition==='used'||value.condition==='overgrown');
}
const immutable=(a:PublicSpace,b:PublicSpace)=>
 a.id===b.id&&a.siteId===b.siteId&&a.kind===b.kind&&
 a.establishedYear===b.establishedYear&&a.anchorBuildingId===b.anchorBuildingId&&
 a.foundationRecordId===b.foundationRecordId&&
 JSON.stringify(a.footprint)===JSON.stringify(b.footprint);

/** 当年の正本だけを読む。必ずイベント順・形状・状態遷移を検証する。 */
export function publicSpacesAt(history:PublicSpaceHistory|undefined,year:number,mode:'generated-review-only'):PublicSpaceView{
 if(mode!=='generated-review-only')err('不明な地形モード');
 if(!nat(year))err('観測年が不正');
 if(!history)return {status:'unknown',spaces:[]};
 if(history.schemaVersion!==1||!nat(history.introducedYear)||
  typeof history.legacyUntracked!=='boolean'||!Array.isArray(history.events))err('履歴ヘッダーが不正');
 if(year<history.introducedYear)
  return {status:history.legacyUntracked?'unknown':'known',spaces:[]};
 const spaces=new Map<string,PublicSpace>();
 let lastYear=-1,lastSeq=-1;
 for(const e of history.events){
  if(!e||!nat(e.year)||!nat(e.seq)||e.year<history.introducedYear||
   e.year<lastYear||(e.year===lastYear&&e.seq<=lastSeq))err('イベントの順序が不正');
  lastYear=e.year;lastSeq=e.seq;
  if(e.year>year)break;
  if(!['established','overgrown','reused'].includes(e.kind)||!validatePublicSpace(e.after,mode)||
   e.spaceId!==e.after.id||!e.causeRecordId)err('イベント属性が不正');
  const old=spaces.get(e.spaceId);
  if(e.kind==='established'){
   if(old||e.after.establishedYear!==e.year||e.after.condition!=='used'||
    e.after.foundationRecordId!==e.causeRecordId)err('不正な成立または重複');
   if([...spaces.values()].some(s=>s.siteId===e.after.siteId&&overlaps(s.footprint,e.after.footprint)))err('公共空地どうしが重複');
  }else{
   if(!old)throw Error('公共空地履歴: 未成立の更新');
   if(!immutable(old,e.after))throw Error('公共空地履歴: 不変属性の変更');
   if(e.kind==='overgrown'&&(old.condition!=='used'||e.after.condition!=='overgrown'))
    err('荒廃への遷移が不正');
   if(e.kind==='reused'&&(old.condition!=='overgrown'||e.after.condition!=='used'))
    err('再利用への遷移が不正');
  }
  spaces.set(e.spaceId,{...e.after,footprint:{...e.after.footprint}});
 }
 return {status:history.legacyUntracked?'partial':'known',spaces:[...spaces.values()].sort((a,b)=>a.id.localeCompare(b.id))};
}



