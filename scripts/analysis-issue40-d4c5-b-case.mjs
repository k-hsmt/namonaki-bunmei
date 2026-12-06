// Issue #40 D4c-5 (Human review ②, Q3): the one choice the B shadow changed in stage 2 — acceptance, base / E0, desert-6,
// year 1304, scarce-stores. Read-only analysis; no rule, policy or save format changes.
//  1. The E0 run (the review policy, with the choice observed) and the experiences B reads at that choice: each one's source
//     choice record, its failure (the episode transition), the year it formed, its age and strength, and the institutions.
//  2. The choice receipt: the candidates in order, the institutions' weights, the one draw, B's factors (the shadow),
//     each candidate's probability with and without B, and the interval the draw falls in.
//  3. The same world with B on for every choice ("E0 + B"; a policy object built here from the same parts plus B, never a
//     review policy name): the same state as E0 up to the choice, then its course. Before running it, the builder is checked
//     to reproduce the E0 review run exactly (without B). E0 + B is B alone laid over E0, not the EAB / EA comparison.
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,parsePopulationPolicyInternal} from '../dist/story/review-save-d2b.js';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld,chooseArchitectureWorld} from '../dist/architecture/production-v1.js';
import {createEventPolicyD2a} from '../dist/story/event-policy-d2a-review.js';
import {EPISODE_ALL_D3E} from '../dist/story/episode-all-d3e-review.js';
import {EXPERIENCE_WEIGHTS_POLICY_D3E_B,choiceExperiencesThrough,strength} from '../dist/story/experience-weights-d3e-review.js';
import {INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support-d4a-review.js';
import {climateDeviation} from '../dist/story/climate-deviation-s2-review.js';
import {populationTotalsBetween} from '../dist/story/observations.js';
import {allocateSeeds,isCivilizationEvent} from './lib/history40-measures.mjs';

const HORIZON=5000,YEAR=1304,TEMPLATE='scarce-stores';
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0';
const seed=allocateSeeds({tuning:10,acceptance:20}).biomes.desert.acceptance[5];
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const r3=v=>Math.round(v*1000)/1000;

// the policy object from the name's parts (as review-save-d2b's populationPolicy builds it), with B optionally added
function policyFrom(withB,observeChoice){const q=parsePopulationPolicyInternal(POLICY);
 return createEventPolicyD2a('hardship-linked',{decisions:true,episodes:EPISODE_ALL_D3E,...(withB?{choiceWeights:EXPERIENCE_WEIGHTS_POLICY_D3E_B}:{}),...(observeChoice?{observeChoice}:{}),
  indicators:INDICATOR_SETTINGS_D4A[q.population.indicators],population:q.population,...(q.population.climate?.startsWith('s2')?{climateDeviation}:{}),...(q.hardship?{hardship:q.hardship}:{}),...(q.recovery?{recovery:q.recovery}:{}),
  ...(q.institutions?{institutions:q.institutions}:{}),...(q.memory?{memory:q.memory}:{})});}
async function runBuilt(withB){const choices=[],p=policyFrom(withB,r=>choices.push(r));let w=(await createNewArchitectureWorld(seed)).architecture,atChoice=null;
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  if(s.pending){w=await chooseArchitectureWorld(w,'random',p);continue;}
  // stop just before the year of the case to keep the state it is presented on
  if(!atChoice&&s.year<YEAR-1){w=await advanceArchitectureWorld(w,YEAR-1-s.year,'automatic',{},undefined,p);continue;}
  if(!atChoice)atChoice=sha(s);
  w=await advanceArchitectureWorld(w,HORIZON-s.year,'automatic',{},undefined,p);}
 return {s:w.terrain.review.state,arch:w.architecture,choices,before:atChoice};}

// 1. the E0 review run, stopped at the choice
let w=await createReviewWorld(seed,POLICY);const choicesE0=[];
w=await advanceReviewWorld(w,YEAR-1,'automatic',{choice:r=>choicesE0.push(r)});
while(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
const stateBefore=sha(w.terrain.review.state);
const s0=w.terrain.review.state;const through=s0.episodes.committedThrough;
const exps=choiceExperiencesThrough(s0,through).filter(e=>e.type==='choice-failed');
const byId=new Map(s0.history.map(r=>[r.id,r]));
const episodes=s0.episodes;
const transitionOf=id=>{const t=episodes.transitions.find(t=>t.id===id);return t?{episode:t.episodeId,kind:t.kind,year:t.year,state:t.state,evidence:t.evidence.map(x=>x.type==='record'?{...x,title:byId.get(x.id)?.title,year:byId.get(x.id)?.year}:x)}:null;};
const experiences=exps.map(e=>{const rec=byId.get(e.root),dec=s0.decisions.find(d=>d.year===rec?.year&&d.templateId===TEMPLATE);
 return {actionId:e.actionId,choiceYear:rec?.year,choiceRecord:rec?{id:rec.id,title:rec.title,tag:rec.tag}:null,chooser:dec?.chooser,failedYear:e.year,transition:e.transition,
  failure:transitionOf(e.transition),ageAt1304:YEAR-e.year,strength:r3(strength(YEAR-e.year)),inForce:strength(YEAR-e.year)>0};});
const legacies=JSON.parse(JSON.stringify(s0.memory?.legacies??{}));
// the choice: advance one year (the branch is presented and chosen automatically in that year)
w=await advanceReviewWorld(w,1,'stop',{choice:r=>choicesE0.push(r)});
const pend=w.terrain.review.state.pending;
const receipt=choicesE0.find(r=>r.year===YEAR&&r.templateId===TEMPLATE);
const probs=ws=>{const t=ws.reduce((a,b)=>a+b,0);return ws.map(v=>r3(v/t));};
const bounds=ws=>{const t=ws.reduce((a,b)=>a+b,0);let a=0;return ws.map(v=>{a+=v/t;return r3(a);});};
const withB=receipt.shadowB?receipt.base.map((v,i)=>v*receipt.factors[i]*receipt.shadowB.factors[i]):null;
const choice={year:receipt.year,actionIds:receipt.actionIds,institutionWeights:receipt.base,factorsE0:receipt.factors,draw:r3(receipt.draw),
 probabilityE0:probs(receipt.weights),boundsE0:bounds(receipt.weights),indexE0:receipt.autonomousIndex,
 shadowB:receipt.shadowB?{factors:receipt.shadowB.factors.map(r3),report:receipt.shadowB.report,index:receipt.shadowB.index,probability:probs(withB),bounds:bounds(withB)}:null,
 indexWithoutInstitutions:receipt.indexWithoutInstitutions,pendingAfterStop:!!pend};
while(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,HORIZON-s.year,'automatic');}
const e0Review={s:w.terrain.review.state,arch:w.architecture};

