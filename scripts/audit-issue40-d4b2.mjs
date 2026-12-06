/**
 * Issue #40 D4b-2: the comparison of the land of the districts (D4b-2 design §4, §5; Human review CONDITIONAL GO §9).
 *
 *   npm run build && node scripts/audit-issue40-d4b2.mjs   →  artifacts/history40-d4b2/report.json
 *   Env: HISTORY40_D4B2_QUICK=1 (2 worlds to year 1500). HISTORY40_D4B2_SHARD=i/n and HISTORY40_D4B2_MERGE=n.
 *
 * The 70 worlds to year 5000 with every branch left to the people, on the full path. Runs: p134 (P1 + P3 + P4 with the
 * table), p134-L1 (land from the terrain), p134-L1-up (and a loss rounded up), and the sensitivity settings (never
 * candidates) S-world20, S-world40, S-district30, S-era. Per run, all of D4b's checks (the four systems re-checked, the
 * observation, the episodes of 2500 read again in 5000, the districts summed every year, every district's growth derived
 * again) and: every year's harvest derived again from the world's land (min(people, land) × yield × factor); the P4 moves
 * and their records; the existing decline conditions; the population over time; the rounding (the change against
 * people × g); the supports' inputs. Saves of p134-L1 and p134-L1-up in the first world of each biome; determinism of
 * p134-L1 and p134-L1-up in the first world of each shard. The controlled cases are tests (never counted here).
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import os from 'node:os';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {lastObservedYear} from '../dist/story/engine.js';
import {links} from '../dist/story/regional-economy.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {checkEpisodeHistory,episodesAt} from '../dist/story/episode-d2c-review.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {phasesAt,linksAt} from '../dist/story/episode-phases-d3e-review.js';
import {EXPERIENCE_MAP_D3E_A,CHOICE_MAP_D3E_B} from '../dist/story/experience-weights-d3e-review.js';
import {housingAt} from '../dist/story/housing-history.js';
import {RECOVERY_SETTINGS_D4C2} from '../dist/story/recovery-d4c2-review.js';
import {historicalSourceOf,historicalSubjectAt,housingTargetOfRoofPart} from '../dist/story/historical-records.js';
import {POPULATION_SETTINGS_D4B,districtGrowth} from '../dist/story/population-d4b-review.js';
import {reviewProductivity as rp,LAND_TABLE,CLIMATE_S1} from '../dist/story/land-productivity-d4b2-review.js';
import {climateDeviation} from '../dist/story/climate-deviation-s2-review.js';
const reviewProductivity=(s,r)=>rp(s,r,climateDeviation);
import {calmClimateTarget} from '../dist/environment/progression-v1.js';
import {regionalHarvestFactors} from '../dist/story/regional-economy.js';
import {MEASURE_ID,allocateSeeds,distribution,economyMeasures,chronicleMeasures,recordClass} from './lib/history40-measures.mjs';
import {recheckFoodEpisodes} from './lib/history40-food.mjs';
import {recheckTradeEpisodes} from './lib/history40-trade.mjs';
import {recheckRecoveryEpisodes} from './lib/history40-recovery.mjs';
import {recheckSocietyEpisodes} from './lib/history40-society.mjs';
import {checkObservation} from './lib/history40-observation.mjs';

// HISTORY40_D4B2_SET=c144: Issue #144 stage 1's comparison (the four settings of its Human review §9), out artifacts/issue144-s1
const SET=process.env.HISTORY40_D4B2_SET??'d4b2';
// Issue #40 D4c-2: d4c2 the nine settings; d4c2c the combination Rp + S1 and HL1 (with and without A + B; §12 stages 1-2);
// d4c2f the final verification (§12 stage 3; HISTORY40_D4C2_FINAL names the candidate, HISTORY40_D4B2_GROUP the seed group)
// Issue #40 D4c-5 stage 2 (docs/issue40-d4c5-design.md §11): d4c5 the six settings {base, I2-slow-i3, C-Ix-i3} × {E0, EA}
// on p134-L1-up-C2 + Rp + S1 + HL1 + I3 + R0, measured as the D4c-2 final (recovery, troughs, the mid-recovery save)
// d4c5: D4c-5 stage 2; d4c5s3: stage 3 (Human review ②: H1 on base + EA and C-Ix + EA)
const S3=SET==='d4c5s3',D4C5=SET==='d4c5'||S3,D4C2=SET.startsWith('d4c2')||D4C5,FINAL_D4C2=process.env.HISTORY40_D4C2_FINAL??'rp-s1-hl1';
// HISTORY40_D4B2_SET=final: D4b's final verification (Human review of #144 stage 1, Q3): the two bases with and without
// the D3e experience weights A + B; HISTORY40_D4B2_GROUP=acceptance runs it on the independent seed group (the first ten
// acceptance seeds of each biome, never used to set a value), tuning (default) on the 70 worlds of the comparisons
const GROUP=process.env.HISTORY40_D4B2_GROUP??'tuning';if(!['tuning','acceptance'].includes(GROUP))throw Error('unknown seed group');
const out=S3?`artifacts/history40-d4c5-s3r-${GROUP}`:D4C5?`artifacts/history40-d4c5-s2r-${GROUP}`:SET==='d4c2'?'artifacts/history40-d4c2':SET==='d4c2c'?'artifacts/history40-d4c2c':SET==='d4c2f'?`artifacts/history40-d4c2f-${GROUP}`:SET==='d4c1'?'artifacts/history40-d4c1':SET==='d4c0'?'artifacts/history40-d4c0':SET==='final2'?`artifacts/issue144-s2-final-${GROUP}`:SET==='c2'?'artifacts/issue144-s2':SET==='c144'?'artifacts/issue144-s1':SET==='final'?`artifacts/history40-d4b-final-${GROUP}`:'artifacts/history40-d4b2',quick=process.env.HISTORY40_D4B2_QUICK==='1';
const [shard,shards]=(process.env.HISTORY40_D4B2_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4B2_MERGE??0);
const HORIZON=quick?1500:5000,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS,OBSERVE=quick?500:2500,SAVE_AFTER=quick?500:2500,SAVE_CONTINUE=quick?700:3000;
const D3E='hardship-linked+decisions-d2b+episodes-all-d3e',SETTINGS=S3?['base+EA','base+EA+H1','cx+EA','cx+EA+H1']:D4C5?['base','base+EA','i2','i2+EA','cx','cx+EA']:SET==='d4c2'?['base','r1','rp','rc','r1b1','r1b2','s1','s2','s3']:SET==='d4c2c'?['base','rp','s1','rp-s1','rp-s1-hl1','rp-s1+AB','rp-s1-hl1+AB']:SET==='d4c2f'?['base','base+AB',FINAL_D4C2,FINAL_D4C2+'+AB']:SET==='d4c1'?['base','c1n','c2b-only','h1','h1-max','h2','h1c','h1c-x','w1','h1w']:SET==='d4c0'?['p134-L1-up-C2','p134-L1-up-C2+AB']:SET==='final2'?['p134-L1-up-C1','p134-L1-up-C2','p134-L1-up-C1+AB','p134-L1-up-C2+AB']:SET==='c2'?['p134-L1-up-C1','p134-L1-up-C2','p134-L1-up-C2-half','p134-L1-up-C2-yield','p134-L1-up-C2-mean']:SET==='final'?['p134-L1-up','p134-L1-up-C1','p134-L1-up+AB','p134-L1-up-C1+AB']:SET==='c144'?['p134-L1-up','p134-L1-up-C1','p134-L1-up-C1q','p134-L1-up-C1-sea']:['p134','p134-L1','p134-L1-up','p134-S-world20','p134-S-world40','p134-S-district30','p134-S-era'];
const C2BASE=`${D3E}+population-d4b-p134-L1-up-C2`;
const D4C5_INST={base:'i3',i2:'i2-slow-i3',cx:'c-ix-i3'};
const RUNS=Object.fromEntries(SETTINGS.map(k=>[k,D4C5?`${D3E}${/\+EA(\+H1)?$/.test(k)?'+weights-d3e-a':''}+population-d4b-p134-L1-up-C2${k.endsWith('+H1')?'+hardship-d4c1-h1':''}+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${D4C5_INST[k.replace(/\+EA(\+H1)?$/,'')]}+memory-d4c4-r0`:D4C2?(r=>(k.endsWith('+AB')?`${D3E}+weights-d3e-ab+population-d4b-p134-L1-up-C2`:C2BASE)+(r==='base'?'':`+recovery-d4c2-${r}`))(k.replace(/\+AB$/,'')):SET==='d4c1'?(k==='base'?C2BASE:`${C2BASE}+hardship-d4c1-${k}`):k.endsWith('+AB')?`${D3E}+weights-d3e-ab+population-d4b-${k.slice(0,-3)}`:`${D3E}+population-d4b-${k}`])),SAVED=S3?['base+EA+H1','cx+EA+H1']:D4C5?['i2','cx+EA']:SET==='d4c2'?['r1','r1b2','s1','s3']:SET==='d4c2c'?['rp-s1','rp-s1-hl1+AB']:SET==='d4c2f'?[FINAL_D4C2,FINAL_D4C2+'+AB']:SET==='d4c1'?['h1','h1c','h1w']:SET==='d4c0'?['p134-L1-up-C2','p134-L1-up-C2+AB']:SET==='final2'?['p134-L1-up-C2','p134-L1-up-C2+AB']:SET==='c2'?['p134-L1-up-C2','p134-L1-up-C2-half']:SET==='final'?['p134-L1-up-C1','p134-L1-up-C1+AB']:SET==='c144'?['p134-L1-up-C1','p134-L1-up-C1q']:['p134-L1','p134-L1-up'],REF=SETTINGS[0];
const CV_YEARS=[1000,2000,3000,4000,5000].filter(y=>y<=HORIZON);
const SMALL=20000,SMALL_SPAN=500,FLOOR=60,LOCAL=2000;
const failures=[],check=(ok,m)=>{if(!ok){failures.push(m);if(failures.length<=50)console.error('FAIL',m);}return ok;};
const sha=s=>createHash('sha256').update(s).digest('hex'),ms=t=>Math.round(performance.now()-t);
const started=performance.now(),startedAt=new Date().toISOString();
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b][GROUP].slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed,rank})));
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const median=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2:null;};
const corr=(a,b)=>{const ma=mean(a),mb=mean(b);let sab=0,sa=0,sb=0;for(let i=0;i<a.length;i++){sab+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2;}return sa&&sb?sab/Math.sqrt(sa*sb):null;};

async function run(c,policy){
 const ab=policy.includes('+weights-d3e-ab+'),drawReceipts=[],choiceReceipts=[],drawLog=[];
 const captures=[],receipts=[],draws=[],o={economy:x=>captures.push(x),indicators:r=>receipts.push(r),draw:r=>{draws.push(r.probability);if(ab)drawReceipts.push(r);if(SET==='d4c0'||SET==='d4c1'||D4C2)drawLog.push([r.year,r.probability,r.drawn?1:0,r.selected,r.inputs.food,r.inputs.cohesion,r.inputs.drought,r.inputs.epidemic,r.burden??null,r.w1?[r.w1.shareBefore,r.w1.shareAfter,r.w1.selectedWithout]:null]);},...(ab?{choice:r=>choiceReceipts.push(r)}:{})};let w=await createReviewWorld(c.seed,policy);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',{economy:o.economy}):await advanceReviewWorld(w,Math.min(HORIZON,(Math.floor(s.year/500)+1)*500)-s.year,'automatic',o);
  const y=w.terrain.review.state;if(!y.pending&&y.year%1000===0)checkEpisodeHistory(y);if(!y.pending&&y.year===OBSERVE){run.observed=JSON.stringify(episodesAt(y,OBSERVE));run.observedLand=JSON.stringify([housingAt(y.housing,OBSERVE),[0,1,2].map(i=>siteAt(y.observation.sites,i,OBSERVE))]);}}
 return {world:w,s:w.terrain.review.state,captures,receipts,draws,drawReceipts,choiceReceipts,drawLog,observed:run.observed,observedLand:run.observedLand};
}
function checkRun(c,name,r){
 const s=r.s;
 check(lastObservedYear(s)===HORIZON&&!s.pending&&s.episodes.committedThrough===HORIZON,`${c.id} ${name}: not committed to ${HORIZON}`);
 check(r.observed&&JSON.stringify(episodesAt(s,OBSERVE))===r.observed,`${c.id} ${name}: the episodes of ${OBSERVE} changed later`);
 if(D4C2)check(r.observedLand&&JSON.stringify([housingAt(s.housing,OBSERVE),[0,1,2].map(i=>siteAt(s.observation.sites,i,OBSERVE))])===r.observedLand,`${c.id} ${name}: the housing or the settlements of ${OBSERVE} changed later`);
 const rechecks={food:recheckFoodEpisodes(s,r.captures),trade:recheckTradeEpisodes(s,r.captures,links),recovery:recheckRecoveryEpisodes(s),society:recheckSocietyEpisodes(s,r.captures)};
 for(const [k,ps] of Object.entries(rechecks))for(const p of ps)check(false,`${c.id} ${name} ${k} ${p}`);
 for(const p of checkObservation(s,HORIZON,phasesAt(s,HORIZON),linksAt(s,HORIZON),r.captures))check(false,`${c.id} ${name} observation ${p}`);
}

/** Small populations that last (D4a Human review Q4; D4b Q7): periods of `pop` under `below` from year 1000 (never 0). */
function stablePeriods(pop,below,floorTouch){
 const N=pop.length-1,ok=y=>y>=1000&&pop[y]<below&&pop[y]>0&&!floorTouch(y),bad=[0];for(let y=0;y<=N;y++)bad.push(bad[y]+(ok(y)?0:1));
 const periods=[];
 for(let st=1000;st+SMALL_SPAN-1<=N;st++){
  if(bad[st+SMALL_SPAN]-bad[st]>0)continue;
  const meds=[0,1,2,3,4].map(k=>median(pop.slice(st+100*k,st+100*k+100)));if(Math.max(...meds)/Math.min(...meds)>1.5)continue;
  const end=st+SMALL_SPAN-1,last=periods.at(-1);if(last&&st<=last.end+1)last.end=end;else periods.push({start:st,end});
 }
 return periods.map(p=>{const med=median(pop.slice(p.start,p.end+1)),past=pop.slice(0,p.start);let run=0,declined=false;for(const v of past){run=v>=2*med?run+1:0;if(run>=100){declined=true;break;}}
  return {start:p.start,end:p.end,years:p.end-p.start+1,continuing:p.end===N,median:Math.round(med),kind:past.every(v=>v<below)?'small-from-start':declined?'after-decline':'other'};});
}

