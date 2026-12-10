/**
 * Issue #40 D5-3a (docs/issue40-d5-design.md §20.3, §21): the reader of a civilization-rule-v2 state, as the v11 save
 * carries it. It is the strict generated-state reader (story/generated-state-review) for everything the former rule's
 * state has, plus the parts only the rule's state has; nothing is inferred, migrated or filled in.
 *
 *  - Year 0: the rule's state has no episode store and no growth counter yet (a new world). Both must be absent; the
 *    save's rule id is the only identifier (no years were confirmed under any rule).
 *  - After year 0: the episode store (framework D2c, definition set all-d3e) is required and checked in full
 *    (checkEpisodeHistory: the active index is rebuilt from the transitions; evidence, origins, parents, order, the
 *    committed year). Every inhabited site's growth rule is S1.
 *  - S1 counters (story/settlement-recovery, story/settlement-history): the invariants that hold at the end of every
 *    year (§21.4). The exact count needs each year's coverage, which no state keeps: it is not checked.
 *  - The pending choice is the rule's issue-based branch (D2b): the catalog entry, its options and weights are
 *    recomputed from the state; the drawn index is checked for range only (the draw is not kept).
 *  - Resolved choices name a catalog template, one of its actions and who chose.
 */
import {validateGeneratedState,wireObject} from './generated-state-review.js';
import {checkEpisodeHistory,EPISODE_FRAMEWORK_D2C_ID} from './episodes.js';
import {EPISODE_ALL_D3E} from './episode-set.js';
import {GROWTH} from './civilization-rule-id.js';
import {DECISION_CATALOG,DECISION_POLICY_D2B_ID,autonomousWeights} from './civilization-decision-catalog.js';
import {decisionTemplatesV1} from './decision-templates-v1.js';
import {sameWire} from './generated-state-review.js';
import type {CivilizationState} from './engine.js';
import {siteNames} from './society-names.js';

const fail=(message:string):never=>{throw Error('Invalid civilization-rule-v2 state: '+message);};
const nat=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

