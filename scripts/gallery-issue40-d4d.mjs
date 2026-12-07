// Issue #40 D4d (docs/issue40-d4d-design.md §3, §9): the comparison gallery of the adopted review model. Observers only.
// PHASE=select (HISTORY40_D4D_SHARD=i/n, then HISTORY40_D4D_MERGE=n): the 70 acceptance worlds re-run under the adopted
//   policy; the state's hash against D4c-5 stage 3 (pass 1); the selection measures (§9.2), each world's values and ranks,
//   and the selection (§9.3) → artifacts/history40-d4d-gallery/select/.
// PHASE=worlds (shard / merge as above): each selected world, adopted and production (old rule): the page's data, E1 at
//   every shown year from the 5000-year state and from the world stopped there (V2), V4, V5, V8 → .../worlds/.
// PHASE=render: the landscapes in Chromium (320×180, the production renderer), from the 5000-year state and from the
//   world stopped at each year (V3), adopted and old rule → .../png/.
// PHASE=html: the gallery (index.html, one page per world), report.json, the ZIP.
import {mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {experiencesThrough,strength as expStrength} from '../dist/story/experience-weights-d3e-review.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {associationsE1} from '../dist/story/association-e1-review.js';
import {episodesAt} from '../dist/story/episode-d2c-review.js';
import {housingAt} from '../dist/story/housing-history.js';
import {architectureProductionSession,observeWorldSession} from '../dist/story/world-session.js';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld,chooseArchitectureWorld} from '../dist/architecture/production-v1.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

export const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i3+memory-d4c4-r0';
const PHASE=process.env.PHASE??'select',HORIZON=5000,W0=1001,OUT=process.env.HISTORY40_D4D_OUT??'artifacts/history40-d4d-gallery';
const [shard,shards]=(process.env.HISTORY40_D4D_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4D_MERGE??0);
const sha=s=>createHash('sha256').update(s).digest('hex'),r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000;
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,median=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2:null;};
const fails=[];const check=(ok,m)=>{if(!ok){fails.push(m);if(fails.length<=40)console.error('FAIL',m);}return ok;};
const SITES=['川辺','丘陵','入り江'];
const allocation=allocateSeeds({tuning:10,acceptance:20});
export const CASES=BIOME_KINDS.flatMap(b=>allocation.biomes[b].acceptance.slice(0,10).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank,order:BIOME_KINDS.indexOf(b)})));
const commit=()=>execSync('git rev-parse HEAD').toString().trim();

/** The adopted world to `to`, stopping at each year of `stops` (the stopped state is handed to `at`). */
export async function runAdopted(seed,to=HORIZON,{stops=[],at,observe}={}){
 let w=await createReviewWorld(seed,POLICY);const marks=[...new Set(stops)].filter(y=>y>=0&&y<=to).sort((a,b)=>a-b);
 for(const m of [...marks,to]){while(w.terrain.review.state.year<m||w.terrain.review.state.pending){const s=w.terrain.review.state;
   w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,m-s.year,'automatic',observe);}
  if(at)await at(m,w);}
 return w;
}

// ---- the selection measures (§9.2) ----
const SPLIT=/^(川辺|丘陵|入り江)が別の寄り合いを持つ$/,REJOIN=/^(川辺|丘陵|入り江)が再び共同の寄り合いに加わる$/;
function selectMeasures(c,s,draws){
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const dist=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population));
 const late=pop.slice(W0,HORIZON+1),civ=s.history.filter(h=>h.tag!=='地域'&&h.year>=W0&&h.year<=HORIZON);
 // the largest fall within 100 years (as audit-issue40-d4b2.mjs extraMeasures)
 let maxFall=0,maxFallAt=null;for(let y=1100;y<=HORIZON;y++){const peak=Math.max(...pop.slice(y-100,y)),f=1-pop[y]/peak;if(f>maxFall){maxFall=f;maxFallAt=y;}}
 let recoverIn=null;if(maxFallAt!==null){const peak=Math.max(...pop.slice(maxFallAt-100,maxFallAt)),j=pop.slice(maxFallAt).findIndex(v=>v>=.95*peak);recoverIn=j<0?null:j;}
 // the longest run of years without a civilization record (1001..5000)
 const civYears=new Set(civ.map(h=>h.year));let run=0,gap=0,gapEnd=null;for(let y=W0;y<=HORIZON;y++){if(civYears.has(y))run=0;else{run++;if(run>gap){gap=run;gapEnd=y;}}}
 // institution lives overlapping 1001..5000
 const lives=[],open=new Map();for(const l of s.memory.log){if(l.action==='formed'){open.set(l.kind,{kind:l.kind,formed:l.year,lost:null});}else if(l.action==='lost'&&open.has(l.kind)){const x=open.get(l.kind);x.lost=l.year;lives.push(x);open.delete(l.kind);}}
 lives.push(...open.values());const livesIn=lives.filter(x=>x.formed<=HORIZON&&(x.lost===null||x.lost>=W0));
 // split and rejoin of the same community (the rejoin names the split by its id)
 const byId=new Map(s.history.map(h=>[h.id,h])),pairs=[];
 for(const h of s.history){const m=REJOIN.exec(h.title);if(!m)continue;for(const id of h.relatedIds??[]){const x=byId.get(id),n=x&&SPLIT.exec(x.title);if(n&&n[1]===m[1])pairs.push({site:m[1],split:{id:x.id,year:x.year},rejoin:{id:h.id,year:h.year}});}}
 const splits=s.history.filter(h=>SPLIT.test(h.title)).map(h=>({id:h.id,year:h.year,site:SPLIT.exec(h.title)[1]}));
 // dike-in: the weights chose dike where the draw without them would not (the run's receipts, not saved)
 const dikeIn=draws.filter(d=>d.weights&&d.selected!==d.selectedWithout&&d.selected==='dike').map(d=>{const w=d.weights.find(x=>x.kind==='dike');
  return {year:d.year,selectedWithout:d.selectedWithout,factor:r3(w.factor),shareWith:r3(w.shareWith),shareWithout:r3(w.shareWithout),status:w.status,
   experiences:w.experiences,strength:r3(w.strength)};});
 // the first rise of a district's scale
 let firstUp=null;for(let y=1;y<=HORIZON&&firstUp===null;y++)for(const i of [0,1,2]){const a=siteAt(s.observation.sites,i,y-1),b=siteAt(s.observation.sites,i,y);if(a&&b&&b.scale>a.scale){firstUp={year:y,district:i};break;}}
 return {popLate:Math.round(mean(late)),popAt:Object.fromEntries([1000,2000,3000,4000,5000].map(y=>[y,pop[y]])),end:s.population,
  density:r3(civ.length/40),civLate:civ.length,districtMin:Math.min(...dist.slice(W0).flatMap(p=>p)),lateMin:[0,1,2].map(i=>Math.min(...dist.slice(W0).map(p=>p[i]))),
  maxFall100:r3(maxFall),maxFallAt,recoverIn,civGap:gap,civGapEnd:gapEnd,lives:livesIn.length,livesAll:lives.length,pairs,splits,dikeIn,firstUp};
}

async function selectShard(){const mine=CASES.filter((_,k)=>k%shards===shard),rows=[];
 for(const c of mine){const t=performance.now();const draws=[];
  try{const w=await runAdopted(c.seed,HORIZON,{observe:{draw:d=>draws.push(d)}});const s=w.terrain.review.state;
   const e1=associationsE1(s,HORIZON);
   rows.push({...c,status:'ok',stateSha:sha(JSON.stringify(s)),...selectMeasures(c,s,draws),
    e1:{series:e1.series.length,lengths:e1.series.map(x=>x.shortages.length),spans:e1.series.map(x=>x.last-x.first),unclassified:e1.unclassified.length,
     withCiting:e1.series.filter(x=>x.citing.length).length,withMigChoiceHousing:e1.series.filter(x=>x.citingCounts.migration||x.citingCounts.choice||x.citingCounts.housing).length,
     shortages:e1.series.reduce((a,x)=>a+x.shortages.length,0),notInEpisodes:e1.series.reduce((a,x)=>a+x.shortages.length-x.shortagesInEpisodes,0)},
    ms:Math.round(performance.now()-t)});
  }catch(e){rows.push({...c,status:'failed',error:String(e?.stack??e)});check(false,c.id+' failed: '+e);}
  console.log(c.id,rows.at(-1).status,rows.at(-1).ms);}
 await mkdir(OUT+'/select',{recursive:true});await writeFile(`${OUT}/select/rows-${shard}.json`,JSON.stringify({rows,fails}));}

// ---- the selection (§9.3): every metric's values and ranks for all 70, and the worlds chosen ----
const tie=(a,b)=>a.order-b.order||a.rank-b.rank;
function rankBy(rows,val,dir){const ok=rows.filter(r=>val(r)!==null&&val(r)!==undefined);
 const sorted=[...ok].sort((a,b)=>(dir==='asc'?val(a)-val(b):val(b)-val(a))||tie(a,b));return sorted.map((r,k)=>({id:r.id,value:val(r),rank:k+1}));}