/** D4b-2: decline conditions, the population over time, the rounding, the supports' inputs, the empty periods. */
function extraMeasures(c,name,r,{pop,dist,years,setting}){
 const {s,captures:caps}=r,late=a=>a.slice(-2000),coh=y=>s.observation.metrics.values[y]?.[1];
 const runs=flags=>{let best=0,cur=0,n=0;for(const f of flags){cur=f?cur+1:0;if(f)n++;best=Math.max(best,cur);}return {years:n,longest:best};};
 const decline=[0,1,2].map(i=>{const cov=caps.map(x=>x.economy.districts[i].coverage??1),sy=caps.map(x=>x.economy.districts[i].shortageYears),Y=caps.map(x=>x.year);
  const rec=[];for(let k=0;k<cov.length;k++)if(cov[k]<.90){let j=k;while(j<cov.length&&cov[j]<.95)j++;rec.push(j-k);k=j;}
  return {mean:r3(mean(cov)),sd:r3(Math.sqrt(mean(cov.map(v=>(v-mean(cov))**2)))),below90:r3(cov.filter(v=>v<.9).length/cov.length),shortageLongest:Math.max(0,...sy),
   abandonOrUnderused:runs(cov.map((v,k)=>v<.85&&sy[k]>=5)).years,vacated:runs(cov.map((v,k)=>v<.76&&sy[k]>=9)).years,contraction75:runs(cov.map(v=>v<.75)).longest,
   strainLongest:runs(cov.map((v,k)=>v<.85&&(coh(Y[k])??100)<52&&dist[Y[k]][i]>0)).longest,recoveryYears:r3(mean(rec))};});
 // the population over time (development, decline, recovery of each world)
 let maxFall=0,maxFallAt=null;for(let y=1100;y<=HORIZON;y++){const peak=Math.max(...pop.slice(y-100,y)),f=1-pop[y]/peak;if(f>maxFall){maxFall=f;maxFallAt=y;}}
 let recoverIn=null;if(maxFallAt!==null){const peak=Math.max(...pop.slice(maxFallAt-100,maxFallAt)),j=pop.slice(maxFallAt).findIndex(v=>v>=.95*peak);recoverIn=j<0?null:j;}
 const after=pop.slice(1000),m=mean(after),food=s.observation.metrics.values.slice(1001,HORIZON+1).map(v=>v[0]),fs=[...food].sort((a,b)=>a-b);
 const centuries=Array.from({length:Math.floor((HORIZON-1000)/100)},(_,k)=>mean(pop.slice(1000+100*k,1100+100*k)));
 const lateMean=mean(late(pop)),conv=pop.findIndex(v=>Math.abs(v-lateMean)/lateMean<.05);
 const series={withinCv:r3(Math.sqrt(mean(after.map(v=>(v-m)**2)))/m),convergence:conv,maxFall100:r3(maxFall),maxFallAt,recoverIn,
  centuryRange:r3(Math.max(...centuries)/Math.min(...centuries)),foodSd:r3(Math.sqrt(mean(food.map(v=>(v-mean(food))**2)))),foodP10:r3(fs[Math.floor(.1*fs.length)]),foodP90:r3(fs[Math.floor(.9*fs.length)]),
  districtCv:[0,1,2].map(i=>{const a=dist.slice(1000).map(p=>p[i]),mm=mean(a);return mm?r3(Math.sqrt(mean(a.map(v=>(v-mm)**2)))/mm):null;})};
 // the rounding: the change against people × g (before the floor; the moves come after the growth)
 const sizes=[[1,100],[100,1000],[1000,10000],[10000,Infinity]],rounding=sizes.map(()=>({lossYears:0,lossExact:0,lossActual:0,gainYears:0,gainExact:0,gainActual:0,lossStall:0,gainStall:0}));
 let emptiedByRounding=0;
 for(const y of years){const d=y.districts;if(!d)continue;d.growth.forEach((g,i)=>{const b=d.before[i];if(!(b>0)||g===0)return;const k=sizes.findIndex(([lo,hi])=>b>=lo&&b<hi),o=rounding[k],a=d.after[i]-b,e=b*g;
  if(g<0){o.lossYears++;o.lossExact+=e;o.lossActual+=a;if(a===0)o.lossStall++;}else{o.gainYears++;o.gainExact+=e;o.gainActual+=a;if(a===0)o.gainStall++;}
  if(d.after[i]<20&&b>=20&&Math.round(b*(1+g))>=20)emptiedByRounding++;});}
 // the inputs of the D4a supports (why knowledge and exchange stand where they do)
 const inputs=late(years).map(y=>y.inputs).filter(Boolean);
 const supports={tradeShare:r3(mean(inputs.map(i=>i.tradeShare))),archive:r3(mean(inputs.map(i=>i.archive))),practicesActive:r3(mean(inputs.map(i=>i.practicesActive))),
  exchange:r3(mean(late(years).map(y=>y.supports.exchange))),knowledge:r3(mean(late(years).map(y=>y.supports.knowledge)))};
 // natural empty periods of each district
 const empty=[0,1,2].map(i=>{const ps=[];let st=null;for(let y=1;y<=HORIZON;y++){if(dist[y][i]===0){if(st===null)st=y;}else if(st!==null){ps.push([st,y-1]);st=null;}}if(st!==null)ps.push([st,HORIZON]);return ps;});
 // episodes started by kind, institutions (memory legacies) active at the end and formed over time, events that read the sea
 const episodes={};for(const tr of s.episodes?.transitions??[])if(tr.kind==='started')episodes[tr.episodeKind]=(episodes[tr.episodeKind]??0)+1;
 const legacies={active:Object.values(s.memory?.legacies??{}).filter(l=>l.strength>0).length,formed:s.history.filter(h=>/^legacy-formed-/.test(h.kind??'')).length};
 const events=Object.fromEntries(['fish','fishing_ban','navigation','first_port','famine','disease','migration'].map(k=>[k,s.history.filter(h=>h.kind===k).length]));
 const small=[0,1,2].map(i=>({min:Math.min(...dist.slice(1).map(p=>p[i])),under2000:dist.slice(1).filter(p=>p[i]>0&&p[i]<2000).length,under500:dist.slice(1).filter(p=>p[i]>0&&p[i]<500).length,lateCoverage:r3(mean(late(caps).map(x=>x.economy.districts[i].coverage??1)))}));
 // D4b final verification: the scale each district held, year by year from 1001; the people of each district from 1001;
 // the crossings of 20,000 people; at each small-stable period, the practices, coverage and inhabited districts
 const scaleYears=[0,1,2].map(i=>{const n=[0,0,0,0];for(let y=1001;y<=HORIZON;y++){const v=siteAt(s.observation.sites,i,y);if(v?.inhabited)n[v.scale]++;}return n;});
 const lateMin=[0,1,2].map(i=>Math.min(...dist.slice(1001).map(p=>p[i])));
 let crossings=0;for(let y=1001;y<=HORIZON;y++)if((pop[y]<20000)!==(pop[y-1]<20000))crossings++;
 const minPop=Math.min(...pop.slice(1001)),under20k=pop.slice(1001).filter(v=>v<20000).length;
 return {scaleYears,lateMin,crossings20k:crossings,minPopLate:minPop,under20kYears:under20k,episodes,legacies,events,small,decline,series,rounding:{bySize:rounding.map((o,k)=>({size:sizes[k][0],lossYears:o.lossYears,lossRatio:o.lossExact?r3(o.lossActual/o.lossExact):null,lossStall:o.lossStall,
  gainYears:o.gainYears,gainRatio:o.gainExact?r3(o.gainActual/o.gainExact):null,gainStall:o.gainStall})),emptiedByRounding},supports,emptyPeriods:empty};
}
/**
 * D4c-0 common measures (docs/issue40-d4c0-design.md §6, Human review §9). Fixed definitions:
 *  - the window of rates is the years 1001..5000 (the first 1000 years are the settling of P1), unless stated;
 *  - crisis phases: for every excursion (start Y = 500k + 200) whose people fell 10% or more within 300 years: "pre"
 *    Y−100..Y−1, "decline" Y..trough, "recovery" trough+1..Y+300; every other year is "normal";
 *  - the hardship's inputs are read at the yearly draw (after the year's food and cohesion drift, before the event);
 *    probability, a draw (rng under the probability), and an event (a candidate selected) are counted apart.
 */
function d4cMeasures(c,name,r,{pop,dist,climate}){
 const {s,captures:caps}=r,W0=1001,inW=y=>y>=W0&&y<=HORIZON;
 // crisis phases
 const phase=new Array(HORIZON+1).fill('normal');
 for(const x of climate?.excursions??[]){if(x.fall>-.1)continue;const Y=x.year,T=Y+x.troughLag;for(let y=Math.max(1,Y-100);y<Y;y++)if(phase[y]==='normal')phase[y]='pre';
  for(let y=Y;y<=T;y++)phase[y]='decline';for(let y=T+1;y<=Math.min(HORIZON,Y+300);y++)phase[y]='recovery';}
 // 1. hardship: its parts, the probability, draws and events, by phase
 const hard={};for(const [y,p,drawn,sel,food,coh,drought,epi] of r.drawLog){if(!inW(y))continue;const ph=phase[y],h=hard[ph]??={years:0,food55:0,food40:0,coh55:0,coh40:0,drought:0,epidemic:0,pSum:0,draws:0,events:0};
  h.years++;if(food<55)h.food55++;if(food<40)h.food40++;if(coh<55)h.coh55++;if(coh<40)h.coh40++;if(drought>0)h.drought++;if(epi>0)h.epidemic++;h.pSum+=p;if(drawn)h.draws++;if(sel)h.events++;}
 const hardship=Object.fromEntries(Object.entries(hard).map(([k,h])=>[k,{years:h.years,...Object.fromEntries(['food55','food40','coh55','coh40','drought','epidemic'].map(q=>[q,r3(h[q]/h.years)])),probability:r3(h.pSum/h.years),drawRate:r3(h.draws/h.years),eventRate:r3(h.events/h.years)}]));
 // 2. cohesion: the yearly drift split (base, the people term above 50,000, food under 30), events, choices; years at 100
 const coh={base:0,population:0,famine:0,clampLoss:0,events:0,decisions:0,clampedYears:0,at100:0};
 for(const rec of r.receipts){if(!inW(rec.year))continue;for(const x of rec.changes){if(x.dimension!=='cohesion')continue;const real=x.after-x.before;
  if(x.source==='annual'){const people=rec.districts?rec.districts.after.reduce((a,b)=>a+b,0):rec.annual?.populationBefore??0,popTerm=people>50000?-.035:0,food30=x.amount<-.1;
   // nominal terms (what the rule asks) and what the bounds 0..100 took away
   if(food30){coh.famine+=x.amount-popTerm;coh.population+=popTerm;}else{coh.base+=.035;coh.population+=popTerm;}coh.clampLoss+=real-x.amount;if(Math.abs(real-x.amount)>1e-9)coh.clampedYears++;}
  else if(x.source.startsWith('event:'))coh.events+=real;else coh.decisions+=real;}}
 for(let y=W0;y<=HORIZON;y++)if(s.observation.metrics.values[y][1]>=99.999)coh.at100++;
 // 3. housing: transitions and the years each block stayed in a state
 const hEvents=[...(s.housing?.events??[])].sort((a,b)=>a.year-b.year||a.seq-b.seq),blocks=new Map(),dwell={},trans={};
 const key=a=>a.condition==='sound'?a.use:a.condition;
 for(const e of hEvents){trans[e.kind]=(trans[e.kind]??0)+1;const prev=blocks.get(e.blockId);if(prev){const d=dwell[prev.state]??=[];d.push(e.year-prev.year);}blocks.set(e.blockId,{state:key(e.after),year:e.year});}
 const atEnd={};for(const b of blocks.values()){atEnd[b.state]=(atEnd[b.state]??0)+1;(dwell[b.state+'@end']??=[]).push(HORIZON-b.year);}
 const housing={transitions:trans,atEnd,dwell:Object.fromEntries(Object.entries(dwell).map(([k,v])=>[k,{n:v.length,median:median(v),max:Math.max(...v)}]))};
 // 4. scale: why a district did not grow (population, facilities, trade, coverage this year, the 22-year run), 1001..5000
 const tradeYears=(i,y)=>Math.max(0,...links.map((l,j)=>l.from===i||l.to===i?caps.filter(x=>x.year>y-20&&x.year<=y&&x.traded[j]>0).length:0));
 const scale=[0,1,2].map(i=>{const out={years:0,atMax:0,pop:0,facility:0,trade:0,coverage:0,multiple:0,allMetRunShort:0,longestRun:0};let run=0;
  for(let y=W0;y<=HORIZON;y++){const v=siteAt(s.observation.sites,i,y-1);if(!v?.inhabited)continue;out.years++;if(v.scale>=3){out.atMax++;run=0;continue;}
   const f=v.buildings.filter(b=>b.condition==='intact'),has=k=>f.some(b=>b.kind===k),people=dist[y][i],cov=caps.find(x=>x.year===y)?.economy.districts[i].coverage??1;
   const need=[[1600,['field','hall'],0],[4100,['market','workshop'],3],[12500,['market','workshop'],5]][v.scale];
   const miss=[people<need[0]?'pop':null,(!need[1].every(has)||(v.scale===2&&f.filter(b=>b.kind==='workshop').length<2))?'facility':null,tradeYears(i,y)<need[2]?'trade':null,cov<.9?'coverage':null].filter(Boolean);
   for(const m of miss)out[m]++;if(miss.length>1)out.multiple++;run=miss.length?0:run+1;out.longestRun=Math.max(out.longestRun,run);if(!miss.length&&run<22)out.allMetRunShort++;}
  return out;});
 // 5. practices (site, kind) and institutions (kind, established) by their records
 const P='(共同備蓄|寄り合い|記録の慣習)',sites=['川辺','丘陵','入り江'],pr={rooted:0,lost:0,inherited:0,reRooted:0,activeAtEnd:0},lostAt=new Set();
 for(const h of s.history){let m;if((m=new RegExp(`^(川辺|丘陵|入り江)で${P}が根づく$`).exec(h.title))){pr.rooted++;if(lostAt.has(m[1]+m[2]))pr.reRooted++;}
  else if((m=new RegExp(`^(川辺|丘陵|入り江)で${P}が途絶える$`).exec(h.title))){pr.lost++;lostAt.add(m[1]+m[2]);}else if(new RegExp(`^(川辺|丘陵|入り江)が${P}を受け継ぐ$`).test(h.title))pr.inherited++;}
 pr.activeAtEnd=s.society.sites.reduce((a,x)=>a+x.practices.filter(p=>p.active).length,0);
 const inst={formed:0,lost:0,reFormed:0,activeAtEnd:Object.keys(s.memory?.legacies??{}).length},gone=new Set();
 for(const l of s.memory?.log??[]){if(l.action==='formed'){inst.formed++;if(gone.has(l.kind))inst.reFormed++;}else if(l.action==='lost'){inst.lost++;gone.add(l.kind);}}
 // 6. branches: each template's issue re-derived from the records, and why it was not presented (gap, interval, order)
 //    an active archive practice's record is its rooting or (after a split) its inheritance: the rule counts either (D4c-5 stage 3)
 const of=(y,f)=>s.history.some(h=>h.year===y&&f(h)),m=s.observation.metrics.values;
 const issueAt={'shortage-recorded':y=>of(y,h=>/の食糧不足が続く$/.test(h.title)),arrival:y=>of(y,h=>h.kind==='arrival'),
  'bridge-lost-to-flood':y=>of(y,h=>h.kind==='building-damaged'&&/の橋が損傷する$/.test(h.title)&&(h.relatedIds??[]).some(id=>s.history.find(x=>x.id===id)?.kind==='flood')),
  'record-keeping-began':y=>of(y,h=>h.kind==='first_archive'||/^(川辺|丘陵|入り江)(で記録の慣習が根づく|が記録の慣習を受け継ぐ)$/.test(h.title)),'homes-vacated':y=>of(y,h=>h.kind==='housing-vacated'),
  'plenty-reached':y=>y>=5&&m[y]?.[0]>=70&&m[y-1]?.[0]<70&&[0,1,2].every(i=>[0,1,2,3,4].every(k=>(caps.find(x=>x.year===y-k)?.economy.districts[i].coverage??0)>=.9))};
 const CATALOG=[['scarce-stores','shortage-recorded'],['visitors','arrival'],['bridge-lost','bridge-lost-to-flood'],['records-memory','record-keeping-began'],['vacant-homes','homes-vacated'],['surplus','plenty-reached']];
 const branches=Object.fromEntries(CATALOG.map(([k])=>[k,{held:0,presented:0,gap:0,interval:0,order:0}])),actual=s.decisions.filter(d=>d.templateId).map(d=>d.year+':'+d.templateId),made=[];
 let last=null;const lastOf={};
 for(let y=1;y<=HORIZON;y++){const held=CATALOG.filter(([,iss])=>issueAt[iss](y-1));for(const [k] of held)branches[k].held++;if(!held.length)continue;
  if(last!==null&&y-last<85){for(const [k] of held)branches[k].gap++;continue;}
  let chosen=null;for(const [k,iss] of CATALOG){if(!issueAt[iss](y-1))continue;if(lastOf[k]!==undefined&&y-lastOf[k]<200){branches[k].interval++;continue;}if(chosen)branches[k].order++;else chosen=k;}
  if(chosen){branches[chosen].presented++;made.push(y+':'+chosen);last=y;lastOf[chosen]=y;}}
 check(JSON.stringify(made)===JSON.stringify(actual),`${c.id} ${name}: the branches re-derived (${made.length}) differ from those presented (${actual.length})`);
 const statuses={};for(const x of r.choiceReceipts)for(const w of x.report)statuses[w.kind+':'+w.status]=(statuses[w.kind+':'+w.status]??0)+1;
 // 7. the chronicle: civilization's records and the districts' confirmed records per 100 years (1001..5000)
 const win=k=>Array.from({length:40},(_,j)=>s.history.filter(h=>h.year>=1001+100*j&&h.year<1101+100*j&&k(h)).length);
 const civ=win(h=>h.tag!=='地域'),reg=win(h=>h.tag==='地域'),disp=a=>{const mm=mean(a);return mm?r3(a.reduce((x,v)=>x+(v-mm)**2,0)/a.length/mm):null;};
 const chronicle={civilization:{perCentury:r3(mean(civ)),dispersion:disp(civ)},regional:{perCentury:r3(mean(reg)),dispersion:disp(reg)},
  byPhase:Object.fromEntries(['normal','pre','decline','recovery'].map(ph=>{const ys=[...Array(HORIZON-W0+1)].map((_,k)=>W0+k).filter(y=>phase[y]===ph);if(!ys.length)return [ph,null];const set=new Set(ys);
   return [ph,{years:ys.length,civilizationPer100:r3(s.history.filter(h=>set.has(h.year)&&h.tag!=='地域').length/ys.length*100),regionalPer100:r3(s.history.filter(h=>set.has(h.year)&&h.tag==='地域').length/ys.length*100)}];}))};
 return {hardship,cohesion:Object.fromEntries(Object.entries(coh).map(([k,v])=>[k,r3(v)])),housing,scale,practices:pr,institutions:inst,branches,statuses,chronicle};
}
/**
 * D4c-1 measures (docs/issue40-d4c1-design.md §8): B; the events by kind and category; W1; the people's losses split into
 * the districts' growth and the rest (events); by each setting's crisis phases and by fixed calendar windows (every
 * excursion's years Y..Y+299 by its kind, the same in every setting of a world), 1001..5000.
 */
