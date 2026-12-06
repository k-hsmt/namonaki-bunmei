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
// STAGE=2 (Human review ①, §11): {base, I2-slow-i3, C-Ix-i3} × {E0, EA} (HL1 + I3 + R0): A's funnel with the direction of
//   dike's changes; B's shadow (what B would have given at each choice, from the receipt; B off); the institutions' direct
//   changes of the choices; the branches (distribution, runs, eras, the state at the choice); record gaps (civilization,
//   all records); crisis records by group and the population valleys; the first divergence from the base of the same E.
//   The institutions, society and exchange: audit-issue40-d4c3.mjs SET=d4c5; recovery, troughs, saves: audit-issue40-d4b2.mjs SET=d4c5.
// Env: STAGE, GROUP=tuning|acceptance, HISTORY40_D4C5_SHARD=i/n, HISTORY40_D4C5_MERGE=n, HISTORY40_D4C5_QUICK=1.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {experiencesThrough,choiceExperiencesThrough,strength as expStrength} from '../dist/story/experience-weights-d3e-review.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';
import {populationTotalsBetween} from '../dist/story/observations.js';

const STAGE=process.env.STAGE??'1',GROUP=process.env.GROUP??'tuning';
if(!['0','1','2','3'].includes(STAGE)||!['tuning','acceptance'].includes(GROUP))throw Error('STAGE / GROUP');
const quick=process.env.HISTORY40_D4C5_QUICK==='1',HORIZON=quick?1500:5000,W0=quick?500:1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const [shard,shards]=(process.env.HISTORY40_D4C5_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C5_MERGE??0);
const out=`artifacts/history40-d4c5-s${STAGE}-${GROUP}`,sha=s=>createHash('sha256').update(s).digest('hex');
const HEAD='hardship-linked+decisions-d2b+episodes-all-d3e',POP='+population-d4b-p134-L1-up-C2',R0='+memory-d4c4-r0';
const W={E0:'',EA:'+weights-d3e-a',EAB:'+weights-d3e-ab'};
const P=(w,rec,inst,h)=>HEAD+W[w]+POP+(h?'+hardship-d4c1-'+h:'')+'+recovery-d4c2-'+rec+'+institutions-d4c3-'+inst+R0;
const S23=STAGE==='2'||STAGE==='3';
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
const CRISIS={famine:'hardship',disease:'hardship',drought:'hardship',cold:'hardship',decline:'hardship',abandon:'hardship',
 flood:'disaster',storm:'disaster',fire:'disaster',earthquake:'disaster',eruption:'disaster',landslide:'disaster',dispute:'social',split:'social'};
const gapsOf=(set,from,to)=>{let q=0,run=0,longest=0,ge50=0,ge100=0;const close=()=>{if(run>=50)ge50++;if(run>=100)ge100++;};
 for(let y=from;y<=to;y++){if(set.has(y)){close();run=0;}else{q++;run++;longest=Math.max(longest,run);}}close();return {quiet:q,longest,ge50,ge100};};
