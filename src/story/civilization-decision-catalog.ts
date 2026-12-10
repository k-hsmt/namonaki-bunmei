/**
 * Issue #40 D5-2a S4 (docs/issue40-d5-design.md §23.3, §24.1): the catalog of the issue-based decisions, the weights of
 * the civilization's own choice and the pick from a drawn value. Pure: nothing here draws a random value, reads a ledger
 * or changes a world (the draw and the effects stay in engine.ts; when a branch is presented stays in
 * civilization-decisions.ts). The v2 state check and the v11 reader read these; the engine uses the same objects.
 */
import {decisionTemplatesV1} from './decision-templates-v1.js';
import type {CivilizationState,LegacyKind} from './civilization-state-read.js';

export const DECISION_POLICY_D2B_ID='civilization-decisions-d2b-review' as const;

export type DecisionIssue='shortage-recorded'|'arrival'|'bridge-lost-to-flood'|'record-keeping-began'|'homes-vacated'|'plenty-reached';
export interface DecisionTemplateEntry {
 readonly templateId:string;readonly actionIds:readonly string[];
 readonly issue:DecisionIssue|'suspended';readonly reason?:string;
}
/** One entry per decisionTemplatesV1 template, in its order (the content is shared, not copied). */
export const DECISION_CATALOG:readonly DecisionTemplateEntry[]=Object.freeze(([
 {templateId:'scarce-stores',actionIds:['share-stores','local-judgement','seek-new-land'],issue:'shortage-recorded'},
 {templateId:'visitors',actionIds:['welcome-to-live','trade-only','keep-distance'],issue:'arrival'},
 {templateId:'waterway-damage',actionIds:['work-day','own-fields-first','try-new-method'],issue:'suspended',reason:'水路の傷みを抽選時に確定事実として読めない（水路の状態はstep()の外）'},
 {templateId:'festival-form',actionIds:['accept-new-form','keep-old-form','leave-to-settlements'],issue:'suspended',reason:'若者の提案という前提を確定事実で確かめられない'},
 {templateId:'old-tree',actionIds:['keep-tree','rebuild-with-timber'],issue:'suspended',reason:'古い木と建設計画を確定事実で確かめられない'},
 {templateId:'fish-decline',actionIds:['limit-fishing','move-upstream','try-new-net'],issue:'suspended',reason:'魚の減少を確定するモデルがない'},
 {templateId:'bridge-lost',actionIds:['rebuild-together','ferry-crossing'],issue:'bridge-lost-to-flood'},
 {templateId:'records-memory',actionIds:['keep-both','record-as-canon','oral-keepers'],issue:'record-keeping-began'},
 {templateId:'vacant-homes',actionIds:['repair-keep','reuse-materials'],issue:'homes-vacated'},
 {templateId:'surplus',actionIds:['add-stores','festival-share','gift-far'],issue:'plenty-reached'},
] as DecisionTemplateEntry[]).map(e=>Object.freeze({...e,actionIds:Object.freeze([...e.actionIds])})));
/** The institution an action continues (its existing effect in choose()); its strength makes the action more likely. */
export const ACTION_TENDENCY:Readonly<Record<string,LegacyKind>>=Object.freeze({
 'share-stores':'granary','add-stores':'granary','welcome-to-live':'migration','trade-only':'trade_network','gift-far':'trade_network',
 'rebuild-together':'waterworks','keep-both':'archive','record-as-canon':'archive',
});

export interface ReviewDecision {
 readonly ruleId:typeof DECISION_POLICY_D2B_ID;readonly templateId:string;readonly actionIds:readonly string[];
 readonly sources:readonly string[];readonly evidence:readonly string[];
 readonly weights:readonly number[];readonly autonomousIndex:number;
}
/** Weights of the civilization's own choice: 1 + 2 × (strength of the institution the action continues) / 100, in 1..3. */
export function autonomousWeights(s:CivilizationState,templateIndex:number):number[] {
 return DECISION_CATALOG[templateIndex]!.actionIds.map(a=>{const k=ACTION_TENDENCY[a];const strength=k?(s.memory?.legacies[k]?.strength??0):0;return 1+2*Math.min(100,Math.max(0,strength))/100;});
}
export function weightedIndex(draw:number,weights:readonly number[]):number {
 const sum=weights.reduce((a,w)=>a+w,0);let x=draw*sum;
 for(let i=0;i<weights.length;i++){x-=weights[i]!;if(x<0)return i;}
 return weights.length-1;
}
export function checkDecisionCatalog():void {
 if(DECISION_CATALOG.length!==decisionTemplatesV1.length)throw Error('decision policy: catalog differs from the templates');
 DECISION_CATALOG.forEach((e,i)=>{if(e.actionIds.length!==decisionTemplatesV1[i]!.options.length)throw Error('decision policy: actions of '+e.templateId);});
}
