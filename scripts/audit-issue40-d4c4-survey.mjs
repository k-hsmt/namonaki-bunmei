// Issue #40 D4c-4 survey (docs/issue40-d4c4-design.md): observers only, nothing in the worlds changes.
// On the base p134-L1-up-C2 + Rp + S1 + HL1 + I3, I2-slow and C-Ix (+ I3), each with and without A + B, 70 worlds ×
// 5000 years (tuning seeds), it measures:
//  1. the memory log entries that change nothing (remember() at the cap), by kind and reason;
//  2. the experiences of A and B: their source facts, the roots cited by several transitions or episodes, and the
//     first-year rule (an experience is never renewed);
//  3. A (dike) and B (the choice branches) stage by stage: in force → drawn / presented → status → before / after
//     probability → the direct change of the same draw; the first year an A + B world differs from the same world
//     without A + B;
//  4. the shortage records not cited by the food episodes (a district already concerned), and the relocations and the
//     scarce-stores choice records citing them;
//  5. the people's own choices under four weights (none, institutions, experiences, both) with the same draw value.
// Plus the production engine alone (createCivilization + step + chooseAutomatically) for the cap entries.
// HISTORY40_D4C4_SHARD=i/n, HISTORY40_D4C4_MERGE=n, HISTORY40_D4C4_QUICK=1 (2 worlds × 1500 years).
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {createCivilization,step,chooseAutomatically} from '../dist/story/engine.js';
import {episodesAt} from '../dist/story/episode-d2c-review.js';
import {experiencesThrough,choiceExperiencesThrough,strength as expStrength} from '../dist/story/experience-weights-d3e-review.js';
import {DECISION_CATALOG,ACTION_TENDENCY,weightedIndex} from '../dist/story/decision-policy-d2b-review.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const quick=process.env.HISTORY40_D4C4_QUICK==='1',HORIZON=quick?1500:5000,W0=quick?500:1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1';
const AB=BASE.replace('+population-','+weights-d3e-ab+population-');
const SETTINGS={base:BASE+'+institutions-d4c3-i3','base-ab':AB+'+institutions-d4c3-i3','i2-slow':BASE+'+institutions-d4c3-i2-slow','i2-slow-ab':AB+'+institutions-d4c3-i2-slow',
 'c-ix':BASE+'+institutions-d4c3-c-ix-i3','c-ix-ab':AB+'+institutions-d4c3-c-ix-i3'};
const [shard,shards]=(process.env.HISTORY40_D4C4_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C4_MERGE??0);
const out='artifacts/history40-d4c4-survey',sha=s=>createHash('sha256').update(s).digest('hex');
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const SHORTAGE=/の食糧不足が続く$/,RELOCATION=/へ住まいを移す人々$/;
const CHOICE_REASON=/選択から備蓄|共同作業の経験が次の世代|異なる記憶を残す|移住者を迎え入れた経験|遠方への往来が次世代|病人を助けた記憶/;
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>a.length?sum(a)/a.length:null;
const inc=(o,k,n=1)=>{o[k]=(o[k]??0)+n;};
const fails=[];const check=(ok,msg)=>{if(!ok)fails.push(msg);};