function measures(c,k,x){const {s,draws,choices}=x,byId=new Map(s.history.map(r=>[r.id,r]));
 const A=experiencesThrough(s,s.episodes.committedThrough),B=choiceExperiencesThrough(s,s.episodes.committedThrough);
 const per=()=>Object.fromEntries(Object.keys(PERIODS).map(p=>[p,{}]));
 // A: the draws with dike weighed; the direct changes, split into those touching dike and the swaps between the others
 const a=per();for(const d of draws){if(!d.drawn)continue;const dike=(d.weights??[]).find(x=>x.kind==='dike');
  for(const p of periodsOf(d.year)){const t=a[p];inc(t,'drawn');if(dike){inc(t,'dike:'+dike.status);t.shareWith=(t.shareWith??0)+dike.shareWith;t.shareWithout=(t.shareWithout??0)+dike.shareWithout;}
   if(d.weights&&d.selected!==d.selectedWithout){inc(t,'changed');inc(t,d.selected==='dike'||d.selectedWithout==='dike'?'changed:dike':'changed:other');
    // the direction: dike chosen by the weights (in) or dropped by them (out; dike void or weighed down never happens: A only raises it)
    if(d.selected==='dike')inc(t,'changed:dike-in');else if(d.selectedWithout==='dike')inc(t,'changed:dike-out');}}}
 for(const p of Object.keys(a)){a[p].shareWith=r3(a[p].shareWith);a[p].shareWithout=r3(a[p].shareWithout);}
 const expA=per();for(const e of A)for(const p of periodsOf(e.year))inc(expA[p],e.type);
 // B: formed; each presented branch of a mapped template by its state; applied / void from the receipt; the probability
 // change of the chosen action; the direct changes with what they changed
 const expB=per();for(const e of B)for(const p of periodsOf(e.year))inc(expB[p],e.type+(e.actionId?':'+e.actionId:''));
 const b=per(),changes=[];
 for(const r of choices){if(!CHOICE_TEMPLATES.includes(r.templateId))continue;
  const exps=r.templateId==='surplus'?B.filter(e=>e.type==='food-shortage'):B.filter(e=>e.type==='choice-failed');
  const before=exps.filter(e=>e.year<r.year),force=before.filter(e=>expStrength(r.year-e.year)>0);
  // B on: its report; B off: the shadow's report (what B would have done); neither: no experience / expired (from the
  // experiences confirmed before the choice). 'in-force-B-off' (stage 1's 'not-mapped'): in force, B off, no shadow.
  const rep_=r.report.length?r.report:r.shadowB?.report??[],sh=!r.report.length&&!!r.shadowB?.report.length;
  const status=rep_.length?(sh?'shadow:':'')+rep_.map(x=>x.status).sort().join('+'):!before.length?'no-experience':!force.length?'expired':'in-force-B-off';
  const tw=sum(r.weights),tb=sum(r.base),i=r.autonomousIndex,dp=r.weights[i]/tw-r.base[i]/tb;
  for(const p of periodsOf(r.year)){const t=b[p];inc(t,r.templateId+':'+status);if(sh&&r.shadowB.index!==i)inc(t,'shadowDirect');if(r.report.length){t.absProbChange=(t.absProbChange??0)+Math.abs(dp);}if(r.indexWithout!==i)inc(t,'direct');}
  if(r.indexWithout!==i)changes.push({year:r.year,templateId:r.templateId,chosen:r.actionIds[i],without:r.actionIds[r.indexWithout],factors:r.factors.map(r3),status});
  // every candidate's probability with B against without (B on: the receipt; B off: the shadow); the choice B would give
  const f=r.report.length?r.factors:sh?r.shadowB.factors:null;
  if(f&&f.some(v=>v!==1)){const wb=r.base.map((v,j)=>v*f[j]),tw2=sum(wb);const deltas=r.base.map((v,j)=>r3(wb[j]/tw2-v/tb));
   const idxB=r.report.length?r.autonomousIndex:r.shadowB.index,idx0=r.report.length?r.indexWithout:r.autonomousIndex;
   (x.shadowApplied??=[]).push({year:r.year,templateId:r.templateId,status,factors:f.map(r3),deltas,maxAbs:Math.max(...deltas.map(Math.abs)),
    changes:idxB!==idx0,withB:r.actionIds[idxB],withoutB:r.actionIds[idx0]});}}
 for(const p of Object.keys(b))if(b[p].absProbChange!==undefined)b[p].absProbChange=r3(b[p].absProbChange);
 // the people's choices: the institutions' weights (all templates)
 const ch=per();for(const r of choices)for(const p of periodsOf(r.year)){const t=ch[p];inc(t,'n');if(Math.max(...r.base)>Math.min(...r.base)+1e-9)inc(t,'tilted');if(r.indexWithoutInstitutions!==r.autonomousIndex)inc(t,'directInstitutions');}
 // the actions by branch (presentations, counts) and the entropy normalized by log(number of actions)
 const branch={};for(const r of choices){const t=branch[r.templateId]??={n:0,actions:r.actionIds.length,late:0,counts:{}};t.n++;if(r.year>=W0)t.late++;inc(t.counts,r.actionIds[r.autonomousIndex]);}
 for(const t of Object.values(branch)){const ps=Object.values(t.counts).map(v=>v/t.n);t.entropy=t.actions>1?r3(-sum(ps.map(p=>p*Math.log(p)))/Math.log(t.actions)):null;}
 // the world: records, quiet years, crises, institutions, food / cohesion, the final population
 const w=per();const civ=new Set(),any=new Set();for(const r of s.history){any.add(r.year);if(r.tag!=='地域')civ.add(r.year);
  for(const p of periodsOf(r.year)){inc(w[p],r.tag==='地域'?'regional':'civilization');
   // stage 1 counted ['famine','flood','epidemic','drought','fire','raid','dispute'] (no record has 'epidemic' or 'raid';
   // disease missed): kept as 'crisis' for stage 1 only. From stage 2 the records by group:
   if(STAGE==='1'){if(['famine','flood','epidemic','drought','fire','raid','dispute'].includes(r.kind))inc(w[p],'crisis');}
   else{const g=CRISIS[r.kind];if(g)inc(w[p],'crisis:'+g);if(S23&&r.tag!=='地域'&&r.tag!=='継承'&&r.tag!=='選択'&&r.tag!=='誕生')inc(w[p],'tag:'+r.tag);}}}
 for(const e of s.memory.log)for(const p of periodsOf(e.year))if(e.action==='formed'||e.action==='lost')inc(w[p],'institution:'+e.action);
 const V=s.observation.metrics.values;
 for(const [p,[from,to]] of Object.entries(PERIODS)){let q=0,run=0,longest=0,f=0,co=0,n=0;for(let y=from;y<=to;y++){if(civ.has(y)){run=0;}else{q++;run++;longest=Math.max(longest,run);}const v=V[y];if(v){f+=v[0];co+=v[1];n++;}}
  Object.assign(w[p],{quietYears:q,longestQuiet:longest,food:r3(f/n),cohesion:r3(co/n),decisions:s.decisions.filter(d=>d.year>=from&&d.year<=to&&d.templateId).length});
  if(S23){const gc=gapsOf(civ,from,to),ga=gapsOf(any,from,to);Object.assign(w[p],{civGe50:gc.ge50,civGe100:gc.ge100,allQuiet:ga.quiet,allLongest:ga.longest,allGe50:ga.ge50,allGe100:ga.ge100});}}
 w.all.population=s.population;
 return {id:c.id,seed:c.seed,setting:k,A:a,expA,expB,B:b,choiceChanges:changes,choices:ch,branch,world:w,stateSha:x.stateSha,
  shadowApplied:x.shadowApplied??[],...(S23?{extra:stage2Measures(x)}:{}),...(STAGE==='3'?{h1:h1Measures(x,k)}:{}),
  reproduced:S23?null:k==='EA'?null:(()=>{const ref=d4c4?.sha.get(c.id+'/'+(k==='E0'?'base':'base-ab'));if(!ref)return null;check(ref===x.stateSha,c.id+'/'+k+' reproduces D4c-4');return ref===x.stateSha;})()};}