const CAT={target:['famine','migration','dispute'],crisisOther:['disease','tax','isolation'],natural:['earthquake','eruption','fire','flood','landslide','drought','storm','cold'],
 daily:['song','craft','artisan','apprentice','pottery','garden','language','storyteller','writing','ritual','marriage','funeral','pilgrim','salt','trade','arrival','peace','new_crops','harvest','fish','midwife','healing','forest','first_terrace','first_archive','first_library']};
const catOf=k=>Object.keys(CAT).find(c=>CAT[c].includes(k))??'other';
function d4c1Measures(c,name,r,{pop,dist,climate,years}){
 const {s}=r,W0=1001,phase=new Array(HORIZON+1).fill('normal');
 for(const x of climate?.excursions??[]){if(x.fall>-.1)continue;const Y=x.year,T=Y+x.troughLag;for(let y=Math.max(1,Y-100);y<Y;y++)if(phase[y]==='normal')phase[y]='pre';for(let y=Y;y<=T;y++)phase[y]='decline';for(let y=T+1;y<=Math.min(HORIZON,Y+300);y++)phase[y]='recovery';}
 const win=new Array(HORIZON+1).fill('outside');for(const x of climate?.excursions??[])for(let y=x.year;y<Math.min(HORIZON+1,x.year+300);y++)win[y]=x.kind;
 const acc=(keyOf)=>{const o={};for(const [y,p,drawn,sel,,, , ,B,w] of r.drawLog){if(y<W0)continue;const k=keyOf(y),a=o[k]??={years:0,Bsum:0,B02:0,B05:0,p:0,events:0,cats:{},kinds:{},w1Draws:0,w1Changed:0,w1Target:0,w1Swap:0,shareBefore:0,shareAfter:0};
  a.years++;a.Bsum+=B??0;if((B??0)>=.2)a.B02++;if((B??0)>=.5)a.B05++;a.p+=p;
  if(sel){a.events++;const cg=catOf(sel);a.cats[cg]=(a.cats[cg]??0)+1;a.kinds[sel]=(a.kinds[sel]??0)+1;}
  if(w){a.w1Draws++;a.shareBefore+=w[0];a.shareAfter+=w[1];if(w[2]!==sel){a.w1Changed++;if(CAT.target.includes(sel)||CAT.target.includes(w[2]))a.w1Target++;else a.w1Swap++;}}}
  return Object.fromEntries(Object.entries(o).map(([k,a])=>[k,{years:a.years,B:r3(a.Bsum/a.years),B02:r3(a.B02/a.years),B05:r3(a.B05/a.years),probability:r3(a.p/a.years),eventsPer100:r3(a.events/a.years*100),
   cats:Object.fromEntries(Object.entries(a.cats).map(([q,v])=>[q,{n:v,per100:r3(v/a.years*100),share:r3(v/a.events)}])),famine:a.kinds.famine??0,dispute:a.kinds.dispute??0,migration:a.kinds.migration??0,
   w1:a.w1Draws?{draws:a.w1Draws,changed:a.w1Changed,target:a.w1Target,swap:a.w1Swap,shareBefore:r3(a.shareBefore/a.w1Draws),shareAfter:r3(a.shareAfter/a.w1Draws)}:null}]));};
 // the people's change split: the districts' growth of the year (P1) and the rest (events, the floor; moves sum to 0)
 const loss={growth:0,events:0},lossByPhase={};
 for(const y of years){if(y.year<W0||!y.districts)continue;const g=y.districts.after.reduce((a,b)=>a+b,0)-y.districts.before.reduce((a,b)=>a+b,0),total=pop[y.year]-pop[y.year-1],ev=total-g;
  const lp=lossByPhase[phase[y.year]]??={growth:0,events:0};if(g<0){loss.growth+=-g;lp.growth+=-g;}if(ev<0){loss.events+=-ev;lp.events+=-ev;}}
 // cohesion and the crisis: the mean cohesion and the years under 55 by phase
 const coh={};for(let y=W0;y<=HORIZON;y++){const k=phase[y],v=s.observation.metrics.values[y][1],a=coh[k]??={n:0,sum:0,low:0};a.n++;a.sum+=v;if(v<55)a.low++;}
 // the crisis: years under 90% of the level before, by excursion (fall ≥ 10%)
 const crises=(climate?.excursions??[]).filter(x=>x.fall<=-.1).map(x=>{const pre=mean(pop.slice(Math.max(1,x.year-100),x.year));let under=0;for(let y=x.year;y<Math.min(HORIZON+1,x.year+400);y++)if(pop[y]<.9*pre)under++;return {kind:x.kind,fall:x.fall,under90:under,recoveredIn:x.recoveredIn};});
 return {byPhase:acc(y=>phase[y]),byWindow:acc(y=>win[y]),loss,lossByPhase,cohesion:Object.fromEntries(Object.entries(coh).map(([k,a])=>[k,{mean:r3(a.sum/a.n),under55:r3(a.low/a.n)}])),crises};
}
/** D3e's measures of the experience weights A + B (audit-issue40-d3e3: opportunities, applied, the change of the mapped
 * candidates' probability, direct changes involving a mapped candidate, swaps between unmapped candidates). */
const MAPPED_A=Object.keys(EXPERIENCE_MAP_D3E_A),MAPPED_B=Object.keys(CHOICE_MAP_D3E_B);
function abMeasures(draws,choices){
 const weighted=draws.filter(r=>r.weights?.length),changedA=weighted.filter(r=>r.selected!==r.selectedWithout);
 const applied=weighted.flatMap(r=>r.weights.filter(w=>w.status==='applied'));
 const a={opportunities:weighted.length,applied:applied.length,shareChange:r3(mean(applied.map(w=>w.shareWith-w.shareWithout))),
  direct:changedA.filter(r=>MAPPED_A.includes(r.selected)||MAPPED_A.includes(r.selectedWithout)).length,
  unmappedSwaps:changedA.filter(r=>!MAPPED_A.includes(r.selected)&&!MAPPED_A.includes(r.selectedWithout)).length,
  firstApplied:weighted.find(r=>r.weights.some(w=>w.status==='applied'))?.year??null,firstDirect:changedA[0]?.year??null};
 const withEx=choices.filter(r=>r.report.length),changedB=choices.filter(r=>r.autonomousIndex!==r.indexWithout);let shareChange=[],directB=0;
 for(const r of choices){const sum=r.weights.reduce((x,y)=>x+y,0),sumBase=r.base.reduce((x,y)=>x+y,0),mapped=[];
  for(const w of r.report)if(w.status==='applied'){const i=r.actionIds.indexOf(w.kind.split('/')[1]);mapped.push(i);shareChange.push(r.weights[i]/sum-r.base[i]/sumBase);}
  if(r.autonomousIndex!==r.indexWithout&&(mapped.includes(r.autonomousIndex)||mapped.includes(r.indexWithout)))directB++;}
 const b={presented:choices.length,withExperience:withEx.length,applied:shareChange.length,shareChange:r3(mean(shareChange)),direct:directB,unmappedSwaps:changedB.length-directB,
  firstApplied:choices.find(r=>r.report.some(w=>w.status==='applied'))?.year??null,firstDirect:changedB[0]?.year??null};
 return {a,b};
}
/** #144 stage 2: κ's changes, following and lag, the excursions and what came back, the 500-year rhythm, overlaps. */
function climateMeasures(c,name,r,{pop,dist,prod,s}){
 const k0=prod.basis.climate.kappa,L=prod.landAt(1).map((v,i)=>v/k0[i]),kap=y=>prod.landAt(y).map((v,i)=>v/L[i]);
 const yearly=[0,1,2].map(i=>{let maxAbs=0,sumAbs=0,maxRel=0,atMin=0,minK=1;for(let y=2;y<=HORIZON;y++){const a=kap(y-1)[i],b=kap(y)[i],d=Math.abs(b-a);maxAbs=Math.max(maxAbs,d);sumAbs+=d;maxRel=Math.max(maxRel,d/a);if(b<=CLIMATE_S1.kappaMin+1e-9)atMin++;minK=Math.min(minK,b);}
  return {maxAbs:r3(maxAbs),meanAbs:Math.round(sumAbs/(HORIZON-1)*1e5)/1e5,maxRel:r3(maxRel),yearsAtKappaMin:atMin,minKappa:r3(minK)};});
 // the district of the lowest mean κ: how its people follow its land (the lag of the best correlation, 0..80 years)
 const meanK=[0,1,2].map(i=>mean(Array.from({length:HORIZON},(_,k)=>kap(k+1)[i]))),low=meanK.indexOf(Math.min(...meanK));
 const land=Array.from({length:HORIZON-999},(_,k)=>prod.landAt(1000+k)[low]),people=dist.slice(1000).map(p=>p[low]);let best={lag:null,corr:-2};
 for(let lag=0;lag<=80;lag+=2){const a=land.slice(0,land.length-lag),b=people.slice(lag,lag+a.length),v=corr(a,b);if(v!==null&&v>best.corr)best={lag,corr:r3(v)};}
 // each excursion: its kind; the people from its start to 300 years on (the deepest and the highest); what came back
 const excursions=[];
 for(let Y=200;Y+300<=HORIZON;Y+=500){const g=calmClimateTarget(s.seed,Y,0),kind=Math.abs(g.humidity)>=32?(g.humidity<0?'dry':'wet'):Math.abs(g.temperature)>=32?(g.temperature<0?'cold':'hot'):'none';
  const before=pop[Y],win=pop.slice(Y,Y+301),low_=Math.min(...win),high=Math.max(...win),trough=Y+win.indexOf(low_);
  const shares=y=>dist[y].map(v=>v/pop[y]),practices=y=>[0,1,2].reduce((a,i)=>a+(siteAt(s.observation.sites,i,y)?.practices.filter(p=>p.active).length??0),0),inhabited=y=>dist[y].filter(v=>v>0).length;
  const back=pop.slice(trough).findIndex(v=>v>=.95*before);
  // the state at the start, at the trough, 300 years on: practices, buildings out of use, scale, occupied housing blocks
  const state=y=>({practices:practices(y),ruined:[0,1,2].reduce((a,i)=>a+(siteAt(s.observation.sites,i,y)?.buildings.filter(b=>b.condition==='ruined').length??0),0),
   scale:[0,1,2].reduce((a,i)=>a+(siteAt(s.observation.sites,i,y)?.scale??0),0),
   housing:['river-bank','hill-side','coast-inlet'].reduce((a,site)=>a+housingAt(s.housing,y,site).blocks.filter(b=>b.use==='occupied').length,0)});
  const states={start:state(Y),trough:state(trough),after:state(Y+300)};
  const extreme=low_/before-1<=-.6?(()=>{const caps_=r.captures.filter(x=>x.year>=Y&&x.year<=Y+300);
   return {kappaMin:[0,1,2].map(i=>r3(Math.min(...Array.from({length:301},(_,k)=>kap(Y+k)[i])))),coverageMin:[0,1,2].map(i=>r3(Math.min(...caps_.map(x=>x.economy.districts[i].coverage??1)))),
    moves:caps_.reduce((a,x)=>a+x.moves.length,0),moved:caps_.reduce((a,x)=>a+x.moves.reduce((b,m)=>b+m.amount,0),0),peopleAt:[pop[Y],low_,pop[Y+300]],
    districts:[dist[Y],dist[trough],dist[Y+300]],records:s.history.filter(h=>h.year>=Y&&h.year<=Y+300&&h.tag==='地域').length,
    kinds:Object.fromEntries(['building-abandoned','building-reused','housing-vacated','housing-ruined','housing-reused'].map(k=>[k,s.history.filter(h=>h.year>=Y&&h.year<=Y+300&&h.kind===k).length]))};})():null;
  excursions.push({year:Y,kind,change:r3(low_<before*.99?low_/before-1:high/before-1),fall:r3(low_/before-1),rise:r3(high/before-1),troughLag:trough-Y,states,...(extreme?{extreme}:{}),
   recoveredIn:back<0?null:trough+back-Y,after300:{people:r3(pop[Y+300]/before),inhabited:[inhabited(Y),inhabited(Y+300)],practices:[practices(Y),practices(Y+300)],shares:[shares(Y).map(r3),shares(Y+300).map(r3)]}});}
 // the district shares over time; the 500-year rhythm of the chronicle (records in the excursion centuries)
 const shareRange=[0,1,2].map(i=>{const a=dist.slice(1001).map((p,k)=>p[i]/pop[1001+k]);return r3(Math.max(...a)-Math.min(...a));});
 const inEx=y=>(y%500)>=200&&(y%500)<400,recs=s.history.filter(h=>h.year>=1000),regional=recs.filter(h=>h.tag==='地域');
 const rhythm={all:r3(recs.filter(h=>inEx(h.year)).length/recs.length/.4),regional:regional.length?r3(regional.filter(h=>inEx(h.year)).length/regional.length/.4):null};
 // overlaps: the irrigation's gain while dry, the drought against the humidity
 const rs=r.world.terrain.economicCoupling.receipts,H=y=>climateDeviation(s.seed,Math.max(0,y-1)).humidity;
 const dry=rs.filter(x=>H(x.year)<=-30),wet=rs.filter(x=>H(x.year)>-30);
 const overlap={gainDry:r3(mean(dry.map(x=>x.gainBp))??0),gainElse:r3(mean(wet.map(x=>x.gainBp))??0),dryYears:dry.length,
  droughtCorr:r3(corr(rs.map(x=>x.input[1]>0?1:0),rs.map(x=>H(x.year)))),gainCorr:r3(corr(rs.map(x=>x.gainBp),rs.map(x=>H(x.year))))};
 return {yearly,lowDistrict:low,lowMeanKappa:r3(meanK[low]),follow:best,excursions,shareRange,rhythm,overlap};
}
/**
 * D4c-2 measures (docs/issue40-d4c2-design.md §10.6, §12). Every value is read again from the run's confirmed state and
 * the economy captured each year (never from the rule's own code):
 *  - housing: a replay of the housing history, year by year. Each reoccupation's conditions and demand (the run's form)
 *    recomputed; a year with a block meeting them and no transition of the district is a failure. The demand ratio of a
 *    reoccupation on R1's base (after the underused transition) and on Rp's (before it). For every run, the underused
 *    blocks meeting every condition but the demand (R1 and Rp read alike), with the reason. The district-years with spare
 *    stock and P ≥ 900 split by why no block came back: a transition taken that year, a block held by the demand, a block
 *    held by the slot (it met everything, another transition of the district took the year), no rule (base), the
 *    conditions unmet; and the build years whose block was held for want of a plot. The coarse stalled years are kept.
 *  - HL1: each underused / vacated record cites its district's shortage record, active at the transition; each
 *    reoccupation cites its block's latest underused record.
 *  - scale: the run's own counter (current / S1–S3) reconstructed from the series must fire in the year of each rise
 *    and only then. Rises, falls (by the 18 years before: people under the floor, coverage < 0.75, both), falls within
 *    50 years of a rise and rises within 50 years of a fall, the stays at each scale, the districts rising and falling
 *    more than once.
 *  - troughs: per district, each fall to ≤ 80% of the running peak; from its trough, 300 years: per component (people
 *    95% of the peak, occupied blocks, intact facilities, scale), the lowest value and the years to the peak's value
 *    again; not back within 300 years told apart from censored by the end of the run.
 *  - rendering: each reoccupation is shown by the historical inspector as a reoccupation of the block in its year.
 */
