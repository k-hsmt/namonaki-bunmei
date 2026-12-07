/**
 * Issue #40 D5-1a (docs/issue40-d5-design.md §3.2, Human review §13.2): the production entry of the civilization rule
 * `civilization-rule-v2`, the adopted plan of D4 fixed as constants:
 *
 *   p134-L1-up-C2 (population, with the indicator setting xkc and the climate deviation s2) + Rp + S1 + HL1 (recovery)
 *   + I3 (institutions) + R0 (memory) + EA (experience weights A) + the D2b decisions + the D3e episodes, on the
 *   hardship-linked event setting; new building B0 (no setting).
 *
 * D5-1a changes no engine: the entry hands the same event policy the review name of the adopted plan makes
 * (`reviewEventPolicyInternal(CIVILIZATION_RULE_V2_REVIEW_NAME)`) to the same production world functions, so a world of
 * this entry is the review world of that name, year for year (checked by tests and scripts/audit-issue40-d5-1a.mjs).
 * No other setting can be chosen here, and nothing of the rule is read from a name. Saving is not part of D5-1a: the
 * world still carries the review-only mark and the production save refuses it (v11, D5-3a).
 */
import {createNewArchitectureWorld} from './new-world.js';
import {advanceArchitectureWorld,chooseArchitectureWorld,type ArchitectureProductionWorld} from '../architecture/production-v1.js';
import {createEventPolicyD2a,type EventDrawReceipt,type ChoiceDrawReceipt,type EventPolicyInternal} from './event-policy-d2a-review.js';
import type {InteractionCaptureInternal} from './economy-observer.js';
import {EPISODE_ALL_D3E} from './episode-all-d3e-review.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A} from './experience-weights-d3e-review.js';
import {INDICATOR_SETTINGS_D4A,type IndicatorReceipt} from './indicator-support-d4a-review.js';
import {POPULATION_SETTINGS_D4B} from './population-d4b-review.js';
import {climateDeviation} from './climate-deviation-s2-review.js';
import {RECOVERY_SETTINGS_D4C2} from './recovery-d4c2-review.js';
import {INSTITUTION_SETTINGS_D4C3} from './institutions-d4c3-review.js';
import {MEMORY_SETTINGS_D4C4} from './memory-d4c4-review.js';

export const CIVILIZATION_RULE_V2_ID='civilization-rule-v2' as const;
/** The review policy name of the same rule (the D4 audits and the gallery of D4d ran this name). */
export const CIVILIZATION_RULE_V2_REVIEW_NAME='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0' as const;
/** The parts, as fixed values (never chosen). */
export const CIVILIZATION_RULE_V2=Object.freeze({
 id:CIVILIZATION_RULE_V2_ID,setting:'hardship-linked' as const,decisions:true as const,episodes:EPISODE_ALL_D3E,weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A,
 population:POPULATION_SETTINGS_D4B['p134-L1-up-C2'],indicators:INDICATOR_SETTINGS_D4A[POPULATION_SETTINGS_D4B['p134-L1-up-C2'].indicators],climateDeviation,
 recovery:RECOVERY_SETTINGS_D4C2['rp-s1-hl1'],institutions:INSTITUTION_SETTINGS_D4C3.i3,memory:MEMORY_SETTINGS_D4C4.r0,
});
if(CIVILIZATION_RULE_V2.indicators!==INDICATOR_SETTINGS_D4A.xkc)throw Error('civilization-rule-v2: the indicator setting is not xkc');

/** Read-only taps for audits (the world advanced is the same with or without them). */
export interface CivilizationRuleV2ObserversInternal {
 readonly draw?:(r:EventDrawReceipt)=>void;readonly choice?:(r:ChoiceDrawReceipt)=>void;readonly indicators?:(r:IndicatorReceipt)=>void;
 readonly economy?:(c:InteractionCaptureInternal)=>void;
}
/** The event policy of the rule (the same options, in the same order, as the review name's policy). */
export function civilizationRuleV2PolicyInternal(observe?:CivilizationRuleV2ObserversInternal):EventPolicyInternal {
 const r=CIVILIZATION_RULE_V2;
 return createEventPolicyD2a(r.setting,{...(observe?.draw?{observeDraw:observe.draw}:{}),decisions:r.decisions,episodes:r.episodes,weights:r.weights,...(observe?.choice?{observeChoice:observe.choice}:{}),
  indicators:r.indicators,population:r.population,climateDeviation:r.climateDeviation,...(observe?.indicators?{observeIndicators:observe.indicators}:{}),
  recovery:r.recovery,institutions:r.institutions,memory:r.memory});
}

/** A new world under civilization-rule-v2 (year 0; the production new world of the seed). */
export async function createCivilizationV2World(seed:number):Promise<ArchitectureProductionWorld> {
 return (await createNewArchitectureWorld(seed)).architecture;
}
/** Advances under the rule. `choices` and `options` as the production world's advance (the UI uses 'stop' and stopAtNewRecord). */
export async function advanceCivilizationV2World(world:ArchitectureProductionWorld,years:number,choices:'stop'|'automatic'='stop',
 options:{readonly stopAtNewRecord?:boolean}={},observe?:CivilizationRuleV2ObserversInternal):Promise<ArchitectureProductionWorld> {
 return advanceArchitectureWorld(world,years,choices,options,observe?.economy,civilizationRuleV2PolicyInternal(observe));
}
/** Resolves the pending choice: an index is the observer's choice, 'random' the people's own (autonomous) choice. */
export async function chooseCivilizationV2World(world:ArchitectureProductionWorld,index:number|'random',observe?:Pick<CivilizationRuleV2ObserversInternal,'economy'>):Promise<ArchitectureProductionWorld> {
 return chooseArchitectureWorld(world,index,civilizationRuleV2PolicyInternal(),observe?.economy);
}