async function selectMerge(){
 const rows=[],F=[];for(let i=0;i<merge;i++){const x=JSON.parse(await readFile(`${OUT}/select/rows-${i}.json`,'utf8'));rows.push(...x.rows);F.push(...x.fails);}
 rows.sort((a,b)=>tie(a,b));fails.push(...F);
 for(const r of rows.filter(r=>r.status!=='ok'))check(false,r.id+' failed');
 // V1: the same final state as D4c-5 stage 3 (pass 1, base/EA); the audit's measures of pass 3 belong to the same world
 const s3=new Map(),s3r=new Map();
 for(let i=0;i<4;i++){for(const x of JSON.parse(readFileSync(`artifacts/history40-d4c5-s3-acceptance/rows-${i}.json`,'utf8')).rows)if(x.setting==='base/EA')s3.set(x.id,x);
  for(const x of JSON.parse(readFileSync(`artifacts/history40-d4c5-s3r-acceptance/rows-${i}.json`,'utf8')).worlds)s3r.set(x.id,x);}
 const v1=[];
 for(const r of rows){if(r.status!=='ok')continue;const a=s3.get(r.id),b=s3r.get(r.id)?.runs['base+EA'];
  const same={state:a?.stateSha===r.stateSha,civLate:a?.world.late.civilization===r.civLate,civGap:a?.world.late.longestQuiet===r.civGap,
   popAt:JSON.stringify(b?.population.at)===JSON.stringify(r.popAt),end:b?.population.end===r.end,lateMin:JSON.stringify(b?.lateMin)===JSON.stringify(r.lateMin),
   maxFall:b?.series.maxFall100===r.maxFall100&&b?.series.maxFallAt===r.maxFallAt&&b?.series.recoverIn===r.recoverIn};
  v1.push({id:r.id,...same});for(const [k,v] of Object.entries(same))check(v,`V1 ${r.id} ${k}`);
  // the audit's measures (pass 3)
  r.crisis=['crisis:hardship','crisis:disaster','crisis:social'].reduce((x,k)=>x+(a?.world.late[k]??0),0);
  r.excursions=(b?.climate.excursions??[]).map(x=>({year:x.year,kind:x.kind,fall:x.fall,troughLag:x.troughLag,recoveredIn:x.recoveredIn}));
  r.troughs=(b?.d4c2.troughs??[]).map(t=>({district:t.district,peakYear:t.peakYear,trough:t.trough,fall:t.fall,censored:t.censored,status:t.people.status,years:t.people.years??null,before:t.people.before,low:t.people.low}));
  r.smallStable=b?.smallStable??[];r.ups=(b?.d4c2.scale??[]).reduce((x,o)=>x+o.ups,0);r.downs=(b?.d4c2.scale??[]).reduce((x,o)=>x+o.downs,0);r.reoccupied=b?.d4c2.housing.reoccupied??null;}
 const ok=rows.filter(r=>r.status==='ok');
 const metrics={
  popLate:rankBy(ok,r=>r.popLate,'desc'),density:rankBy(ok,r=>r.density,'desc'),districtMin:rankBy(ok,r=>r.districtMin,'asc'),
  maxFall100:rankBy(ok,r=>r.maxFall100,'desc'),unrecoveredTroughs:rankBy(ok,r=>r.troughs.filter(t=>!t.censored&&t.status==='not-within-300').length,'desc'),
  civGap:rankBy(ok,r=>r.civGap,'desc'),crisis:rankBy(ok,r=>r.crisis,'asc'),ups:rankBy(ok,r=>r.ups,'desc'),downs:rankBy(ok,r=>r.downs,'desc'),
  smallStableLongest:rankBy(ok,r=>r.smallStable.length?Math.max(...r.smallStable.map(p=>p.years)):null,'desc'),lives:rankBy(ok,r=>r.lives,'asc'),
  firstSplitPaired:rankBy(ok,r=>r.pairs.length?Math.min(...r.pairs.map(p=>p.split.year)):null,'asc'),firstDikeIn:rankBy(ok,r=>r.dikeIn.length?r.dikeIn[0].year:null,'asc')};
 const nearest=(val,target)=>[...ok].sort((a,b)=>Math.abs(val(a)-target)-Math.abs(val(b)-target)||tie(a,b))[0];
 const pick={},why=(k,r,v,note)=>{if(r)pick[k]={id:r.id,value:v,...(note?{note}:{})};else pick[k]=null;};
 // R
 for(const b of BIOME_KINDS){const k=parseInt(sha('issue40-d4d-gallery-v1:'+b).slice(0,8),16)%10;why('R:'+b,rows.find(r=>r.biome===b&&r.rank===k),k);}
 const mPop=median(ok.map(r=>r.popLate)),mDen=median(ok.map(r=>r.density));
 why('M1',nearest(r=>r.popLate,mPop),{median:mPop});why('M2',nearest(r=>r.density,mDen),{median:mDen});
 const top=m=>metrics[m][0]?ok.find(r=>r.id===metrics[m][0].id):null;
 why('S1',top('districtMin'),top('districtMin')?.districtMin);
 const s2=top('maxFall100');
 if(s2){const ex=s2.excursions.filter(x=>s2.maxFallAt>=x.year&&s2.maxFallAt<x.year+300);
  why('S2',s2,{fall:s2.maxFall100,at:s2.maxFallAt,recoverIn:s2.recoverIn},ex.length?ex.map(x=>`${x.year}年の${x.kind}の振れの${s2.maxFallAt<=x.year+x.troughLag?'下降':'底の後'}の区間（fall ${x.fall}）`).join('、'):'振れの区間の外');}
 why('S3',metrics.unrecoveredTroughs[0]?.value>0?top('unrecoveredTroughs'):null,metrics.unrecoveredTroughs[0]?.value);
 why('P1',top('civGap'),top('civGap')?.civGap);why('P2',top('crisis'),top('crisis')?.crisis);
 why('T1',top('ups'),top('ups')?.ups);
 // T2: district troughs fall ≤ −0.3, not censored, people back: the one whose years are nearest the median of those
 const t2=ok.flatMap(r=>r.troughs.filter(t=>t.fall<=-.3&&!t.censored&&t.status==='back').map(t=>({r,t}))),m2=median(t2.map(x=>x.t.years));
 const t2p=[...t2].sort((a,b)=>Math.abs(a.t.years-m2)-Math.abs(b.t.years-m2)||tie(a.r,b.r)||a.t.trough-b.t.trough)[0];
 why('T2',t2p?.r,t2p?{trough:t2p.t,median:m2,n:t2.length}:null);
 const t3=top('smallStableLongest');why('T3',t3,t3?t3.smallStable.reduce((a,p)=>p.years>a.years?p:a):null);
 const t4=top('firstSplitPaired');why('T4',t4,t4?t4.pairs.reduce((a,p)=>p.split.year<a.split.year?p:a):null);
 const t5=top('firstDikeIn');why('T5',t5,t5?.dikeIn[0]??null);
 const t6=[...ok].filter(r=>r.reoccupied>=1&&r.downs>=1).sort((a,b)=>b.downs-a.downs||tie(a,b))[0];why('T6',t6,t6?{downs:t6.downs,reoccupied:t6.reoccupied}:null);
 const f1=[...ok].filter(r=>r.ups===0&&r.downs===0).sort((a,b)=>a.popLate-b.popLate||tie(a,b))[0];why('F1',f1,f1?{popLate:f1.popLate}:null);
 const f2=[...ok].filter(r=>r.civGap>=100).sort((a,b)=>b.civGap-a.civGap||tie(a,b))[0];why('F2',f2,f2?{gap:f2.civGap,end:f2.civGapEnd}:null);
 why('F4',top('lives'),top('lives')?.lives);
 return {rows,ok,metrics,pick,v1};
}
/** F3 (§9.3): the not-within-300, uncensored troughs; each one's return to 95% of its peak from the district's series. */
async function f3Measures(sel){
 const cands=sel.ok.flatMap(r=>r.troughs.filter(t=>!t.censored&&t.status==='not-within-300').map(t=>({r,t})));
 const byWorld=new Map();for(const x of cands){if(!byWorld.has(x.r.id))byWorld.set(x.r.id,[]);byWorld.get(x.r.id).push(x);}
 const out=[];
 for(const [id,xs] of byWorld){const r=xs[0].r,w=await runAdopted(r.seed),s=w.terrain.review.state;
  check(sha(JSON.stringify(s))===r.stateSha,`F3 ${id}: the re-run differs`);
  for(const {t} of xs){const peak=t.before;let back=null;for(let y=t.trough;y<=HORIZON;y++)if(observationAt(s.observation,y).residents[t.district].population>=.95*peak){back=y;break;}
   out.push({id,district:t.district,peakYear:t.peakYear,trough:t.trough,fall:t.fall,back,years:back===null?null:back-t.trough,atLeast:back===null?HORIZON-t.trough+1:null});}}
 return out;
}

async function selectPhase(){
 if(!merge)return selectShard();
 const sel=await selectMerge();
 const f3=await f3Measures(sel);const len=x=>x.years??x.atLeast;
 const f3p=[...f3].sort((a,b)=>(len(b)-len(a))||((b.years===null)-(a.years===null))||(a.fall-b.fall)||tie(sel.ok.find(r=>r.id===a.id),sel.ok.find(r=>r.id===b.id)))[0];
 sel.pick.F3=f3p?{id:f3p.id,value:f3p}:null;sel.metrics.f3Troughs=f3;
 const chosen=[];for(const [k,p] of Object.entries(sel.pick)){if(!p)continue;let c=chosen.find(x=>x.id===p.id);if(!c){c={id:p.id,criteria:[]};chosen.push(c);}c.criteria.push(k);}
 const e1=sel.ok.map(r=>r.e1);
 const e1Summary={series:distribution(e1.map(x=>x.series)),length:distribution(e1.flatMap(x=>x.lengths)),span:distribution(e1.flatMap(x=>x.spans)),
  longest:[...sel.ok.flatMap(r=>r.e1.spans.map((s,k)=>({id:r.id,span:s,records:r.e1.lengths[k]})))].sort((a,b)=>b.span-a.span).slice(0,10),
  withCiting:e1.reduce((a,x)=>a+x.withCiting,0),withMigChoiceHousing:e1.reduce((a,x)=>a+x.withMigChoiceHousing,0),total:e1.reduce((a,x)=>a+x.series,0),
  shortages:e1.reduce((a,x)=>a+x.shortages,0),notInEpisodes:e1.reduce((a,x)=>a+x.notInEpisodes,0),unclassified:e1.reduce((a,x)=>a+x.unclassified,0)};
 const report={phase:'select',commit:commit(),policy:POLICY,group:'acceptance (first 10 per biome; used in D4c audits: not fully unseen)',
  worlds:sel.rows.map(({e1,...r})=>r),metrics:sel.metrics,pick:sel.pick,chosen,v1:sel.v1,e1Summary,fails};
 await writeFile(`${OUT}/select/selection.json`,JSON.stringify(report,null,1));
 console.log(JSON.stringify({chosen,fails:fails.length},null,1));if(fails.length)process.exitCode=1;}


// ---- the years shown (§9.4) ----
export function yearsOf(row,picks,extra=[]){const Y=[],add=(y,label)=>{const e=Y.find(x=>x.year===y);if(e){if(!e.labels.includes(label))e.labels.push(label);}else Y.push({year:y,labels:[label]});};
 for(const y of [0,100,300,1000,2000,3000,4000,5000])add(y,'固定');
 const ex=(row.excursions??[]).filter(x=>x.year>=W0&&x.fall<=-.1).sort((a,b)=>a.fall-b.fall||a.year-b.year)[0];
 if(ex){const T=ex.year+ex.troughLag;add(ex.year-100,'最大の振れの前');add(ex.year,`振れの始まり（${ex.kind}）`);add(T,'振れの底');add(T+100,'振れの底+100');add(T+300,'振れの底+300');
  if(ex.recoveredIn!==null)add(ex.year+ex.recoveredIn,'回復の確認');}
 if(row.firstUp){add(row.firstUp.year-1,'最初の規模の上昇の前');add(row.firstUp.year,'最初の規模の上昇');}
 for(const [k,p] of Object.entries(picks)){if(!p||p.id!==row.id)continue;const v=p.value;
  if(k==='T4'){add(v.split.year,'T4 分立');add(v.rejoin.year,'T4 再加入');}
  if(k==='T5')add(v.year,'T5 dike-in の抽選');
  if(k==='T2'){const t=v.trough;add(t.peakYear,'T2 谷の最大');add(t.trough,'T2 谷の底');add(t.trough+100,'T2 底+100');add(t.trough+300,'T2 底+300');if(t.years!==null)add(t.trough+t.years,'T2 戻り');}
  if(k==='F3'){add(v.peakYear,'F3 谷の最大');add(v.trough,'F3 谷の底');add(v.trough+100,'F3 底+100');add(v.trough+300,'F3 底+300');if(v.back!==null)add(v.back,'F3 戻り');}
  if(k==='S2')add(v.at,'S2 最大の下落の年');}
 for(const e of extra)add(e.year,e.label);
 return Y.sort((a,b)=>a.year-b.year).map(x=>({...x,inWindow:x.year>=0&&x.year<=HORIZON}));}