function d4c2Measures(c,name,r,{pop,dist}){
 const {s,captures}=r,W0=1001,SITES=['river-bank','hill-side','coast-inlet'],FLOORS=[0,950,2800,8500],key=name.replace(/\+AB$/,'');
 const setting=D4C5?RECOVERY_SETTINGS_D4C2['rp-s1-hl1']:key==='base'?null:RECOVERY_SETTINGS_D4C2[key],form=setting?.reoccupy??'r0',growth=setting?.growth??'s0',hl1=setting?.links==='hl1';
 const capOf=new Map(captures.map(x=>[x.year,x])),cov=(y,i)=>capOf.get(y)?.economy.districts[i].coverage??1,short=(y,i)=>capOf.get(y)?.economy.districts[i].shortageYears??0;
 const ev=[...s.housing.events].sort((a,b)=>a.year-b.year||a.seq-b.seq),blocks=new Map(),last=new Map(),entry=new Map();
 const H={reoccupied:0,blockedR1:{years:0,stays:new Set(),people:0,blocks:0,both:0},blockedRp:{years:0,stays:new Set()},stays:[],built:0,builtWithSpare:0,stallYears:[0,0,0],
  transitions:{},perLived:[[],[],[]],perOccupied:[[],[],[]],ratio:[],ratioRp:[],why:{transition:0,demand:0,slot:0,noRule:0,unmet:0},plotHold:0,spareYears:0};
 const occ=i=>[...blocks.values()].filter(b=>b.siteId===SITES[i]&&b.condition==='sound'&&b.use==='occupied').length;
 const lastActive=[-Infinity,-Infinity,-Infinity];let k=0;
 for(let y=0;y<=HORIZON;y++){
  // the builds of the year come first (before the lifecycle), then at most one lifecycle event per district
  const yearEv=[];for(;k<ev.length&&ev[k].year===y;k++)yearEv.push(ev[k]);
  for(const e of yearEv.filter(e=>e.kind==='built')){const i=SITES.indexOf(e.after.siteId);
   if(y>=W0){H.built++;if([...blocks.values()].some(b=>b.siteId===e.after.siteId&&b.condition==='sound'&&b.use!=='occupied'))H.builtWithSpare++;}
   blocks.set(e.blockId,e.after);last.set(e.blockId,y);lastActive[i]=y;}
  const life=yearEv.filter(e=>e.kind!=='built');
  for(const i of [0,1,2]){const P=dist[y][i],C=cov(y,i),U=short(y,i),O=occ(i),mine=life.filter(e=>e.after.siteId===SITES[i]);
   check(mine.length<=1,`${c.id} ${name}@${y}: two housing transitions in one district`);
   const spare=[...blocks.values()].some(b=>b.siteId===SITES[i]&&b.condition==='sound'&&b.use!=='occupied');
   if(y>0){let met=false,heldByDemand=false;
    for(const b of [...blocks.values()].filter(b=>b.siteId===SITES[i]&&b.condition==='sound'&&b.use==='underused').sort((a,b)=>a.blockId.localeCompare(b.blockId))){
     if(y-last.get(b.blockId)<8||C<.92||U!==0||P<900)continue;const {Pe,Oe}=entry.get(b.blockId);
     const r1=P/(O+1)>=Pe/Math.max(1,Oe),rp=P/(O+1)>=Pe/(Oe+1),ok=form==='rc'||form==='r1'&&r1||form==='rp'&&rp;
     if(form!=='r0'&&ok)met=true;else if(form!=='r0')heldByDemand=true;
     if(y>=W0&&!r1){H.blockedR1.years++;H.blockedR1.stays.add(b.blockId+'@'+entry.get(b.blockId).year);const people=P<Pe,more=O>=Oe;if(people&&more)H.blockedR1.both++;else if(people)H.blockedR1.people++;else H.blockedR1.blocks++;}
     if(y>=W0&&!rp){H.blockedRp.years++;H.blockedRp.stays.add(b.blockId+'@'+entry.get(b.blockId).year);}}
    if(met)check(mine.length===1,`${c.id} ${name}@${y}: a block met the reoccupation of ${form} in district ${i} and nothing changed`);
    // why no block came back in a district-year with spare stock (P ≥ 900)
    if(y>=W0&&spare&&P>=900){H.spareYears++;
     const back=mine.some(e=>e.kind==='reoccupied'||e.kind==='reused');
     if(!back){const w=met?'slot':mine.length?'transition':heldByDemand?'demand':form==='r0'&&[...blocks.values()].some(b=>b.siteId===SITES[i]&&b.condition==='sound'&&b.use==='underused'&&y-last.get(b.blockId)>=8&&C>=.92&&U===0)?'noRule':'unmet';H.why[w]++;}
     if(y%60===0&&!yearEv.some(e=>e.kind==='built'&&e.after.siteId===SITES[i]))H.plotHold++;}}
   for(const e of mine){const prev=blocks.get(e.blockId);
    if(e.kind==='reoccupied'){const {Pe,Oe}=entry.get(e.blockId);
     check(form!=='r0'&&prev.use==='underused'&&prev.condition==='sound'&&y-last.get(e.blockId)>=8&&C>=.92&&U===0&&P>=900,`${c.id} ${name}@${y}: a reoccupation off its conditions`);
     check(form==='rc'||form==='r1'&&P/(O+1)>=Pe/Math.max(1,Oe)||form==='rp'&&P/(O+1)>=Pe/(Oe+1),`${c.id} ${name}@${y}: a reoccupation off its demand`);
     if(y>=W0){H.reoccupied++;H.ratio.push(r3((P/(O+1))/(Pe/Math.max(1,Oe))));H.ratioRp.push(r3((P/(O+1))/(Pe/(Oe+1))));}}
    if(y>=W0)H.transitions[e.kind]=(H.transitions[e.kind]??0)+1;
    if(e.kind==='reoccupied'||e.kind==='reused')lastActive[i]=y;
    const open=H.stays.find(st=>st.blockId===e.blockId&&st.end===null);if(open){open.end=y;open.exit=e.kind;}
    blocks.set(e.blockId,e.after);last.set(e.blockId,y);
    if(e.kind==='underused'){entry.set(e.blockId,{year:y,Pe:P,Oe:occ(i)});H.stays.push({blockId:e.blockId,site:i,start:y,end:null,exit:'end'});}}
   if(y>=W0){const lived=[...blocks.values()].filter(b=>b.siteId===SITES[i]&&b.condition==='sound'&&b.use!=='vacant').length,o=occ(i);
    if(lived)H.perLived[i].push(P/lived);if(o)H.perOccupied[i].push(P/o);
    if(P>=900&&spare&&y-lastActive[i]>60)H.stallYears[i]++;}}}
 const stays=H.stays.filter(st=>st.start>=W0),exits={};for(const st of stays)exits[st.exit]=(exits[st.exit]??0)+1;
 const atEnd={};for(const b of blocks.values()){const k=b.condition==='sound'?b.use:b.condition;atEnd[k]=(atEnd[k]??0)+1;}
 const holds=Object.entries(r.world.terrain.review.diagnostics.holds).filter(([k])=>k.includes(':housing:')).reduce((o,[k,v])=>{const q=k.split(':')[2];o[q]=(o[q]??0)+v;return o;},{});
 // HL1: explicit sources only
 const byId=new Map(s.history.map(h=>[h.id,h]));let hl1Links=0;
 for(const h of s.history.filter(h=>/^housing-(underused|vacated|reoccupied)$/.test(h.kind??''))){
  const e=s.housing.events.find(e=>e.causeRecordId===h.id),cites=h.relatedIds??[];
  if(!hl1){check(cites.length===0,`${c.id} ${name}: ${h.id} cites records without HL1`);continue;}
  const i=SITES.indexOf(e.after.siteId);
  if(h.kind==='housing-reoccupied'){const u=s.housing.events.filter(x=>x.blockId===e.blockId&&x.kind==='underused'&&(x.year<e.year||x.year===e.year&&x.seq<e.seq)).at(-1);
   check(cites.length===1&&cites[0]===u?.causeRecordId,`${c.id} ${name}: ${h.id} does not cite its block's underused record`);}
  else{const x=byId.get(cites[0]);
   check(cites.length===1&&x&&/の食糧不足が続く$/.test(x.title)&&x.title.startsWith(['川辺','丘陵','入り江'][i])&&x.year<=h.year&&x.year>=h.year-short(h.year,i)+1-1&&short(h.year,i)>0,`${c.id} ${name}: ${h.id} does not cite its district's active shortage`);}
  hl1Links++;}
 const src=historicalSourceOf({architecture:r.world});
 for(const e of ev.filter(e=>e.kind==='reoccupied').slice(0,20)){const sub=historicalSubjectAt(src,housingTargetOfRoofPart({blockId:e.blockId}),e.year);
  check(sub.presence==='recorded'&&sub.history.some(h=>h.year===e.year&&h.kind==='reoccupied')&&sub.currentCondition==='住まわれている',`${c.id} ${name}@${e.year}: the inspector does not show the reoccupation`);}
 // --- scale: the run's own counter reconstructed from the series ---
 const view=(i,y)=>siteAt(s.observation.sites,i,y),tradeYears=(i,y)=>Math.max(0,...links.map((l,j)=>l.from===i||l.to===i?[...Array(20)].filter((_,q)=>(capOf.get(y-q)?.traded[j]??0)>0).length:0));
 const scale=[0,1,2].map(i=>{const o={downsFrom:[0,0,0,0],ups:0,downs:0,flutter:0,rebound:0,years:[0,0,0,0],downPop:0,downCov:0,downBoth:0,stays:[[],[],[],[]],mismatch:0};let run=0,cnt=0,win=[],covs=[],lastUp=null,lastDown=null,stayFrom=null,entered=false;
  for(let y=1;y<=HORIZON;y++){const v=view(i,y-1),now=view(i,y),changed=!!(v&&now&&now.scale!==v.scale);
   if(!v?.inhabited){run=0;cnt=0;win=[];covs=[];continue;}
   const f=v.buildings.filter(b=>b.condition==='intact'),has=q=>f.some(b=>b.kind===q),pp=dist[y][i],cv=cov(y,i);
   let fire=false;
   if(v.scale<3){const need=[[1600,['field','hall'],0],[4100,['market','workshop'],3],[12500,['market','workshop'],5]][v.scale];
    const structural=pp>=need[0]&&need[1].every(has)&&!(v.scale===2&&f.filter(b=>b.kind==='workshop').length<2)&&tradeYears(i,y)>=need[2],contraction=pp<FLOORS[v.scale]||cv<.75,good=structural&&cv>=.9;
    run=good?run+1:0;
    if(!structural||contraction){cnt=0;win=[];covs=[];}else{cnt=cv>=.9?cnt+1:Math.max(0,cnt-1);win.push(cv>=.9);if(win.length>30)win.shift();covs.push(cv);if(covs.length>22)covs.shift();}
    fire=growth==='s0'?run>=22:growth==='s1'?good&&!contraction&&cnt>=22:growth==='s2'?good&&!contraction&&win.filter(Boolean).length>=22:good&&!contraction&&covs.length>=22&&covs.reduce((a,b)=>a+b,0)/covs.length>=.9;}
   else{run=0;cnt=0;win=[];covs=[];}
   const up=changed&&now.scale>v.scale;if(up!==fire)o.mismatch++;
   if(y>=W0){if(now?.inhabited)o.years[now.scale]++;stayFrom??=y;
    if(up){o.ups++;if(lastDown!==null&&y-lastDown<=50)o.rebound++;lastUp=y;}
    else if(changed){o.downs++;o.downsFrom[v.scale]++;if(lastUp!==null&&y-lastUp<=50)o.flutter++;lastDown=y;
     let p=0,cq=0;for(let q=0;q<18;q++){if(dist[y-q][i]<FLOORS[v.scale])p++;if(cov(y-q,i)<.75)cq++;}if(p>=9&&cq<9)o.downPop++;else if(cq>=9&&p<9)o.downCov++;else o.downBoth++;}
    // a stay is counted from a change to the next (the first, cut by the window's start, is not)
    if(changed){if(entered)o.stays[v.scale].push(y-stayFrom);stayFrom=y;entered=true;}}
   if(changed){run=0;cnt=0;win=[];covs=[];}}
  check(o.mismatch===0,`${c.id} ${name}: the ${growth} counter of district ${i} disagrees with the rises in ${o.mismatch} years`);return o;});
 // --- troughs: 300 years from each district's trough ---
 const intact=(i,y)=>view(i,y)?.buildings.filter(b=>b.condition==='intact').length??0,sc=(i,y)=>view(i,y)?.scale??0;
 const occAt=(()=>{const m=Array.from({length:HORIZON+1},()=>[0,0,0]),bl=new Map();let q=0;for(let y=0;y<=HORIZON;y++){for(;q<ev.length&&ev[q].year===y;q++)bl.set(ev[q].blockId,ev[q].after);
  for(const b of bl.values())if(b.condition==='sound'&&b.use==='occupied')m[y][SITES.indexOf(b.siteId)]++;}return (i,y)=>m[y][i];})();
 const troughs=[];
 for(const i of [0,1,2]){let peak=dist[W0][i],peakY=W0,y=W0;
  while(y<=HORIZON){const p=dist[y][i];if(p>peak){peak=p;peakY=y;}
   if(peak>=1000&&p<=.8*peak){let t=y;let z=y;while(z<=HORIZON&&dist[z][i]<.95*peak){if(dist[z][i]<dist[t][i])t=z;z++;}
    const end=t+300,censored=end>HORIZON,lim=Math.min(end,HORIZON);
    const comp=(f,target)=>{let low=f(peakY),lowY=peakY;for(let q=peakY;q<=lim;q++)if(f(q)<low){low=f(q);lowY=q;}
     if(low>=target)return {before:f(peakY),low,status:'unchanged'};for(let q=lowY;q<=lim;q++)if(f(q)>=target)return {before:f(peakY),low,status:'back',years:q-t};return {before:f(peakY),low,status:censored?'censored':'not-within-300'};};
    troughs.push({district:i,peakYear:peakY,trough:t,fall:r3(dist[t][i]/peak-1),censored,
     people:comp(q=>dist[q][i],.95*peak),occupied:comp(q=>occAt(i,q),occAt(i,peakY)),intact:comp(q=>intact(i,q),intact(i,peakY)),scale:comp(q=>sc(i,q),sc(i,peakY))});
    y=Math.max(z,y+1);peak=dist[Math.min(y,HORIZON)][i];peakY=Math.min(y,HORIZON);continue;}
   y++;}}
 return {housing:{reoccupied:H.reoccupied,ratio:H.ratio,ratioRp:H.ratioRp,transitions:H.transitions,exits,stays:stays.length,stayLength:stays.filter(st=>st.end!==null).map(st=>st.end-st.start),
   blockedR1:{years:H.blockedR1.years,stays:H.blockedR1.stays.size,people:H.blockedR1.people,blocks:H.blockedR1.blocks,both:H.blockedR1.both},blockedRp:{years:H.blockedRp.years,stays:H.blockedRp.stays.size},
   built:H.built,builtWithSpare:H.builtWithSpare,holds,stallYears:H.stallYears,spareYears:H.spareYears,why:H.why,plotHold:H.plotHold,atEnd,hl1Links,
   perLived:H.perLived.map(a=>r3(mean(a))),perOccupied:H.perOccupied.map(a=>r3(mean(a)))},
  scale:scale.map(({mismatch,...o})=>o),troughs,
  records:{reoccupied:s.history.filter(h=>h.kind==='housing-reoccupied').length,scale:s.history.filter(h=>/と呼ばれるようになる$/.test(h.title)&&h.year>=W0).length}};
}

