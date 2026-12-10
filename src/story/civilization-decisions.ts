/**
 * Issue #40 D2b: review-only autonomous choice and issue-based branches (ruleId civilization-decisions-d2b-review).
 *
 * Used only through the D2a review event policy (createEventPolicyD2a(..., {decisions:true})); production never passes it.
 * D0 §7 and the D2a Human review:
 *  - a branch is presented only when its issue is confirmed (ledgers and records of year - 1 and before, never this
 *    year's draft); a template whose text states a premise the current model cannot confirm is suspended, not presented;
 *  - no yearly lottery: a branch is presented when its issue ARISES (it was confirmed in year - 1: a record of that year,
 *    or a value that crossed into it), not every year a state lasts; a per-template interval and a minimum gap between
 *    branches bound the frequency (initial values; final in D4c);
 *  - stable keys (templateId / actionId) and the records that raised the issue are kept with the branch;
 *  - the civilization's own choice is drawn once when the branch is presented (one RNG draw) and kept in the pending
 *    branch. Choosing manually draws nothing more, so the same action chosen manually or by the people leads to the same
 *    world (only the record of who chose differs);
 *  - choosing is an intent: the action's effects are production's (impacts and institutions); nothing physical is claimed.
 */
import {siteAt} from './settlement-history.js';
import {metricsAt} from './observations.js';
import type {CivilizationState} from './civilization-state-read.js';
import {DECISION_POLICY_D2B_ID,DECISION_CATALOG,ACTION_TENDENCY,autonomousWeights,weightedIndex,checkDecisionCatalog,type DecisionIssue,type DecisionTemplateEntry,type ReviewDecision} from './civilization-decision-catalog.js';
export {DECISION_POLICY_D2B_ID,DECISION_CATALOG,ACTION_TENDENCY,autonomousWeights,weightedIndex,checkDecisionCatalog,type DecisionIssue,type DecisionTemplateEntry,type ReviewDecision};

/** Initial values (D4c tunes them). */
export const DECISION_TIMING=Object.freeze({templateInterval:200,minimumGap:85});

/** The confirmed facts an issue reads, with the records that raised it. */
export interface DecisionIssueFacts {readonly holds:boolean;readonly sources:readonly string[];readonly evidence:readonly string[]}
const none:DecisionIssueFacts=Object.freeze({holds:false,sources:Object.freeze([]),evidence:Object.freeze([])});
const found=(sources:string[],evidence:string[]=[]):DecisionIssueFacts=>Object.freeze({holds:true,sources:Object.freeze(sources),evidence:Object.freeze(evidence)});
/** Whether `issue` arose in year `s.year - 1` (records of that year; ledgers and values at its end and the year before). */
export function decisionIssueAt(s:CivilizationState,issue:DecisionIssue):DecisionIssueFacts {
 const y=s.year-1,ledger=s.observation!,of=(r:{year:number})=>r.year===y;
 switch(issue){
  case 'shortage-recorded':{// the economy records a shortage once it has lasted 3 years
   const records=new Map(s.history.map(r=>[r.id,r]));
   const ids=(s.economy?.districts??[]).map(d=>d.shortageRecord).filter((id):id is string=>!!id&&records.get(id)?.year===y);
   return ids.length?found(ids,['economy:shortage-record@'+y]):none;}
  case 'arrival':{
   const r=s.history.find(r=>of(r)&&r.kind==='arrival');
   return r?found([r.id]):none;}
  case 'bridge-lost-to-flood':{
   const records=new Map(s.history.map(r=>[r.id,r]));
   for(const damage of s.history.filter(r=>of(r)&&r.kind==='building-damaged')){
    const flood=damage.relatedIds?.map(id=>records.get(id)).find(r=>r?.kind==='flood');
    const bridge=[0,1,2].flatMap(i=>siteAt(ledger.sites,i,y)?.buildings??[]).find(b=>b.id===damage.buildingId&&b.kind==='bridge'&&b.condition==='damaged');
    if(flood&&bridge)return found([damage.id,flood.id],['bridge:'+bridge.id]);
   }
   return none;}
  case 'record-keeping-began':{
   const archive=s.history.find(r=>of(r)&&r.kind==='first_archive');
   const practice=[0,1,2].flatMap(i=>siteAt(ledger.sites,i,y)?.practices??[]).find(p=>p.kind==='archive'&&p.active&&s.history.some(r=>r.id===p.recordId&&of(r)));
   const ids=[...(archive?[archive.id]:[]),...(practice?[practice.recordId]:[])];
   return ids.length?found(ids):none;}
  case 'homes-vacated':{
   const r=s.history.find(r=>of(r)&&r.kind==='housing-vacated');
   return r?found([r.id]):none;}
  case 'plenty-reached':{// food rose to 70 or more in year - 1, with every district covered for the last 5 years
   const districts=s.economy?.districts??[],food=metricsAt(ledger,y)?.[0],before=metricsAt(ledger,y-1)?.[0];
   const covered=districts.length>0&&districts.every(d=>d.coverage.length===5&&d.coverage.every(c=>c>=.9));
   return covered&&food!==undefined&&before!==undefined&&food>=70&&before<70?found([],['economy:coverage>=0.90@'+(y-4)+'..'+y,'metrics:food '+before.toFixed(1)+'→'+food.toFixed(1)+'@'+y]):none;}
 }
}

/** The branch to present this year, or null. Deterministic: no RNG. Earliest template in catalog order when several hold. */
export function proposeReviewDecision(s:CivilizationState):{templateIndex:number;facts:DecisionIssueFacts}|null {
 const lastYear=s.decisions.at(-1)?.year;
 if(lastYear!==undefined&&s.year-lastYear<DECISION_TIMING.minimumGap)return null;
 for(let i=0;i<DECISION_CATALOG.length;i++){
  const e=DECISION_CATALOG[i]!;if(e.issue==='suspended')continue;
  const previous=[...s.decisions].reverse().find(d=>(d as {templateId?:string}).templateId===e.templateId);
  if(previous&&s.year-previous.year<DECISION_TIMING.templateInterval)continue;
  const facts=decisionIssueAt(s,e.issue);if(facts.holds)return {templateIndex:i,facts};
 }
 return null;
}
