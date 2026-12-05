// Issue #40 D4c-5 (docs/issue40-d4c5-design.md §8): stage 0 and stage 1 of the total comparison. Observers only.
// STAGE=0: identities.
//   - I3 on I2-slow: i2-slow + R0 vs i2-slow-i3 + R0, without and with A + B (both seed groups);
//   - HL1 on the other seed group: rp-s1 vs rp-s1-hl1 (+ I3 + R0), without and with A + B (GROUP=acceptance);
//   - the observers change nothing: E0 / EA / EAB with every observer vs none (the first world of each biome);
//   - reproduction: the i2-slow + R0 worlds have the same final state as in the D4c-4 R0 comparison (same policy names).
//   Identity = the whole state with the records' relatedIds removed, the architecture, the draw and choice receipts, the
//   experiences; the records whose relatedIds differ must be of the link's own kind (I3: legacy-formed-*; HL1: housing-*).
// STAGE=1: the base (HL1 + I3 + R0) with E0 / EA / EAB, years 1–1000, 1001–5000 and all: A's funnel (target / other
//   candidates), B's funnel (formed, in force, presented, applied, void, the probability change, the direct choice changes
//   with their content), the choices' institution weights, the first divergence between the settings and its kind, and
//   the worlds' differences afterwards. E0 and EAB are checked against the D4c-4 R0 comparison (same policy names).
// Env: STAGE, GROUP=tuning|acceptance, HISTORY40_D4C5_SHARD=i/n, HISTORY40_D4C5_MERGE=n, HISTORY40_D4C5_QUICK=1.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {experiencesThrough,choiceExperiencesThrough,strength as expStrength} from '../dist/story/experience-weights-d3e-review.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const STAGE=process.env.STAGE??'1',GROUP=process.env.GROUP??'tuning';
if(!['0','1'].includes(STAGE)||!['tuning','acceptance'].includes(GROUP))throw Error('STAGE / GROUP');
const quick=process.env.HISTORY40_D4C5_QUICK==='1',HORIZON=quick?1500:5000,W0=quick?500:1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const [shard,shards]=(process.env.HISTORY40_D4C5_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C5_MERGE??0);
const out=`artifacts/history40-d4c5-s${STAGE}-${GROUP}`,sha=s=>createHash('sha256').update(s).digest('hex');
const HEAD='hardship-linked+decisions-d2b+episodes-all-d3e',POP='+population-d4b-p134-L1-up-C2',R0='+memory-d4c4-r0';
const W={E0:'',EA:'+weights-d3e-a',EAB:'+weights-d3e-ab'};
const P=(w,rec,inst)=>HEAD+W[w]+POP+'+recovery-d4c2-'+rec+'+institutions-d4c3-'+inst+R0;
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b][GROUP].slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const firstOfBiome=new Set(BIOMES.map(b=>cases.find(c=>c.biome===b).id));
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,sum=a=>a.reduce((x,y)=>x+y,0);
const inc=(o,k,n=1)=>{o[k]=(o[k]??0)+n;};
const fails=[];const check=(ok,msg)=>{if(!ok)fails.push(msg);};
const PERIODS={early:[1,Math.min(1000,W0-1)],late:[W0,HORIZON],all:[1,HORIZON]};
const periodsOf=y=>Object.entries(PERIODS).filter(([,[a,b]])=>y>=a&&y<=b).map(([k])=>k);
// the D4c-4 R0 comparison's final states (same policy names), when its report is here
const d4c4=(()=>{const f=`artifacts/history40-d4c4-r0-${GROUP}/report.json`;if(quick||!existsSync(f))return null;const r=JSON.parse(readFileSync(f,'utf8'));
 return {commit:r.commit,sha:new Map(r.rows.map(x=>[x.id+'/'+x.setting,x.stateSha[1]]))};})();

async function run(c,policy,observe=true){const draws=[],choices=[];const o=observe?{draw:r=>draws.push(r),choice:r=>choices.push(r)}:undefined;
 let w=await createReviewWorld(c.seed,policy);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,HORIZON-s.year,'automatic',o);}
 const s=w.terrain.review.state;
 return {w,s,draws,choices,stateSha:sha(JSON.stringify(s)),receiptHash:sha(JSON.stringify([draws,choices],(k,v)=>k==='ms'||k==='weightMs'?undefined:v))};}

