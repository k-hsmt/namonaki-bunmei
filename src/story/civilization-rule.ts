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
import {createEventPolicyD2a,type EventPolicyInternal,type EventDrawReceipt,type ChoiceDrawReceipt} from './civilization-events.js';
import type {IndicatorReceipt} from './indicator-support.js';
import {EPISODE_ALL_D3E} from './episode-set.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_A} from './experience-weights.js';
import {INDICATOR_SETTINGS_D4A} from './indicator-support.js';
import {POPULATION_SETTINGS_D4B,POPULATION_CONTROLS_V2,type PopulationControlName} from './district-population.js';
import {CIVILIZATION_RULE_V2_ID,CIVILIZATION_RULE_V2_READER} from './civilization-rule-id.js';
import {RECOVERY_SETTINGS_D4C2} from './settlement-recovery.js';
import {INSTITUTION_SETTINGS_D4C3} from './institution-rules.js';
import {MEMORY_SETTINGS_D4C4} from './memory-rule.js';

export {CIVILIZATION_RULE_V2_ID};
/** The review policy name the D4 audits and the D4d gallery ran for the same rule (a record; nothing reads it). */
export const CIVILIZATION_RULE_V2_REVIEW_NAME='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0' as const;
/** The parts, as fixed values (never chosen). */
export const CIVILIZATION_RULE_V2=Object.freeze({
 id:CIVILIZATION_RULE_V2_ID,setting:'hardship-linked' as const,decisions:true as const,episodes:EPISODE_ALL_D3E,weights:EXPERIENCE_WEIGHTS_POLICY_D3E_A,
 population:CIVILIZATION_RULE_V2_READER.population,indicators:INDICATOR_SETTINGS_D4A[CIVILIZATION_RULE_V2_READER.population.indicators],climateDeviation:CIVILIZATION_RULE_V2_READER.climateDeviation,
 recovery:RECOVERY_SETTINGS_D4C2['rp-s1-hl1'],institutions:INSTITUTION_SETTINGS_D4C3.i3,memory:MEMORY_SETTINGS_D4C4.r0,
});
if(CIVILIZATION_RULE_V2_READER.population!==POPULATION_SETTINGS_D4B['p134-L1-up-C2'])throw Error('civilization-rule-v2: the population setting is not p134-L1-up-C2');
if(CIVILIZATION_RULE_V2.indicators!==INDICATOR_SETTINGS_D4A.xkc)throw Error('civilization-rule-v2: the indicator setting is not xkc');

/**
 * Hooks on the rule for the tests (internal; no production entry passes any):
 *  - draw, choice, indicators: read-only audit taps (D5-1b: kept so that the tests of the current rule can read each draw,
 *    branch and indicator change). They see the year as the rule saw it and never change the world: the same rule runs
 *    with or without them.
 *  - populationControl (D5-1b, Human decision): a controlled case of the integration tests. It DOES change the world: the
 *    rule's population setting is replaced by the same setting with one control (story/district-population
 *    POPULATION_CONTROLS_V2: a district's harvest is 0, or its routes closed, in fixed years). Never a natural run.
 */
export interface CivilizationRuleHooksInternal {
 readonly draw?:(receipt:EventDrawReceipt)=>void;readonly choice?:(receipt:ChoiceDrawReceipt)=>void;readonly indicators?:(receipt:IndicatorReceipt)=>void;
 readonly populationControl?:PopulationControlName;
}
const build=(o:CivilizationRuleHooksInternal={})=>{const r=CIVILIZATION_RULE_V2,population=o.populationControl?POPULATION_CONTROLS_V2[o.populationControl]:r.population;
 return createEventPolicyD2a(r.setting,{...(o.draw?{observeDraw:o.draw}:{}),decisions:r.decisions,episodes:r.episodes,weights:r.weights,...(o.choice?{observeChoice:o.choice}:{}),
  indicators:r.indicators,population,climateDeviation:r.climateDeviation,...(o.indicators?{observeIndicators:o.indicators}:{}),
  recovery:r.recovery,institutions:r.institutions,memory:r.memory});};
let rule:EventPolicyInternal|undefined;
/** The rule as the engine applies it (one frozen object, or a new one carrying the given hooks). */
export function civilizationRuleInternal(observe?:CivilizationRuleHooksInternal):EventPolicyInternal {
 if(observe===undefined)return rule??=build();
 if(!observe||typeof observe!=='object'||Object.keys(observe).some(k=>!['draw','choice','indicators','populationControl'].includes(k))
  ||(['draw','choice','indicators'] as const).some(k=>observe[k]!==undefined&&typeof observe[k]!=='function'))throw Error('civilization rule: invalid observers');
 if(observe.populationControl!==undefined&&!Object.hasOwn(POPULATION_CONTROLS_V2,observe.populationControl))throw Error('civilization rule: unknown population control');
 return build(observe);
}