// the first year two settings differ (the draws and the choices), and its kind in the second
function divergence(x,y){const sig=r=>{const m=new Map();for(const d of r.draws)m.set(d.year,(d.drawn?'1':'0')+(d.selected??''));for(const d of r.s.decisions)if(d.templateId)m.set(d.year,(m.get(d.year)??'')+'|'+d.actionId);return m;};
 const a=sig(x),b=sig(y);let first=null;for(let yr=1;yr<=HORIZON;yr++)if((a.get(yr)??'')!==(b.get(yr)??'')){first=yr;break;}
 if(first===null)return {first:null,kind:'never'};
 const dx=y.draws.find(d=>d.year===first),cx=y.choices.find(r=>r.year===first);
 const d0=x.draws.find(d=>d.year===first);
 const kind=dx?.weights&&dx.selected!==dx.selectedWithout?'draw-direct':cx&&cx.indexWithout!==cx.autonomousIndex?'choice-direct':dx&&d0&&dx.probability!==d0.probability?'draw-probability':'other';
 return {first,kind};}
// ---- stage 2 ----
function stage2Summary(rs){const ex=rs.map(r=>r.extra),vs=ex.flatMap(e=>e.valleys);
 const per=y=>y<W0?'early':'late';
 const out={valleys:{n:vs.length,early:vs.filter(v=>per(v.at)==='early').length,late:vs.filter(v=>per(v.at)==='late').length,censored:vs.filter(v=>v.censored).length,fall:distribution(vs.map(v=>v.fall)),perWorld:distribution(ex.map(e=>e.valleys.length))},branches:{}};
 for(const t of [...new Set(ex.flatMap(e=>Object.keys(e.branches)))].sort()){const bs=ex.map(e=>e.branches[t]).filter(Boolean),acts=bs[0].actions;
  const shares=Object.fromEntries(acts.map(a=>[a,distribution(bs.filter(b=>b.n>=5).map(b=>(b.counts[a]??0)/b.n))]));
  // within a world: the largest change of an action's share between eras (eras with ≥ 3 presentations)
  const eraChange=distribution(bs.map(b=>{const es=Object.values(b.eras).filter(e=>sum(Object.values(e))>=3);if(es.length<2)return null;
   return Math.max(...acts.map(a=>{const v=es.map(e=>(e[a]??0)/sum(Object.values(e)));return Math.max(...v)-Math.min(...v);}));}).filter(v=>v!==null));
  const eras={};for(const b of bs)for(const [e,c] of Object.entries(b.eras))eras[e]=addAll([eras[e]??{},c]);
  const state={};for(const b of bs)for(const [k,c] of Object.entries(b.state))state[k]=addAll([state[k]??{},c]);
  const runs=bs.flatMap(b=>b.runs);
  out.branches[t]={worlds:bs.length,presentations:distribution(bs.map(b=>b.n)),counts:addAll(bs.map(b=>b.counts)),sharesAcrossWorlds:shares,eraChangeWithinWorld:eraChange,eras,state,
   runLength:distribution(runs.map(q=>q[0])),runSpanYears:distribution(runs.filter(q=>q[0]>=2).map(q=>q[1])),longestRun:distribution(bs.map(b=>Math.max(...b.runs.map(q=>q[0])))),
   institutionDirect:{n:sum(bs.map(b=>b.institutionDirect.length)),moves:addAll(bs.map(b=>{const o={};for(const q of b.institutionDirect)inc(o,q.withoutInstitutions+'>'+q.chosen);return o;}))}};}
 return out;}