// ---- one world's page (adopted) ----
const pending=w=>w.terrain.review.state.pending;
function pageData(s){
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const dist=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y)?.residents.slice(0,3).map(x=>x.population)??null);
 const scale=[0,1,2].map(i=>Array.from({length:HORIZON+1},(_,y)=>siteAt(s.observation.sites,i,y)?.scale??null));
 const metrics=s.observation.metrics?.values??null;
 const lives=[],open=new Map();for(const l of s.memory?.log??[]){if(l.action==='formed'){const x={kind:l.kind,formed:l.year,lost:null,strength:[[l.year,l.strength]]};open.set(l.kind,x);lives.push(x);}
  else if(open.has(l.kind)){const x=open.get(l.kind);x.strength.push([l.year,l.strength]);if(l.action==='lost'){x.lost=l.year;open.delete(l.kind);}}}
 const eps=s.episodes?episodesAt(s,Math.min(HORIZON,s.episodes.committedThrough)).map(e=>({id:e.id,kind:e.kind,startedYear:e.startedYear,status:e.status,endedYear:e.endedYear,origins:e.originRecordIds,
  transitions:e.transitions.map(t=>({year:t.year,kind:t.kind,evidence:t.evidence.filter(x=>x.type==='record').map(x=>x.id),reason:t.reason??null}))})):null;
 return {pop,dist,scale,metrics,lives,episodes:eps,decisions:s.decisions.filter(d=>d.templateId).map(d=>({year:d.year,templateId:d.templateId,label:d.label,actionId:d.actionId,chooser:d.chooser})),
  chronicle:s.history.map(h=>({id:h.id,year:h.year,tag:h.tag,title:h.title,body:h.body,kind:h.kind??null,relatedIds:h.relatedIds??[]}))};
}
/** V5: the scene's buildings and the local people against the ledger, at a year and district. */
function sceneLedger(sess,s,y,i){const snap=observeWorldSession(sess,y,i),v=siteAt(s.observation.sites,i,y);
 const a=JSON.stringify(snap.objects.filter(o=>o.kind!=='ruin'&&o.kind!=='memorial').map(o=>o.id+':'+o.condition).sort()),b=JSON.stringify((v?.buildings??[]).map(o=>o.id+':'+o.condition).sort());
 const pop=observationAt(s.observation,y)?.residents?.[i]?.population??null;
 return {buildings:a===b,population:(snap.local?.population??null)===pop,objects:snap.objects.length,scale:v?.scale??null,people:pop};}
/** T5's theme years (§11): the flood record the experience roots in, and the year the experience formed. */
export const t5Years=t5=>(t5?.experiences??[]).flatMap(e=>[...(e.rootYear!==null?[{year:e.rootYear,label:'T5 洪水の記録'}]:[]),{year:e.formed,label:'T5 経験の成立'}]);
/** T5: the flood, the experience, the dike-in draw, the works after (records and the run's receipt; nothing inferred). */
function t5Data(s,d){if(!d)return null;const by=new Map(s.history.map(h=>[h.id,h]));
 const ex=experiencesThrough(s,d.year-1).filter(e=>e.type==='flood-damage').map(e=>({root:e.root,rootYear:by.get(e.root)?.year??null,rootTitle:by.get(e.root)?.title??null,rootBody:by.get(e.root)?.body??null,
  formed:e.year,transition:e.transition,strength:r3(expStrength(d.year-e.year)),inForce:expStrength(d.year-e.year)>0}));
 const dike=s.history.filter(h=>h.year===d.year&&h.kind==='dike');
 // the works after: dike records, the waterworks institution's records, and records citing the dike record (no title guessing)
 const after=s.history.filter(h=>h.year>=d.year&&(h.kind==='dike'||/waterworks/.test(h.kind??'')||(h.relatedIds??[]).some(id=>dike.some(x=>x.id===id))));
 const waterworks=(s.memory?.log??[]).filter(l=>l.kind==='waterworks'&&(l.action==='formed'||l.action==='lost')).map(l=>({year:l.year,action:l.action,reason:l.reason}));
 return {receipt:d,experiences:ex,dikeRecords:dike.map(h=>({id:h.id,year:h.year,title:h.title,body:h.body,causes:h.causes,relatedIds:h.relatedIds??[]})),
  later:after.map(h=>({id:h.id,year:h.year,title:h.title,kind:h.kind??null,relatedIds:h.relatedIds??[]})),waterworks};}

/** V8: the first year (1001..5000) with an underused block and a running S1 counter; save, restore, and both worlds stepped
 *  year by year for 300 years (or to 5000), then to 5000: the later transitions compared, not only the state at the restore. */
const midState=s=>({underused:housingAt(s.housing,s.year).blocks.filter(x=>x.condition==='sound'&&x.use==='underused').length,
 growth:s.observation.sites.map(x=>x.growthRule?(x.growthCount??0):null),scale:[0,1,2].map(i=>siteAt(s.observation.sites,i,s.year)?.scale??null),
 reoccupied:s.housing?.events.filter(e=>e.kind==='reoccupied').length??0});
async function v8(c,final){const out={id:c.id,status:'none'};
 // the candidate years: an underused block in the 5000-year housing ledger (a past year reads the same from any later
 // state); the world is advanced to each in turn and the running counter checked there
 const cand=[];for(let y=W0;y<HORIZON;y++)if(housingAt(final.housing,y).blocks.some(x=>x.condition==='sound'&&x.use==='underused'))cand.push(y);
 out.candidates=cand.length;let w=await runAdopted(c.seed,W0-1);
 for(const y of cand){while(w.terrain.review.state.year<y||pending(w)){const st=w.terrain.review.state;w=st.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,y-st.year,'automatic');}
  const m=midState(w.terrain.review.state);check(m.underused>0,`V8 ${c.id} ${y}: the ledger's underused block is not in the state`);
  if(m.underused>0&&m.growth.some(g=>g>0)){out.status='found';out.year=y;out.at=m;break;}}
 if(out.status!=='found')return out;
 const json=JSON.stringify(await prepareReviewSave(w)),restored=await restoreReviewSave(JSON.parse(json));
 out.saveBytes=json.length;out.restoredSame=JSON.stringify(restored.terrain.review.state)===JSON.stringify(w.terrain.review.state);
 const trail=async x=>{const t=[];const to=Math.min(HORIZON,out.year+300);while(x.terrain.review.state.year<to||pending(x)){const st=x.terrain.review.state;x=st.pending?await chooseReviewWorld(x,'random'):await advanceReviewWorld(x,1,'automatic');if(!pending(x))t.push([x.terrain.review.state.year,midState(x.terrain.review.state)]);}
  while(x.terrain.review.state.year<HORIZON||pending(x)){const st=x.terrain.review.state;x=st.pending?await chooseReviewWorld(x,'random'):await advanceReviewWorld(x,HORIZON-st.year,'automatic');}
  return {t,final:sha(JSON.stringify(x.terrain.review.state))};};
 const a=await trail(w),b=await trail(restored);
 out.trailSame=JSON.stringify(a.t)===JSON.stringify(b.t);out.finalSame=a.final===b.final;out.finalIsSelect=a.final===c.stateSha;
 // what actually happened after the save (the continued world): reoccupations, scale rises / falls, counter decays and resets
 const k={reoccupied:0,rises:0,falls:0,decays:0,resets:0,increments:0};let prev=out.at;
 for(const [,m] of a.t){k.reoccupied+=m.reoccupied-prev.reoccupied;m.scale.forEach((v,i)=>{if(v!==null&&prev.scale[i]!==null){if(v>prev.scale[i])k.rises++;if(v<prev.scale[i])k.falls++;}});
  m.growth.forEach((g,i)=>{const p=prev.growth[i];if(g===null||p===null)return;if(g===p+1)k.increments++;else if(g===0&&p>1)k.resets++;else if(g===p-1)k.decays++;else if(g===0&&p===1)k.decays++;});prev=m;}
 out.after=k;out.years=a.t.length;
 check(out.restoredSame&&out.trailSame&&out.finalSame,`V8 ${c.id}: the restored world differs`);check(out.finalIsSelect,`V8 ${c.id}: the stepped world differs from the selection run`);
 return out;}

/** V8 (scale falls, §11): from the 5000-year ledger, the years a district's scale fell (1001..5000); the world is advanced
 *  to the year before (a confirmed state), saved, restored, and both stepped year by year through the fall and 300 years
 *  on (the whole state compared every year), then to 5000. */
async function v8Down(id,seed,stateSha,final,limit=3){
 const falls=[];for(let y=W0;y<=HORIZON;y++)for(const i of [0,1,2]){const a=siteAt(final.observation.sites,i,y-1),b=siteAt(final.observation.sites,i,y);if(a&&b&&b.scale<a.scale)falls.push({year:y,district:i,from:a.scale,to:b.scale});}
 const out={id,falls:falls.length,cases:[]};let w=await runAdopted(seed,W0-1);
 const site=(s,i,y)=>{const v=siteAt(s.observation.sites,i,y);return {scale:v?.scale??null,growthRule:s.observation.sites[i]?.growthRule??null,growthCount:s.observation.sites[i]?.growthCount??null,
  buildings:sha(JSON.stringify(v?.buildings??[]))};};
 const look=s=>({year:s.year,sites:[0,1,2].map(i=>site(s,i,s.year)),housing:sha(JSON.stringify(housingAt(s.housing,s.year))),state:sha(JSON.stringify(s))});
 for(const f of falls.filter((f,k,a)=>a.findIndex(x=>x.district===f.district)===k||k<1).slice(0,limit)){
  const to=f.year-1;while(w.terrain.review.state.year<to||pending(w)){const st=w.terrain.review.state;w=st.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,to-st.year,'automatic');}
  const before=look(w.terrain.review.state);
  const json=JSON.stringify(await prepareReviewSave(w)),restored=await restoreReviewSave(JSON.parse(json));
  const c={...f,saveYear:to,saveBytes:json.length,restoredSame:JSON.stringify(restored.terrain.review.state)===JSON.stringify(w.terrain.review.state),before};
  const trail=async x=>{const t=[];const end=Math.min(HORIZON,f.year+300);while(x.terrain.review.state.year<end||pending(x)){const st=x.terrain.review.state;x=st.pending?await chooseReviewWorld(x,'random'):await advanceReviewWorld(x,1,'automatic');if(!pending(x))t.push(look(x.terrain.review.state));}
   const atFall=t.find(e=>e.year===f.year);
   while(x.terrain.review.state.year<HORIZON||pending(x)){const st=x.terrain.review.state;x=st.pending?await chooseReviewWorld(x,'random'):await advanceReviewWorld(x,HORIZON-st.year,'automatic');}
   return {t,atFall,final:sha(JSON.stringify(x.terrain.review.state))};};
  const a=await trail(w),b=await trail(restored);
  c.years=a.t.length;c.trailSame=JSON.stringify(a.t)===JSON.stringify(b.t);c.finalSame=a.final===b.final;c.finalIsSelect=a.final===stateSha;
  c.atFall={continued:a.atFall,restored:b.atFall};c.fellInBoth=a.atFall?.sites[f.district].scale===f.to&&b.atFall?.sites[f.district].scale===f.to;
  // the S1 counter at the fall: reset by the scale change (the continued world)
  check(c.restoredSame&&c.trailSame&&c.finalSame&&c.finalIsSelect&&c.fellInBoth,`V8-down ${id} ${f.year} ${f.district}: differs`);
  out.cases.push(c);}
 return out;}