// ---- stage 0 ----
const strip=s=>JSON.stringify({...s,history:s.history.map(({relatedIds,...r})=>r)});
function identity(tag,a,b,kindRe){
 check(strip(a.s)===strip(b.s),tag+' state but relatedIds');
 check(JSON.stringify(a.w.architecture)===JSON.stringify(b.w.architecture),tag+' architecture');
 check(a.receiptHash===b.receiptHash,tag+' receipts');
 const t=s=>s.episodes.committedThrough;
 check(JSON.stringify([experiencesThrough(a.s,t(a.s)),choiceExperiencesThrough(a.s,t(a.s))])===JSON.stringify([experiencesThrough(b.s,t(b.s)),choiceExperiencesThrough(b.s,t(b.s))]),tag+' experiences');
 let differ=0,other=0;a.s.history.forEach((r,i)=>{const q=b.s.history[i];if(JSON.stringify(r.relatedIds??null)!==JSON.stringify(q?.relatedIds??null)){differ++;if(!kindRe.test(r.kind??''))other++;}});
 check(other===0,tag+' relatedIds differ only on the link kind');
 return {differ,sameState:a.stateSha===b.stateSha};}
async function stage0(c){const rows=[];
 for(const w of ['E0','EAB']){
  const a=await run(c,P(w,'rp-s1-hl1','i2-slow')),b=await run(c,P(w,'rp-s1-hl1','i2-slow-i3'));
  const r=identity(c.id+'/I3/'+w,a,b,/^legacy-formed-/);
  // reproduction of the D4c-4 comparison (i2-slow + R0 under the same names)
  const ref=d4c4?.sha.get(c.id+'/'+(w==='E0'?'i2-slow':'i2-slow-ab'));if(ref)check(ref===a.stateSha,c.id+'/I3/'+w+' reproduces D4c-4');
  rows.push({id:c.id,check:'i3',w,...r,reproduced:ref?ref===a.stateSha:null});
  if(GROUP==='acceptance'){const x=await run(c,P(w,'rp-s1','i3')),y=await run(c,P(w,'rp-s1-hl1','i3'));rows.push({id:c.id,check:'hl1',w,...identity(c.id+'/HL1/'+w,x,y,/^housing-/)});}}
 if(firstOfBiome.has(c.id))for(const w of ['E0','EA','EAB']){const a=await run(c,P(w,'rp-s1-hl1','i3')),b=await run(c,P(w,'rp-s1-hl1','i3'),false);
  const same=a.stateSha===b.stateSha&&JSON.stringify(a.w.architecture)===JSON.stringify(b.w.architecture);check(same,c.id+'/observers/'+w);rows.push({id:c.id,check:'observers',w,same});}
 return rows;}