const I2={base:'i3',i2:'i2-slow-i3',cx:'c-ix-i3'},S2=Object.fromEntries(Object.keys(I2).flatMap(i=>['E0','EA'].map(w=>[i+'/'+w,[w,I2[i]]])));
function stage2Measures(x){const {s,choices}=x,V=s.observation.metrics.values;
 // the population valleys of the civilization: a fall to ≤ 90% of the highest of the 100 years before; one valley until
 // the population is back to that height (or the end); its depth and its year (the lowest)
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(v=>v.population);const valleys=[];let open=null;
 for(let y=101;y<=HORIZON;y++){const peak=Math.max(...pop.slice(y-100,y));if(!open&&pop[y]<=.9*peak)open={from:y,peak,low:pop[y],at:y};
  if(open){if(pop[y]<open.low){open.low=pop[y];open.at=y;}if(pop[y]>=open.peak){valleys.push(open);open=null;}}}if(open)valleys.push({...open,censored:true});
 // the branches: runs of the same action (consecutive presentations of a branch), their length and span; by era (1000 years);
 // the state at the choice (the cohesion and the food of the year before, the institutions' tilt); per world shares
 const byT={};for(const r of choices){(byT[r.templateId]??=[]).push(r);}
 const branches={};for(const [t,rs] of Object.entries(byT)){const runs=[];let cur=null;
  for(const r of rs){const a=r.actionIds[r.autonomousIndex];if(cur&&cur.a===a){cur.n++;cur.to=r.year;}else{if(cur)runs.push(cur);cur={a,n:1,from:r.year,to:r.year};}}if(cur)runs.push(cur);
  const eras={};for(const r of rs){const e=Math.min(4,Math.floor((r.year-1)/1000));(eras[e]??={})[r.actionIds[r.autonomousIndex]]=(eras[e]?.[r.actionIds[r.autonomousIndex]]??0)+1;}
  const state={};for(const r of rs){const v=V[r.year-1],c=v?v[1]:null,f=v?v[0]:null,band=(c===null?'na':c<52?'c<52':c<68?'c52-68':'c>=68')+'/'+(f===null?'na':f<70?'f<70':'f>=70');
   const tilted=Math.max(...r.base)>Math.min(...r.base)+1e-9;inc((state[band]??={}),r.actionIds[r.autonomousIndex]);inc(state[band],tilted?'_tilted':'_flat');}
  const counts={};for(const r of rs)inc(counts,r.actionIds[r.autonomousIndex]);
  const inst=rs.filter(r=>r.indexWithoutInstitutions!==r.autonomousIndex).map(r=>({year:r.year,chosen:r.actionIds[r.autonomousIndex],withoutInstitutions:r.actionIds[r.indexWithoutInstitutions],base:r.base.map(r3)}));
  branches[t]={n:rs.length,actions:rs[0].actionIds,counts,runs:runs.map(q=>[q.n,q.to-q.from]),eras,state,institutionDirect:inst};}
 return {valleys:valleys.map(v=>({from:v.from,at:v.at,fall:r3(v.low/v.peak-1),censored:!!v.censored})),branches};}
