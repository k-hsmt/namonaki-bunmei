/**
 * H2-A: 保存形式の検査と旧形式からの前方のみの移行。
 * UI / localStorage / 自然進行へは接続しない。入力は変更せず、乱数を消費しない。
 */
import {migrateCivilization,type CivilizationState} from './engine.js';
import {validateHousingHistory,type PersistedHousingHistory} from './housing-history-review.js';
import {validateCivicLedger} from './civic-architecture.js';
import {validatePublicSpaceLedger} from './public-space-history.js';
import {validateConfirmedMetricLedger} from './observations.js';
export {validateHousingHistory,type PersistedHousingHistory};

type BaseSaveState = Omit<CivilizationState,'version'> & {version:2|3|4};
export type HousingSaveState = Omit<CivilizationState,'version'> & {
 version:4;
 housing:PersistedHousingHistory;
};
const fail=(reason:string):never=>{throw Error('住宅保存形式: '+reason);};
const isRecord=(x:unknown):x is Record<string,unknown> =>
 typeof x==='object'&&x!==null&&!Array.isArray(x);
const integer=(x:unknown)=>Number.isSafeInteger(x)&&Number(x)>=0;
function validateCommon(input:unknown):asserts input is BaseSaveState{
 if(!isRecord(input))throw Error('住宅保存形式: 保存データが不正');
 if(![2,3,4].includes(Number(input.version)))fail('未対応の保存バージョン');
 if(!integer(input.year)||!integer(input.seed)||
 !integer(input.rngState)||!Number.isSafeInteger(input.population)||
 Number(input.population)<60||!Array.isArray(input.history)||
 !Array.isArray(input.decisions)||!Array.isArray(input.samples)||
 !('pending' in input))fail('基本状態が不正');
 if((input.version===3||input.version===4)&&!isRecord(input.observation))fail('観測台帳が欠損');
}
/** 旧セーブの最後の確定年。既存の未確定年／旧境界を遡及変更しない。 */
function confirmedYear(state:BaseSaveState):number{
 if(state.version===2)return state.year; // v2の既存移行はその年をlegacy境界として扱う
 const observation=state.observation!;
 const y=observation.lastYear??observation.legacy?.year;
 if(!integer(y))fail('観測境界が不正');
 if(y===undefined||y>state.year)fail('観測年が現在年より未来');
 return y as number;
}
/** 入力を変更せず新規v4状態を作る。旧住宅を逆算・補完しない。 */
export function prepareHousingSave(raw:unknown):HousingSaveState{
 validateCommon(raw);
 const copy=structuredClone(raw) as BaseSaveState;
 if(copy.version===4){
  const current=copy as unknown as HousingSaveState;
  const confirmed=confirmedYear(current);
  current.housing=validateHousingHistory(current.housing,confirmed);
  // 新しく記録された大型公共建築のみ検査。旧v4の欠損はそのまま維持する。
  validateCivicLedger(current.observation?.sites,current.history,confirmed);
  validatePublicSpaceLedger(current.publicSpaces,{confirmedYear:confirmed,
   records:current.history,sites:current.observation?.sites,housing:current.housing});
  if(!current.housing.legacyUntracked&&current.housing.introducedYear!==0)fail('新規完全記録の導入年が0以外');
  // Issue #29 S1: a recorded metric history is checked like the generated one. A ledger from before #29 has none
  // (its years stay unrecorded; nothing is back-filled), and a ledger with a legacy boundary never records one.
  const ledger=current.observation!;
  if(ledger.metrics!==undefined){
   if(ledger.legacy!==null)fail('旧境界の台帳に指標履歴');
   validateConfirmedMetricLedger(ledger.metrics,confirmed,current.pending?null:[current.food,current.cohesion,current.knowledge,current.culture]);
  }
  return current;
 }
 const existing=copy as CivilizationState;
 const confirmed=confirmedYear(existing);
 const migrated=migrateCivilization(existing);
 const after=migrated.observation!;
 const actual=after.lastYear??after.legacy?.year;
 if(actual!==confirmed)fail('旧観測境界が移行中に変化');
 const housing:PersistedHousingHistory={
  schemaVersion:1,introducedYear:confirmed+1,legacyUntracked:true,events:[],
 };
 return {...migrated,version:4,housing};
}
/** H2-Bが使う保存前検証。任意の住宅記録を黙って生成しない。 */
export function validateHousingSave(raw:unknown):HousingSaveState{
 validateCommon(raw);
 if(raw.version!==4)fail('v4保存データが必要');
 return prepareHousingSave(raw);
}