// 2. the builder reproduces E0 exactly; then E0 + B
const e0Built=await runBuilt(false);
const builderSame=sha(e0Built.s)===sha(e0Review.s)&&sha(e0Built.arch)===sha(e0Review.arch)&&e0Built.before===stateBefore;
const eb=await runBuilt(true);

// 3. the two courses after the choice
const firstDiff=(a,b)=>{let k=0;while(k<a.length&&k<b.length&&a[k]===b[k])k++;return k<Math.max(a.length,b.length)?[a[k],b[k]]:null;};
const trail=s=>s.history.map(r=>r.year+'|'+r.title);
const course=s=>{const pop=populationTotalsBetween(s.observation,0,HORIZON).map(v=>v.population),civ=s.history.filter(isCivilizationEvent);
 const per=(a,b)=>({civilizationRecords:civ.filter(r=>r.year>=a&&r.year<=b).length,decisions:s.decisions.filter(d=>d.year>=a&&d.year<=b).map(d=>d.templateId+'/'+(d.actionId??'')).length,
  scarce:Object.fromEntries(['share-stores','local-judgement','seek-new-land'].map(k=>[k,s.decisions.filter(d=>d.year>=a&&d.year<=b&&d.templateId===TEMPLATE&&d.actionId===k).length])),
  institutionsFormed:s.history.filter(r=>r.year>=a&&r.year<=b&&/^legacy-formed/.test(r.kind??'')).length,institutionsLost:s.history.filter(r=>r.year>=a&&r.year<=b&&/^legacy-(lost|ended)/.test(r.kind??'')).length,
  peopleEnd:pop[b]});
 return {y1304to1404:per(1304,1404),y1405to5000:per(1405,5000),final:{population:s.population,food:r3(s.food),cohesion:r3(s.cohesion),knowledge:r3(s.knowledge),exchange:r3(s.exchange)}};};
const after1304=(s,n)=>s.history.filter(r=>r.year>=YEAR&&r.year<=YEAR+n).map(r=>r.year+' '+r.tag+' '+r.title);
const bReceipt=eb.choices.find(r=>r.year===YEAR&&r.templateId===TEMPLATE);
const bEarlier=eb.choices.filter(r=>r.year<YEAR&&r.autonomousIndex!==r.indexWithout);
const out={issue:40,step:'D4c-5 review ② Q3: the B case',seed,world:'desert-6 (acceptance)',policy:POLICY,experiences,legacies,choice,
 builder:{reproducesE0:builderSame},
 eb:{sameStateBeforeChoice:eb.before===stateBefore,earlierChoicesChangedByB:bEarlier.map(r=>({year:r.year,templateId:r.templateId})),
  choice:bReceipt?{factors:bReceipt.factors.map(r3),index:bReceipt.autonomousIndex,indexWithout:bReceipt.indexWithout,actionId:bReceipt.actionIds[bReceipt.autonomousIndex]}:null,
  laterChoicesChangedByB:eb.choices.filter(r=>r.year>YEAR&&r.autonomousIndex!==r.indexWithout).map(r=>({year:r.year,templateId:r.templateId,from:r.actionIds[r.indexWithout],to:r.actionIds[r.autonomousIndex]})),
  appliedLater:eb.choices.filter(r=>r.year>YEAR&&r.report.some(x=>x.status==='applied')).length},
 firstRecordDifference:firstDiff(trail(e0Review.s),trail(eb.s)),
 sameFinalState:sha(e0Review.s)===sha(eb.s),
 courses:{E0:course(e0Review.s),E0B:course(eb.s)},
 records1304to1340:{E0:after1304(e0Review.s,36),E0B:after1304(eb.s,36)}};
await mkdir('artifacts/history40-d4c5-b-case',{recursive:true});
await writeFile('artifacts/history40-d4c5-b-case/report.json',JSON.stringify(out,null,1));
console.log(JSON.stringify({builder:out.builder,sameBefore:out.eb.sameStateBeforeChoice,choice:out.choice,ebChoice:out.eb.choice,firstRecordDifference:out.firstRecordDifference},null,1));
