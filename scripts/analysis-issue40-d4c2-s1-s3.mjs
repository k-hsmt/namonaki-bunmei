// Issue #40 D4c-2 (§12 extra check): the troughs whose scale came back within 300 years under S3 and not under S1.
// For each such trough (matched by world, district and trough year within 10), both runs are replayed and, from the
// peak before the trough to 300 years after it, the S1 run is read year by year with the existing conditions of the next
// scale (the same reconstruction as the comparison audit): whether a 22-year stretch of the structural conditions with
// mean coverage ≥ 0.9 occurred (S3 would have risen there on S1's own course), the S1 counter's highest value and the
// years it lost to misses, the resets by structural failure or contraction, and the first year the two runs' district
// population differs (the courses part, so the S3 rise may stand on another course).
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {links} from '../dist/story/regional-economy.js';
const SRC=process.env.D4C2_REPORT??'artifacts/history40-d4c2/report.json',HORIZON=5000;
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
const rep=JSON.parse(await readFile(SRC,'utf8'));
const cases=[];
for(const w of rep.results.worlds){const a=w.runs.s1?.d4c2?.troughs??[],b=w.runs.s3?.d4c2?.troughs??[];
 for(const t of a){if(t.scale.status!=='not-within-300')continue;const u=b.find(u=>u.district===t.district&&Math.abs(u.trough-t.trough)<=10);
  if(u?.scale.status==='back')cases.push({id:w.id,seed:w.seed,district:t.district,peakYear:t.peakYear,trough:t.trough,s3Trough:u.trough,s3Years:u.scale.years,before:t.scale.before,low:t.scale.low});}}
console.log('cases',cases.length);
const memo=new Map();
async function run(seed,k){const key=seed+k;if(memo.has(key))return memo.get(key);const caps=[];let w=await createReviewWorld(seed,BASE+'+recovery-d4c2-'+k);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',{economy:x=>caps.push(x)}):await advanceReviewWorld(w,HORIZON-s.year,'automatic',{economy:x=>caps.push(x)});}
 const r={s:w.terrain.review.state,cap:new Map(caps.map(x=>[x.year,x]))};if(memo.size>4)memo.clear();memo.set(key,r);return r;}
const FLOORS=[0,950,2800,8500];
function read(r,i,from,to){const {s,cap}=r,cov=y=>cap.get(y)?.economy.districts[i].coverage??1,pop=y=>observationAt(s.observation,y).residents[i].population;
 const tradeYears=y=>Math.max(0,...links.map((l,j)=>l.from===i||l.to===i?[...Array(20)].filter((_,q)=>(cap.get(y-q)?.traded[j]??0)>0).length:0));
 let cnt=0,max=0,lost=0,resetStructural=0,resetContraction=0,trail=[],s3Window=null,ups=[];
 for(let y=from;y<=to;y++){const v=siteAt(s.observation.sites,i,y-1),now=siteAt(s.observation.sites,i,y);if(!v?.inhabited||v.scale>=3){cnt=0;trail=[];continue;}
  const f=v.buildings.filter(b=>b.condition==='intact'),has=q=>f.some(b=>b.kind===q),pp=pop(y),cv=cov(y);
  const need=[[1600,['field','hall'],0],[4100,['market','workshop'],3],[12500,['market','workshop'],5]][v.scale];
  const structural=pp>=need[0]&&need[1].every(has)&&!(v.scale===2&&f.filter(b=>b.kind==='workshop').length<2)&&tradeYears(y)>=need[2],contraction=pp<FLOORS[v.scale]||cv<.75;
  if(!structural||contraction){if(cnt>0||trail.length){if(!structural)resetStructural++;else resetContraction++;}cnt=0;trail=[];}
  else{if(cv>=.9)cnt++;else if(cnt>0){cnt--;lost++;}max=Math.max(max,cnt);trail.push(cv);if(trail.length>22)trail.shift();
   if(s3Window===null&&trail.length===22&&trail.reduce((a,b)=>a+b,0)/22>=.9&&cv>=.9)s3Window=y;}
  if(now&&now.scale!==v.scale){if(now.scale>v.scale)ups.push(y);cnt=0;trail=[];}}
 return {s1Max:max,s1Lost:lost,resetStructural,resetContraction,s3WindowOnThisCourse:s3Window,ups};}
const out=[];
for(const c of cases){const a=await run(c.seed,'s1'),b=await run(c.seed,'s3'),to=Math.min(HORIZON,c.trough+300);
 const rs1=read(a,c.district,c.peakYear,to),rs3=read(b,c.district,c.peakYear,to);
 let part=null;for(let y=0;y<=to;y++){const p=observationAt(a.s.observation,y).residents.map(x=>x.population).join(),q=observationAt(b.s.observation,y).residents.map(x=>x.population).join();if(p!==q){part=y;break;}}
 const cause=rs1.s3WindowOnThisCourse!==null?'S1 counter lost to misses (an S3 window on S1\'s own course)':part!==null&&part<c.trough+(c.s3Years??0)?'the courses part before the S3 rise':'other';
 const row={...c,s1:rs1,s3:{ups:rs3.ups},coursesPart:part,cause};out.push(row);console.log(JSON.stringify(row));}
const by={};for(const r of out)by[r.cause]=(by[r.cause]??0)+1;
await mkdir('artifacts/history40-d4c2-analysis',{recursive:true});
await writeFile('artifacts/history40-d4c2-analysis/s1-s3.json',JSON.stringify({source:SRC,cases:out.length,byCause:by,rows:out},null,1)+'\n');
console.log(JSON.stringify(by));