async function runOne(c,setting){
 const draws=[],choices=[];const ab=setting.endsWith('-ab');
 const o={draw:r=>draws.push(r),...(ab?{choice:r=>choices.push(r)}:{})};
 let w=await createReviewWorld(c.seed,SETTINGS[setting]);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,HORIZON-s.year,'automatic',o);}
 const s=w.terrain.review.state,log=s.memory.log,tag=c.id+'/'+setting,byId=new Map(s.history.map(r=>[r.id,r]));
 // ---- 1. memory log entries that change nothing ----
 const noop={};{const cur=new Map();for(const e of log){const prev=cur.get(e.kind);
  if(prev!==undefined&&e.action!=='lost'&&e.strength===prev){const why=CHOICE_REASON.test(e.reason)?'choice':/この経験が後の世代へ/.test(e.reason)?'event':'other';inc(noop,e.action+':'+why+':'+e.kind);}
  if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}}
 // ---- 2. experiences and the roots cited more than once ----
 const eps=episodesAt(s,s.episodes.committedThrough),A=experiencesThrough(s,s.episodes.committedThrough),B=choiceExperiencesThrough(s,s.episodes.committedThrough);
 const citeEpisodes=new Map(),citeTransitions=new Map();
 for(const e of eps)for(const t of e.transitions)for(const x of t.evidence){if(x.type!=='record')continue;citeTransitions.set(x.id,(citeTransitions.get(x.id)??0)+1);const set=citeEpisodes.get(x.id)??new Set();set.add(e.id);citeEpisodes.set(x.id,set);}
 const roots={};for(const x of [...A,...B]){const t=roots[x.type]??={n:0,late:0,multiTransition:0,multiEpisode:0};t.n++;if(x.year>=W0)t.late++;
  if((citeTransitions.get(x.root)??0)>1)t.multiTransition++;if((citeEpisodes.get(x.root)?.size??0)>1)t.multiEpisode++;}
 // the first-year rule: the experience's year is the first year a qualifying transition cites its root
 const firstCite=new Map();for(const e of eps)for(const t of e.transitions){const ids=t.evidence.filter(x=>x.type==='record').map(x=>x.id);
  const q=(e.kind==='recovery'&&t.kind==='started')?ids.filter(id=>byId.get(id)?.kind==='flood').map(id=>'flood-damage:'+id):
   e.kind==='food'&&t.kind==='started'?ids.filter(id=>SHORTAGE.test(byId.get(id)?.title??'')).map(id=>'food-shortage:'+id):[];
  for(const k of q)if(!firstCite.has(k))firstCite.set(k,t.year);}
 for(const x of [...A,...B])if(x.type==='flood-damage'||x.type==='food-shortage')check(firstCite.get(x.type+':'+x.root)===x.year,tag+' experience year '+x.type);
 const keys=[...A,...B].map(x=>x.type+':'+x.root);check(new Set(keys).size===keys.length,tag+' experience unique');
 // records with links of their own (HL1, I3) cited by the episodes
 const linkedCited={};for(const r of s.history){if(!r.relatedIds?.length)continue;const k=/^legacy-formed-/.test(r.kind??'')?'i3-reformed':/^housing-/.test(r.kind??'')?'housing':'other';
  const n=citeEpisodes.get(r.id)?.size??0;const t=linkedCited[k]??={records:0,citedByEpisodes:0};t.records++;if(n)t.citedByEpisodes++;}
 // ---- 3a. A (dike): in force by year → drawn → status → direct change ----
 const funnelA={experiences:A.filter(x=>x.type==='flood-damage'&&x.year>=W0).length,floodRecords:s.history.filter(r=>r.kind==='flood'&&r.year>=W0).length,
  inForceYears:0,drawnYears:0,status:{},selected:0,selectedWithout:0,changedDraws:0,shareWith:0,shareWithout:0};
 {const dikeIn=y=>A.some(x=>x.type==='flood-damage'&&expStrength(y-x.year)>0);const drawBy=new Map(draws.map(d=>[d.year,d]));
  for(let y=W0;y<=HORIZON;y++){if(!dikeIn(y))continue;funnelA.inForceYears++;const d=drawBy.get(y);if(!d?.drawn)continue;funnelA.drawnYears++;
   const x=(d.weights??[]).find(x=>x.kind==='dike');inc(funnelA.status,x?x.status:ab?'not-reported':'weights-off');
   if(x&&ab){funnelA.shareWith+=x.shareWith;funnelA.shareWithout+=x.shareWithout;if(d.selected==='dike')funnelA.selected++;if(d.selectedWithout==='dike')funnelA.selectedWithout++;}}
  for(const d of draws)if(d.year>=W0&&d.drawn&&d.weights&&d.selected!==d.selectedWithout)funnelA.changedDraws++;
  funnelA.shareWith=r3(funnelA.shareWith);funnelA.shareWithout=r3(funnelA.shareWithout);}
 // ---- 3b. B: each presented branch of a mapped template, by why the weight did or did not act ----
 const funnelB={experiences:{},opportunities:{},changed:0};
 for(const x of B)if(x.year>=W0)inc(funnelB.experiences,x.type+(x.actionId?':'+x.actionId:''));
 for(const d of s.decisions){if(d.year<W0||!d.templateId||!['scarce-stores','surplus'].includes(d.templateId))continue;
  const exps=d.templateId==='surplus'?B.filter(x=>x.type==='food-shortage'):B.filter(x=>x.type==='choice-failed');
  const before=exps.filter(x=>x.year<d.year),force=before.filter(x=>expStrength(d.year-x.year)>0);
  const granaryAt=(()=>{let on=false;for(const e of log){if(e.year>d.year||(e.year===d.year&&CHOICE_REASON.test(e.reason)))break;if(e.kind==='granary')on=e.action!=='lost';}return on;})();
  const why=!before.length?'no-experience-yet':!force.length?'expired':d.templateId==='surplus'&&granaryAt?'void-granary':'in-force';
  inc(funnelB.opportunities,d.templateId+':'+why);}
 for(const r of choices)if(r.year>=W0&&r.indexWithout!==r.autonomousIndex)funnelB.changed++;
 // ---- 4. shortage records not cited; relocations citing them ----
 // the district of a shortage record, from its title (regional-economy names the districts 川辺・丘陵・入り江 in order)
 const NAMES=['川辺','丘陵','入り江'],districtOf=r=>NAMES.findIndex(n=>r.title===n+'の食糧不足が続く');
 const food=eps.filter(e=>e.kind==='food');
 const activeAt=(y,i)=>food.find(e=>e.startedYear<y&&(e.endedYear===null||e.endedYear>=y)&&(()=>{let st=null;for(const t of e.transitions){if(t.year>=y)break;st=t.state;}return st?.districts?.includes(i);})());
 const shortages={records:0,cited:0,uncited:{concerned:0,other:0}},uncitedIds=new Set();
 // the food episodes: how many started from W0, how long the years from W0 were covered by an active one, the longest
 const foodEp={startedLate:food.filter(e=>e.startedYear>=W0).length,activeYears:0,longest:0,activeAtEnd:food.filter(e=>e.endedYear===null).length};
 for(let y=W0;y<=HORIZON;y++)if(food.some(e=>e.startedYear<=y&&(e.endedYear===null||e.endedYear>=y)))foodEp.activeYears++;
 for(const e of food)foodEp.longest=Math.max(foodEp.longest,(e.endedYear??HORIZON)-e.startedYear);
 for(const r of s.history){if(r.year<W0||!SHORTAGE.test(r.title))continue;shortages.records++;if(citeEpisodes.has(r.id)){shortages.cited++;continue;}
  uncitedIds.add(r.id);const i=districtOf(r);check(i>=0,tag+' shortage district');if(activeAt(r.year,i))shortages.uncited.concerned++;else shortages.uncited.other++;}
 const relocations={records:0,citingShortage:0,response:0,notResponse:{shortageUncited:0,shortageCited:0}};
 for(const r of s.history){if(r.year<W0||!RELOCATION.test(r.title))continue;relocations.records++;const sh=(r.relatedIds??[]).filter(id=>SHORTAGE.test(byId.get(id)?.title??''));if(!sh.length)continue;
  relocations.citingShortage++;if(citeEpisodes.has(r.id)){relocations.response++;continue;}if(sh.some(id=>uncitedIds.has(id)))relocations.notResponse.shortageUncited++;else relocations.notResponse.shortageCited++;}
 // the scarce-stores choices: the choice record cites the shortage that raised the issue; is it taken as a response?
 const scarceChoices={choices:0,citingShortage:0,response:0,notResponse:{shortageUncited:0,shortageCited:0}};
 {const choiceYears=new Set(s.decisions.filter(d=>d.year>=W0&&d.templateId==='scarce-stores').map(d=>d.year));
  for(const r of s.history){if(r.tag!=='選択'||!choiceYears.has(r.year))continue;scarceChoices.choices++;const sh=(r.relatedIds??[]).filter(id=>SHORTAGE.test(byId.get(id)?.title??''));if(!sh.length)continue;
   scarceChoices.citingShortage++;if(citeEpisodes.has(r.id)){scarceChoices.response++;continue;}if(sh.some(id=>uncitedIds.has(id)))scarceChoices.notResponse.shortageUncited++;else scarceChoices.notResponse.shortageCited++;}}
 // ---- 5. the people's choices: four weights, the same draw value (A + B worlds: the receipts carry the draw) ----
 const four={n:0,tied:0,tilted:{inst:0,exp:0,both:0},direct:{instVsNone:0,expVsNone:0,bothVsNone:0,bothVsInst:0,bothVsExp:0},actualIsBoth:0,
  pChosen:{none:0,inst:0,exp:0,both:0},argmaxChosen:{inst:0,both:0}};
 for(const r of choices){if(r.year<W0)continue;four.n++;const n=r.base.length,W={none:Array(n).fill(1),inst:[...r.base],exp:[...r.factors],both:[...r.weights]};
  const idx=Object.fromEntries(Object.entries(W).map(([k,ws])=>[k,weightedIndex(r.draw,ws)]));
  if(idx.both===r.autonomousIndex)four.actualIsBoth++;
  for(const k of ['inst','exp','both'])if(Math.max(...W[k])>Math.min(...W[k])+1e-9)four.tilted[k]++;
  const mx=Math.max(...r.base);if(r.base.filter(w=>w>=mx-1e-9).length>1&&mx>Math.min(...r.base)+1e-9)four.tied++;
  if(idx.inst!==idx.none)four.direct.instVsNone++;if(idx.exp!==idx.none)four.direct.expVsNone++;if(idx.both!==idx.none)four.direct.bothVsNone++;if(idx.both!==idx.inst)four.direct.bothVsInst++;if(idx.both!==idx.exp)four.direct.bothVsExp++;
  for(const k of Object.keys(W)){const t=sum(W[k]);four.pChosen[k]+=W[k][r.autonomousIndex]/t;}
  for(const k of ['inst','both']){const m=Math.max(...W[k]);if(W[k][r.autonomousIndex]>=m-1e-9&&m>Math.min(...W[k])+1e-9)four.argmaxChosen[k]++;}}
 for(const k of Object.keys(four.pChosen))four.pChosen[k]=r3(four.pChosen[k]);
 // the civilization's own tendency: what it chose, by template and by the institution the action continues
 const tendency={},byTemplate={};let prev=new Map(),same=0,pairs=0;
 for(const d of s.decisions){if(d.year<W0||!d.templateId)continue;inc(tendency,ACTION_TENDENCY[d.actionId]??'unmapped');const t=byTemplate[d.templateId]??={};inc(t,d.actionId);
  if(prev.has(d.templateId)){pairs++;if(prev.get(d.templateId)===d.actionId)same++;}prev.set(d.templateId,d.actionId);}
 // ---- the year signature (the draws and the choices) for the first year A + B differs ----
 const sig=new Map();for(const d of draws)sig.set(d.year,(d.drawn?'1':'0')+(d.selected??''));for(const d of s.decisions)if(d.templateId)sig.set(d.year,(sig.get(d.year)??'')+'|'+d.actionId);
 const directYears=new Set([...draws.filter(d=>d.weights&&d.selected!==d.selectedWithout).map(d=>d.year),...choices.filter(r=>r.indexWithout!==r.autonomousIndex).map(r=>r.year)]);
 return {row:{id:c.id,seed:c.seed,setting,noop,roots,linkedCited,funnelA,funnelB,shortages,relocations,scarceChoices,foodEp,four,tendency,byTemplate,repeat:{pairs,same}},sig,directYears};
}