async function stage2(c){const runs={};for(const [k,[w,i]] of Object.entries(S2))runs[k]=await run(c,P(w,'rp-s1-hl1',i));
 const rows=Object.entries(runs).map(([k,x])=>measures(c,k,x));
 for(const r of rows){const [inst,w]=r.setting.split('/');if(inst!=='base')r.divergence={vsBase:divergence(runs['base/'+w],runs[r.setting])};if(w==='EA')r.divergence={...r.divergence,vsE0:divergence(runs[inst+'/E0'],runs[r.setting])};}
 return rows;}
// ---- stage 3 (Human review ②): H1 on base + EA and C-Ix + EA ----
const S3={'base/EA':['EA','i3',null],'base/EA+H1':['EA','i3','h1'],'cx/EA':['EA','c-ix-i3',null],'cx/EA+H1':['EA','c-ix-i3','h1']};
// the stage 2 and stage 3 policies whose choice receipts carry the B shadow: observed and not observed, the same world
const OBS={'base/E0':['E0','i3',null],'base/EA':['EA','i3',null],'i2/E0':['E0','i2-slow-i3',null],'i2/EA':['EA','i2-slow-i3',null],'cx/E0':['E0','c-ix-i3',null],'cx/EA':['EA','c-ix-i3',null],'base/EA+H1':['EA','i3','h1'],'cx/EA+H1':['EA','c-ix-i3','h1']};
const quarter=(v,one,half,low)=>low?(v<one?1:v<half?.5:0):(v>=one?1:v>=half?.5:0);
const restQ=i=>quarter(i.cohesion,40,55,true)+(i.drought>2?1:i.drought>0?.5:0)+(i.epidemic>0?1:0);
/**
 * H1 on the same confirmed state: each year's receipt (the state before the draw: food, cohesion, drought, epidemic, and the
 * districts' burden B) read with the current hardship (food quarter) and with H1's (B quarter). The run's own probability
 * must be its formula's. By period; by the year's food change (the food of the year before against two years before,
 * |Δ| ≥ 3: the years whose hardship H0 reads from a food that moved); the years each formula raises the probability.
 */