async function v8DownPhase(){
 const sel=JSON.parse(await readFile(`${OUT}/select/selection.json`,'utf8')),rows=new Map(sel.worlds.map(r=>[r.id,r]));
 const ids=(process.env.HISTORY40_D4D_ONLY??'tundra-8').split(','),res=[];
 for(const id of ids){const r=rows.get(id),t0=performance.now();const final=(await runAdopted(r.seed)).terrain.review.state;
  check(sha(JSON.stringify(final))===r.stateSha,`V8-down ${id}: the run differs from the selection run`);
  const o=await v8Down(id,r.seed,r.stateSha,final);o.ms=Math.round(performance.now()-t0);res.push(o);console.log(id,JSON.stringify(o.cases.map(c=>[c.year,c.district,c.from,c.to,c.restoredSame,c.trailSame,c.finalSame,c.fellInBoth])));}
 await writeFile(`${OUT}/v8down.json`,JSON.stringify({results:res,fails},null,1));console.log('fails',fails.length);}

// ---- the old rule (production) ----
async function runProduction(seed,to=HORIZON){let w=(await createNewArchitectureWorld(seed)).architecture;
 while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseArchitectureWorld(w,'random'):await advanceArchitectureWorld(w,to-s.year,'automatic');}
 return w;}
const initialOf=async(w)=>{const sess=architectureProductionSession(w);return {climate:sha(JSON.stringify(sess.climate)),biome:sess.climate.dominantBiome,state:sha(JSON.stringify(w.terrain.review.state)),
 terrain:sha(JSON.stringify(w.terrain,(k,v)=>k==='review'?undefined:v))};};
function productionData(s){
 const has={observation:!!s.observation,metrics:!!s.observation?.metrics,economy:!!s.economy,episodes:!!s.episodes,housing:!!s.housing,memory:!!s.memory,society:!!s.society};
 const pop=s.observation?populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population):null;
 const dist=s.observation?Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y)?.residents?.slice(0,3).map(x=>x.population)??null):null;
 const scale=s.observation?.sites?[0,1,2].map(i=>Array.from({length:HORIZON+1},(_,y)=>siteAt(s.observation.sites,i,y)?.scale??null)):null;
 return {has,pop,dist,scale,metrics:s.observation?.metrics?.values??null,decisions:s.decisions.map(d=>({year:d.year,templateId:d.templateId??null,label:d.label,chooser:d.chooser??null})),
  chronicle:s.history.map(h=>({id:h.id,year:h.year,tag:h.tag,title:h.title,body:h.body,kind:h.kind??null,relatedIds:h.relatedIds??[]}))};}

async function worldsShard(){
 const sel=JSON.parse(await readFile(`${OUT}/select/selection.json`,'utf8')),rowsById=new Map(sel.worlds.map(r=>[r.id,r]));
 const only=process.env.HISTORY40_D4D_ONLY?.split(','),mine=sel.chosen.filter((_,k)=>k%shards===shard).filter(c=>!only||only.includes(c.id));await mkdir(`${OUT}/worlds`,{recursive:true});
 for(const ch of mine){const row=rowsById.get(ch.id),t0=performance.now();
  // T5: the flood and the experience's years, read from a run to the dike-in draw (the same run; nothing saved)
  let extra=[];if(ch.criteria.includes('T5')&&sel.pick.T5){const d0=[];const w0=await runAdopted(row.seed,sel.pick.T5.value.year,{observe:{draw:d=>d0.push(d)}});
   extra=t5Years(t5Data(w0.terrain.review.state,d0.find(d=>d.year===sel.pick.T5.value.year&&d.weights&&d.selected!==d.selectedWithout&&d.selected==='dike')));}
  const years=yearsOf(row,sel.pick,extra),Ys=years.filter(y=>y.inWindow).map(y=>y.year);
  try{
   // adopted: stopped at every shown year (E1 and the state's hash there), with the draws observed
   const draws=[],stopped={};
   const w=await runAdopted(row.seed,HORIZON,{stops:Ys,observe:{draw:d=>draws.push(d)},at:async(y,x)=>{const st=x.terrain.review.state;const h=sha(JSON.stringify(st));
    stopped[y]={e1:JSON.stringify(associationsE1(st,y)),sameAfterE1:h===sha(JSON.stringify(st)),save:JSON.stringify(await prepareReviewSave(x))};}});
   const s=w.terrain.review.state,h0=sha(JSON.stringify(s)),save0=JSON.stringify(await prepareReviewSave(w));
   check(h0===row.stateSha,`${ch.id}: the stopped run's final state differs from the selection run (V4)`);
   const e1At={},v2={};for(const y of Ys){const e=associationsE1(s,y);e1At[y]=e;v2[y]=JSON.stringify(e)===stopped[y].e1;check(v2[y],`V2 ${ch.id} ${y}: E1 differs`);check(stopped[y].sameAfterE1,`V4 ${ch.id} ${y}: E1 changed the state`);}
   const sess=architectureProductionSession(w),v5={};for(const y of Ys)v5[y]=[0,1,2].map(i=>sceneLedger(sess,s,y,i));
   for(const y of Ys)for(const [i,x] of v5[y].entries())check(x.buildings&&x.population,`V5 ${ch.id} ${y} ${i}: the scene differs from the ledger`);
   check(sha(JSON.stringify(s))===h0&&JSON.stringify(await prepareReviewSave(w))===save0,`V4 ${ch.id}: reading changed the state or the save`);
   const t5=ch.criteria.includes('T5')?t5Data(s,draws.find(d=>d.weights&&d.selected!==d.selectedWithout&&d.selected==='dike')):null;
   const dikeIn=row.dikeIn;
   // the old rule on the same seed
   const p0=await createNewArchitectureWorld(row.seed),r0=await createReviewWorld(row.seed,POLICY);
   const init={adopted:await initialOf(r0),production:await initialOf(p0.architecture)};
   const pw=await runProduction(row.seed),ps=pw.terrain.review.state;
   const v8r=await v8({id:ch.id,seed:row.seed,stateSha:row.stateSha},s);
   const out={id:ch.id,seed:row.seed,biome:row.biome,rank:row.rank,criteria:ch.criteria,years,row,adopted:{...pageData(s),stateSha:h0,e1:e1At[HORIZON]??associationsE1(s,HORIZON),
     e1Years:Object.fromEntries(Ys.map(y=>[y,{series:e1At[y].series.length,open:e1At[y].series.filter(x=>x.open).length}])),v2,v5,dikeIn},
    t5,init,production:{...productionData(ps),stateSha:sha(JSON.stringify(ps))},v8:v8r,ms:Math.round(performance.now()-t0)};
   await writeFile(`${OUT}/worlds/${ch.id}.json`,JSON.stringify(out));console.log(ch.id,'ok',out.ms);
  }catch(e){check(false,`${ch.id} failed: ${e?.stack??e}`);await writeFile(`${OUT}/worlds/${ch.id}.json`,JSON.stringify({id:ch.id,status:'failed',error:String(e?.stack??e)}));}}
 await writeFile(`${OUT}/worlds/fails-${shard}.json`,JSON.stringify(fails));}

// ---- the landscapes (Chromium; the production renderer at 320×180) ----
async function renderPhase(){
 const {spawn}=await import('node:child_process'),{once}=await import('node:events'),{chromium}=await import('playwright');
 const sel=JSON.parse(await readFile(`${OUT}/select/selection.json`,'utf8')),rows=new Map(sel.worlds.map(r=>[r.id,r]));
 const only=process.env.HISTORY40_D4D_ONLY?.split(',');
 const jobs=[];for(const c of sel.chosen.filter(c=>!only||only.includes(c.id))){const r=rows.get(c.id);const wd=JSON.parse(await readFile(`${OUT}/worlds/${c.id}.json`,'utf8'));
  jobs.push({id:c.id,seed:r.seed,stateSha:r.stateSha,years:yearsOf(r,sel.pick,t5Years(wd.t5)).filter(y=>y.inWindow).map(y=>y.year)});}
 const PORT=Number(process.env.D4D_PORT??5431);
 const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(PORT)},stdio:['ignore','pipe','pipe']});
 let browser;const results=[];
 try{await once(server.stdout,'data');browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
  const worker=async()=>{const page=await browser.newPage();page.setDefaultTimeout(3600000);
   await page.route('**/__d4d__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>d4d</title>'}));await page.goto(`http://127.0.0.1:${PORT}/__d4d__`);
   for(;;){const job=jobs.shift();if(!job)break;const t=performance.now();
    const r=await page.evaluate(async({job,POLICY,HORIZON})=>{
     const R=await import('/story/review-save-d2b.js'),S=await import('/story/world-session.js'),N=await import('/story/new-world.js'),A=await import('/architecture/production-v1.js');
     const hex=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)))].map(b=>b.toString(16).padStart(2,'0')).join('');
     const shot=(w,y,i)=>{const c=document.createElement('canvas');S.drawWorldSession(c,S.architectureProductionSession(w),y,i);return {w:c.width,h:c.height,url:c.toDataURL('image/png')};};
     const run=async(kind)=>{let w=kind==='adopted'?await R.createReviewWorld(job.seed,POLICY):(await N.createNewArchitectureWorld(job.seed)).architecture;
      const adv=async(x,n)=>kind==='adopted'?R.advanceReviewWorld(x,n,'automatic'):A.advanceArchitectureWorld(x,n,'automatic');
      const choose=async x=>kind==='adopted'?R.chooseReviewWorld(x,'random'):A.chooseArchitectureWorld(x,'random');
      const stopped={};
      for(const m of [...job.years,HORIZON]){while(w.terrain.review.state.year<m||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await choose(w):await adv(w,m-s.year);}
       if(job.years.includes(m)&&!stopped[m])stopped[m]=[0,1,2].map(i=>shot(w,m,i).url);}
      const final={};for(const y of job.years)final[y]=[0,1,2].map(i=>shot(w,y,i));
      return {sha:await hex(JSON.stringify(w.terrain.review.state)),stopped,final};};
     const a=await run('adopted'),p=await run('production');
     return {adopted:a,production:p};},{job,POLICY,HORIZON});
    const dir=`${OUT}/png/${job.id}`;await mkdir(dir,{recursive:true});const v3=[],files=[];
    for(const [tag,x] of [['a',r.adopted],['p',r.production]])for(const y of job.years)for(const i of [0,1,2]){const f=x.final[y][i];
     v3.push({rule:tag,year:y,district:i,same:f.url===x.stopped[y][i]});check(f.url===x.stopped[y][i],`V3 ${job.id} ${tag} ${y} ${i}: the stopped world draws differently`);
     check(f.w===320&&f.h===180,`${job.id} ${tag} ${y} ${i}: size ${f.w}×${f.h}`);
     const buf=Buffer.from(f.url.split(',')[1],'base64'),name=`${tag}-${String(y).padStart(4,'0')}-${i}.png`;await writeFile(`${dir}/${name}`,buf);files.push({name,bytes:buf.length,sha:sha(buf)});}
    check(r.adopted.sha===job.stateSha,`${job.id}: the browser's adopted world differs from Node's`);
    const init=[0,1,2].map(i=>job.years.includes(0)?r.adopted.final[0][i].url===r.production.final[0][i].url:null);
    results.push({id:job.id,browserSha:r.adopted.sha,productionSha:r.production.sha,sameAsNode:r.adopted.sha===job.stateSha,year0Same:init,v3,files,ms:Math.round(performance.now()-t)});
    console.log(job.id,'rendered',Math.round(performance.now()-t));}
   await page.close();};
  await Promise.all(Array.from({length:Number(process.env.D4D_PAGES??3)},worker));
 }finally{await browser?.close();server.kill();}
 const prev=existsSync(`${OUT}/png/render.json`)&&only?JSON.parse(await readFile(`${OUT}/png/render.json`,'utf8')).results.filter(x=>!only.includes(x.id)):[];
 await writeFile(`${OUT}/png/render.json`,JSON.stringify({results:[...prev,...results].sort((a,b)=>a.id.localeCompare(b.id)),fails}));
 if(fails.length)process.exitCode=1;}