// the production engine alone: the entries that change nothing (cap), 5000 years
function production(c){const s=createCivilization(c.seed);while(s.year<HORIZON){if(s.pending)chooseAutomatically(s);else step(s);}
 const noop={};const cur=new Map();for(const e of s.memory.log){const prev=cur.get(e.kind);if(prev!==undefined&&e.action!=='lost'&&e.strength===prev)inc(noop,e.action+':'+(CHOICE_REASON.test(e.reason)?'choice':'other')+':'+e.kind);if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}
 return {id:c.id,setting:'production-engine',noop,entries:s.memory.log.length};}

async function world(c){const rows=[],sigs={};
 for(const k of Object.keys(SETTINGS)){const r=await runOne(c,k);sigs[k]=r;rows.push(r.row);}
 // the first year an A + B world differs from the same setting without A + B, and whether a direct change made it
 for(const k of ['base','i2-slow','c-ix']){const a=sigs[k].sig,b=sigs[k+'-ab'].sig;let first=null;for(let y=1;y<=HORIZON;y++)if((a.get(y)??'')!==(b.get(y)??'')){first=y;break;}
  rows.find(r=>r.setting===k+'-ab').divergence={first,direct:first!==null&&sigs[k+'-ab'].directYears.has(first)};}
 rows.push(production(c));return rows;}

