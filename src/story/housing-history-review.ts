/**
 * Issue #40 D5-2a S1: 住宅履歴の保存形式検査（読み手用）。
 * engineや旧形式の移行へ依存しない。入力を変更せず、乱数を消費しない。
 */
import {housingAt,type HousingHistory,type ResidentialBlockEvent} from './housing-history.js';

export interface PersistedHousingHistory extends HousingHistory {
 readonly schemaVersion:1;
}
const fail=(reason:string):never=>{throw Error('住宅保存形式: '+reason);};
const isRecord=(x:unknown):x is Record<string,unknown> =>
 typeof x==='object'&&x!==null&&!Array.isArray(x);
const integer=(x:unknown)=>Number.isSafeInteger(x)&&Number(x)>=0;
function keysOnly(x:Record<string,unknown>,allowed:readonly string[]):void{
 for(const key of Object.keys(x))if(!allowed.includes(key))fail('未知の住宅属性: '+key);
}
export function validateHousingHistory(input:unknown,confirmedYear:number):PersistedHousingHistory{
 if(!isRecord(input))throw Error('住宅保存形式: 住宅履歴が欠損');
 keysOnly(input,['schemaVersion','introducedYear','legacyUntracked','events']);
 if(input.schemaVersion!==1||!integer(input.introducedYear)||
 typeof input.legacyUntracked!=='boolean'||!Array.isArray(input.events))fail('住宅履歴ヘッダーが不正');
 const introducedYear=input.introducedYear as number;
 if(introducedYear>confirmedYear+1)fail('住宅追跡開始年が未来すぎる');
 const events:ResidentialBlockEvent[]=[];
 for(const raw of input.events as unknown[]){
  if(!isRecord(raw))throw Error('住宅保存形式: 住宅イベントが不正');
  keysOnly(raw,['year','seq','kind','blockId','after','causeRecordId']);
  if(!integer(raw.year)||!integer(raw.seq)||typeof raw.blockId!=='string'||
   typeof raw.kind!=='string'||!isRecord(raw.after)||Number(raw.year)>confirmedYear)fail('イベント確定年・形式が不正');
  if(raw.causeRecordId!==undefined&&typeof raw.causeRecordId!=='string')fail('原因記録IDが不正');
  const after=raw.after;
  if(!isRecord(after))throw Error('住宅保存形式: 変更後状態が不正');
  keysOnly(after,['blockId','siteId','footprint','builtYear','housingCount','condition','use','styleId','styleSeed','lastRenovatedYear']);
  const footprint=after.footprint;
  if(!isRecord(footprint))throw Error('住宅保存形式: 敷地が不正');
  keysOnly(footprint,['x','y','width','depth']);
  events.push(raw as unknown as ResidentialBlockEvent);
 }
 const housing:PersistedHousingHistory={
  schemaVersion:1,introducedYear,
  legacyUntracked:input.legacyUntracked as boolean,events,
 };
 // H1のイベント検証を再利用。年を末尾に固定し、全イベントを最後まで検証する。
 housingAt(housing,Math.max(confirmedYear,introducedYear));
 return housing;
}