function h1Measures(x,k){const h1=k.endsWith('+H1'),ds=x.draws;const per=()=>({years:0,p:0,p0:0,p1:0,differ:0,higher1:0,lower1:0,food1:0,b02:0,b05:0,foodAndB:0,drawn:0});
 const out=Object.fromEntries(Object.keys(PERIODS).map(p=>[p,per()])),byFoodMove={moved:per(),still:per()};let prev=null;
 for(const d of ds){const i=d.inputs,B=d.burden;check(typeof B==='number',x.id+' '+k+' burden on the receipt '+d.year);
  const h0=(quarter(i.food,40,55,true)+restQ(i))/4,hh=(quarter(B,.5,.2,false)+restQ(i))/4,p0=.07+.4*h0,p1=.07+.4*hh;
  check(Math.abs(d.probability-(h1?p1:p0))<1e-12,k+' probability of its formula '+d.year);
  const moved=prev!==null&&Math.abs(i.food-prev)>=3;prev=i.food;
  for(const t of [...periodsOf(d.year).map(p=>out[p]),...(d.year>=W0?[byFoodMove[moved?'moved':'still']]:[])]){t.years++;t.p+=d.probability;t.p0+=p0;t.p1+=p1;if(Math.abs(p0-p1)>1e-12)t.differ++;if(p1>p0+1e-12)t.higher1++;if(p1<p0-1e-12)t.lower1++;
   if(quarter(i.food,40,55,true)>0)t.food1++;if(B>=.2)t.b02++;if(B>=.5)t.b05++;if(quarter(B,.5,.2,false)>0&&quarter(i.food,40,55,true)>0)t.foodAndB++;if(d.drawn)t.drawn++;}}
 const fin=t=>({...t,p:r3(t.p/t.years),p0:r3(t.p0/t.years),p1:r3(t.p1/t.years)});
 return {periods:Object.fromEntries(Object.entries(out).map(([q,t])=>[q,fin(t)])),byFoodMove:{moved:fin(byFoodMove.moved),still:fin(byFoodMove.still)}};}
async function observers(c){const rows=[];
 for(const [k,[w,i,h]] of Object.entries(OBS)){const a=await run(c,P(w,'rp-s1-hl1',i,h)),b=await run(c,P(w,'rp-s1-hl1',i,h),false);
  const same=a.stateSha===b.stateSha&&JSON.stringify(a.w.architecture)===JSON.stringify(b.w.architecture);check(same,c.id+'/observers/'+k);
  rows.push({id:c.id,check:'observers',w:k,same,shadows:a.choices.filter(r=>r.shadowB).length});}
 return rows;}
async function stage3(c){const runs={};for(const [k,[w,i,h]] of Object.entries(S3))runs[k]=await run(c,P(w,'rp-s1-hl1',i,h));
 const rows=Object.entries(runs).map(([k,x])=>measures(c,k,{...x,id:c.id}));
 for(const r of rows){const [inst,w]=r.setting.split('/');r.divergence={};if(w.endsWith('+H1'))r.divergence.vsNoH1=divergence(runs[inst+'/EA'],runs[r.setting]);
  if(inst==='cx')r.divergence.vsBase=divergence(runs['base/'+w],runs[r.setting]);}
 if(firstOfBiome.has(c.id))rows.push(...await observers(c));
 return rows;}
async function stage1(c){const runs={};for(const k of Object.keys(W))runs[k]=await run(c,P(k,'rp-s1-hl1','i3'));
 const rows=Object.entries(runs).map(([k,x])=>measures(c,k,x));
 rows.find(r=>r.setting==='EA').divergence={vsE0:divergence(runs.E0,runs.EA)};
 rows.find(r=>r.setting==='EAB').divergence={vsE0:divergence(runs.E0,runs.EAB),vsEA:divergence(runs.EA,runs.EAB)};
 return rows;}

let rows=[],failsAll=[];
if(merge){for(let i=0;i<merge;i++){const d=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));rows.push(...d.rows);failsAll.push(...d.fails);}}
else{for(const [i,c] of cases.entries()){if(i%shards!==shard)continue;const t=performance.now();rows.push(...await (STAGE==='0'?stage0(c):STAGE==='1'?stage1(c):STAGE==='2'?stage2(c):stage3(c)));console.log(c.id,Math.round(performance.now()-t)+'ms',fails.length+' fails');}
 failsAll=fails;if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({rows,fails}));process.exit();}}

