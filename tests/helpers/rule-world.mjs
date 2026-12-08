/**
 * Issue #40 D5-1b (docs/issue40-d5-design.md §18): the tests of the current rule drive production worlds of
 * civilization-rule-v2 (the review save and its policy names were removed). The calls keep the shape the review-world tests
 * used (advance defaults to 'automatic'); `observe` takes the rule's read-only taps (draw, choice, indicators) and economy.
 */
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../../dist/story/civilization-rule-v2.js';

export const createRuleWorld=seed=>createCivilizationV2World(seed);
export const advanceRuleWorld=(world,years,choices='automatic',observe)=>advanceCivilizationV2World(world,years,choices,{},observe);
export const chooseRuleWorld=(world,index,observe)=>chooseCivilizationV2World(world,index,observe);