function measure(c,name,r,ref){
 const s=r.s,years=r.receipts.filter(x=>x.kind==='year'),setting=POPULATION_SETTINGS_D4B[SET==='d4c1'||D4C2?'p134-L1-up-C2':name.replace(/\+AB$/,'')];
 check(years.length===HORIZON,`${c.id} ${name}: ${years.length} yearly receipts`);
 const pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const dist=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population));
 for(let y=1;y<=HORIZON;y++)if(dist[y][0]+dist[y][1]+dist[y][2]!==pop[y]){check(false,`${c.id} ${name}@${y}: the districts do not sum to the civilization`);break;}
 // --- every district's growth derived again from the coverage of the year before (population settings) ---
 let stalls=0,growthLoss=0,floorAdded=0,floorYears=0;
 if(setting){let prevCov;for(const y of years){const d=y.districts;check(!!d,`${c.id} ${name}@${y.year}: no district terms`);if(!d)break;
   const cov=r.captures[y.year-2]?.economy.districts.map(x=>x.coverage??undefined);
   if(y.year>1)check(JSON.stringify(d.coverage)===JSON.stringify(cov),`${c.id} ${name}@${y.year}: the coverage read is not the one confirmed the year before`);
   d.growth.forEach((g,i)=>{const e=g!==districtGrowth(d.coverage[i],setting,false);check(g===districtGrowth(d.coverage[i],setting,e),`${c.id} ${name}@${y.year}: growth ${i}`);
    if(d.before[i]>0&&g!==0&&d.after[i]===d.before[i])stalls++;if(d.after[i]<d.before[i])growthLoss+=d.before[i]-d.after[i];});
   if(d.floorAdded>0){floorAdded+=d.floorAdded;floorYears++;}}}
 // --- famine: the people lost in its years beyond the districts' growth ---
 let famineLoss=0;const famines=s.history.filter(h=>h.kind==='famine').map(h=>h.year);
 if(setting)for(const fy of famines){const a=years[fy-1]?.districts,b=years[fy]?.districts;if(a&&b)famineLoss+=a.after.reduce((p,q)=>p+q,0)-b.before.reduce((p,q)=>p+q,0);}
 // --- the districts ---
 const moves=r.captures.flatMap(x=>x.moves),p4=moves.filter(m=>m.kind),emptied=p4.filter(m=>m.kind==='emptied'),resettled=p4.filter(m=>m.kind==='resettled');
 // D4b-2 final review Q2: emptying by a move (P4) and by decline (no move) are told apart by their causes
 const allEmp=s.history.filter(h=>/に人が住まなくなる$/.test(h.title)),empRec=allEmp.filter(h=>h.causes.includes('隣の地区への移住')),declineRec=allEmp.filter(h=>h.causes.includes('人口の減少'));
 check(empRec.length+declineRec.length===allEmp.length,`${c.id} ${name}: an emptying record of no known path`);
 for(const h of declineRec){const i=['川辺','丘陵','入り江'].findIndex(n=>h.title.startsWith(n)),y=h.year;
  check(dist[y]?.[i]===0&&dist[y-1]?.[i]>0&&!r.captures.find(x=>x.year===y)?.moves.some(m=>m.from===i),`${c.id} ${name}@${y}: a decline emptying that is not one`);}
 const resRec=s.history.filter(h=>/に再び人が住む$/.test(h.title));
 check(empRec.length===emptied.length&&resRec.length===resettled.length,`${c.id} ${name}: P4 moves ${emptied.length}/${resettled.length}, records ${empRec.length}/${resRec.length}`);
 for(const [i,m] of emptied.entries())check(empRec[i]&&empRec[i].body.includes(`${m.amount}人`),`${c.id} ${name}: the emptying record does not hold its people`);
 for(const [i,m] of resettled.entries())check(resRec[i]&&resRec[i].body.includes(`${m.amount}人`)&&m.amount>=20&&m.amount<=120,`${c.id} ${name}: the resettlement record or its people`);
 const emptyYears=[0,1,2].map(i=>dist.filter((p,y)=>y>0&&p[i]===0).length);
 const zeroGrowth=[0,1,2].map(i=>{let bad=0;for(let y=2;y<=HORIZON;y++)if(dist[y-1][i]===0&&dist[y][i]>0&&!resettled.some(m=>m.to===i))bad++;return bad;});
 check(zeroGrowth.every(v=>v===0),`${c.id} ${name}: a district of 0 gained people without a resettlement`);
 const cov=r.captures.map(x=>mean(x.economy.districts.map(d=>d.coverage??1))),food=Array.from({length:HORIZON},(_,k)=>s.observation.metrics.values[k+1][0]);
 const coh=Array.from({length:HORIZON},(_,k)=>s.observation.metrics.values[k+1][1]);
 const cohesion={};for(const rec of r.receipts)for(const x of rec.changes)if(x.dimension==='cohesion'){const d=x.after-x.before,k=x.source==='annual'?(x.amount<0?'annual:food<30':'annual'):x.source.startsWith('event:')?x.source:'decision';const t=cohesion[k]??={gain:0,loss:0};if(d>0)t.gain+=d;else t.loss-=d;}
 const econ=economyMeasures(r.captures),chron=chronicleMeasures(s.history,HORIZON);
 // --- the land of this world (D4b-2): every year's harvest derived again from it ---
 const prod=reviewProductivity(setting,r.world.terrain.review),rs=r.world.terrain.economicCoupling.receipts,byYear=new Map(rs.map(x=>[x.year,x]));
 const factors=Array.from({length:HORIZON+1},(_,y)=>{if(!y)return null;const x=byYear.get(y);if(!check(!!x,`${c.id} ${name}: no economic receipt in ${y}`))return [1,1,1];
  const qy=prod.qAt?prod.qAt(y):prod.q,f=regionalHarvestFactors(y,s.seed,x.input[1]).map((v,i)=>v*qy[i]);f[0]*=1+(x.gainBp-x.costBp)/10000;
  const want=[0,1,2].map(i=>Math.floor(Math.min(x.input[0][i],prod.landAt(y)[i])*prod.yield[i]*f[i]));
  if(JSON.stringify(want)!==JSON.stringify(x.harvest))check(false,`${c.id} ${name}@${y}: the harvest does not follow the world's land`);return f;});
 const capacity=Array.from({length:HORIZON+1},(_,y)=>y?prod.landAt(y).reduce((a,v,i)=>a+v*prod.yield[i]*factors[y][i],0):null);
 const extra=extraMeasures(c,name,r,{pop,dist,years,setting,prod});
 // #144 stage 2: the deviations against the environment the world records (its checkpoints and its confirmed state)
 {const e=r.world.terrain.environment,pts=[...e.checkpoints,e.current];let bad=0;for(const p of pts){const d=climateDeviation(s.seed,p.year);if(d.humidity!==p.humidity||d.temperature!==p.temperature)bad++;}
  check(bad===0,`${c.id} ${name}: ${bad} recorded climate states differ from the deviations`);}
 const climate=setting?.climate?.startsWith('s2')?climateMeasures(c,name,r,{pop,dist,prod,s}):null;
 // --- small populations that last: the civilization, and each district (local) ---
 const floorTouch=y=>pop[y]<=FLOOR||(setting&&years[y-1]?.districts?.floorAdded>0);
 const civ=stablePeriods(pop,SMALL,floorTouch).map(p=>({...p,scaleMax:Math.max(...[0,1,2].map(i=>siteAt(s.observation.sites,i,p.end)?.scale??0)),
  inhabitedMin:Math.min(...Array.from({length:Math.floor((p.end-p.start)/10)+1},(_,k)=>dist[p.start+10*k].filter(v=>v>0).length)),
  coverage:r3(mean(cov.slice(p.start-1,p.end))),practices:s.society.sites.flatMap(x=>x.practices).filter(x=>x.active).length,
  practicesMid:[0,1,2].reduce((a,i)=>a+(siteAt(s.observation.sites,i,Math.floor((p.start+p.end)/2))?.practices.filter(x=>x.active).length??0),0),
  districtsMin:[0,1,2].map(i=>Math.min(...dist.slice(p.start,p.end+1).map(q=>q[i]))),
  scales:[0,1,2].map(i=>{const n=[0,0,0,0];for(let y=p.start;y<=p.end;y++){const v=siteAt(s.observation.sites,i,y);if(v?.inhabited)n[v.scale]++;}return n;})}));
 const local=[0,1,2].flatMap(i=>stablePeriods(dist.map(p=>p[i]),LOCAL,()=>false).map(p=>({...p,district:i})));
 const kinds={};for(const h of s.history){const k=recordClass(h);kinds[k]=(kinds[k]??0)+1;}
 const late=k=>k.slice(-2000);
 return {
  population:{end:s.population,mean:Math.round(mean(pop)),late:Math.round(mean(late(pop))),at:Object.fromEntries(CV_YEARS.map(y=>[y,pop[y]])),floorYears:pop.filter(v=>v<=FLOOR).length,floorAdded,floorYears2:floorYears,
   // D4b-2 §1.1: the actual capacity (the world's land × yield × the year's actual factor), the late means
   landRatioLate:r3(mean(late(pop))/mean(late(capacity))),capacityLate:Math.round(mean(late(capacity))),districtLandLate:[0,1,2].map(i=>r3(mean(late(dist).map((p,k)=>p[i]/prod.landAt(HORIZON-2000+1+k)[i])))),
   land:prod.landAt(1).map(Math.round),yield:prod.yield.map(r3),basis:prod.basis},
  districts:{shares:pop[HORIZON]?dist[HORIZON].map(v=>r3(v/pop[HORIZON])):null,emptyYears,emptied:emptied.length,emptiedByDecline:declineRec.length,resettled:resettled.length,stalls,growthLoss,minPeople:[0,1,2].map(i=>Math.min(...dist.slice(1).map(p=>p[i])))},
  famine:{count:famines.length,loss:famineLoss},
  coverage:r3(mean(cov)),shortageShare:r3(econ.districts.reduce((a,d)=>a+d.shortageYears,0)/econ.districts.length/econ.years),
  food:{mean:r3(mean(food)),below30:r3(food.filter(v=>v<30).length/HORIZON),at100:r3(food.filter(v=>v>=99.5).length/HORIZON),coverageCorr:r3(corr(food,cov))},
  cohesion:{mean:r3(mean(coh)),below30:r3(coh.filter(v=>v<30).length/HORIZON),sources:Object.fromEntries(Object.entries(cohesion).map(([k,t])=>[k,{gain:Math.round(t.gain),loss:Math.round(t.loss)}]))},
  indicators:Object.fromEntries(['knowledge','exchange','culture'].map(k=>[k,r3(s[k])])),
  draws:{probability:r3(mean(r.draws)),decisions:s.decisions.length},
  dispersion:chron.civilizationWindowDispersion,unclassified:chron.unclassified,
  settlement:{scale:[0,1,2].map(i=>siteAt(s.observation.sites,i,HORIZON)?.scale??null),
   kinds:Object.fromEntries(['building-abandoned','building-reused','building-built','housing-vacated','housing-reused','society-practice-lost','settlement-scale'].map(k=>[k,kinds[k]??0]))},
  smallStable:civ,localStable:local,kinds,...extra,...(climate?{climate}:{}),...(name.endsWith('+AB')?{ab:abMeasures(r.drawReceipts,r.choiceReceipts)}:{}),
  ...(SET==='d4c0'||SET==='d4c1'||D4C2?{d4c:d4cMeasures(c,name,r,{pop,dist,climate})}:{}),
  ...(D4C2?{d4c2:d4c2Measures(c,name,r,{pop,dist})}:{}),
  ...(SET==='d4c1'||S3?{d4c1:d4c1Measures(c,name,r,{pop,dist,climate,years})}:{}),
  trail:s.history.map(h=>h.year+'|'+h.title),...(D4C2?{drawLog:r.drawLog,
   // HL1 (§12): the state with the housing records' relatedIds left out, and the A + B receipts, must equal the run's without HL1
   stripSha:sha(JSON.stringify({...s,history:s.history.map(({relatedIds,...h})=>/^housing-(underused|vacated|reoccupied)$/.test(h.kind??'')?h:{...h,relatedIds})})),
   receiptSha:sha(JSON.stringify([r.drawLog,r.drawReceipts,r.choiceReceipts],(k,v)=>/^(ms|weightMs)$/.test(k)?undefined:v))}:{})};
}