/** Reads a civilization-rule-v2 state (a JSON value) of the world with this seed. Throws on the first problem. */
export function validateCivilizationV2State(raw:unknown,seed:number):CivilizationState {
 if(!plain(raw))fail('the state must be an object');
 const {episodes,...base}=raw as Record<string,unknown>;
 const observation=base.observation,rawSites=plain(observation)&&Array.isArray(observation.sites)?observation.sites:fail('missing sites');
 const growth=rawSites.map(site=>{
  if(!plain(site))fail('invalid site');const s=site as Record<string,unknown>;
  return {rule:s.growthRule,count:s.growthCount,present:Object.hasOwn(s,'growthRule')||Object.hasOwn(s,'growthCount')};
 });
 // The former rule's reader for everything else (unchanged: it rejects any field it does not know).
 // P4's vacated districts (economy.vacated): only a district that has emptied has one.
 const economy=plain(base.economy)?base.economy:undefined,vacated=economy?.vacated;
 const stripped={...base,observation:{...(observation as Record<string,unknown>),sites:rawSites.map(site=>{const {growthRule:_,growthCount:__,...rest}=site as Record<string,unknown>;return rest;})},
  ...(economy&&Object.hasOwn(economy,'vacated')?{economy:Object.fromEntries(Object.entries(economy).filter(([k])=>k!=='vacated'))}:{})};
 const s=validateGeneratedState(stripped,seed);
 if(s.year===0&&s.pending)fail('a choice at year 0');
 if(s.year===0){
  if(episodes!==undefined)fail('an episode store at year 0');
  if(growth.some(g=>g.present))fail('a growth counter at year 0');
  return inRawOrder(raw as Record<string,unknown>,s);
 }
 if(economy&&Object.hasOwn(economy,'vacated')){
  const v=wireObject(vacated,[],['0','1','2']);if(!Object.keys(v).length)fail('an empty vacated record');
  for(const [k,id] of Object.entries(v)){const r=s.history.find(h=>h.id===id);
   if(!r||r.year>s.year||r.tag!=='地域'||r.title!==`${siteNames[Number(k)]}に人が住まなくなる`)fail('a vacated district without its record');}
 }
 // Episodes: the rule's definition set; the whole typed history is rebuilt and compared.
 if(!plain(episodes))fail('missing episode store');
 const store=wireObject(episodes,['ruleId','definitionSet','committedThrough','transitions','active']);
 if(store.ruleId!==EPISODE_FRAMEWORK_D2C_ID||store.definitionSet!==EPISODE_ALL_D3E.id)fail('the episode store belongs to another rule');
 s.episodes=structuredClone(episodes) as CivilizationState['episodes'];
 checkEpisodeHistory(s);
 // S1 on every site.
 const sites=s.observation!.sites??fail('missing sites');
 growth.forEach((g,i)=>{
  const site=sites[i]!,view=site.view;
  if(!g.present){
   // A site the rule has never stepped (never inhabited since the rule began) has no counter; an inhabited one must.
   if(view.inhabited)fail('an inhabited site without the S1 counter');return;
  }
  if(g.rule!=='s1'||!nat(g.count))fail('a growth counter of another rule');
  const count=g.count as number;
  // End-of-year invariants of S1 (§21.4).
  if(count>GROWTH.rise-1)fail('a growth count at or above the rise without a rise');
  if(count>s.year)fail('a growth count longer than the history');
  if(!view.inhabited&&count!==0)fail('a growth count on an uninhabited site');
  if(view.scale===3&&count!==0)fail('a growth count at the largest scale');
  if(site.shrinkYears>0&&count!==0)fail('a growth count in a contraction year');
  // The counter is cleared on every scale change, so it cannot hold more years than have passed since the last one.
  let since=s.year;for(let k=site.changes.length-1;k>0;k--)if(site.changes[k]!.view.scale!==site.changes[k-1]!.view.scale){since=s.year-site.changes[k]!.year;break;}
  if(count>since)fail('a growth count older than the last scale change');
 });
 // Resolved choices of the rule's branches.
 for(const d of s.decisions){
  const e=d.templateId===undefined?undefined:DECISION_CATALOG.find(c=>c.templateId===d.templateId);
  if(!e||e.issue==='suspended'||typeof d.actionId!=='string'||!e.actionIds.includes(d.actionId)||!['people','observer'].includes(d.chooser as string))fail('a choice outside the rule\'s branches');
 }
 // The pending choice: recomputed from the state (no RNG).
 if(s.pending){
  const p=s.pending,r=p.review;
  wireObject(p,['id','year','question','context','options','review']);
  if(!r)fail('a pending choice without its branch');
  const receipt=wireObject(r,['ruleId','templateId','actionIds','sources','evidence','weights','autonomousIndex']);
  const index=DECISION_CATALOG.findIndex(c=>c.templateId===receipt.templateId),e=DECISION_CATALOG[index]??fail('an unknown pending branch');
  if(receipt.ruleId!==DECISION_POLICY_D2B_ID||e.issue==='suspended')fail('an unknown pending branch');
  const t=decisionTemplatesV1[index]!;
  if(p.id!==`choice-${s.year}`||p.year!==s.year||p.question!==t.question||p.context!==`世界暦${s.year}年。${s.name}は${s.homeland}で暮らしている。どの道も、未来を約束するものではない。`
   ||!sameWire(JSON.parse(JSON.stringify(p.options)),JSON.parse(JSON.stringify(t.options)))||!sameWire(receipt.actionIds,[...e.actionIds]))fail('the pending branch differs from its catalog entry');
  if(s.lastDecisionId!==index)fail('the decision cursor differs from the pending branch');
  if(!sameWire(receipt.weights,autonomousWeights(s,index)))fail('the pending weights differ from the institutions');
  if(!Number.isSafeInteger(receipt.autonomousIndex)||Number(receipt.autonomousIndex)<0||Number(receipt.autonomousIndex)>=e.actionIds.length)fail('the people\'s choice is out of range');
  const known=new Set(s.history.filter(h=>h.year<=s.year).map(h=>h.id));
  for(const key of ['sources','evidence'] as const){const list=receipt[key];if(!Array.isArray(list)||!list.every(x=>typeof x==='string'))fail('invalid branch '+key);}
  if(!(receipt.sources as string[]).every(id=>known.has(id)))fail('a branch source that is not a record');
 }
 return inRawOrder(raw as Record<string,unknown>,s);
}
/** The validated state with the rule's parts put back where the saved value had them (key order included). */
function inRawOrder(raw:Record<string,unknown>,s:CivilizationState):CivilizationState {
 const pick=(source:Record<string,unknown>,keys:readonly string[],value:(k:string)=>unknown)=>Object.fromEntries(keys.map(k=>[k,value(k)]));
 const valid=s as unknown as Record<string,unknown>,observation=raw.observation as Record<string,unknown>,validObservation=valid.observation as Record<string,unknown>;
 const sites=(observation.sites as Record<string,unknown>[]).map((site,i)=>{const v=(validObservation.sites as Record<string,unknown>[])[i]!;
  return pick(site,Object.keys(site),k=>k==='growthRule'||k==='growthCount'?site[k]:v[k]);});
 const observed=pick(observation,Object.keys(observation),k=>k==='sites'?sites:validObservation[k]);
 const rawEconomy=raw.economy as Record<string,unknown>|undefined,validEconomy=valid.economy as Record<string,unknown>|undefined;
 const economy=rawEconomy&&Object.hasOwn(rawEconomy,'vacated')?pick(rawEconomy,Object.keys(rawEconomy),k=>k==='vacated'?structuredClone(rawEconomy.vacated):validEconomy![k]):valid.economy;
 return pick(raw,Object.keys(raw),k=>k==='episodes'?valid.episodes:k==='observation'?observed:k==='economy'?economy:valid[k]) as unknown as CivilizationState;
}
