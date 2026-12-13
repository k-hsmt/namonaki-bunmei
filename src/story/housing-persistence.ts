/** H2-B: the first state of a civilization that tracks housing and public spaces from year 0. */
import {createCivilization,type CivilizationState} from './engine.js';
import type {PersistedHousingHistory} from './housing-history-review.js';

export type HousingSaveState = Omit<CivilizationState,'version'> & {
 version:4;
 housing:PersistedHousingHistory;
};
/**
 * 新しく始めた文明は年0から住宅履歴の追跡対象。
 * H3以前はイベント0件が正しい状態（既存施設の履歴には触れない）。
 */
export function createHousingCivilization(seed:number):HousingSaveState {
 const original=createCivilization(seed);
 return {...original,version:4,publicSpaces:{schemaVersion:1,introducedYear:0,legacyUntracked:false,events:[]},housing:{
  schemaVersion:1,introducedYear:0,legacyUntracked:false,events:[],
 }};
}