async function saveAndContinue(c,policy,world,mode){
 const s=world.terrain.review.state,json=JSON.stringify(await prepareReviewSave(world)),restored=await restoreReviewSave(JSON.parse(json));
 check(JSON.stringify(restored.terrain.review.state)===JSON.stringify(s),`${c.id} ${policy} ${mode}: the restored world differs`);
 const to=s.year+SAVE_CONTINUE-SAVE_AFTER,go=async w=>{const d=[];if(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
  const y=(await advanceReviewWorld(w,to-w.terrain.review.state.year,'automatic',{indicators:r=>d.push(r)})).terrain.review.state;return JSON.stringify({y,d});};
 check(await go(world)===await go(restored),`${c.id} ${policy} ${mode}: continuing from the restored world differs`);
 return {status:'ok',policy,mode,year:s.year,pending:!!s.pending,saveBytes:json.length,...(D4C2?{mid:midState(s)}:{})};
}
/** D4c-2: what a save holds in the middle of the recovery (underused blocks, the growth rule's running counter, reoccupations so far). */
const midState=s=>{const b=housingAt(s.housing,s.year).blocks;
 return {underused:b.filter(x=>x.condition==='sound'&&x.use==='underused').length,reoccupied:s.housing?.events.filter(e=>e.kind==='reoccupied').length??0,
  growth:s.observation.sites.map(x=>x.growthRule?(x.growthCount??x.growthTrail?.length??0):null)};};
async function saves(c,policy){
 const out=[];let world=await createReviewWorld(c.seed,policy);
 // #144 stage 2 final: a save in the middle of an excursion (the fifth era's control century 2200..2299; 2350 is on the way back)
 if(SET==='final2'&&!quick){world=await advanceReviewWorld(world,2350,'automatic');while(world.terrain.review.state.pending)world=await chooseReviewWorld(world,'random');
  const d=climateDeviation(world.terrain.review.state.seed,world.terrain.review.state.year);out.push({...await saveAndContinue(c,policy,world,'excursion'),deviation:d});}
 world=await advanceReviewWorld(world,SAVE_AFTER-world.terrain.review.state.year,'automatic');
 if(!world.terrain.review.state.pending)out.push(await saveAndContinue(c,policy,world,'ordinary'));
 // D4c-2: a save in the middle of the recovery: the first year after it with an underused block and a running growth counter
 if(D4C2&&policy.includes('+recovery-d4c2-')){let w=world;for(let n=0;n<(S3?HORIZON:600);n++){const st=w.terrain.review.state;if(st.year>=HORIZON)break;
   if(!st.pending){const m=midState(st);
    // D4c-5 (§4.7): the underused blocks and the running growth counter as two separate save conditions, besides both at once
    if(D4C5&&m.underused>0&&!out.some(x=>x.mode==='mid-underused'))out.push(await saveAndContinue(c,policy,w,'mid-underused'));
    if(D4C5&&m.growth.some(g=>g>0)&&!out.some(x=>x.mode==='mid-growth'))out.push(await saveAndContinue(c,policy,w,'mid-growth'));
    if(m.underused>0&&m.growth.some(g=>g>0)&&!out.some(x=>x.mode==='mid-recovery'))out.push(await saveAndContinue(c,policy,w,'mid-recovery'));
    if(['mid-recovery',...(D4C5?['mid-underused','mid-growth']:[])].every(k=>out.some(x=>x.mode===k)))break;}
   w=st.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,1,'stop');}
  for(const k of ['mid-recovery',...(D4C5?['mid-underused','mid-growth']:[])])if(!out.some(x=>x.mode===k))out.push({status:'none',policy,mode:k});}
 world=await advanceReviewWorld(world,HORIZON-world.terrain.review.state.year,'stop');
 out.push(world.terrain.review.state.pending?await saveAndContinue(c,policy,world,'branch'):{status:'none',policy,mode:'branch'});
 return out;
}

async function runWorld(c,i){
 const row={id:c.id,biome:c.biome,seed:c.seed,runs:{}},t=performance.now();let ref=null;
 for(const [name,policy] of Object.entries(RUNS)){const t1=performance.now();run.observed=null;
  try{const r=await run(c,policy);checkRun(c,name,r);if(name===REF)ref=r.s;
   row.runs[name]={status:'ok',...measure(c,name,r,ref),ms:ms(t1)};
   if(i===0&&SAVED.includes(name)){run.observed=null;const again=(await run(c,policy)).s;check(JSON.stringify(again)===JSON.stringify(r.s),`${c.id} ${name}: not deterministic`);
    // D4c-0: the observers change nothing: the same world advanced with no observer at all
    if(SET==='d4c0'){let w=await createReviewWorld(c.seed,policy);while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const st=w.terrain.review.state;w=st.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,HORIZON-st.year,'automatic');}
     check(JSON.stringify(w.terrain.review.state)===JSON.stringify(r.s),`${c.id} ${name}: observing changed the world`);}}
  }catch(e){check(false,`${c.id} ${name}: ${e.message}`);row.runs[name]={status:'failed',error:String(e.message)};}
 }
 // A + B: each world's first divergence of the course from its run without the weights (the first record that differs)
 for(const [name,v] of Object.entries(row.runs)){if(!name.endsWith('+AB')||v.status!=='ok')continue;const base=row.runs[name.slice(0,-3)];if(base?.status!=='ok')continue;
  let k=0;while(k<v.trail.length&&k<base.trail.length&&v.trail[k]===base.trail[k])k++;
  v.ab.firstDivergence=k<Math.max(v.trail.length,base.trail.length)?Math.min(...[v.trail[k],base.trail[k]].filter(Boolean).map(x=>Number(x.split('|')[0]))):null;}
 // D4c-2: each run's first divergence from base: the first record that differs (and its kind), and the first year whose
 // event draw (probability, drawn, selected) differs. The draws must not differ before the records do.
 if(D4C2){for(const [name,v] of Object.entries(row.runs)){const refName=S3?(name.endsWith('+H1')?name.slice(0,-3):'base+EA'):name.endsWith('+AB')?'base+AB':D4C5&&name.endsWith('+EA')?'base+EA':'base',base=row.runs[refName];if(name===refName||v.status!=='ok'||base?.status!=='ok')continue;
  let k=0;while(k<v.trail.length&&k<base.trail.length&&v.trail[k]===base.trail[k])k++;
  // D4c-5: at the first index that differs, the earlier of the two records (either run may have the record the other lacks)
  const t=k<Math.max(v.trail.length,base.trail.length)?[v.trail[k],base.trail[k]].filter(Boolean).sort((x,y)=>Number(x.split('|')[0])-Number(y.split('|')[0]))[0]:null;
  // D4c-5 stage 3: H1 changes the draw probability itself (by rule, before anything differs): against the run without H1
  // the draws are compared by their outcome (drawn, selected), and the first year of a different probability is kept apart
  const h1=S3&&name.endsWith('+H1'),keyOf=e=>JSON.stringify(h1?[e[0],e[2],e[3]]:e.slice(0,4));
  let j=0;while(j<v.drawLog.length&&j<base.drawLog.length&&keyOf(v.drawLog[j])===keyOf(base.drawLog[j]))j++;
  const dy=j<Math.max(v.drawLog.length,base.drawLog.length)?(v.drawLog[j]??base.drawLog[j])[0]:null,ty=t?Number(t.split('|')[0]):null;
  let pj=0;if(h1)while(pj<v.drawLog.length&&pj<base.drawLog.length&&v.drawLog[pj][1]===base.drawLog[pj][1])pj++;
  v.d4c2.divergence={recordYear:ty,record:t?t.split('|')[1]:null,drawYear:dy,...(h1?{probabilityYear:pj<Math.min(v.drawLog.length,base.drawLog.length)?v.drawLog[pj][0]:null}:{})};
  check(dy===null||ty!==null&&dy>=ty,`${c.id} ${name}: the event draws diverge (${dy}) before the records (${ty})`);}
  // HL1: the world, the RNG, the events, the choices, the episodes and the experience weights are those of the run without it
  for(const [name,v] of Object.entries(row.runs)){if(!name.includes('-hl1')||v.status!=='ok')continue;const o=row.runs[name.replace('-hl1','')];if(o?.status!=='ok')continue;
   v.d4c2.hl1Same={state:v.stripSha===o.stripSha,receipts:v.receiptSha===o.receiptSha,records:JSON.stringify(v.trail)===JSON.stringify(o.trail)};
   check(v.stripSha===o.stripSha&&v.receiptSha===o.receiptSha,`${c.id} ${name}: HL1 changed more than the housing records' relatedIds`);}}
 for(const v of Object.values(row.runs)){delete v.stripSha;delete v.receiptSha;}
 for(const v of Object.values(row.runs)){delete v.trail;delete v.drawLog;}
 if(c.rank===0)try{row.saves=[];for(const k of SAVED)row.saves.push(...await saves(c,RUNS[k]));}catch(e){check(false,`${c.id} save: ${e.message}`);row.saves=[{status:'failed',error:String(e.message)}];}
 row.status='ok';
 console.log(c.id,'seed',c.seed,ms(t)+'ms',Object.entries(row.runs).map(([k,v])=>v.status!=='ok'?`${k}:FAILED`:`${k}:${v.population.end}/${v.shortageShare}/${v.districts.emptied}+${v.districts.resettled}`).join(' '));
 return row;
}

let worlds=[];
if(merge){for(let i=0;i<merge;i++){const part=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));worlds.push(...part.worlds);failures.push(...part.failures);}
 const order=new Map(cases.map((c,i)=>[c.id,i]));worlds.sort((x,y)=>order.get(x.id)-order.get(y.id));}
else{for(const [i,c] of cases.entries())if(i%shards===shard)worlds.push(await runWorld(c,i));
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({worlds,failures}));
  console.log(JSON.stringify({type:'issue40-d4b2-shard',shard,failures:failures.length,worlds:worlds.length}));if(failures.length)process.exitCode=1;process.exit();}}