// ---- stage 1 ----
const CHOICE_TEMPLATES=['scarce-stores','surplus'];
function measures(c,k,x){const {s,draws,choices}=x,byId=new Map(s.history.map(r=>[r.id,r]));
 const A=experiencesThrough(s,s.episodes.committedThrough),B=choiceExperiencesThrough(s,s.episodes.committedThrough);
 const per=()=>Object.fromEntries(Object.keys(PERIODS).map(p=>[p,{}]));
 // A: the draws with dike weighed; the direct changes, split into those touching dike and the swaps between the others
 const a=per();for(const d of draws){if(!d.drawn)continue;const dike=(d.weights??[]).find(x=>x.kind==='dike');
  for(const p of periodsOf(d.year)){const t=a[p];inc(t,'drawn');if(dike){inc(t,'dike:'+dike.status);t.shareWith=(t.shareWith??0)+dike.shareWith;t.shareWithout=(t.shareWithout??0)+dike.shareWithout;}
   if(d.weights&&d.selected!==d.selectedWithout){inc(t,'changed');inc(t,d.selected==='dike'||d.selectedWithout==='dike'?'changed:dike':'changed:other');}}}
 for(const p of Object.keys(a)){a[p].shareWith=r3(a[p].shareWith);a[p].shareWithout=r3(a[p].shareWithout);}
 const expA=per();for(const e of A)for(const p of periodsOf(e.year))inc(expA[p],e.type);
 // B: formed; each presented branch of a mapped template by its state; applied / void from the receipt; the probability
 // change of the chosen action; the direct changes with what they changed
 const expB=per();for(const e of B)for(const p of periodsOf(e.year))inc(expB[p],e.type+(e.actionId?':'+e.actionId:''));
 const b=per(),changes=[];
 for(const r of choices){if(!CHOICE_TEMPLATES.includes(r.templateId))continue;
  const exps=r.templateId==='surplus'?B.filter(e=>e.type==='food-shortage'):B.filter(e=>e.type==='choice-failed');
  const before=exps.filter(e=>e.year<r.year),force=before.filter(e=>expStrength(r.year-e.year)>0);
  const status=r.report.length?r.report.map(x=>x.status).sort().join('+'):!before.length?'no-experience':!force.length?'expired':'not-mapped';
  const tw=sum(r.weights),tb=sum(r.base),i=r.autonomousIndex,dp=r.weights[i]/tw-r.base[i]/tb;
  for(const p of periodsOf(r.year)){const t=b[p];inc(t,r.templateId+':'+status);if(r.report.length){t.absProbChange=(t.absProbChange??0)+Math.abs(dp);}if(r.indexWithout!==i)inc(t,'direct');}
  if(r.indexWithout!==i)changes.push({year:r.year,templateId:r.templateId,chosen:r.actionIds[i],without:r.actionIds[r.indexWithout],factors:r.factors.map(r3),status});}
 for(const p of Object.keys(b))if(b[p].absProbChange!==undefined)b[p].absProbChange=r3(b[p].absProbChange);
 // the people's choices: the institutions' weights (all templates)
 const ch=per();for(const r of choices)for(const p of periodsOf(r.year)){const t=ch[p];inc(t,'n');if(Math.max(...r.base)>Math.min(...r.base)+1e-9)inc(t,'tilted');if(r.indexWithoutInstitutions!==r.autonomousIndex)inc(t,'directInstitutions');}
 // the actions by branch (presentations, counts) and the entropy normalized by log(number of actions)
 const branch={};for(const r of choices){const t=branch[r.templateId]??={n:0,actions:r.actionIds.length,late:0,counts:{}};t.n++;if(r.year>=W0)t.late++;inc(t.counts,r.actionIds[r.autonomousIndex]);}
 for(const t of Object.values(branch)){const ps=Object.values(t.counts).map(v=>v/t.n);t.entropy=t.actions>1?r3(-sum(ps.map(p=>p*Math.log(p)))/Math.log(t.actions)):null;}
 // the world: records, quiet years, crises, institutions, food / cohesion, the final population
 const w=per();const civ=new Set(),any=new Set();for(const r of s.history){any.add(r.year);if(r.tag!=='地域')civ.add(r.year);
  for(const p of periodsOf(r.year)){inc(w[p],r.tag==='地域'?'regional':'civilization');if(['famine','flood','epidemic','drought','fire','raid','dispute'].includes(r.kind))inc(w[p],'crisis');}}
 for(const e of s.memory.log)for(const p of periodsOf(e.year))if(e.action==='formed'||e.action==='lost')inc(w[p],'institution:'+e.action);
 const V=s.observation.metrics.values;
 for(const [p,[from,to]] of Object.entries(PERIODS)){let q=0,run=0,longest=0,f=0,co=0,n=0;for(let y=from;y<=to;y++){if(civ.has(y)){run=0;}else{q++;run++;longest=Math.max(longest,run);}const v=V[y];if(v){f+=v[0];co+=v[1];n++;}}
  Object.assign(w[p],{quietYears:q,longestQuiet:longest,food:r3(f/n),cohesion:r3(co/n),decisions:s.decisions.filter(d=>d.year>=from&&d.year<=to&&d.templateId).length});}
 w.all.population=s.population;
 return {id:c.id,seed:c.seed,setting:k,A:a,expA,expB,B:b,choiceChanges:changes,choices:ch,branch,world:w,stateSha:x.stateSha,
  reproduced:k==='EA'?null:(()=>{const ref=d4c4?.sha.get(c.id+'/'+(k==='E0'?'base':'base-ab'));if(!ref)return null;check(ref===x.stateSha,c.id+'/'+k+' reproduces D4c-4');return ref===x.stateSha;})()};}
// the first year two settings differ (the draws and the choices), and its kind in the second
function divergence(x,y){const sig=r=>{const m=new Map();for(const d of r.draws)m.set(d.year,(d.drawn?'1':'0')+(d.selected??''));for(const d of r.s.decisions)if(d.templateId)m.set(d.year,(m.get(d.year)??'')+'|'+d.actionId);return m;};
 const a=sig(x),b=sig(y);let first=null;for(let yr=1;yr<=HORIZON;yr++)if((a.get(yr)??'')!==(b.get(yr)??'')){first=yr;break;}
 if(first===null)return {first:null,kind:'never'};
 const dx=y.draws.find(d=>d.year===first),cx=y.choices.find(r=>r.year===first);
 const kind=dx?.weights&&dx.selected!==dx.selectedWithout?'draw-direct':cx&&cx.indexWithout!==cx.autonomousIndex?'choice-direct':'other';
 return {first,kind};}
