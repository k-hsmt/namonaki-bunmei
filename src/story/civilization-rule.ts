/**
 * Issue #40 D5-1b (docs/issue40-d5-design.md §3.2, §18): the civilization rule `civilization-rule-v2`, the adopted plan of D4,
 * fixed as constants. It is the rule of every production terrain world (the production terrain advance applies it when
 * nothing else is given):
 *
 *   p134-L1-up-C2 (district population, with the indicator support xkc and the climate deviation s2) + Rp + S1 + HL1
 *   (settlement recovery) + I3 (institutions) + R0 (memory) + EA (experience weights A) + the issue-based decisions + the
 *   episodes, on the hardship-linked yearly draw; new building B0 (no setting).
 *
 * Nothing of the rule is chosen or read from a name.
 */
import {createEventPolicyD2a,type EventPolicyInternal} from './civilization-events.js';
import {EPISODE_ALL_D3E} from './episode-set.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A} from './experience-weights.js';
import {INDICATOR_SETTINGS_D4A} from './indicator-support.js';
import {POPULATION_SETTINGS_D4B} from './district-population.js';
import {climateDeviation} from './climate-deviation.js';
import {RECOVERY_SETTINGS_D4C2} from './settlement-recovery.js';
import {INSTITUTION_SETTINGS_D4C3} from './institution-rules.js';
import {MEMORY_SETTINGS_D4C4} from './memory-rule.js';

export const CIVILIZATION_RULE_V2_ID='civilization-rule-v2' as const;
/** The review policy name the D4 audits and the D4d gallery ran for the same rule (a record; nothing reads it). */
export const CIVILIZATION_RULE_V2_REVIEW_NAME='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0' as const;
/** The parts, as fixed values (never chosen). */
export const CIVILIZATION_RULE_V2=Object.freeze({
 id:CIVILIZATION_RULE_V2_ID,setting:'hardship-linked' as const,decisions:true as const,episodes:EPISODE_ALL_D3E,weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A,
 population:POPULATION_SETTINGS_D4B['p134-L1-up-C2'],indicators:INDICATOR_SETTINGS_D4A[POPULATION_SETTINGS_D4B['p134-L1-up-C2'].indicators],climateDeviation,
 recovery:RECOVERY_SETTINGS_D4C2['rp-s1-hl1'],institutions:INSTITUTION_SETTINGS_D4C3.i3,memory:MEMORY_SETTINGS_D4C4.r0,
});
if(CIVILIZATION_RULE_V2.indicators!==INDICATOR_SETTINGS_D4A.xkc)throw Error('civilization-rule-v2: the indicator setting is not xkc');

let rule:EventPolicyInternal|undefined;
/** The rule as the engine applies it (one frozen object; the same options, in the same order, as the D4 review policy). */
export function civilizationRuleInternal():EventPolicyInternal {
 const r=CIVILIZATION_RULE_V2;
 return rule??=createEventPolicyD2a(r.setting,{decisions:r.decisions,episodes:r.episodes,weights:r.weights,indicators:r.indicators,population:r.population,
  climateDeviation:r.climateDeviation,recovery:r.recovery,institutions:r.institutions,memory:r.memory});
}
