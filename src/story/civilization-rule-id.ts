/**
 * Issue #40 D5-2a S3 (docs/issue40-d5-design.md §23.3, §24.1): the identifier of `civilization-rule-v2` and the part of
 * its fixed values that a reader of a saved world needs (the population setting and the climate deviation that the
 * economy's replay reads, and the recovery's growth count that the state check reads). `civilization-rule.ts` builds the rule from these same objects, so the definitions are not
 * duplicated. Nothing here draws a random value or advances a world.
 */
import {POPULATION_SETTINGS_D4B} from './district-population.js';
import {climateDeviation} from './climate-deviation.js';

export const CIVILIZATION_RULE_V2_ID='civilization-rule-v2' as const;
/** The S1 growth count of the rule's settlement recovery (story/settlement-recovery uses this object; the v2 state check reads it). */
export const GROWTH=Object.freeze({rise:22,coverage:.9});
/** The values of the rule that the v11 reader reads (the same objects as CIVILIZATION_RULE_V2.population, .climateDeviation). */
export const CIVILIZATION_RULE_V2_READER=Object.freeze({
 id:CIVILIZATION_RULE_V2_ID,population:POPULATION_SETTINGS_D4B['p134-L1-up-C2'],climateDeviation,
});