const h1Summary=rs=>{const add=f=>{const t={};for(const r of rs){const q=f(r.h1);for(const [k,v] of Object.entries(q))if(!['p','p0','p1'].includes(k))inc(t,k,v);}
  for(const k of ['p','p0','p1'])t[k]=r3(sum(rs.map(r=>f(r.h1)[k]*f(r.h1).years))/Math.max(1,t.years));return t;};
 return {early:add(h=>h.periods.early),late:add(h=>h.periods.late),moved:add(h=>h.byFoodMove.moved),still:add(h=>h.byFoodMove.still),
  perWorldLate:{p:distribution(rs.map(r=>r.h1.periods.late.p)),p0:distribution(rs.map(r=>r.h1.periods.late.p0)),p1:distribution(rs.map(r=>r.h1.periods.late.p1)),b02:distribution(rs.map(r=>r.h1.periods.late.b02)),food1:distribution(rs.map(r=>r.h1.periods.late.food1))}};};
const addAll=objs=>{const t={};for(const o of objs)for(const [k,v] of Object.entries(o??{}))if(typeof v==='number')inc(t,k,v);else if(v&&typeof v==='object'&&!Array.isArray(v))t[k]=addAll([t[k]??{},v]);return t;};
const summary={stage:STAGE,group:GROUP,horizon:HORIZON,from:W0,worlds:new Set(rows.map(r=>r.id)).size,fails:failsAll.length,failSamples:failsAll.slice(0,20),d4c4Commit:d4c4?.commit??null};
if(STAGE==='3'){summary.observers={};for(const r of rows.filter(r=>r.check==='observers')){const t=summary.observers[r.w]??={worlds:0,same:0,shadows:0};t.worlds++;if(r.same)t.same++;t.shadows+=r.shadows;}rows=rows.filter(r=>r.check!=='observers');}
if(STAGE==='0'){summary.checks={};for(const r of rows){const t=summary.checks[r.check+'/'+r.w]??={worlds:0,sameState:0,withDifferentLinks:0,differ:0,reproduced:0,observersSame:0};
  t.worlds++;if(r.sameState)t.sameState++;if(r.differ){t.withDifferentLinks++;t.differ+=r.differ;}if(r.reproduced)t.reproduced++;if(r.same)t.observersSame++;}}