let rows=[],failsAll=[];
if(merge){for(let i=0;i<merge;i++){const d=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));rows.push(...d.rows);failsAll.push(...d.fails);}}
else{for(const [i,c] of cases.filter((c,i)=>i%shards===shard).entries()){const t=performance.now();rows.push(...await world(c));console.log(c.id,Math.round(performance.now()-t)+'ms',fails.length+' fails');}
 failsAll=fails;if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({rows,fails}));process.exit();}}

const addAll=objs=>{const t={};for(const o of objs)for(const [k,v] of Object.entries(o??{}))if(typeof v==='number')inc(t,k,v);else if(v&&typeof v==='object')t[k]=addAll([t[k]??{},v]);return t;};
const summary={horizon:HORIZON,from:W0,worlds:new Set(rows.map(r=>r.id)).size,fails:failsAll.length,failSamples:failsAll.slice(0,20),settings:{}};
for(const k of [...Object.keys(SETTINGS),'production-engine']){const rs=rows.filter(r=>r.setting===k);if(!rs.length)continue;
 const T=rs.map(r=>r.tendency??{}),gran=T.map(t=>(t.granary??0)/Math.max(1,sum(Object.values(t))));
 summary.settings[k]={worlds:rs.length,noop:addAll(rs.map(r=>r.noop)),noopWorlds:rs.filter(r=>Object.keys(r.noop).length).length,
  ...(k==='production-engine'?{}:{roots:addAll(rs.map(r=>r.roots)),linkedCited:addAll(rs.map(r=>r.linkedCited)),funnelA:addAll(rs.map(r=>r.funnelA)),funnelB:addAll(rs.map(r=>r.funnelB)),
   shortages:addAll(rs.map(r=>r.shortages)),foodEp:{startedLate:sum(rs.map(r=>r.foodEp.startedLate)),activeYearsShare:distribution(rs.map(r=>r.foodEp.activeYears/(HORIZON-W0+1))),longest:distribution(rs.map(r=>r.foodEp.longest)),activeAtEnd:sum(rs.map(r=>r.foodEp.activeAtEnd))},relocations:addAll(rs.map(r=>r.relocations)),scarceChoices:addAll(rs.map(r=>r.scarceChoices)),four:addAll(rs.map(r=>r.four)),tendency:addAll(T),byTemplate:addAll(rs.map(r=>r.byTemplate)),repeat:addAll(rs.map(r=>r.repeat)),
   granaryShareByWorld:distribution(gran),
   divergence:rs[0].divergence!==undefined?{first:distribution(rs.map(r=>r.divergence.first).filter(v=>v!==null)),never:rs.filter(r=>r.divergence.first===null).length,direct:rs.filter(r=>r.divergence.direct).length}:null})};}
const resultsJson=JSON.stringify({summary,rows});
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:sha(resultsJson),commit,dirtyWorktree:dirty,summary,rows},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c4-survey',worlds:summary.worlds,fails:failsAll.length,resultsSha256:sha(resultsJson),out}));
