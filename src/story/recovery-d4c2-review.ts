/**
 * Issue #40 D4c-2 (review-only; docs/issue40-d4c2-design.md §10): the recovery of the housing blocks and the counting of
 * a settlement's growth. Never used by a production entry; a trial passes a setting through the review event policy
 * (story/event-policy-d2a-review), on a population setting.
 *
 * Housing (no RNG; nothing stored beyond the confirmed housing history and the observation ledger):
 *  - reoccupied: an underused, sound block returns to occupied when e ≥ 8 (years since the block's last event),
 *    c ≥ 0.92, u = 0 (the district's shortage years), P ≥ 900, and the demand form holds:
 *     R1  P ÷ (O + 1) ≥ P_e ÷ max(1, O_e)
 *     Rp  P ÷ (O + 1) ≥ P_e ÷ O_pre,  O_pre = O_e + 1
 *     Rc  none (analysis only)
 *    O: the district's sound occupied blocks at the lifecycle check of this year (after this year's builds; the
 *    lifecycle takes at most one transition per district a year, so no other transition of the year is in it).
 *    P_e, O_e: the district's people (the observation ledger of that year) and its sound occupied blocks at the end of
 *    the year of this block's latest `underused` event (that transition included). O_pre: just before that transition.
 *    These are proxies of demand, not a capacity.
 *  - builds (the 60-year new block): B1 holds it while the district has a sound underused or vacant block
 *    ('spare-stock'); B2 holds it only when the existing lifecycle rules, read on the confirmed state before the build,
 *    would actually take a reoccupation or a reuse this year ('reoccupation-first').
 * Growth of a settlement's scale (S1–S3; the population, facility and trade conditions, 22 and 18 are unchanged):
 *  - structural: the existing conditions of the next scale other than coverage; contraction: the existing one.
 *  - all reset when the structural conditions fail, in a contraction year, on a scale change and when uninhabited;
 *    the rise needs a year that itself meets the structural conditions and coverage ≥ 0.9.
 *     S1  +1 in a year of coverage ≥ 0.9, −1 (floor 0) otherwise; rises at 22.
 *     S2  22 of the last 30 years at coverage ≥ 0.9 (within one continuous structural period).
 *     S3  the structural conditions held for the last 22 years and their mean coverage ≥ 0.9.
 *  - the existing growthYears keeps its meaning (the run of qualifying years; the trend reads it); the rule's own
 *    counter is stored apart (growthRule, growthCount or growthTrail) and tied to the setting.
 */
export const RECOVERY_D4C2_ID='recovery-d4c2-review' as const;
export type ReoccupyForm='r0'|'r1'|'rp'|'rc';
export type BuildForm='b0'|'b1'|'b2';
export type GrowthForm='s0'|'s1'|'s2'|'s3';
export interface RecoverySettingD4c2 {
 readonly id:string;readonly reoccupy:ReoccupyForm;readonly build:BuildForm;readonly growth:GrowthForm;
 /** HL1 (§12): the underused / vacated records cite the district's shortage record the transition read; a reoccupation
  * cites the block's latest underused record. Only the records' relatedIds change. */
 readonly links:'l0'|'hl1';
}
const S=(id:string,o:Partial<Omit<RecoverySettingD4c2,'id'>>):RecoverySettingD4c2=>Object.freeze({id,reoccupy:'r0',build:'b0',growth:'s0',links:'l0',...o});
export const RECOVERY_SETTINGS_D4C2=Object.freeze({
 'r1':S('r1',{reoccupy:'r1'}),
 'rp':S('rp',{reoccupy:'rp'}),
 'rc':S('rc',{reoccupy:'rc'}),// analysis only
 'r1b1':S('r1b1',{reoccupy:'r1',build:'b1'}),
 'r1b2':S('r1b2',{reoccupy:'r1',build:'b2'}),
 's1':S('s1',{growth:'s1'}),
 's2':S('s2',{growth:'s2'}),
 's3':S('s3',{growth:'s3'}),
 // D4c-2 comparison review (§12): the base candidate Rp + S1 (B0), and with HL1
 'rp-s1':S('rp-s1',{reoccupy:'rp',growth:'s1'}),
 'rp-s1-hl1':S('rp-s1-hl1',{reoccupy:'rp',growth:'s1',links:'hl1'}),
});
export type RecoverySettingName=keyof typeof RECOVERY_SETTINGS_D4C2;
export const isRecoverySetting=(x:unknown):x is RecoverySettingD4c2=>Object.values(RECOVERY_SETTINGS_D4C2).includes(x as RecoverySettingD4c2);
export const REOCCUPY=Object.freeze({elapsed:8,coverage:.92,population:900});
export const GROWTH=Object.freeze({rise:22,window:30,coverage:.9});

/** The demand condition of a reoccupation (pure). */
export function reoccupyDemand(form:ReoccupyForm,P:number,O:number,Pe:number,Oe:number):boolean {
 if(form==='rc')return true;
 if(form==='r1')return P/(O+1)>=Pe/Math.max(1,Oe);
 if(form==='rp')return P/(O+1)>=Pe/(Oe+1);
 return false;
}

/** The growth rule's own state on a settlement site (saved with the review world). */
export interface GrowthRuleState {growthRule?:'s1'|'s2'|'s3';growthCount?:number;growthTrail?:number[]}
/**
 * One year of a growth rule (S1–S3). Mutates only the rule's own state on the site and returns whether the scale rises.
 * `structural` and `coverage` are the existing conditions of the next scale; `contraction` the existing contraction.
 */
export function stepGrowthD4c2(site:GrowthRuleState,form:'s1'|'s2'|'s3',structural:boolean,contraction:boolean,coverage:number):boolean {
 if(site.growthRule!==undefined&&site.growthRule!==form)throw Error('settlement growth: the saved counter belongs to another setting');
 site.growthRule=form;
 const good=structural&&!contraction&&coverage>=GROWTH.coverage;
 if(!structural||contraction){resetGrowthD4c2(site);return false;}
 if(form==='s1'){site.growthCount=coverage>=GROWTH.coverage?(site.growthCount??0)+1:Math.max(0,(site.growthCount??0)-1);return good&&site.growthCount>=GROWTH.rise;}
 const trail=site.growthTrail??[];
 if(form==='s2'){trail.push(coverage>=GROWTH.coverage?1:0);if(trail.length>GROWTH.window)trail.shift();site.growthTrail=trail;
  return good&&trail.reduce((a,b)=>a+b,0)>=GROWTH.rise;}
 trail.push(coverage);if(trail.length>GROWTH.rise)trail.shift();site.growthTrail=trail;
 return good&&trail.length>=GROWTH.rise&&trail.reduce((a,b)=>a+b,0)/trail.length>=GROWTH.coverage;
}
/** Clears the rule's counter (a scale change, uninhabited, structural failure, contraction). Keeps the rule's mark. */
export function resetGrowthD4c2(site:GrowthRuleState):void {
 if(site.growthRule==='s1')site.growthCount=0;else if(site.growthRule)site.growthTrail=[];
}
/** The review save's check that every site's counter belongs to the world's growth setting (its shape: generated-state-review). */
export function checkGrowthSettingD4c2(sites:readonly {growthRule?:string}[],form:GrowthForm):void {
 for(const site of sites)if(site.growthRule!==undefined&&site.growthRule!==form)throw Error('Growth counter of another setting');
}
