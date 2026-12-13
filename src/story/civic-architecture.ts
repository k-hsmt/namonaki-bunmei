/**
 * H4-D4-A: 大型共同施設の新築記録の形と、その台帳の検証。
 * （固定地形の建設ゲートと追記は D5-2a-2 a2-5 で廃止。生成世界は generated-civic-review が建てる。）
 * 「建築様式」「実際の敷地」「建設イベントの不変な出典」は一組の正本。
 */
import type {HousingPlot} from './housing-history.js';
import type {Building} from './settlement-history.js';

export type CivicStyle='great-hall'|'courtyard-hall';
export interface CivicFoundation{
 readonly architectureStyle:CivicStyle;
 readonly footprint:HousingPlot;
 /** 建設時の確定イベントID。後の修繕recordIdとは独立。 */
 readonly constructionRecordId:string;
}
export type CivicBuilding=Building & {kind:'hall';civic:CivicFoundation};
export interface CivicConstructionRecord{
 readonly id:string;readonly year:number;readonly kind?:string;readonly buildingId?:string;
}
const isObj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nat=(x:unknown)=>Number.isSafeInteger(x)&&Number(x)>=0;
const box=(x:unknown):x is HousingPlot=>isObj(x)&&
 ['x','y','width','depth'].every(k=>nat(x[k]))&&
 Number(x.width)>0&&Number(x.depth)>0&&
 Number(x.x)+Number(x.width)<=320&&Number(x.y)+Number(x.depth)<=180&&
 Object.keys(x).every(k=>['x','y','width','depth'].includes(k));

/** 様式なしは旧hall：勝手に改築しない。存在するcivicは必ず全フィールドを検査。 */
export function validateCivicBuilding(raw:unknown,siteId:'river-bank'|'hill-side'|'coast-inlet'='river-bank'):raw is CivicBuilding{
 if(!isObj(raw)||raw.kind!=='hall'||typeof raw.id!=='string'||!raw.id.startsWith('civic-'+siteId+'-')||
  !nat(raw.builtYear)||!nat(raw.x)||!nat(raw.y)||!['intact','damaged','ruined'].includes(String(raw.condition))||
  !isObj(raw.civic))return false;
 const c=raw.civic;
 return (c.architectureStyle==='great-hall'||c.architectureStyle==='courtyard-hall')&&
  typeof c.constructionRecordId==='string'&&c.constructionRecordId.length>0&&
  box(c.footprint)&&Object.keys(c).every(k=>['architectureStyle','footprint','constructionRecordId'].includes(k))&&
  c.footprint.x<=Number(raw.x)&&Number(raw.x)<c.footprint.x+c.footprint.width&&
  c.footprint.y<=Number(raw.y)&&Number(raw.y)<c.footprint.y+c.footprint.depth;
}
const matchingRecord=(b:CivicBuilding,records:readonly CivicConstructionRecord[])=>{
 const matches=records.filter(r=>r.id===b.civic.constructionRecordId);
 return matches.length===1&&matches[0]!.year===b.builtYear&&
  matches[0]!.kind==='building-built'&&matches[0]!.buildingId===b.id;
};



/** v4で追加のcivic情報がある場合だけ厳格に検査。旧セーブの欠損は推測補完しない。 */
export function validateCivicLedger(sites:unknown,records:unknown,confirmedYear:number,mode:'generated-review-only'):void{
 if(mode!=='generated-review-only')throw Error('大型公共建築: 不明な検証モード');
 if(!Array.isArray(sites))return; // 移行済みだが旧地点履歴がまだ無いセーブの互換
 if(!Array.isArray(records))throw Error('大型公共建築: イベント一覧が不正');
 for(let i=0;i<sites.length;i++){
  const expectedSite=(['river-bank','hill-side','coast-inlet'] as const)[i];
  const site=sites[i];
  if(!isObj(site)||!Array.isArray(site.buildingChanges)||!isObj(site.view)||
   !Array.isArray(site.view.buildings))continue;
  const byId=new Map<string,CivicBuilding|false>();
  for(const change of site.buildingChanges){
   if(!isObj(change)||!isObj(change.building))continue;
   const b=change.building;
   const previous=byId.get(String(b.id));
   const hasCivic=Object.hasOwn(b,'civic');
   if(!hasCivic){
    // 旧施設は建設後に損傷・修繕・廃墟化で何度も変更される。
    // civicなし→なしの正常な履歴遷移は継続許可し、途中で消えた時だけ拒否。
    if(previous)throw Error('大型公共建築: 建築正本が履歴の途中で消えた');
    byId.set(String(b.id),false);
    continue;
   }
   if(!expectedSite||!validateCivicBuilding(b,expectedSite))
    throw Error('大型公共建築: 不正な建築様式または地点');
   if(!nat(change.year)||Number(change.year)>confirmedYear)throw Error('大型公共建築: 未確定年');
   if(!matchingRecord(b,records as CivicConstructionRecord[]))throw Error('大型公共建築: 建設出典が不正');
   if(previous===false)throw Error('大型公共建築: 既存建物の無断改築');
   if(previous===undefined){
    if(change.year!==b.builtYear||b.condition!=='intact'||b.recordId!==b.civic.constructionRecordId)
     throw Error('大型公共建築: 初回建設状態が不正');
   }else{
    if(b.builtYear!==previous.builtYear||b.x!==previous.x||b.y!==previous.y||
     b.kind!==previous.kind||JSON.stringify(b.civic)!==JSON.stringify(previous.civic))
     throw Error('大型公共建築: 確定した敷地・様式・出典が改変された');
   }
   byId.set(b.id,b as unknown as CivicBuilding);
  }
  for(const b of site.view.buildings){
   if(!isObj(b))continue;
   const previous=byId.get(String(b.id));
   if(Object.hasOwn(b,'civic')){
    if(!expectedSite||!validateCivicBuilding(b,expectedSite)||!previous||
     JSON.stringify(b.civic)!==JSON.stringify(previous.civic)||
     b.builtYear!==previous.builtYear||b.x!==previous.x||b.y!==previous.y)
     throw Error('大型公共建築: 現在の施設と確定履歴が一致しない');
   }else if(previous)
    throw Error('大型公共建築: 現在の施設から建築正本が消えた');
  }
  // 新築済みhallを現在台帳から黙って削除すると、過去履歴と現況が乖離する。
  // 廃墟であっても施設として残す。撤去は独立した確定イベント設計が必要。
  for(const [id,confirmed] of byId){
   if(confirmed&&!site.view.buildings.some((b:unknown)=>isObj(b)&&b.id===id))
    throw Error('大型公共建築: 確定した施設が現在台帳から消えた');
  }
 }
}