async function stage1(c){const runs={};for(const k of Object.keys(W))runs[k]=await run(c,P(k,'rp-s1-hl1','i3'));
 const rows=Object.entries(runs).map(([k,x])=>measures(c,k,x));
 rows.find(r=>r.setting==='EA').divergence={vsE0:divergence(runs.E0,runs.EA)};
 rows.find(r=>r.setting==='EAB').divergence={vsE0:divergence(runs.E0,runs.EAB),vsEA:divergence(runs.EA,runs.EAB)};
 return rows;}

let rows=[],failsAll=[];
if(merge){for(let i=0;i<merge;i++){const d=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));rows.push(...d.rows);failsAll.push(...d.fails);}}
else{for(const [i,c] of cases.entries()){if(i%shards!==shard)continue;const t=performance.now();rows.push(...await (STAGE==='0'?stage0(c):stage1(c)));console.log(c.id,Math.round(performance.now()-t)+'ms',fails.length+' fails');}
 failsAll=fails;if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({rows,fails}));process.exit();}}

const addAll=objs=>{const t={};for(const o of objs)for(const [k,v] of Object.entries(o??{}))if(typeof v==='number')inc(t,k,v);else if(v&&typeof v==='object'&&!Array.isArray(v))t[k]=addAll([t[k]??{},v]);return t;};
const summary={stage:STAGE,group:GROUP,horizon:HORIZON,from:W0,worlds:new Set(rows.map(r=>r.id)).size,fails:failsAll.length,failSamples:failsAll.slice(0,20),d4c4Commit:d4c4?.commit??null};
if(STAGE==='0'){summary.checks={};for(const r of rows){const t=summary.checks[r.check+'/'+r.w]??={worlds:0,sameState:0,withDifferentLinks:0,differ:0,reproduced:0,observersSame:0};
  t.worlds++;if(r.sameState)t.sameState++;if(r.differ){t.withDifferentLinks++;t.differ+=r.differ;}if(r.reproduced)t.reproduced++;if(r.same)t.observersSame++;}}
else{summary.settings={};for(const k of Object.keys(W)){const rs=rows.filter(r=>r.setting===k);
 summary.settings[k]={worlds:rs.length,A:addAll(rs.map(r=>r.A)),expA:addAll(rs.map(r=>r.expA)),expB:addAll(rs.map(r=>r.expB)),B:addAll(rs.map(r=>r.B)),choices:addAll(rs.map(r=>r.choices)),
  choiceChanges:rs.flatMap(r=>r.choiceChanges.map(x=>({id:r.id,...x}))),world:addAll(rs.map(r=>({early:r.world.early,late:r.world.late,all:{...r.world.all,population:undefined}}))),
  branches:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.branch)))].sort().map(k=>{const ts=rs.map(r=>r.branch[k]).filter(Boolean);
   return [k,{worlds:ts.length,presentations:distribution(ts.map(t=>t.n)),entropy:distribution(ts.map(t=>t.entropy).filter(v=>v!==null)),entropyAt5plus:distribution(ts.filter(t=>t.n>=5).map(t=>t.entropy)),counts:addAll(ts.map(t=>t.counts))}];})),
  population:distribution(rs.map(r=>r.world.all.population)),reproduced:rs.filter(r=>r.reproduced).length,
  divergence:rs[0]?.divergence?Object.fromEntries(Object.keys(rs[0].divergence).map(v=>[v,{first:distribution(rs.map(r=>r.divergence[v].first).filter(x=>x!==null)),kinds:addAll(rs.map(r=>({[r.divergence[v].kind]:1})))}])):null};}
 // the differences afterwards, world by world against E0 (median of the absolute differences, and the share of worlds above / below)
 summary.paired={};for(const k of ['EA','EAB']){const t=summary.paired[k]={};for(const f of ['civilization','regional','crisis','quietYears','longestQuiet','food','cohesion','decisions','institution:formed','institution:lost']){
  const d=rows.filter(r=>r.setting===k).map(r=>{const e=rows.find(x=>x.id===r.id&&x.setting==='E0');return (r.world.late[f]??0)-(e.world.late[f]??0);});
  t[f]={median:distribution(d).median,absMedian:distribution(d.map(Math.abs)).median,higher:d.filter(v=>v>0).length,lower:d.filter(v=>v<0).length,same:d.filter(v=>v===0).length};}
  const d=rows.filter(r=>r.setting===k).map(r=>r.world.all.population-rows.find(x=>x.id===r.id&&x.setting==='E0').world.all.population);t.population={median:distribution(d).median,absMedian:distribution(d.map(Math.abs)).median};}}
const resultsJson=JSON.stringify({summary,rows});
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:sha(resultsJson),commit,dirtyWorktree:dirty,summary,rows},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c5',stage:STAGE,group:GROUP,worlds:summary.worlds,fails:failsAll.length,resultsSha256:sha(resultsJson),out}));
