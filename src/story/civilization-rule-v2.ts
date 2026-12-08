/**
 * Issue #40 D5-1a/D5-1b (docs/issue40-d5-design.md §3.2, §18): the entry of the civilization rule `civilization-rule-v2`.
 *
 * Since D5-1b the rule itself lives in `civilization-rule.ts` and is the production rule of every terrain production
 * world: the production world functions apply it without any policy argument. This entry only names the operations
 * the fixed reference (scripts/audit-issue40-d5-reference.mjs) and D1a-v2 (scripts/audit-issue40-d1a-v2.mjs) were
 * recorded with, so those checks keep reading the same calls. Nothing here chooses or overrides a setting.
 */
import {createNewArchitectureWorld} from './new-world.js';
import {advanceArchitectureWorld,chooseArchitectureWorld,type ArchitectureProductionWorld} from '../architecture/production-v1.js';
import type {InteractionCaptureInternal} from './economy-observer.js';

import type {CivilizationRuleHooksInternal} from './civilization-rule.js';
export {CIVILIZATION_RULE_V2_ID,CIVILIZATION_RULE_V2_REVIEW_NAME,CIVILIZATION_RULE_V2,civilizationRuleInternal} from './civilization-rule.js';

/** Read-only taps for audits (the world advanced is the same with or without them). */
export interface CivilizationRuleV2HooksInternal extends CivilizationRuleHooksInternal {readonly economy?:(c:InteractionCaptureInternal)=>void;}

/** A new world under civilization-rule-v2 (year 0; the production new world of the seed). */
export async function createCivilizationV2World(seed:number):Promise<ArchitectureProductionWorld> {
 return (await createNewArchitectureWorld(seed)).architecture;
}
/** Advances under the rule. `choices` and `options` as the production world's advance (the UI uses 'stop' and stopAtNewRecord). */
export async function advanceCivilizationV2World(world:ArchitectureProductionWorld,years:number,choices:'stop'|'automatic'='stop',
 options:{readonly stopAtNewRecord?:boolean}={},observe?:CivilizationRuleV2HooksInternal):Promise<ArchitectureProductionWorld> {
 const {economy,...rule}=observe??{};
 return advanceArchitectureWorld(world,years,choices,options,economy,Object.keys(rule).length?rule:undefined);
}
/** Resolves the pending choice: an index is the observer's choice, 'random' the people's own (autonomous) choice. */
export async function chooseCivilizationV2World(world:ArchitectureProductionWorld,index:number|'random',observe?:CivilizationRuleV2HooksInternal):Promise<ArchitectureProductionWorld> {
 const {economy,...rule}=observe??{};
 return chooseArchitectureWorld(world,index,economy,Object.keys(rule).length?rule:undefined);
}