const cv=a=>{const m=mean(a);return m?r3(Math.sqrt(a.reduce((x,v)=>x+(v-m)**2,0)/a.length)/m):null;};
const refKinds=new Set(worlds.flatMap(w=>w.runs[REF]?.status==='ok'?Object.keys(w.runs[REF].kinds):[]));
function summaryOf(name){
 const ok=worlds.filter(w=>w.runs[name]?.status==='ok'),R=w=>w.runs[name],pick=f=>distribution(ok.map(w=>f(R(w))).filter(x=>x!==null&&x!==undefined&&Number.isFinite(x)));
 const coh={};for(const w of ok)for(const [k,t] of Object.entries(R(w).cohesion.sources)){const o=coh[k]??={gain:0,loss:0};o.gain+=t.gain;o.loss+=t.loss;}
 const periods=(f,kind)=>{const ps=ok.flatMap(w=>f(R(w)).filter(p=>!kind||p.kind===kind));return {worlds:ok.filter(w=>f(R(w)).some(p=>!kind||p.kind===kind)).length,periods:ps.length,years:distribution(ps.map(p=>p.years)),continuing:ps.filter(p=>p.continuing).length,median:distribution(ps.map(p=>p.median))};};
 return {worlds:ok.length,failed:worlds.filter(w=>w.runs[name]?.status==='failed').map(w=>({id:w.id,error:w.runs[name].error})),
  population:{end:pick(r=>r.population.end),late:pick(r=>r.population.late),cv:Object.fromEntries(CV_YEARS.map(y=>[y,cv(ok.map(w=>R(w).population.at[y]))])),lateCv:cv(ok.map(w=>R(w).population.late)),
   landRatioLate:pick(r=>r.population.landRatioLate),districtLandLate:[0,1,2].map(i=>pick(r=>r.population.districtLandLate[i])),
   floorWorlds:ok.filter(w=>R(w).population.floorYears>0).length,floorYears:pick(r=>r.population.floorYears),floorAddedWorlds:ok.filter(w=>R(w).population.floorAdded>0).length,floorAdded:pick(r=>r.population.floorAdded)},
  districts:{emptyWorlds:ok.filter(w=>R(w).districts.emptyYears.some(v=>v>0)).length,emptyYears:pick(r=>r.districts.emptyYears.reduce((a,b)=>a+b,0)),emptied:pick(r=>r.districts.emptied),emptiedByDecline:pick(r=>r.districts.emptiedByDecline),resettled:pick(r=>r.districts.resettled),
   stalls:pick(r=>r.districts.stalls),growthLoss:pick(r=>r.districts.growthLoss),minPeople:[0,1,2].map(i=>pick(r=>r.districts.minPeople[i])),shares:[0,1,2].map(i=>pick(r=>r.districts.shares?.[i]))},
  famine:{count:pick(r=>r.famine.count),loss:pick(r=>r.famine.loss),lossShareOfGrowthLoss:pick(r=>r.districts.growthLoss?r3(r.famine.loss/(r.famine.loss+r.districts.growthLoss)):null)},
  coverage:pick(r=>r.coverage),shortageShare:pick(r=>r.shortageShare),
  food:Object.fromEntries(['mean','below30','at100','coverageCorr'].map(k=>[k,pick(r=>r.food[k])])),
  cohesion:{mean:pick(r=>r.cohesion.mean),below30:pick(r=>r.cohesion.below30),sources:Object.fromEntries(Object.entries(coh).map(([k,o])=>[k,{gain:Math.round(o.gain/ok.length),loss:Math.round(o.loss/ok.length)}]).sort((a,b)=>(b[1].gain+b[1].loss)-(a[1].gain+a[1].loss)).slice(0,12))},
  indicators:Object.fromEntries(['knowledge','exchange','culture'].map(k=>[k,pick(r=>r.indicators[k])])),
  draws:{probability:pick(r=>r.draws.probability),decisions:pick(r=>r.draws.decisions)},dispersion:pick(r=>r.dispersion),unclassified:pick(r=>r.unclassified),
  settlement:{scale:[0,1,2].map(i=>pick(r=>r.settlement.scale[i])),kinds:Object.fromEntries(['building-abandoned','building-reused','building-built','housing-vacated','housing-reused','society-practice-lost','settlement-scale'].map(k=>[k,pick(r=>r.settlement.kinds[k])]))},
  // with emptying: the same world's changes against p134 (economy, practices, buildings, housing, scale)
  withEmptying:(()=>{const e=ok.filter(w=>R(w).districts.emptied>0&&w.runs[REF]?.status==='ok');return {worlds:e.length,...Object.fromEntries(['building-abandoned','building-reused','housing-vacated','society-practice-lost','settlement-scale'].map(k=>[k,distribution(e.map(w=>R(w).settlement.kinds[k]-w.runs[REF].settlement.kinds[k]))]))};})(),
  smallStable:Object.fromEntries(['small-from-start','after-decline','other'].map(k=>[k,periods(r=>r.smallStable,k)])),
  localStable:periods(r=>r.localStable),
  // D4b-2: the land, the decline conditions, the population over time, the rounding, the supports, the empty periods
  land:{capacityLate:pick(r=>r.population.capacityLate),capacityCv:cv(ok.map(w=>R(w).population.capacityLate)),
   popCapacityCorr:r3(corr(ok.map(w=>R(w).population.late),ok.map(w=>R(w).population.capacityLate))),
   land:[0,1,2].map(i=>pick(r=>r.population.land[i])),riverYield:pick(r=>r.population.yield[0]),meanRiverYieldFactor:r3(mean(ok.map(w=>R(w).population.yield[0]/1.2)))},
  decline:[0,1,2].map(i=>Object.fromEntries(['mean','sd','below90','shortageLongest','abandonOrUnderused','vacated','contraction75','strainLongest','recoveryYears'].map(k=>[k,pick(r=>r.decline[i][k])]))),
  series:{...Object.fromEntries(['withinCv','convergence','maxFall100','recoverIn','centuryRange','foodSd','foodP10','foodP90'].map(k=>[k,pick(r=>r.series[k])])),
   unrecovered:ok.filter(w=>R(w).series.maxFallAt!==null&&R(w).series.recoverIn===null).length,districtCv:[0,1,2].map(i=>pick(r=>r.series.districtCv[i]))},
  rounding:{bySize:[0,1,2,3].map(k=>{const xs=ok.map(w=>R(w).rounding.bySize[k]);const sum=f=>xs.reduce((a,x)=>a+f(x),0);
   return {size:xs[0]?.size,lossYears:sum(x=>x.lossYears),lossRatio:pick(r=>r.rounding.bySize[k].lossRatio),lossStall:sum(x=>x.lossStall),gainYears:sum(x=>x.gainYears),gainRatio:pick(r=>r.rounding.bySize[k].gainRatio),gainStall:sum(x=>x.gainStall)};}),
   emptiedByRounding:ok.reduce((a,w)=>a+R(w).rounding.emptiedByRounding,0)},
  supports:Object.fromEntries(['tradeShare','archive','practicesActive','exchange','knowledge'].map(k=>[k,pick(r=>r.supports[k])])),
  emptyPeriods:(()=>{const ps=ok.flatMap(w=>R(w).emptyPeriods.flatMap((x,i)=>x.map(([a,b])=>({district:i,years:b-a+1,continuing:b===HORIZON}))));
   return {worlds:ok.filter(w=>R(w).emptyPeriods.some(x=>x.length)).length,periods:ps.length,byDistrict:[0,1,2].map(i=>ps.filter(p=>p.district===i).length),years:distribution(ps.map(p=>p.years)),continuing:ps.filter(p=>p.continuing).length};})(),
  episodes:Object.fromEntries(['food','trade','recovery','society'].map(k=>[k,pick(r=>r.episodes[k]??0)])),
  legacies:{active:pick(r=>r.legacies.active),formed:pick(r=>r.legacies.formed)},
  events:Object.fromEntries(['fish','fishing_ban','navigation','first_port','famine','disease','migration'].map(k=>[k,pick(r=>r.events[k])])),
  small:[0,1,2].map(i=>({min:pick(r=>r.small[i].min),under2000Worlds:ok.filter(w=>R(w).small[i].under2000>0).length,under2000Years:pick(r=>r.small[i].under2000),under500Worlds:ok.filter(w=>R(w).small[i].under500>0).length,lateCoverage:pick(r=>r.small[i].lateCoverage)})),
  byBiome:Object.fromEntries([...new Set(ok.map(w=>w.biome))].map(b=>{const ws=ok.filter(w=>w.biome===b);return [b,{late:distribution(ws.map(w=>R(w).population.late)),
   shares:[0,1,2].map(i=>r3(mean(ws.map(w=>R(w).districts.shares?.[i]??0)))),floorWorlds:ws.filter(w=>R(w).population.floorYears>0).length,emptied:ws.reduce((a,w)=>a+R(w).districts.emptied+R(w).districts.emptiedByDecline,0),
   kappa:[0,1,2].map(i=>{const v=ws.map(w=>R(w).population.basis.climate?.kappa[i]).filter(x=>x!==undefined);return v.length?r3(mean(v)):null;}),
   minDistrict:[0,1,2].map(i=>Math.min(...ws.map(w=>R(w).small[i].min)))}];})),
  climateCorr:(()=>{const ws=ok.filter(w=>R(w).population.basis.climate);if(!ws.length)return null;const s=w=>{const c=R(w).population.basis.climate;return mean(c.kappa);};
   return {popKappa:r3(corr(ws.map(w=>R(w).population.late),ws.map(s))),popCapacity:r3(corr(ws.map(w=>R(w).population.late),ws.map(w=>R(w).population.capacityLate))),
    riverYieldKappa:r3(corr(ws.map(w=>R(w).population.yield[0]),ws.map(w=>R(w).population.basis.climate.kappa[0])))};})(),
  final:{scaleYears:[0,1,2].map(i=>[0,1,2,3].map(k=>pick(r=>r.scaleYears?.[i]?.[k]))),lateMin:[0,1,2].map(i=>pick(r=>r.lateMin?.[i])),
   crossings20k:pick(r=>r.crossings20k),minPopLate:pick(r=>r.minPopLate),under20kWorlds:ok.filter(w=>R(w).under20kYears>0).length,
   smallStableDetail:ok.flatMap(w=>R(w).smallStable.map(p=>({id:w.id,seed:w.seed,...p,crossings20k:R(w).crossings20k,lateMin:R(w).lateMin}))),
   localStableDetail:ok.flatMap(w=>R(w).localStable.map(p=>({id:w.id,...p}))),
   // L1 × #144 on the river where water matters (desert, steppe): each one's share of the river's capacity and yield
   overlap:Object.fromEntries(['desert','steppe'].map(b=>{const ws=ok.filter(w=>w.biome===b&&R(w).population.basis.climate);if(!ws.length)return [b,null];
    const arable=ws.map(w=>R(w).population.basis.arable[0]/23517.4),yieldF=ws.map(w=>R(w).population.yield[0]/1.2),kappa=ws.map(w=>R(w).population.basis.climate.kappa[0]);
    return [b,{worlds:ws.length,arableRatio:r3(mean(arable)),yieldFactor:r3(mean(yieldF)),kappa:r3(mean(kappa)),corrYieldKappa:r3(corr(yieldF,kappa)),
     logShare:{arable:r3(mean(arable.map(Math.log))),yield:r3(mean(yieldF.map(Math.log))),kappa:r3(mean(kappa.map(Math.log)))},riverShare:r3(mean(ws.map(w=>R(w).districts.shares?.[0]??0)))}];}))},
  climate:(()=>{const xs=ok.map(w=>R(w).climate).filter(Boolean);if(!xs.length)return null;const ex=xs.flatMap(x=>x.excursions);
   return {yearly:[0,1,2].map(i=>Object.fromEntries(['maxAbs','meanAbs','maxRel','yearsAtKappaMin','minKappa'].map(k=>[k,distribution(xs.map(x=>x.yearly[i][k]))]))),
    kappaMinWorlds:xs.filter(x=>x.yearly.some(d=>d.yearsAtKappaMin>0)).length,
    follow:{lag:distribution(xs.map(x=>x.follow.lag).filter(v=>v!==null)),corr:distribution(xs.map(x=>x.follow.corr))},
    byKind:Object.fromEntries(['dry','wet','cold','hot'].map(k=>{const e=ex.filter(x=>x.kind===k);return [k,{n:e.length,fall:distribution(e.map(x=>x.fall)),rise:distribution(e.map(x=>x.rise)),troughLag:distribution(e.map(x=>x.troughLag)),
     unrecovered:e.filter(x=>x.recoveredIn===null&&x.fall<-.1).length,recoveredIn:distribution(e.filter(x=>x.fall<-.1).map(x=>x.recoveredIn).filter(v=>v!==null)),
     practicesLost:e.filter(x=>x.after300.practices[1]<x.after300.practices[0]).length,inhabitedLost:e.filter(x=>x.after300.inhabited[1]<x.after300.inhabited[0]).length}];})),
    extremes:ok.flatMap(w=>(R(w).climate?.excursions??[]).filter(x=>x.extreme).map(x=>({id:w.id,seed:w.seed,year:x.year,kind:x.kind,fall:x.fall,troughLag:x.troughLag,recoveredIn:x.recoveredIn,states:x.states,...x.extreme}))),
    losses:Object.fromEntries(['dry','wet','cold','hot'].map(k=>{const e=ex.filter(x=>x.kind===k&&x.fall<-.1);const dur=f=>e.filter(x=>f(x.states.trough,x.states.start)).length,kept=f=>e.filter(x=>f(x.states.after,x.states.start)).length;
     return [k,{n:e.length,practicesLostDuring:dur((a,b)=>a.practices<b.practices),practicesLostAfter300:kept((a,b)=>a.practices<b.practices),moreRuinedDuring:dur((a,b)=>a.ruined>b.ruined),moreRuinedAfter300:kept((a,b)=>a.ruined>b.ruined),
      scaleDownDuring:dur((a,b)=>a.scale<b.scale),scaleDownAfter300:kept((a,b)=>a.scale<b.scale),housingDownDuring:dur((a,b)=>a.housing<b.housing),housingDownAfter300:kept((a,b)=>a.housing<b.housing)}];})),
    unrecoveredDetail:ok.flatMap(w=>(R(w).climate?.excursions??[]).filter(x=>x.recoveredIn===null&&x.fall<-.1).map(x=>({id:w.id,...x}))).slice(0,40),
    shareRange:[0,1,2].map(i=>distribution(xs.map(x=>x.shareRange[i]))),rhythm:{all:distribution(xs.map(x=>x.rhythm.all)),regional:distribution(xs.map(x=>x.rhythm.regional))},
    overlap:{gainDry:distribution(xs.map(x=>x.overlap.gainDry)),gainElse:distribution(xs.map(x=>x.overlap.gainElse)),droughtCorr:distribution(xs.map(x=>x.overlap.droughtCorr)),gainCorr:distribution(xs.map(x=>x.overlap.gainCorr))}};})(),
  ab:(()=>{const xs=ok.map(w=>R(w).ab).filter(Boolean);if(!xs.length)return null;const sum=f=>xs.reduce((a,x)=>a+f(x),0);
   return {a:{opportunities:sum(x=>x.a.opportunities),applied:sum(x=>x.a.applied),shareChange:distribution(xs.map(x=>x.a.shareChange).filter(v=>v!==null)),direct:sum(x=>x.a.direct),unmappedSwaps:sum(x=>x.a.unmappedSwaps),
     worldsDirect:xs.filter(x=>x.a.direct>0).length,firstApplied:distribution(xs.map(x=>x.a.firstApplied).filter(v=>v!==null)),firstDirect:distribution(xs.map(x=>x.a.firstDirect).filter(v=>v!==null))},
    b:{presented:sum(x=>x.b.presented),withExperience:sum(x=>x.b.withExperience),applied:sum(x=>x.b.applied),shareChange:distribution(xs.map(x=>x.b.shareChange).filter(v=>v!==null)),direct:sum(x=>x.b.direct),unmappedSwaps:sum(x=>x.b.unmappedSwaps),
     worldsDirect:xs.filter(x=>x.b.direct>0).length,firstApplied:distribution(xs.map(x=>x.b.firstApplied).filter(v=>v!==null)),firstDirect:distribution(xs.map(x=>x.b.firstDirect).filter(v=>v!==null))},
    firstDivergence:distribution(xs.map(x=>x.firstDivergence).filter(v=>v!==null&&v!==undefined)),worldsDiverged:xs.filter(x=>x.firstDivergence!==null&&x.firstDivergence!==undefined).length};})(),
  d4c:(()=>{const xs=ok.map(w=>R(w).d4c).filter(Boolean);if(!xs.length)return null;const sum=(f)=>xs.reduce((a,x)=>a+(f(x)??0),0),dist_=f=>distribution(xs.map(f).filter(v=>v!==null&&v!==undefined&&Number.isFinite(v)));
   const phases=['normal','pre','decline','recovery'];
   return {hardship:Object.fromEntries(phases.map(ph=>[ph,Object.fromEntries(['years','food55','food40','coh55','coh40','drought','epidemic','probability','drawRate','eventRate'].map(k=>[k,dist_(x=>x.hardship[ph]?.[k])]))])),
    cohesion:Object.fromEntries(['base','population','famine','clampLoss','events','decisions','clampedYears','at100'].map(k=>[k,dist_(x=>x.cohesion[k])])),
    housing:{transitions:xs.reduce((o,x)=>{for(const [k,v] of Object.entries(x.housing.transitions))o[k]=(o[k]??0)+v;return o;},{}),atEnd:xs.reduce((o,x)=>{for(const [k,v] of Object.entries(x.housing.atEnd))o[k]=(o[k]??0)+v;return o;},{}),
     dwellMedian:Object.fromEntries([...new Set(xs.flatMap(x=>Object.keys(x.housing.dwell)))].map(k=>[k,dist_(x=>x.housing.dwell[k]?.median)]))},
    scale:[0,1,2].map(i=>Object.fromEntries(['years','atMax','pop','facility','trade','coverage','multiple','allMetRunShort','longestRun'].map(k=>[k,dist_(x=>x.scale[i][k])]))),
    practices:Object.fromEntries(['rooted','lost','inherited','reRooted','activeAtEnd'].map(k=>[k,sum(x=>x.practices[k])])),
    institutions:Object.fromEntries(['formed','lost','reFormed','activeAtEnd'].map(k=>[k,sum(x=>x.institutions[k])])),
    branches:Object.fromEntries(Object.keys(xs[0].branches).map(k=>[k,Object.fromEntries(['held','presented','gap','interval','order'].map(q=>[q,sum(x=>x.branches[k][q])]))])),
    statuses:xs.reduce((o,x)=>{for(const [k,v] of Object.entries(x.statuses))o[k]=(o[k]??0)+v;return o;},{}),
    chronicle:{civilization:{perCentury:dist_(x=>x.chronicle.civilization.perCentury),dispersion:dist_(x=>x.chronicle.civilization.dispersion)},regional:{perCentury:dist_(x=>x.chronicle.regional.perCentury),dispersion:dist_(x=>x.chronicle.regional.dispersion)},
     byPhase:Object.fromEntries(phases.map(ph=>[ph,{civilizationPer100:dist_(x=>x.chronicle.byPhase[ph]?.civilizationPer100),regionalPer100:dist_(x=>x.chronicle.byPhase[ph]?.regionalPer100)}]))}};})(),
  d4c1:(()=>{const xs=ok.map(w=>R(w).d4c1).filter(Boolean);if(!xs.length)return null;const dist_=f=>distribution(xs.map(f).filter(v=>v!==null&&v!==undefined&&Number.isFinite(v)));
   const groupOf=g=>{const keys=[...new Set(xs.flatMap(x=>Object.keys(x[g])))];return Object.fromEntries(keys.map(k=>[k,{B:dist_(x=>x[g][k]?.B),B02:dist_(x=>x[g][k]?.B02),B05:dist_(x=>x[g][k]?.B05),probability:dist_(x=>x[g][k]?.probability),
    eventsPer100:dist_(x=>x[g][k]?.eventsPer100),cats:Object.fromEntries(Object.keys(CAT).concat('other').map(q=>[q,{per100:dist_(x=>x[g][k]?.cats[q]?.per100??(x[g][k]?0:null)),share:dist_(x=>x[g][k]?.cats[q]?.share??(x[g][k]?0:null))}])),
    famine:xs.reduce((a,x)=>a+(x[g][k]?.famine??0),0),dispute:xs.reduce((a,x)=>a+(x[g][k]?.dispute??0),0),migration:xs.reduce((a,x)=>a+(x[g][k]?.migration??0),0),
    w1:xs.some(x=>x[g][k]?.w1)?{draws:xs.reduce((a,x)=>a+(x[g][k]?.w1?.draws??0),0),changed:xs.reduce((a,x)=>a+(x[g][k]?.w1?.changed??0),0),target:xs.reduce((a,x)=>a+(x[g][k]?.w1?.target??0),0),swap:xs.reduce((a,x)=>a+(x[g][k]?.w1?.swap??0),0),
     shareBefore:dist_(x=>x[g][k]?.w1?.shareBefore),shareAfter:dist_(x=>x[g][k]?.w1?.shareAfter)}:null}]));};
   const cr=xs.flatMap(x=>x.crises);
   return {byPhase:groupOf('byPhase'),byWindow:groupOf('byWindow'),loss:{growth:dist_(x=>x.loss.growth),events:dist_(x=>x.loss.events),eventShare:dist_(x=>x.loss.events/Math.max(1,x.loss.events+x.loss.growth))},
    lossDecline:{growth:dist_(x=>x.lossByPhase.decline?.growth),events:dist_(x=>x.lossByPhase.decline?.events)},
    cohesion:Object.fromEntries(['normal','pre','decline','recovery'].map(k=>[k,{mean:dist_(x=>x.cohesion[k]?.mean),under55:dist_(x=>x.cohesion[k]?.under55)}])),
    crises:{n:cr.length,under90:distribution(cr.map(x=>x.under90)),unrecovered:cr.filter(x=>x.recoveredIn===null).length,fall:distribution(cr.map(x=>x.fall))}};})(),
  d4c2:(()=>{const xs=ok.map(w=>R(w).d4c2).filter(Boolean);if(!xs.length)return null;const sum=f=>xs.reduce((a,x)=>a+(f(x)??0),0),dist_=f=>distribution(xs.map(f).filter(v=>v!==null&&v!==undefined&&Number.isFinite(v)));
   const add=f=>xs.reduce((o,x)=>{for(const [k,v] of Object.entries(f(x)))o[k]=(o[k]??0)+v;return o;},{}),tr=xs.flatMap(x=>x.troughs);
   const comp=k=>{const dec=tr.filter(t=>t[k].status!=='unchanged');return {decreased:dec.length,back:dec.filter(t=>t[k].status==='back').length,notWithin300:dec.filter(t=>t[k].status==='not-within-300').length,censored:dec.filter(t=>t[k].status==='censored').length,
    backRate:dec.filter(t=>t[k].status!=='censored').length?r3(dec.filter(t=>t[k].status==='back').length/dec.filter(t=>t[k].status!=='censored').length):null,years:distribution(dec.filter(t=>t[k].status==='back').map(t=>t[k].years))};};
   // the same trough (world, district, trough year within 10) in the base run: its status there and here, per component
   // D4c-5 (Human review ①): one to one. Each district's pairs within 10 years are taken nearest first; a tie goes to the
   // earlier base trough, then the earlier trough here; each trough is used once. Unmatched counted on both sides.
   const baseKey=S3?(name.endsWith('+H1')?name.slice(0,-3):'base+EA'):name.endsWith('+AB')?'base+AB':D4C5&&name.endsWith('+EA')?'base+EA':'base',matched=name===baseKey||!RUNS[baseKey]?null:(()=>{const out={};
    const pairsOf=(a,b)=>{const cand=[];a.forEach((t,i)=>b.forEach((u,j)=>{if(u.district===t.district&&Math.abs(u.trough-t.trough)<=10)cand.push([Math.abs(u.trough-t.trough),u.trough,t.trough,i,j]);}));
     cand.sort((x,y)=>x[0]-y[0]||x[1]-y[1]||x[2]-y[2]);const ua=new Set(),ub=new Set(),p=[];let ties=0;
     for(const [d,,,i,j] of cand){if(ua.has(i)||ub.has(j))continue;if(cand.some(x=>x!==undefined&&x[0]===d&&((x[3]===i&&x[4]!==j&&!ub.has(x[4]))||(x[4]===j&&x[3]!==i&&!ua.has(x[3])))))ties++;ua.add(i);ub.add(j);p.push([i,j]);}
     return {p,unA:a.length-ua.size,unB:b.length-ub.size,ties};};
    for(const k of ['people','occupied','intact','scale']){const m={pairs:0,unmatched:0,unmatchedBase:0,ties:0,cross:{}};
     for(const w of ok){const b=w.runs[baseKey];if(b?.status!=='ok'||!b.d4c2)continue;const T=R(w).d4c2.troughs,U=b.d4c2.troughs,q=pairsOf(T,U);
      m.unmatched+=q.unA;m.unmatchedBase+=q.unB;m.ties+=q.ties;
      for(const [i,j] of q.p){const t=T[i],u=U[j];m.pairs++;const key=u[k].status+'>'+t[k].status;m.cross[key]=(m.cross[key]??0)+1;}}
     out[k]=m;}return out;})();
   const perDwell=i=>[0,1,2,3].map(q=>{const yrs=sum(x=>x.scale[i].years[q]);return yrs?r3(1000*sum(x=>x.scale[i].downsFrom[q])/yrs):null;});
   return {matchedTroughs:matched,
    scaleDetail:[0,1,2].map(i=>({downPop:sum(x=>x.scale[i].downPop),downCov:sum(x=>x.scale[i].downCov),downBoth:sum(x=>x.scale[i].downBoth),rebound:sum(x=>x.scale[i].rebound),
     downsFrom:[0,1,2,3].map(q=>sum(x=>x.scale[i].downsFrom[q])),downsPer1000Years:perDwell(i),stay:[0,1,2,3].map(q=>distribution(xs.flatMap(x=>x.scale[i].stays[q]))),
     repeatDistricts:xs.filter(x=>x.scale[i].ups>=2&&x.scale[i].downs>=2).length,shortStays:xs.reduce((a,x)=>a+x.scale[i].stays.flat().filter(v=>v<50).length,0)})),
    housingDetail:{ratioRp:distribution(xs.flatMap(x=>x.housing.ratioRp)),why:add(x=>x.housing.why),plotHold:sum(x=>x.housing.plotHold),spareYears:sum(x=>x.housing.spareYears),hl1Links:sum(x=>x.housing.hl1Links)},
    housing:{reoccupied:sum(x=>x.housing.reoccupied),ratio:distribution(xs.flatMap(x=>x.housing.ratio)),transitions:add(x=>x.housing.transitions),exits:add(x=>x.housing.exits),stays:sum(x=>x.housing.stays),
     stayLength:distribution(xs.flatMap(x=>x.housing.stayLength)),blockedR1:add(x=>x.housing.blockedR1),blockedRp:add(x=>x.housing.blockedRp),built:sum(x=>x.housing.built),builtWithSpare:sum(x=>x.housing.builtWithSpare),
     holds:add(x=>x.housing.holds),stallYears:[0,1,2].map(i=>sum(x=>x.housing.stallYears[i])),stallWorlds:xs.filter(x=>x.housing.stallYears.some(v=>v>0)).length,atEnd:add(x=>x.housing.atEnd),
     perLived:[0,1,2].map(i=>dist_(x=>x.housing.perLived[i])),perOccupied:[0,1,2].map(i=>dist_(x=>x.housing.perOccupied[i]))},
    scale:[0,1,2].map(i=>({ups:sum(x=>x.scale[i].ups),downs:sum(x=>x.scale[i].downs),flutter:sum(x=>x.scale[i].flutter),years:[0,1,2,3].map(k=>sum(x=>x.scale[i].years[k]))})),
    troughs:{n:tr.length,censored:tr.filter(t=>t.censored).length,fall:distribution(tr.map(t=>t.fall)),people:comp('people'),occupied:comp('occupied'),intact:comp('intact'),scale:comp('scale')},
    records:{reoccupied:sum(x=>x.records.reoccupied),scale:sum(x=>x.records.scale)},
    divergence:xs[0].divergence===undefined?null:{worlds:xs.filter(x=>x.divergence?.recordYear!=null).length,recordYear:dist_(x=>x.divergence?.recordYear),drawWorlds:xs.filter(x=>x.divergence?.drawYear!=null).length,drawYear:dist_(x=>x.divergence?.drawYear),
     drawAfterRecord:dist_(x=>x.divergence?.drawYear!=null?x.divergence.drawYear-x.divergence.recordYear:null),probabilityWorlds:xs.filter(x=>x.divergence?.probabilityYear!=null).length,probabilityYear:dist_(x=>x.divergence?.probabilityYear),firstRecord:xs.reduce((o,x)=>{const t=x.divergence?.record;if(t){const k=t.replace(/^(川辺|丘陵|入り江)/,'');o[k]=(o[k]??0)+1;}return o;},{})}};})(),
  kindsNotInP134:[...new Set(ok.flatMap(w=>Object.keys(R(w).kinds).filter(k=>!refKinds.has(k))))].sort()};
}
const results={issue:40,stage:'D4b',measureId:MEASURE_ID,quick,horizon:HORIZON,runs:RUNS,settings:POPULATION_SETTINGS_D4B,cases:cases.map(c=>({id:c.id,biome:c.biome,seed:c.seed})),
 summary:{worlds:worlds.length,...Object.fromEntries(Object.keys(RUNS).map(k=>[k,summaryOf(k)])),saves:worlds.filter(w=>w.saves).flatMap(w=>w.saves.map(r=>({id:w.id,...r})))},
 worlds:worlds.map(w=>({...w,runs:Object.fromEntries(Object.entries(w.runs).map(([k,v])=>[k,{...v,kinds:undefined}]))})),failures};
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
const resultsJson=JSON.stringify(results,(k,v)=>k==='ms'?undefined:v);
const runtime={startedAt,finishedAt:new Date().toISOString(),totalMs:ms(started),commit,dirtyWorktree:dirty,node:process.version,platform:`${os.platform()} ${os.release()} ${os.arch()}`,cpu:os.cpus()[0]?.model??null};
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({status:failures.length?'FAILED':'PASSED',resultsSha256:sha(resultsJson),runtime,results},null,1)+'\n');
console.log(JSON.stringify({type:SET==='d4c2'?'issue40-d4c2':SET==='d4c2c'?'issue40-d4c2c':SET==='d4c2f'?'issue40-d4c2f-'+GROUP:SET==='d4c1'?'issue40-d4c1':SET==='d4c0'?'issue40-d4c0':SET==='final2'?'issue144-s2-final-'+GROUP:SET==='c2'?'issue144-s2':SET==='c144'?'issue144-s1':SET==='final'?'issue40-d4b-final-'+GROUP:'issue40-d4b2',status:failures.length?'FAILED':'PASSED',failures:failures.length,worlds:worlds.length,resultsSha256:sha(resultsJson),totalMs:runtime.totalMs,out}));
if(failures.length)process.exitCode=1;