// ---- the gallery (HTML, report.json, ZIP) ----
const esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const CRIT={R:'R 無作為（事前固定）',M1:'M1 後期の人口が中央値に最も近い',M2:'M2 記録の密度が中央値に最も近い',S1:'S1 地区の最小が最も小さい',S2:'S2 100年の下落が最も大きい',S3:'S3 300年以内に戻らない谷が最も多い',
 P1:'P1 文明の空白が最も長い',P2:'P2 危機の記録が最も少ない',T1:'T1 規模の上昇が最も多い（集落→村・町・都市）',T2:'T2 衰退と回復（fall≤−0.3、回復の確認ありの谷の戻りの年数が中央値）',T3:'T3 小規模な文明の長期の安定',
 T4:'T4 地区の社会の変容（分立と再加入）',T5:'T5 洪水の経験と後世の整備（dike-in）',T6:'T6 住宅・施設・規模の変化',F1:'F1 停滞（規模の変化なし）',F2:'F2 長い空白を持つ世界',F3:'F3 回復しない谷（打ち切りでない）',F4:'F4 制度の生涯数が少ない世界'};
const critName=k=>k.startsWith('R:')?`R 無作為（${k.slice(2)}）`:CRIT[k]??k;
const CSS=`:root{--bg:#f6f4ef;--fg:#222;--mut:#666;--line:#ccc;--card:#fff;--acc:#2b6cb0;--hl:#fff3c4;--a:#2b6cb0;--p:#b7791f}
@media (prefers-color-scheme:dark){:root{--bg:#1b1b1d;--fg:#e8e6e1;--mut:#9a9a9a;--line:#444;--card:#262629;--acc:#7fb2ef;--hl:#4a4320;--a:#7fb2ef;--p:#e0a84a}}
body{background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;margin:0;padding:16px;max-width:1500px}
a{color:var(--acc)}h1{font-size:1.5em}h2{border-bottom:1px solid var(--line);padding-bottom:4px;margin-top:2em}h3{margin-top:1.4em}
table{border-collapse:collapse;font-size:13px;margin:8px 0;display:block;overflow-x:auto;max-width:100%}td,th{border:1px solid var(--line);padding:3px 6px;vertical-align:top;text-align:left}th{background:var(--card)}
tr.sel td{background:var(--hl)}.mut{color:var(--mut)}.card{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:10px 14px;margin:10px 0}
.shots{display:flex;flex-wrap:nowrap;gap:6px;align-items:flex-start;overflow-x:auto;max-width:100%}.shot{flex:none}.shot{margin:0}.shot img{image-rendering:pixelated;image-rendering:crisp-edges;width:calc(320px*var(--z,2));height:calc(180px*var(--z,2));display:block;background:#000}
.shot figcaption{font-size:12px;color:var(--mut)}.yr{border-top:1px solid var(--line);padding-top:8px;margin-top:10px}.yr h4{margin:4px 0}
details{margin:4px 0}summary{cursor:pointer}.rec{border-left:3px solid var(--line);padding:2px 8px;margin:4px 0}.rec.civ{border-color:var(--acc)}.rec .id{font-size:11px;color:var(--mut)}
textarea{width:100%;min-height:70px;font:inherit;background:var(--card);color:var(--fg);border:1px solid var(--line)}svg{max-width:100%;height:auto;background:var(--card);border:1px solid var(--line)}
.ok{color:#2f855a}.ng{color:#c53030;font-weight:bold}nav.toc a{margin-right:10px}`;
const page=(title,body,extra='')=>`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}${extra}</body></html>`;
const NOTES_JS=`<script>
(()=>{const key=k=>'d4d-notes:'+k;for(const t of document.querySelectorAll('textarea[data-k]')){try{t.value=localStorage.getItem(key(t.dataset.k))??'';}catch(e){}t.addEventListener('input',()=>{try{localStorage.setItem(key(t.dataset.k),t.value);}catch(e){}});}
const b=document.getElementById('export');if(b)b.onclick=()=>{const o={};for(const t of document.querySelectorAll('textarea[data-k]'))o[t.dataset.k]=t.value;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:'application/json'}));a.download='d4d-notes-'+(document.body.dataset.page||'index')+'.json';a.click();};
const z=document.getElementById('zoom');if(z)z.onchange=()=>document.documentElement.style.setProperty('--z',z.value);})();</script>`;
/** A line chart (SVG) of series over years; bands (excursions) shaded. */
function chart(series,{from=0,to=HORIZON,h=180,bands=[],step=5,label=''}={}){const W=1000,H=h,pad=40;
 const vals=series.flatMap(s=>s.v.filter((v,y)=>y>=from&&y<=to&&v!==null&&v!==undefined));if(!vals.length)return '<p class="mut">（値なし）</p>';
 const lo=Math.min(0,...vals),hi=Math.max(...vals)||1,X=y=>pad+(y-from)/(to-from)*(W-pad-10),Y=v=>H-20-(v-lo)/(hi-lo)*(H-30);
 const paths=series.map(s=>{let d='';for(let y=from;y<=to;y+=step){const v=s.v[y];if(v===null||v===undefined)continue;d+=(d?'L':'M')+X(y).toFixed(1)+' '+Y(v).toFixed(1);}return `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="1.4"${s.dash?' stroke-dasharray="4 3"':''}/>`;}).join('');
 const bs=bands.map(b=>`<rect x="${X(Math.max(from,b.from))}" y="10" width="${Math.max(1,X(Math.min(to,b.to))-X(Math.max(from,b.from)))}" height="${H-30}" fill="${b.c}" opacity=".18"><title>${esc(b.t)}</title></rect>`).join('');
 const ticks=[];for(let y=Math.ceil(from/500)*500;y<=to;y+=500)ticks.push(`<line x1="${X(y)}" x2="${X(y)}" y1="10" y2="${H-20}" stroke="currentColor" opacity=".15"/><text x="${X(y)}" y="${H-5}" font-size="11" text-anchor="middle" fill="currentColor">${y}</text>`);
 const legend=series.map((s,k)=>`<text x="${pad+k*150}" y="12" font-size="12" fill="${s.c}">■ ${esc(s.n)}</text>`).join('');
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${bs}${ticks.join('')}<text x="2" y="${Y(hi)+4}" font-size="11" fill="currentColor">${Math.round(hi).toLocaleString()}</text><text x="2" y="${Y(lo)}" font-size="11" fill="currentColor">${Math.round(lo)}</text>${paths}${legend}</svg>`;}
const EXC={dry:'#d69e2e',cold:'#4299e1',hot:'#e53e3e',wet:'#38a169',none:'#999'};
const yesno=v=>v===true?'<span class="ok">一致</span>':v===false?'<span class="ng">不一致</span>':'<span class="mut">—</span>';
/** The chronicle in full, by century; regional records with the same title in a row are grouped, each keeping its year, body, id and references. */
function chronicleHtml(list,open=false){const by=new Map();for(const r of list){const c=Math.floor(r.year/100);if(!by.has(c))by.set(c,[]);by.get(c).push(r);}
 let h='';for(const [c,rs] of [...by].sort((a,b)=>a[0]-b[0])){const groups=[];for(const r of rs){const g=groups.at(-1);if(g&&r.tag==='地域'&&g[0].tag==='地域'&&g[0].title===r.title)g.push(r);else groups.push([r]);}
  const civ=rs.filter(r=>r.tag!=='地域').length;
  h+=`<details${open?' open':''}><summary>${c*100}〜${c*100+99}年（${rs.length}件：文明 ${civ}・地域 ${rs.length-civ}）</summary>`;
  for(const g of groups){const r=g[0],ref=x=>x.relatedIds.length?` 参照: ${x.relatedIds.map(esc).join(', ')}`:'';
   if(g.length===1)h+=`<div class="rec${r.tag!=='地域'?' civ':''}"><b>${r.year}年</b> 〔${esc(r.tag)}〕 <b>${esc(r.title)}</b> — ${esc(r.body)} <span class="id">${esc(r.id)}${ref(r)}</span></div>`;
   else h+=`<details class="rec"><summary><b>${g[0].year}〜${g.at(-1).year}年</b> 〔地域〕 <b>${esc(r.title)}</b> ×${g.length}</summary>${g.map(x=>`<div><b>${x.year}年</b> ${esc(x.body)} <span class="id">${esc(x.id)}${ref(x)}</span></div>`).join('')}</details>`;}
  h+='</details>';}
 return h;}
const SITE_NAMES=['川辺','丘陵','入り江'],SCALE_NAMES=['集落','村','町','都市'];
function e1Html(e1,chron){const by=new Map(chron.map(r=>[r.id,r]));const t=x=>`${x.year}年 ${esc(x.title)} <span class="mut">${esc(x.id)}</span>`;
 const rows=e1.series.map(s=>{const cnt=Object.entries(s.citingCounts).filter(([,v])=>v).map(([k,v])=>`${k} ${v}`).join('・')||'なし';
  const after=s.nextSeriesFirst!==null?`最後の不足の記録から ${s.nextSeriesFirst-s.last} 年後に、この地区の次の系列（${s.nextSeriesFirst}年）が始まる。`:s.open?`${e1.year}年の時点で最後の不足の記録から ${s.yearsSinceLast} 年（${e1.grouping}年以内。後の記録がこの系列に加わりうる）。`:`最後の不足の記録から ${s.yearsSinceLast} 年、この地区に不足の記録はない（${e1.year}年まで）。`;
  return `<details class="rec"><summary><b>${SITE_NAMES[s.district]}</b> ${s.first}〜${s.last}年　不足の記録 ${s.shortages.length}件　引用する記録 ${new Set(s.citing.map(x=>x.id)).size}件（${cnt}）　引用なしの同じ期間 ${s.uncitedSamePeriod.length}件　正式なエピソード ${s.episodes.length}件</summary>
  <div>不足の記録: ${s.shortages.map(x=>`${x.year}年 <span class="mut">${esc(x.id)}</span>`).join('、')}</div>
  <div><b>引用する記録</b>（参照の ID に従う）:<ul>${s.citing.map(x=>`<li>${t(x)}［${x.kind}${x.destination!==undefined?`・行き先 ${SITE_NAMES[x.destination]}`:''}${x.district!==null&&x.kind==='migration'?`・元 ${SITE_NAMES[x.district]}`:''}］ 引用: ${x.cites.map(esc).join(', ')}</li>`).join('')||'<li>なし</li>'}</ul></div>
  <div><b>同じ地区・同じ期間の記録（引用なし。関連を主張しない）</b>:<ul>${s.uncitedSamePeriod.map(x=>`<li>${t(x)}</li>`).join('')||'<li>なし</li>'}</ul></div>
  <div><b>その後の経過</b>: ${after}<br>${s.last+1}〜${s.laterUntil}年の同じ地区の変化（引用なし）:<ul>${s.laterUncited.map(x=>`<li>${t(x)}</li>`).join('')||'<li>なし</li>'}</ul></div>
  <div><b>正式なエピソードとの関係</b>（別のもの。一つにしない）: ${s.episodes.length?s.episodes.map(e=>`${esc(e.episodeId)}（${e.kind}・${e.status}）引用 ${e.citedShortages.join(', ')}／遷移 ${e.transitions.map(x=>x.year+' '+x.kind).join('、')}`).join('<br>'):'含まれない'}</div></details>`;}).join('');
 return `<p class="mut">系列は「記録の系列」で、不足が続いた期間ではありません。G=${e1.grouping}年は表示上のまとまりで、規則ではありません。記録の間隔が空いても不足がなかったとは限りません。「回復した」「対応が成功した」とは判定しません。未分類: ${e1.unclassified.length}件。</p>${rows}`;}

async function htmlPhase(){
 const sel=JSON.parse(await readFile(`${OUT}/select/selection.json`,'utf8')),render=JSON.parse(await readFile(`${OUT}/png/render.json`,'utf8'));
 const worlds=[];for(const c of sel.chosen){const f=`${OUT}/worlds/${c.id}.json`;worlds.push(existsSync(f)?JSON.parse(await readFile(f,'utf8')):{id:c.id,status:'missing'});}
 const rmap=new Map(render.results.map(r=>[r.id,r]));const order=k=>k.startsWith('R:')?0:['M','S','P','T','F'].indexOf(k[0])+1;
 const ordered=[...worlds].sort((a,b)=>Math.min(...(sel.chosen.find(c=>c.id===a.id).criteria.map(order)))-Math.min(...(sel.chosen.find(c=>c.id===b.id).criteria.map(order))));
 const chosenIds=new Set(sel.chosen.map(c=>c.id));
 // --- index ---
 const M=sel.metrics,metricCols=[['popLate','後期の人口'],['density','記録の密度/100年'],['districtMin','地区の最小'],['maxFall100','100年の最大の下落'],['unrecoveredTroughs','戻らない谷'],['civGap','文明の空白'],['crisis','危機の記録'],['ups','規模の上昇'],['downs','規模の減少'],['smallStableLongest','small-stable 最長'],['lives','制度の一生']];
 const rankOf=Object.fromEntries(metricCols.map(([k])=>[k,new Map(M[k].map(x=>[x.id,x]))]));
 let idx=`<h1>名もなき文明 Issue #40 D4d 比較ギャラリー</h1><div class="card">方針: <code>${esc(sel.policy)}</code><br>選定の実行のコミット: <code>${esc(sel.commit)}</code>・ギャラリーの生成のコミット: <code>${esc(commit())}</code><br>群: acceptance の各生物群系の最初の10（70世界）。<b>この群は D4c の比較の監査に使ったので、完全な未見の群ではありません。</b><br>選定の基準は設計書 §9.3 に事前に固定し、選んだ後に変えていません。数値と年代記は実測から作り、描き足していません。</div>
 <p class="mut">各世界のページの順：景観 → 推移 → 制度・エピソード・選択 → 観測の記録の欄 → E1 → 年代記の全件 → 検証。</p><nav class="toc"><a href="#dist">1. 70世界の分布と選定</a><a href="#worlds">2–3. 世界</a><a href="#old">4. 旧規則との比較</a><a href="#e1">5. E1 と全体の判断</a><a href="#v">検証</a></nav>
 <h2 id="dist">1. 全70世界の分布と選定</h2><h3>選定の結果</h3><table><tr><th>基準</th><th>世界</th><th>値</th><th>注記</th></tr>${Object.entries(sel.pick).map(([k,p])=>`<tr><td>${esc(critName(k))}</td><td>${p?`<a href="${p.id}.html">${p.id}</a>`:'該当なし'}</td><td><code>${esc(JSON.stringify(p?.value)?.slice(0,260))}</code></td><td>${esc(p?.note??'')}</td></tr>`).join('')}</table>
 <p>選ばれた世界: ${sel.chosen.length}（重複の分だけ 24 より少ない。次の順位で補っていません）。</p>
 <h3>全70世界の指標と順位</h3><p class="mut">黄色が選ばれた世界。各欄は 値（順位）。順位は基準の向き（最小を選ぶ指標は小さい順）。同じ値は生物群系の順、次に番号の小さい順。</p>
 <table><tr><th>世界</th><th>seed</th>${metricCols.map(([,n])=>`<th>${n}</th>`).join('')}<th>T4の組</th><th>dike-in</th></tr>${sel.worlds.map(w=>`<tr class="${chosenIds.has(w.id)?'sel':''}"><td>${chosenIds.has(w.id)?`<a href="${w.id}.html">${w.id}</a>`:w.id}</td><td>${w.seed}</td>${metricCols.map(([k])=>{const x=rankOf[k].get(w.id);return `<td>${x?`${typeof x.value==='number'?x.value.toLocaleString():x.value}（${x.rank}）`:'—'}</td>`;}).join('')}<td>${w.pairs.length}</td><td>${w.dikeIn.map(d=>d.year).join(',')||'—'}</td></tr>`).join('')}</table>
 <h3>分布（選んだ世界の位置）</h3>${['popLate','density','civGap','lives'].map(k=>{const xs=M[k],lo=Math.min(...xs.map(x=>x.value)),hi=Math.max(...xs.map(x=>x.value)),X=v=>20+(v-lo)/((hi-lo)||1)*940;
  return `<div>${esc(metricCols.find(c=>c[0]===k)[1])}<svg viewBox="0 0 1000 40">${xs.map(x=>`<circle cx="${X(x.value)}" cy="20" r="${chosenIds.has(x.id)?6:3}" fill="${chosenIds.has(x.id)?'#e53e3e':'#888'}" opacity=".8"><title>${x.id}: ${x.value}</title></circle>`).join('')}<text x="20" y="38" font-size="11" fill="currentColor">${lo}</text><text x="960" y="38" font-size="11" text-anchor="end" fill="currentColor">${hi}</text></svg></div>`;}).join('')}
 <h2 id="worlds">2–3. 世界（R → M・S・P・T・F の順）</h2><table><tr><th>世界</th><th>基準</th><th>状態</th></tr>${ordered.map(w=>`<tr><td><a href="${w.id}.html">${w.id}</a></td><td>${sel.chosen.find(c=>c.id===w.id).criteria.map(critName).map(esc).join('<br>')}</td><td>${w.status==='failed'||w.status==='missing'?`<span class="ng">${w.status}</span>`:'ok'}</td></tr>`).join('')}</table>`;
 // old-rule comparison table
 const cmp=w=>{if(!w.adopted)return null;const A=w.adopted,P=w.production,rng=a=>a?`${Math.min(...a.slice(W0)).toLocaleString()}〜${Math.max(...a.slice(W0)).toLocaleString()}`:'比較不可・機能なし';
  const civ=c=>c.filter(h=>h.tag!=='地域'&&h.year>=W0).length/40,gap=c=>{const ys=new Set(c.filter(h=>h.tag!=='地域').map(h=>h.year));let r=0,g=0;for(let y=W0;y<=HORIZON;y++){if(ys.has(y))r=0;else{r++;g=Math.max(g,r);}}return g;};
  const sc=x=>{if(!x)return '比較不可・機能なし';let n=0;for(const a of x)for(let y=W0;y<=HORIZON;y++)if(a[y]!==a[y-1]&&a[y]!==null&&a[y-1]!==null)n++;return n;};
  const kinds=(c,re)=>c.filter(h=>re.test(h.kind??'')&&h.year>=W0).length;
  return {civ:[r3(civ(A.chronicle)),r3(civ(P.chronicle))],reg:[A.chronicle.filter(h=>h.tag==='地域'&&h.year>=W0).length/40,P.chronicle.filter(h=>h.tag==='地域'&&h.year>=W0).length/40],gap:[gap(A.chronicle),gap(P.chronicle)],
   pop:[rng(A.pop),rng(P.pop)],scale:[sc(A.scale),sc(P.scale)],housing:[kinds(A.chronicle,/^housing-/),P.has.housing?kinds(P.chronicle,/^housing-/):'比較不可・機能なし'],
   building:[kinds(A.chronicle,/^building-/),kinds(P.chronicle,/^building-/)],episodes:[A.episodes?A.episodes.length:'—',P.has.episodes?'あり':'比較不可・機能なし'],decisions:[A.decisions.length,P.decisions.filter(d=>d.year>=0).length]};};
 idx+=`<h2 id="old">4. 旧規則（現行の本番）との比較</h2><p>同じ seed・同じ地区・同じ暦年。二つの世界は1年目から乱数の経路が違うので、出来事を一対一に対応させていません。比べられるのは同じ年の姿と歴史の性格です。旧規則にない機能・定義の違う値は「比較不可・機能なし」と書きます（0 ではありません）。値はいずれも 1001〜5000年。</p>
 <table><tr><th>世界</th><th>初期の地形・気候・生物群系</th><th>文明の記録/100年 採用案｜旧</th><th>地域の記録/100年</th><th>文明の空白（年）</th><th>人口の範囲</th><th>規模の変化（回）</th><th>住宅の記録</th><th>建物の記録</th><th>エピソード</th><th>選択</th></tr>${ordered.map(w=>{const c=cmp(w);if(!c)return `<tr><td>${w.id}</td><td colspan="10" class="ng">失敗</td></tr>`;const r=rmap.get(w.id);
  const i=w.init,same=i.adopted.climate===i.production.climate&&i.adopted.terrain===i.production.terrain&&i.adopted.state===i.production.state&&i.adopted.biome===i.production.biome;
  return `<tr><td><a href="${w.id}.html">${w.id}</a></td><td>${yesno(same)}（${esc(i.adopted.biome)}）${r?` 0年の画像 ${r.year0Same.map(yesno).join('')}`:''}</td>${['civ','reg','gap','pop','scale','housing','building','episodes','decisions'].map(k=>`<td>${c[k].map(v=>typeof v==='number'?v.toLocaleString():esc(v)).join(' ｜ ')}</td>`).join('')}</tr>`;}).join('')}</table>`;
 const es=sel.e1Summary;
 idx+=`<h2 id="e1">5. E1（観測上の関連づけ）の読み取りと全体の判断</h2><div class="card">全70世界・観測の年 5000（§4.5）：系列 ${es.total.toLocaleString()}（1世界あたり 中央値 ${es.series.median}）。系列の不足の記録の数 中央値 ${es.length.median}・p90 ${es.length.p90}・最大 ${es.length.max}。系列の期間（最初〜最後の記録）中央値 ${es.span.median}年・p90 ${es.span.p90}年・最大 ${es.span.max}年。<br>
 引用する記録を持つ系列 ${es.withCiting.toLocaleString()}（${r3(es.withCiting/es.total*100)}%）。そのうち移住・選択・住宅の引用を持つ系列 ${es.withMigChoiceHousing.toLocaleString()}。<br>
 系列の不足の記録 ${es.shortages.toLocaleString()} のうち、正式なエピソードの遷移に引用されない記録 ${es.notInEpisodes.toLocaleString()}（${r3(es.notInEpisodes/es.shortages*100)}%）。未分類 ${es.unclassified}。<br>
 期間の長い系列（上位10）: ${es.longest.map(x=>`${x.id} ${x.span}年/${x.records}件`).join('、')}</div>
 <h3>全体の判断（Human が書く）</h3><p>採用案を観測の体験として受け入れるか（D4d の停止線）、E2 の要否、D5 へ申し送る事項。</p><textarea data-k="overall"></textarea><p><button id="export">記入した内容を JSON で保存</button> <span class="mut">記入はこのブラウザにだけ残ります。</span></p>`;
 const v8down=[],v8downFails=[];for(const f of (await readdir(OUT)).filter(f=>/^v8down-.+\.json$/.test(f)).sort()){const x=JSON.parse(await readFile(`${OUT}/${f}`,'utf8'));v8down.push(...x.results);v8downFails.push(...x.fails);}
 idx+=`<h2 id="v">検証の要約</h2><p>report.json に全件があります。</p><table><tr><th>検証</th><th>結果</th></tr>
 <tr><td>V1 選定の再現（70世界の状態のハッシュ・照合の値）</td><td>${sel.v1.filter(x=>Object.values(x).every(v=>v===true||typeof v==='string')).length}/${sel.v1.length}</td></tr>
 <tr><td>V2 E1 の過去の観測（各年、止めた世界と 5000年の世界）</td><td>${worlds.filter(w=>w.adopted).reduce((a,w)=>a+Object.values(w.adopted.v2).filter(Boolean).length,0)}/${worlds.filter(w=>w.adopted).reduce((a,w)=>a+Object.keys(w.adopted.v2).length,0)}</td></tr>
 <tr><td>V3 景観の過去の観測（画素。採用案・旧規則）</td><td>${render.results.reduce((a,r)=>a+r.v3.filter(x=>x.same).length,0)}/${render.results.reduce((a,r)=>a+r.v3.length,0)}</td></tr>
 <tr><td>V5 景観と台帳</td><td>${worlds.filter(w=>w.adopted).reduce((a,w)=>a+Object.values(w.adopted.v5).flat().filter(x=>x.buildings&&x.population).length,0)}/${worlds.filter(w=>w.adopted).reduce((a,w)=>a+Object.values(w.adopted.v5).flat().length,0)}</td></tr>
 <tr><td>V8 回復の途中の保存と復帰（自然の実行）</td><td>${worlds.filter(w=>w.v8?.status==='found').length} 世界で状態が見つかった・${worlds.filter(w=>w.v8&&w.v8.status!=='found').length} 世界で見つからない。一致 ${worlds.filter(w=>w.v8?.status==='found'&&w.v8.restoredSame&&w.v8.trailSame&&w.v8.finalSame).length}</td></tr>
 <tr><td>V8 規模の下降をまたぐ保存と復帰（§11）</td><td>${v8down.length?v8down.map(o=>`${o.id}: 下降 ${o.falls}回のうち ${o.cases.length}件を確認。${o.cases.map(c=>`${c.year}年 ${SITES[c.district]} ${c.from}→${c.to}（${c.saveYear}年に保存・復帰。${c.years}年を毎年比較）復帰 ${yesno(c.restoredSame)}・毎年の状態 ${yesno(c.trailSame)}・5000年 ${yesno(c.finalSame)}・下降が両方で起きた ${yesno(c.fellInBoth)}`).join('／')}`).join('<br>'):'未実行'}</td></tr>
 <tr><td>ブラウザと Node の最終の状態</td><td>${render.results.filter(r=>r.sameAsNode).length}/${render.results.length}</td></tr></table>`;
 await writeFile(`${OUT}/site/index.html`,page('D4d 比較ギャラリー',idx,NOTES_JS));
 // --- one page per world ---
 for(const w of ordered){if(!w.adopted){await writeFile(`${OUT}/site/${w.id}.html`,page(w.id,`<p><a href="index.html">← 目次</a></p><h1>${w.id}</h1><p class="ng">この世界の生成は失敗しました: ${esc(w.error??w.status)}</p>`));continue;}
  const A=w.adopted,P=w.production,r=rmap.get(w.id),crit=sel.chosen.find(c=>c.id===w.id).criteria;
  const bands=(w.row.excursions??[]).filter(x=>x.kind!=='none').map(x=>({from:x.year,to:x.year+300,c:EXC[x.kind],t:`${x.year} ${x.kind} fall ${x.fall}`}));
  const dcol=['#2b6cb0','#38a169','#d69e2e'];
  let h=`<p><a href="index.html">← 目次</a></p><h1>${w.id}</h1><div class="card">seed ${w.seed}・生物群系 ${esc(w.biome)}・群の中の番号 ${w.rank+1}・方針 <code>${esc(POLICY)}</code>・生成のコミット <code>${esc(commit())}</code><br>
  選ばれた基準: ${crit.map(k=>`<b>${esc(critName(k))}</b>（値 <code>${esc(JSON.stringify(sel.pick[k]?.value)?.slice(0,200))}</code>${sel.pick[k]?.note?' '+esc(sel.pick[k].note):''}）`).join('<br>')}</div>
  <h2>景観</h2><p>本番の描画（320×180）をそのまま。表示の倍率 <select id="zoom"><option value="1">1倍</option><option value="2" selected>2倍</option><option value="3">3倍</option></select>（整数倍・補間なし）。上段が採用案、下段が旧規則（同じ seed・同じ地区・同じ暦年）。</p>`;
  for(const y of w.years){if(!y.inWindow){h+=`<div class="yr"><h4>${y.year}年 — ${y.labels.map(esc).join('・')}</h4><p class="mut">観測の窓の外（描いていません）</p></div>`;continue;}
   const v5=A.v5[y.year];
   h+=`<div class="yr"><h4>${y.year}年 — ${y.labels.map(esc).join('・')}</h4><div class="mut">採用案: ${[0,1,2].map(i=>`${SITE_NAMES[i]} ${v5?.[i]?.people?.toLocaleString()??'—'}人・${v5?.[i]?.scale===null||v5?.[i]?.scale===undefined?'—':SCALE_NAMES[v5[i].scale]}`).join('／')}</div>
   <div class="shots">${[0,1,2].map(i=>`<figure class="shot"><img loading="lazy" src="png/${w.id}/a-${String(y.year).padStart(4,'0')}-${i}.png" alt="${w.id} 採用案 ${y.year}年 ${SITE_NAMES[i]}"><figcaption>採用案 ${SITE_NAMES[i]}</figcaption></figure>`).join('')}</div>
   <div class="shots">${[0,1,2].map(i=>`<figure class="shot"><img loading="lazy" src="png/${w.id}/p-${String(y.year).padStart(4,'0')}-${i}.png" alt="${w.id} 旧規則 ${y.year}年 ${SITE_NAMES[i]}"><figcaption>旧規則 ${SITE_NAMES[i]}</figcaption></figure>`).join('')}</div></div>`;}
  const notes=`<h2>観測の記録（Human が書く）</h2>${[['landscape','景観の地域性'],['development','発展'],['decline','衰退と回復'],['small','小さな文明の魅力'],['chronicle','年代記の整合'],['context','文脈'],['quiet','静けさ'],['old','旧規則との違い'],['other','その他']].map(([k,n])=>`<label>${n}<textarea data-k="${w.id}:${k}"></textarea></label>`).join('')}<p><button id="export">この世界の記入を JSON で保存</button> <span class="mut">記入はこのブラウザにだけ残ります。</span></p>`;
  h+=`<h2>推移</h2><p class="mut">色の帯は気候の振れ（始まりから300年。dry 黄・cold 青・hot 赤・wet 緑）。実測の値だけ。</p>
  <h3>人口（採用案：全体と3地区）</h3>${chart([{n:'全体',v:A.pop,c:'#555'},...[0,1,2].map(i=>({n:SITE_NAMES[i],v:A.dist.map(d=>d?.[i]??null),c:dcol[i]}))],{bands,label:'人口'})}
  <h3>人口（旧規則）</h3>${P.pop?chart([{n:'全体',v:P.pop,c:'#555'},...(P.dist?[0,1,2].map(i=>({n:SITE_NAMES[i],v:P.dist.map(d=>d?.[i]??null),c:dcol[i]})):[])],{bands,label:'旧規則の人口'}):'<p>比較不可・機能なし</p>'}
  <h3>指標（採用案：食糧・結束・知識・文化）</h3>${A.metrics?chart(['食糧','結束','知識','文化'].map((n,k)=>({n,v:A.metrics.map(m=>m?.[k]??null),c:['#d69e2e','#e53e3e','#2b6cb0','#805ad5'][k]})),{bands,label:'指標'}):'—'}
  <h3>指標（旧規則）</h3>${P.metrics?chart(['食糧','結束','知識','文化'].map((n,k)=>({n,v:P.metrics.map(m=>m?.[k]??null),c:['#d69e2e','#e53e3e','#2b6cb0','#805ad5'][k]})),{bands,label:'旧規則の指標'}):'<p>比較不可・機能なし</p>'}
  <p class="mut">交流（exchange）は確定した指標の台帳にないので描いていません（両規則とも）。</p>
  <h3>地区の規模（0 集落・1 村・2 町・3 都市）</h3>${chart([0,1,2].map(i=>({n:'採用案 '+SITE_NAMES[i],v:A.scale[i],c:dcol[i]})),{bands,h:120,step:1,label:'規模'})}${P.scale?chart([0,1,2].map(i=>({n:'旧規則 '+SITE_NAMES[i],v:P.scale[i],c:dcol[i],dash:true})),{bands,h:120,step:1,label:'旧規則の規模'}):'<p>旧規則：比較不可・機能なし</p>'}
  <h3>気候の振れ（監査の値）</h3><table><tr><th>始まり</th><th>kind</th><th>fall</th><th>底までの年</th><th>回復の確認</th></tr>${(w.row.excursions??[]).map(x=>`<tr><td>${x.year}</td><td>${x.kind}</td><td>${x.fall}</td><td>${x.troughLag}</td><td>${x.recoveredIn??'—'}</td></tr>`).join('')}</table>
  <h2>制度の一生（採用案）</h2><table><tr><th>制度</th><th>成立</th><th>喪失</th><th>強さの推移（年:強さ、先頭と末尾）</th></tr>${A.lives.map(l=>`<tr><td>${esc(l.kind)}</td><td>${l.formed}</td><td>${l.lost??'続く'}</td><td class="mut">${l.strength.slice(0,4).map(x=>x.join(':')).join(' ')}${l.strength.length>8?' … ':' '}${l.strength.length>4?l.strength.slice(Math.max(4,l.strength.length-4)).map(x=>x.join(':')).join(' '):''}</td></tr>`).join('')}</table>
  <h2>正式なエピソード（採用案。5000年の時点）</h2><details><summary>${A.episodes.length}件（${['food','trade','recovery','society'].map(k=>`${k} ${A.episodes.filter(e=>e.kind===k).length}`).join('・')}）</summary><table><tr><th>ID</th><th>系統</th><th>始まり</th><th>状態</th><th>終わり</th><th>遷移（年 種類 引用）</th></tr>${A.episodes.map(e=>`<tr><td>${esc(e.id)}</td><td>${e.kind}</td><td>${e.startedYear}</td><td>${e.status}</td><td>${e.endedYear??'—'}</td><td class="mut">${e.transitions.map(t=>`${t.year} ${t.kind} ${t.evidence.join(',')}`).join('<br>')}</td></tr>`).join('')}</table></details>
  <h2>選択（採用案）</h2><details><summary>${A.decisions.length}件</summary><table><tr><th>年</th><th>分岐</th><th>選ばれた行動</th><th>選んだ者</th></tr>${A.decisions.map(d=>`<tr><td>${d.year}</td><td>${esc(d.templateId)}</td><td>${esc(d.label)}（${esc(d.actionId)}）</td><td>${esc(d.chooser)}</td></tr>`).join('')}</table></details>`;
  if(w.t5){const t=w.t5;h+=`<h2>T5：洪水の経験と後の整備（記録と抽選の受領）</h2><p class="mut">受領は実行の時の観測で、保存されず、E1 の入力にもしていません。記録が示す以上の意図・因果は書きません。</p>
   <table><tr><th>項目</th><th>内容</th></tr><tr><td>経験の元の洪水の記録</td><td>${t.experiences.map(e=>`${e.rootYear}年 ${esc(e.rootTitle)}（${esc(e.root)}）— ${esc(e.rootBody)}`).join('<br>')}</td></tr>
   <tr><td>経験の成立（回復のエピソードの開始の遷移）</td><td>${t.experiences.map(e=>`${e.formed}年 ${esc(e.transition)}・抽選の年の強さ ${e.strength}${e.inForce?'':'（効力なし）'}`).join('<br>')}</td></tr>
   <tr><td>dike-in の抽選（${t.receipt.year}年）</td><td>重みあり: dike（係数 ${r3(t.receipt.weights.find(x=>x.kind==='dike').factor)}、dike の割合 ${r3(t.receipt.weights.find(x=>x.kind==='dike').shareWithout)} → ${r3(t.receipt.weights.find(x=>x.kind==='dike').shareWith)}）／重みなしの同じ抽選: ${esc(t.receipt.selectedWithout)}</td></tr>
   <tr><td>その年の記録</td><td>${t.dikeRecords.map(x=>`${x.year}年 ${esc(x.title)} — ${esc(x.body)}（原因: ${x.causes.map(esc).join('、')}）${x.relatedIds.length?' 参照 '+x.relatedIds.join(','):''}`).join('<br>')||'なし'}</td></tr>
   <tr><td>後の整備の記録</td><td>${t.later.filter(x=>x.year>t.receipt.year).map(x=>`${x.year}年 ${esc(x.title)}（${esc(x.id)}）${x.relatedIds.length?' 参照 '+x.relatedIds.join(','):''}`).join('<br>')||'なし'}</td></tr>
   <tr><td>治水の制度（waterworks）</td><td>${t.waterworks.map(x=>`${x.year}年 ${x.action} — ${esc(x.reason)}`).join('<br>')||'なし'}</td></tr></table>`;}
  if(A.dikeIn?.length)h+=`<p>この世界の dike-in: ${A.dikeIn.map(d=>`${d.year}年（重みなしでは ${esc(d.selectedWithout)}）`).join('、')}</p>`;
  h+=notes+`<h2>観測上の関連づけ（E1。正式なエピソードとは別）</h2><details><summary>5000年の時点の系列 ${A.e1.series.length}件</summary>${e1Html(A.e1,A.chronicle)}</details>
  <h2>年代記（採用案・全件）</h2><p class="mut">${A.chronicle.length}件。世紀ごとに折りたたみ。同じ題名が続く地域の記録だけをまとめ、まとめた記録も年・本文・ID・参照を保ちます。青い線は文明の記録。</p>${chronicleHtml(A.chronicle)}
  <h2>年代記（旧規則・全件）</h2><p class="mut">${P.chronicle.length}件。</p>${chronicleHtml(P.chronicle)}
  <h2>検証（この世界）</h2><table><tr><th>項目</th><th>結果</th></tr><tr><td>V2 E1（各年）</td><td>${Object.entries(A.v2).map(([y,v])=>`${y}${yesno(v)}`).join(' ')}</td></tr>
  <tr><td>V3 景観（止めた世界と5000年の世界の画素）</td><td>${r?`${r.v3.filter(x=>x.same).length}/${r.v3.length}`:'<span class="ng">描画なし</span>'}</td></tr>
  <tr><td>V5 景観と台帳</td><td>${Object.values(A.v5).flat().filter(x=>x.buildings&&x.population).length}/${Object.values(A.v5).flat().length}</td></tr>
  <tr><td>V8 回復の途中の保存と復帰</td><td><code>${esc(JSON.stringify(w.v8))}</code></td></tr><tr><td>ブラウザと Node の最終の状態</td><td>${yesno(r?.sameAsNode)}</td></tr></table>`;
  await writeFile(`${OUT}/site/${w.id}.html`,page(`${w.id} D4d`,h,NOTES_JS).replace('<body>',`<body data-page="${w.id}">`));}
 // report.json: everything measured, without times (resultsSha256 over the results: V6)
 const worldFails=[];for(let i=0;existsSync(`${OUT}/worlds/fails-${i}.json`);i++)worldFails.push(...JSON.parse(await readFile(`${OUT}/worlds/fails-${i}.json`,'utf8')));
 const results={policy:POLICY,selection:{group:sel.group,worlds:sel.worlds.map(({ms,...r})=>r),metrics:sel.metrics,pick:sel.pick,chosen:sel.chosen,v1:sel.v1,e1Summary:sel.e1Summary},
  worlds:worlds.map(w=>w.adopted?{id:w.id,criteria:w.criteria,years:w.years,stateSha:w.adopted.stateSha,productionSha:w.production.stateSha,init:w.init,v2:w.adopted.v2,v5:w.adopted.v5,v8:w.v8,
   e1Years:w.adopted.e1Years,e1:{series:w.adopted.e1.series.length,unclassified:w.adopted.e1.unclassified},dikeIn:w.adopted.dikeIn,t5:w.t5?{receipt:{...w.t5.receipt},experiences:w.t5.experiences,dikeRecords:w.t5.dikeRecords,later:w.t5.later,waterworks:w.t5.waterworks}:null,
   chronicle:{adopted:w.adopted.chronicle.length,production:w.production.chronicle.length},productionHas:w.production.has}:{id:w.id,status:w.status??'failed',error:w.error??null}),
  render:render.results.map(({ms,...r})=>r),v8down,fails:{select:sel.fails,worlds:worldFails,render:render.fails,v8down:v8downFails}};
 const json=JSON.stringify(results,(k,v)=>k==='weightMs'||k==='ms'?undefined:v);
 await writeFile(`${OUT}/site/report.json`,JSON.stringify({resultsSha256:sha(json),commit:commit(),selectionCommit:sel.commit,generated:new Date().toISOString(),results:JSON.parse(json)},null,1));
 await rm(`${OUT}/site/png`,{recursive:true,force:true});execSync(`cp -r "${OUT}/png" "${OUT}/site/png"`);await rm(`${OUT}/site/png/render.json`,{force:true});
 await rm(`${OUT}/d4d-gallery.zip`,{force:true});execSync(`cd "${OUT}" && mv site d4d-gallery && zip -qr d4d-gallery.zip d4d-gallery && mv d4d-gallery site`);
 console.log('resultsSha256',sha(json),'fails',results.fails.select.length+worldFails.length+render.fails.length+v8downFails.length);
}

const MAIN=import.meta.url===new URL('file://'+process.argv[1]).href;
if(MAIN&&PHASE==='select')await selectPhase();
if(MAIN&&PHASE==='worlds')await worldsShard();
if(MAIN&&PHASE==='render')await renderPhase();
if(MAIN&&PHASE==='v8down')await v8DownPhase();
if(MAIN&&PHASE==='html'){await mkdir(`${OUT}/site`,{recursive:true});await htmlPhase();}
