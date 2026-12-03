/**
 * Issue #40 D4c-1b (supplementary survey; no rule changes): the districts' burden on the base (p134-L1-up-C2), 70 worlds
 * to 5000. Read-only observers; nothing is applied to the world; the fixed-share B and the heaviest district are
 * analysis values only (Human review of D4c-1, Q4).
 *
 *   npm run build && node scripts/audit-issue40-d4c1b.mjs   →  artifacts/history40-d4c1b/report.json
 *   Env: HISTORY40_D4C1B_QUICK=1 (2 worlds to 1500), HISTORY40_D4C1B_SHARD=i/n and HISTORY40_D4C1B_MERGE=n.
 *
 * Every value of year y is that of the end of year y (the economy confirmed in year y, the districts' people at the end
 * of y): the same values burdenOf reads at the draw of year y + 1 (tests/hardship-d4c1.test.mjs checks that identity).
 *  - b_i = d_i × (0.5 + 0.5 u_i) as hardship-d4c1-review's BURDEN; B = Σ w_i b_i (w_i the people's share; empty: 0);
 *    the contribution of district i to B: w_i b_i / B; L: the people's share in districts in shortage ≥ 5 years.
 *  - by year (the years 1001..5000), by phase (as the D4c-1 audit: pre, decline, recovery, from this run's people),
 *    and by crisis (an excursion whose fall is 10% or more), never mixing the two.
 *  - per crisis: the peak and the years of B ≥ 0.2 / ≥ 0.5; the heaviest district's own b_i; B with the shares fixed at
 *    the year before the excursion (analysis); the heaviest district's share before, at its peak and at its lowest; the
 *    people moved out of it and the people it lost otherwise.
 *  - quiet: the years with no civilization record, and with no record at all; the longest runs; the runs ≥ 100 years.
 *  - Issue #164: a run that cannot finish is a failure of that run (status 'failed', recorded).
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {BURDEN} from '../dist/story/hardship-d4c1-review.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const quick=process.env.HISTORY40_D4C1B_QUICK==='1',HORIZON=quick?1500:5000,W0=1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const [shard,shards]=(process.env.HISTORY40_D4C1B_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C1B_MERGE??0),out='artifacts/history40-d4c1b';
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,sum=a=>a.reduce((x,y)=>x+y,0);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const burdenOfDistrict=(c,sy)=>c===null?0:clamp((BURDEN.threshold-c)/BURDEN.span,0,1)*(BURDEN.floor+(1-BURDEN.floor)*Math.min(1,sy/BURDEN.years));

async function measureWorld(c){
 const caps=new Map(),o={economy:x=>caps.set(x.year,x)};let w=await createReviewWorld(c.seed,POLICY);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,Math.min(HORIZON,(Math.floor(s.year/500)+1)*500)-s.year,'automatic',o);}
 const s=w.terrain.review.state,pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const people=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population));
 // the year's values (the end of year y)
 const Y=[];for(let y=1;y<=HORIZON;y++){const cap=caps.get(y);if(!cap){Y[y]=null;continue;}const p=people[y],total=sum(p);
  const b=cap.economy.districts.map((d,i)=>p[i]>0?burdenOfDistrict(d.coverage,d.shortageYears):0),w_=p.map(v=>total>0?v/total:0);
  const B=sum(b.map((v,i)=>v*w_[i])),L=sum(cap.economy.districts.map((d,i)=>p[i]>0&&d.shortageYears>=BURDEN.longShortage?w_[i]:0));
  Y[y]={b,w:w_,B,L,max:Math.max(...b),moves:cap.moves};}
 // phases and crises as the D4c-1 audit (excursions every 500 years from 200; a fall of 10% or more)
 const phase=new Array(HORIZON+1).fill('normal'),crises=[];
 for(let X=200;X+300<=HORIZON;X+=500){const before=pop[X],win=pop.slice(X,X+301),low=Math.min(...win),trough=X+win.indexOf(low),fall=low/before-1;if(fall>-.1)continue;
  for(let y=Math.max(1,X-100);y<X;y++)if(phase[y]==='normal')phase[y]='pre';for(let y=X;y<=trough;y++)phase[y]='decline';for(let y=trough+1;y<=Math.min(HORIZON,X+300);y++)phase[y]='recovery';
  crises.push({year:X,trough,fall});}
 const years={},add=(k,v)=>{const a=years[k]??={n:0,B:0,B02:0,B05:0,max02:0,max05:0,L:0,Lpos:0,L05:0,top:0,topN:0};a.n++;a.B+=v.B;if(v.B>=.2)a.B02++;if(v.B>=.5)a.B05++;if(v.max>=.2)a.max02++;if(v.max>=.5)a.max05++;
  a.L+=v.L;if(v.L>0)a.Lpos++;if(v.L>=.5)a.L05++;if(v.B>0){a.top+=Math.max(...v.b.map((x,i)=>x*v.w[i]))/v.B;a.topN++;}};
 for(let y=W0;y<=HORIZON;y++)if(Y[y]){add('all',Y[y]);add(phase[y],Y[y]);}
 const yearly=Object.fromEntries(Object.entries(years).map(([k,a])=>[k,{years:a.n,B:r3(a.B/a.n),B02:r3(a.B02/a.n),B05:r3(a.B05/a.n),max02:r3(a.max02/a.n),max05:r3(a.max05/a.n),
  L:r3(a.L/a.n),Lpos:r3(a.Lpos/a.n),L05:r3(a.L05/a.n),topShare:a.topN?r3(a.top/a.topN):null}]));
 // crises (the excursion's 300 years, X..X+300)
 const crisisRows=crises.filter(x=>x.year>W0).map(x=>{const ys=[];for(let y=x.year;y<=Math.min(HORIZON,x.year+300);y++)if(Y[y])ys.push(y);
  const pre=Y[x.year-1]?.w??people[x.year-1].map(v=>v/sum(people[x.year-1]));
  const heavy=[0,1,2].map(i=>Math.max(...ys.map(y=>Y[y].b[i]))),h=heavy.indexOf(Math.max(...heavy)),peakY=ys.find(y=>Y[y].b[h]===heavy[h]);
  const fixed=ys.map(y=>sum(Y[y].b.map((v,i)=>v*pre[i]))),Bs=ys.map(y=>Y[y].B),Ls=ys.map(y=>Y[y].L);
  const movedOut=sum(ys.flatMap(y=>Y[y].moves.filter(m=>m.from===h).map(m=>m.amount))),movedIn=sum(ys.flatMap(y=>Y[y].moves.filter(m=>m.to===h).map(m=>m.amount)));
  const lowY=ys.reduce((a,y)=>Y[y].w[h]<Y[a].w[h]?y:a,ys[0]),lostH=people[x.year-1][h]-people[lowY][h];
  return {year:x.year,fall:r3(x.fall),Bpeak:r3(Math.max(...Bs)),B02:Bs.filter(v=>v>=.2).length,B05:Bs.filter(v=>v>=.5).length,
   heavy:h,heavyPeak:r3(heavy[h]),heavy05:ys.filter(y=>Y[y].b[h]>=.5).length,heavyShare:[r3(pre[h]),r3(Y[peakY].w[h]),r3(Y[lowY].w[h])],
   fixedPeak:r3(Math.max(...fixed)),fixed02:fixed.filter(v=>v>=.2).length,fixed05:fixed.filter(v=>v>=.5).length,
   Lpeak:r3(Math.max(...Ls)),Lyears:Ls.filter(v=>v>0).length,heavyPeople:[people[x.year-1][h],people[lowY][h]],heavyLost:lostH,movedOut,movedIn};});
 // quiet: years with no civilization record / no record at all, from W0
 const civ=new Set(s.history.filter(h=>h.tag!=='地域').map(h=>h.year)),any=new Set(s.history.map(h=>h.year));
 const runs=set=>{const r=[];let start=null;for(let y=W0;y<=HORIZON+1;y++){const q=y<=HORIZON&&!set.has(y);if(q&&start===null)start=y;if(!q&&start!==null){r.push(y-start);start=null;}}return r;};
 const rc=runs(civ),ra=runs(any),n=HORIZON-W0+1;
 const quiet={civQuiet:r3(rc.reduce((a,b)=>a+b,0)/n),anyQuiet:r3(ra.reduce((a,b)=>a+b,0)/n),civLongest:Math.max(0,...rc),anyLongest:Math.max(0,...ra),
  civRuns100:rc.filter(v=>v>=100).length,anyRuns100:ra.filter(v=>v>=100).length,civRuns50:rc.filter(v=>v>=50).length,anyRuns50:ra.filter(v=>v>=50).length};
 return {yearly,crises:crisisRows,quiet};
}

const sha=s=>createHash('sha256').update(s).digest('hex');
let worlds=[];
if(merge){for(let i=0;i<merge;i++)worlds.push(...JSON.parse(await readFile(`${out}/shard-${i}.json`,'utf8')));worlds.sort((a,b)=>cases.findIndex(c=>c.id===a.id)-cases.findIndex(c=>c.id===b.id));}
else{for(const [k,c] of cases.entries()){if(k%shards!==shard)continue;const t=performance.now();
  try{worlds.push({id:c.id,biome:c.biome,seed:c.seed,status:'ok',...await measureWorld(c)});}catch(e){worlds.push({id:c.id,biome:c.biome,seed:c.seed,status:'failed',error:String(e?.message??e)});}
  console.log(c.id,worlds.at(-1).status,Math.round(performance.now()-t)+'ms');}
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/shard-${shard}.json`,JSON.stringify(worlds));process.exit(0);}}
const ok=worlds.filter(w=>w.status==='ok'),cr=ok.flatMap(w=>w.crises.map(x=>({id:w.id,...x})));
const yearKey=k=>Object.fromEntries(['B','B02','B05','max02','max05','L','Lpos','L05','topShare'].map(q=>[q,distribution(ok.map(w=>w.yearly[k]?.[q]).filter(v=>v!==null&&v!==undefined))]));
const share=f=>r3(cr.filter(f).length/cr.length);
const summary={worlds:worlds.length,failed:worlds.filter(w=>w.status==='failed').map(w=>({id:w.id,error:w.error})),
 yearly:Object.fromEntries(['all','normal','pre','decline','recovery'].map(k=>[k,yearKey(k)])),
 crises:{n:cr.length,
  reachedB02:share(x=>x.B02>0),reachedB05:share(x=>x.B05>0),reachedHeavy05:share(x=>x.heavy05>0),reachedFixed05:share(x=>x.fixed05>0),reachedFixed02:share(x=>x.fixed02>0),reachedL:share(x=>x.Lyears>0),
  Bpeak:distribution(cr.map(x=>x.Bpeak)),fixedPeak:distribution(cr.map(x=>x.fixedPeak)),heavyPeak:distribution(cr.map(x=>x.heavyPeak)),Lpeak:distribution(cr.map(x=>x.Lpeak)),
  B02years:distribution(cr.map(x=>x.B02)),B05years:distribution(cr.map(x=>x.B05)),fixed05years:distribution(cr.map(x=>x.fixed05)),heavy05years:distribution(cr.map(x=>x.heavy05)),Lyears:distribution(cr.map(x=>x.Lyears)),
  heavyShareBefore:distribution(cr.map(x=>x.heavyShare[0])),heavyShareAtPeak:distribution(cr.map(x=>x.heavyShare[1])),heavyShareLowest:distribution(cr.map(x=>x.heavyShare[2])),
  heavyLostShare:distribution(cr.filter(x=>x.heavyPeople[0]>0).map(x=>r3(x.heavyLost/x.heavyPeople[0]))),
  movedOutShareOfLost:distribution(cr.filter(x=>x.heavyLost>0).map(x=>r3(x.movedOut/x.heavyLost))),
  heavyDistrict:[0,1,2].map(i=>cr.filter(x=>x.heavy===i).length)},
 quiet:Object.fromEntries(['civQuiet','anyQuiet','civLongest','anyLongest','civRuns100','anyRuns100','civRuns50','anyRuns50'].map(q=>[q,distribution(ok.map(w=>w.quiet[q]))])),
 quietWorlds:{civRuns100:ok.filter(w=>w.quiet.civRuns100>0).length,anyRuns100:ok.filter(w=>w.quiet.anyRuns100>0).length,anyRuns50:ok.filter(w=>w.quiet.anyRuns50>0).length}};
const results={issue:40,stage:'D4c-1b',policy:POLICY,horizon:HORIZON,quick,summary,worlds},json=JSON.stringify(results);
await mkdir(out,{recursive:true});await writeFile(`${out}/report.json`,JSON.stringify({status:summary.failed.length?'FAILED':'PASSED',resultsSha256:sha(json),results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c1b',status:summary.failed.length?'FAILED':'PASSED',worlds:worlds.length,failed:summary.failed.length,resultsSha256:sha(json),out}));