else{summary.settings={};const KEYS=STAGE==='3'?Object.keys(S3):STAGE==='2'?Object.keys(S2):Object.keys(W);for(const k of KEYS){const rs=rows.filter(r=>r.setting===k);
 summary.settings[k]={worlds:rs.length,A:addAll(rs.map(r=>r.A)),expA:addAll(rs.map(r=>r.expA)),expB:addAll(rs.map(r=>r.expB)),B:addAll(rs.map(r=>r.B)),choices:addAll(rs.map(r=>r.choices)),
  choiceChanges:rs.flatMap(r=>r.choiceChanges.map(x=>({id:r.id,...x}))),world:addAll(rs.map(r=>({early:r.world.early,late:r.world.late,all:{...r.world.all,population:undefined}}))),
  branches:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.branch)))].sort().map(k=>{const ts=rs.map(r=>r.branch[k]).filter(Boolean);
   return [k,{worlds:ts.length,presentations:distribution(ts.map(t=>t.n)),entropy:distribution(ts.map(t=>t.entropy).filter(v=>v!==null)),entropyAt5plus:distribution(ts.filter(t=>t.n>=5).map(t=>t.entropy)),counts:addAll(ts.map(t=>t.counts))}];})),
  population:distribution(rs.map(r=>r.world.all.population)),reproduced:rs.filter(r=>r.reproduced).length,
  shadowApplied:{n:sum(rs.map(r=>(r.shadowApplied??=[]).length)),changes:sum(rs.map(r=>r.shadowApplied.filter(q=>q.changes).length)),maxAbs:distribution(rs.flatMap(r=>r.shadowApplied.map(q=>q.maxAbs))),
   byStatus:addAll(rs.map(r=>{const o={};for(const q of r.shadowApplied)inc(o,q.templateId+':'+q.status);return o;})),list:rs.flatMap(r=>r.shadowApplied.map(q=>({id:r.id,...q})))},
  ...(S23?{stage2:stage2Summary(rs)}:{}),...(STAGE==='3'?{h1:h1Summary(rs)}:{}),
  divergence:rs[0]?.divergence?Object.fromEntries(Object.keys(rs[0].divergence).map(v=>[v,{first:distribution(rs.map(r=>r.divergence[v].first).filter(x=>x!==null)),kinds:addAll(rs.map(r=>({[r.divergence[v].kind]:1})))}])):null};}
 // the differences afterwards, world by world against the reference (median of the absolute differences, and the worlds above / below)
  const PAIRS=STAGE==='3'?[['base/EA+H1','base/EA'],['cx/EA+H1','cx/EA'],['cx/EA','base/EA'],['cx/EA+H1','base/EA+H1']]:STAGE==='2'?[['base/EA','base/E0'],['i2/E0','base/E0'],['i2/EA','base/EA'],['cx/E0','base/E0'],['cx/EA','base/EA'],['i2/EA','i2/E0'],['cx/EA','cx/E0'],['cx/E0','i2/E0'],['cx/EA','i2/EA']]:[['EA','E0'],['EAB','E0']];
  const FIELDS=S23?['civilization','regional','crisis:hardship','crisis:disaster','crisis:social','quietYears','longestQuiet','allQuiet','allLongest','food','cohesion','decisions','institution:formed','institution:lost']:['civilization','regional','crisis','quietYears','longestQuiet','food','cohesion','decisions','institution:formed','institution:lost'];
 summary.paired={};for(const [k,ref] of PAIRS){const t=summary.paired[k+' vs '+ref]={};for(const f of FIELDS){
  const d=rows.filter(r=>r.setting===k).map(r=>{const e=rows.find(x=>x.id===r.id&&x.setting===ref);return (r.world.late[f]??0)-(e.world.late[f]??0);});
  t[f]={median:distribution(d).median,absMedian:distribution(d.map(Math.abs)).median,higher:d.filter(v=>v>0).length,lower:d.filter(v=>v<0).length,same:d.filter(v=>v===0).length};}
  const d=rows.filter(r=>r.setting===k).map(r=>r.world.all.population-rows.find(x=>x.id===r.id&&x.setting===ref).world.all.population);t.population={median:distribution(d).median,absMedian:distribution(d.map(Math.abs)).median,higher:d.filter(v=>v>0).length,lower:d.filter(v=>v<0).length};
  t.sameState=rows.filter(r=>r.setting===k&&r.stateSha===rows.find(x=>x.id===r.id&&x.setting===ref).stateSha).length;}
 // stage 1 (Human review ① §5): the final states of EA and EAB, compared as an audit item
 if(STAGE==='1'){const ids=[...new Set(rows.map(r=>r.id))],same=ids.filter(i=>rows.find(r=>r.id===i&&r.setting==='EA').stateSha===rows.find(r=>r.id===i&&r.setting==='EAB').stateSha).length;
  summary.eaEqualsEab={worlds:ids.length,same};check(same===ids.length,'EA and EAB final states differ');summary.fails=fails.length+failsAll.length;}
 // stage 1's 'not-mapped' read as 'in-force-B-off' (in force, B off; no shadow then)
 for(const v of Object.values(summary.settings))for(const per of Object.values(v.B))for(const q of Object.keys(per))if(q.endsWith(':not-mapped')){per[q.replace(':not-mapped',':in-force-B-off')]=per[q];delete per[q];}}
const resultsJson=JSON.stringify({summary,rows});
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:sha(resultsJson),commit,dirtyWorktree:dirty,summary,rows},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c5',stage:STAGE,group:GROUP,worlds:summary.worlds,fails:failsAll.length,resultsSha256:sha(resultsJson),out}));
