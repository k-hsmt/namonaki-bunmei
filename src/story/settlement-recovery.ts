/**
 * Issue #40 D4c-2 (docs/issue40-d4c2-design.md §10, §12): the recovery of the housing blocks and the counting of a
 * settlement's growth, as civilization-rule-v2 applies them (rp-s1-hl1, B0).
 *
 * Housing (no RNG; nothing stored beyond the confirmed housing history and the observation ledger):
 *  - reoccupied (Rp): an underused, sound block returns to occupied when e ≥ 8 (years since the block's last event),
 *    c ≥ 0.92, u = 0 (the district's shortage years), P ≥ 900, and P ÷ (O + 1) ≥ P_e ÷ O_pre, O_pre = O_e + 1.
 *    O: the district's sound occupied blocks at the lifecycle check of this year (after this year's builds; the
 *    lifecycle takes at most one transition per district a year, so no other transition of the year is in it).
 *    P_e, O_e: the district's people (the observation ledger of that year) and its sound occupied blocks at the end of
 *    the year of this block's latest `underused` event (that transition included). O_pre: just before that transition.
 *    These are proxies of demand, not a capacity.
 *  - builds: B0, the existing 60-year new block (no setting).
 *  - HL1: the underused / vacated records cite the district's shortage record the transition read; a reoccupation cites
 *    the block's latest underused record. Only the records' relatedIds change.
 * Growth of a settlement's scale (S1; the population, facility and trade conditions, 22 and 18 are unchanged):
 *  - structural: the existing conditions of the next scale other than coverage; contraction: the existing one.
 *  - the counter resets when the structural conditions fail, in a contraction year, on a scale change and when
 *    uninhabited; the rise needs a year that itself meets the structural conditions and coverage ≥ 0.9.
 *     S1  +1 in a year of coverage ≥ 0.9, −1 (floor 0) otherwise; rises at 22.
 *  - the existing growthYears keeps its meaning (the run of qualifying years; the trend reads it); the rule's own
 *    counter is stored apart (growthRule, growthCount).
 *
 * D5-1b: the other demand forms (R1, Rc), builds (B1, B2) and growth counts (S2, S3) were not adopted and were removed.
 */
import {GROWTH} from './civilization-rule-id.js';
export const RECOVERY_D4C2_ID='recovery-d4c2-review' as const;
export interface RecoverySettingD4c2 {readonly id:string;readonly reoccupy:'rp';readonly growth:'s1';readonly links:'hl1'}
/** civilization-rule-v2's recovery setting (D4c-2 comparison review §12; the only one kept by D5-1b). */
export const RECOVERY_SETTINGS_D4C2=Object.freeze({
 'rp-s1-hl1':Object.freeze({id:'rp-s1-hl1',reoccupy:'rp',growth:'s1',links:'hl1'}) as RecoverySettingD4c2,
});
export type RecoverySettingName=keyof typeof RECOVERY_SETTINGS_D4C2;
export const isRecoverySetting=(x:unknown):x is RecoverySettingD4c2=>Object.values(RECOVERY_SETTINGS_D4C2).includes(x as RecoverySettingD4c2);
export const REOCCUPY=Object.freeze({elapsed:8,coverage:.92,population:900});
export {GROWTH};

/** The demand condition of a reoccupation, Rp (pure). */
export function reoccupyDemand(P:number,O:number,Pe:number,Oe:number):boolean {
 return P/(O+1)>=Pe/(Oe+1);
}

/** The growth rule's own state on a settlement site. */
export interface GrowthRuleState {growthRule?:'s1';growthCount?:number}
/**
 * One year of the growth rule S1. Mutates only the rule's own state on the site and returns whether the scale rises.
 * `structural` and `coverage` are the existing conditions of the next scale; `contraction` the existing contraction.
 */
export function stepGrowthD4c2(site:GrowthRuleState,structural:boolean,contraction:boolean,coverage:number):boolean {
 if(site.growthRule!==undefined&&site.growthRule!=='s1')throw Error('settlement growth: the saved counter belongs to another setting');
 site.growthRule='s1';
 const good=structural&&!contraction&&coverage>=GROWTH.coverage;
 if(!structural||contraction){resetGrowthD4c2(site);return false;}
 site.growthCount=coverage>=GROWTH.coverage?(site.growthCount??0)+1:Math.max(0,(site.growthCount??0)-1);return good&&site.growthCount>=GROWTH.rise;
}
/** Clears the rule's counter (a scale change, uninhabited, structural failure, contraction). Keeps the rule's mark. */
export function resetGrowthD4c2(site:GrowthRuleState):void {
 if(site.growthRule==='s1')site.growthCount=0;
}
