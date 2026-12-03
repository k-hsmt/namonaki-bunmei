/**
 * Issue #40 D4c-2 (survey of the current rules; no rule changes; docs/issue40-d4c2-design.md §2): housing, settlement
 * scale and slow shrinking on the base (p134-L1-up-C2), 70 worlds to 5000, read-only observers. The alternative scale
 * counters are read on the same series (analysis only; nothing is fed back).
 *
 *   npm run build && node scripts/audit-issue40-d4c2-survey.mjs   →  artifacts/history40-d4c2-survey/report.json
 *   Env: HISTORY40_D4C2S_QUICK=1 (2 worlds to 1500), HISTORY40_D4C2S_SHARD=i/n and HISTORY40_D4C2S_MERGE=n.
 *
 *  A. housing, per district: the blocks by state each year (occupied / underused / vacant: sound; damaged; ruined);
 *     each underused stay (its context at entry, how it ended, the years the district could have used it again, the
 *     years its people were back to the level at entry); the people per lived-in block; new blocks built while sound
 *     underused or vacant blocks stood.
 *  B. scale, per district below the largest scale: the missing conditions each year (people, facilities, trade,
 *     coverage < 0.9; coverage in 0.85..0.9 apart); scale changes and, for a fall, the years of each condition in the
 *     18 (people under the floor, coverage < 0.75; 9 or more of one and fewer of the other names it, else both);
 *     per waiting period (between actual changes) the first year each counter would reach its threshold:
 *       current  22 years in a row (the rule);
 *       S1       +1 in a year of coverage ≥ 0.9, −1 (floor 0) otherwise, while the structural conditions hold;
 *       S2       22 of the last 30 years at coverage ≥ 0.9 within one continuous structural period;
 *       S3       the structural conditions held for 22 years and the 22-year mean coverage ≥ 0.9.
 *     (D4c-2 review §10.3: S1–S3 reset when the structural conditions fail and in a contraction year, all counters reset
 *     on a scale change and when uninhabited, and fire only in a year that itself meets the conditions; the counters
 *     run from year 1.) The check: the current counter fires in the year of each actual rise, and only then.
 *  D. slow shrinking: per district and 100-year window (every 50 years, from ≥ 1,000 people), the fall of the people
 *     and the years of coverage ≥ 0.85 and ≥ 0.9; the windows of a fall ≥ 10% with coverage ≥ 0.85 in ≥ 80% of the
 *     years and their housing and building changes; counts on a grid of thresholds.
 */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {links} from '../dist/story/regional-economy.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const quick=process.env.HISTORY40_D4C2S_QUICK==='1',HORIZON=quick?1500:5000,W0=1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const [shard,shards]=(process.env.HISTORY40_D4C2S_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C2S_MERGE??0),out='artifacts/history40-d4c2-survey';
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>a.length?sum(a)/a.length:null;
const SITES=['river-bank','hill-side','coast-inlet'],FLOOR=[0,950,2800,8500];

async function measureWorld(c){
 const caps=new Map(),o={economy:x=>caps.set(x.year,x)};let w=await createReviewWorld(c.seed,POLICY);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,Math.min(HORIZON,(Math.floor(s.year/500)+1)*500)-s.year,'automatic',o);}
 const s=w.terrain.review.state,pop=populationTotalsBetween(s.observation,0,HORIZON).map(x=>x.population);
 const people=Array.from({length:HORIZON+1},(_,y)=>observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population));
 const cov=(y,i)=>caps.get(y)?.economy.districts[i].coverage??1,short=(y,i)=>caps.get(y)?.economy.districts[i].shortageYears??0;
 // A. housing: replay the events year by year
 const ev=[...(s.housing?.events??[])].sort((a,b)=>a.year-b.year||a.seq-b.seq),blocks=new Map(),state=b=>b.condition==='sound'?b.use:b.condition;
 const counts=Array.from({length:HORIZON+1},()=>[0,1,2].map(()=>({occupied:0,underused:0,vacant:0,damaged:0,ruined:0})));
 const stays=[],open=new Map(),built={all:0,withSpare:0,withUnderused:0,withVacant:0};let k=0;
 for(let y=0;y<=HORIZON;y++){
  for(;k<ev.length&&ev[k].year===y;k++){const e=ev[k],i=SITES.indexOf(e.after.siteId),prev=blocks.get(e.blockId);
   if(e.kind==='built'&&y>=W0){built.all++;const spare=[...blocks.values()].filter(b=>b.siteId===e.after.siteId&&b.condition==='sound');
    const u=spare.some(b=>b.use==='underused'),v=spare.some(b=>b.use==='vacant');if(u||v)built.withSpare++;if(u)built.withUnderused++;if(v)built.withVacant++;}
   // an underused stay: from the underused event (sound) to the next event of the block
   if(open.has(e.blockId)){const st=open.get(e.blockId);st.end=y;st.exit=e.kind;stays.push(st);open.delete(e.blockId);}
   if(e.after.use==='underused'&&e.after.condition==='sound'&&prev?.use!=='underused')open.set(e.blockId,{site:i,start:y,
    pop:people[y][i],pop20:people[Math.max(0,y-20)][i],cov:cov(y,i),short:short(y,i)});
   blocks.set(e.blockId,e.after);}
  if(y>=W0)for(const b of blocks.values())counts[y][SITES.indexOf(b.siteId)][state(b)]++;}
 for(const st of open.values()){st.end=null;st.exit='end';stays.push(st);}
 // the years during a stay when the district could have used the block again (as the vacant → reused test: coverage
 // ≥ 0.92 and people ≥ 900, 3 years after the last change), and when the people were back to the level at entry
 for(const st of stays){const end=st.end??HORIZON;let able=0,back=0,firstAble=null,firstBack=null;
  for(let y=st.start+3;y<end;y++){if(cov(y,st.site)>=.92&&people[y][st.site]>=900){able++;firstAble??=y;}if(people[y][st.site]>=st.pop){back++;firstBack??=y;}}
  st.able=able;st.back=back;st.firstBack=firstBack===null?null:firstBack-st.start;st.backAble=null;st.firstAble=firstAble===null?null:firstAble-st.start;st.len=end-st.start;}
 const W=stays.filter(st=>st.start>=W0);
 const housing={stays:W.length,exits:W.reduce((o,st)=>(o[st.exit]=(o[st.exit]??0)+1,o),{}),
  lenEnded:W.filter(st=>st.exit!=='end').map(st=>st.len),lenEnd:W.filter(st=>st.exit==='end').map(st=>st.len),
  ableShare:W.map(st=>st.len>3?r3(st.able/(st.len-3)):null).filter(v=>v!==null),firstAble:W.map(st=>st.firstAble),backShare:W.map(st=>st.len>3?r3(st.back/(st.len-3)):null).filter(v=>v!==null),firstBack:W.map(st=>st.firstBack),entryFall:W.map(st=>st.pop20>0?r3(st.pop/st.pop20-1):null).filter(v=>v!==null),
  entryDeclining:W.filter(st=>st.pop<st.pop20*.95).length,entryGrowing:W.filter(st=>st.pop>st.pop20*1.05).length,entryCov:W.map(st=>st.cov),
  bySite:[0,1,2].map(i=>W.filter(st=>st.site===i).length),built,
  atEnd:[0,1,2].map(i=>counts[HORIZON][i]),
  // the people per lived-in block (occupied + underused, sound) and per occupied block, the mean over the years
  perLived:[0,1,2].map(i=>r3(mean(Array.from({length:HORIZON-W0+1},(_,j)=>{const x=counts[W0+j][i],n=x.occupied+x.underused;return n?people[W0+j][i]/n:null;}).filter(v=>v!==null)))),
  perOccupied:[0,1,2].map(i=>r3(mean(Array.from({length:HORIZON-W0+1},(_,j)=>{const x=counts[W0+j][i];return x.occupied?people[W0+j][i]/x.occupied:null;}).filter(v=>v!==null))))};
 // B. scale
 const view=(i,y)=>siteAt(s.observation.sites,i,y),tradeYears=(i,y)=>Math.max(0,...links.map((l,j)=>l.from===i||l.to===i?[...Array(20)].filter((_,q)=>(caps.get(y-q)?.traded[j]??0)>0).length:0));
 const scale=[0,1,2].map(i=>{const o={years:0,atMax:0,pop:0,facility:0,trade:0,coverage:0,light:0,onlyCoverage:0,onlyLight:0,multiple:0,ups:0,downs:0,downPop:0,downCov:0,downBoth:0,downYears:[],waits:[],
   check:{ups:0,matched:0,unmatched:[],extra:[]}};
  // D4c-2 review §10.3: the counters run from year 1 (not from W0), so a wait that began before W0 is counted in full;
  // only the waits that start at or after W0 are summarized. All counters reset on a scale change and when the site is
  // uninhabited; S1–S3 also reset when the structural conditions (people, facilities, trade) fail and in a year of the
  // existing contraction condition (people < floor or coverage < 0.75). Fired only in a year that itself meets the
  // structural conditions and coverage ≥ 0.9.
  let wait=null,run=0,s1=0;const win=[],covs=[];
  const reset=()=>{run=0;s1=0;win.length=0;covs.length=0;};
  for(let y=1;y<=HORIZON;y++){const v=view(i,y-1),now=view(i,y);
   const changed=!!(now&&v&&now.scale!==v.scale);
   if(!v?.inhabited){if(wait){wait.cut='uninhabited';o.waits.push(wait);}wait=null;reset();continue;}
   const inW=y>=W0;if(inW)o.years++;
   if(inW&&changed){if(now.scale>v.scale)o.ups++;else{o.downs++;let p=0,cv=0;for(let q=0;q<18;q++){if(people[y-q][i]<FLOOR[v.scale])p++;if(cov(y-q,i)<.75)cv++;}o.downYears.push([p,cv]);if(p>=9&&cv<9)o.downPop++;else if(cv>=9&&p<9)o.downCov++;else o.downBoth++;}}
   if(v.scale>=3){if(inW)o.atMax++;if(wait){o.waits.push(wait);wait=null;}reset();continue;}
   const f=v.buildings.filter(b=>b.condition==='intact'),has=q=>f.some(b=>b.kind===q),pp=people[y][i],cv=cov(y,i);
   const need=[[1600,['field','hall'],0],[4100,['market','workshop'],3],[12500,['market','workshop'],5]][v.scale];
   const miss={pop:pp<need[0],facility:!need[1].every(has)||(v.scale===2&&f.filter(b=>b.kind==='workshop').length<2),trade:tradeYears(i,y)<need[2],coverage:cv<.9};
   const n=Object.values(miss).filter(Boolean).length;
   if(inW){for(const [q,m] of Object.entries(miss))if(m)o[q]++;if(n>1)o.multiple++;if(miss.coverage&&cv>=.85)o.light++;if(n===1&&miss.coverage){o.onlyCoverage++;if(cv>=.85)o.onlyLight++;}}
   if(!wait||wait.scale!==v.scale){if(wait)o.waits.push(wait);wait={scale:v.scale,from:y,to:null,first:{current:null,S1:null,S2:null,S3:null}};reset();}
   const structural=!miss.pop&&!miss.facility&&!miss.trade,contraction=pp<FLOOR[v.scale]||cv<.75,good=structural&&cv>=.9;
   // current: the existing rule, 22 years in a row
   run=good?run+1:0;
   if(!structural||contraction){s1=0;win.length=0;covs.length=0;}
   else{s1=cv>=.9?s1+1:Math.max(0,s1-1);win.push(cv>=.9);if(win.length>30)win.shift();covs.push(cv);if(covs.length>22)covs.shift();}
   const fire={current:run>=22,S1:good&&s1>=22,S2:good&&win.filter(Boolean).length>=22,S3:good&&covs.length>=22&&mean(covs)>=.9};
   const off=y-wait.from;for(const k of Object.keys(fire))if(fire[k])wait.first[k]??=off;
   // the check of the reconstruction: the existing counter fires in the year of an actual rise, and only then
   if(inW){const up=changed&&now.scale>v.scale;if(up)o.check.ups++;
    if(up&&fire.current)o.check.matched++;else if(up)o.check.unmatched.push({year:y,run,scale:v.scale,miss,from:wait.from});
    else if(fire.current)o.check.extra.push({year:y,run,scale:v.scale,changed,inhabitedNext:!!now?.inhabited});}
   if(changed){wait.to=y;o.waits.push(wait);wait=null;reset();}}
  if(wait)o.waits.push(wait);o.waits=o.waits.filter(q=>q.from>=W0);return o;});
 // C. crises: per district, the people, occupied blocks, scale and intact buildings before, at the trough, recovery years
 const crises=[];
 for(let X=200;X+300<=HORIZON;X+=500){if(X<W0)continue;const before=pop[X],win=pop.slice(X,X+301),low=Math.min(...win),trough=X+win.indexOf(low),fall=low/before-1;if(fall>-.1)continue;
  const d=[0,1,2].map(i=>{const pre=X-1,intact=y=>view(i,y)?.buildings.filter(b=>b.condition==='intact').length??0,sc=y=>view(i,y)?.scale??0,oc=y=>counts[y][i].occupied;
   const p0=people[pre][i],o0=oc(pre),s0=sc(pre),b0=intact(pre),lowY=(()=>{let m=pre;for(let y=X;y<=X+300;y++)if(people[y][i]<people[m][i])m=y;return m;})();
   const back=(f,lim)=>{for(let y=lowY;y<=Math.min(HORIZON,trough+300);y++)if(f(y)>=lim)return y-lowY;return null;};
   return {people:[p0,people[lowY][i]],occupied:[o0,oc(lowY)],scale:[s0,sc(lowY)],intact:[b0,intact(lowY)],
    back:{people:p0>0?back(y=>people[y][i],.95*p0):null,occupied:o0>0&&oc(lowY)<o0?back(oc,o0):0,scale:sc(lowY)<s0?back(sc,s0):0,intact:intact(lowY)<b0?back(intact,b0):0}};});
  crises.push({year:X,fall:r3(fall),districts:d});}
 // D. slow shrinking
 const slow=[],windows=[];for(const i of [0,1,2])for(let a=W0;a+100<=HORIZON;a+=50){const b=a+100;if(people[a][i]<1000)continue;const f=people[b][i]/people[a][i]-1;
  const ok=[...Array(100)].filter((_,q)=>cov(a+q+1,i)>=.85).length,ok9=[...Array(100)].filter((_,q)=>cov(a+q+1,i)>=.9).length;if(f<=-.05)windows.push([f,ok,ok9]);if(f>-.1||ok<80)continue;
  const h=ev.filter(e=>e.year>a&&e.year<=b&&e.after.siteId===SITES[i]),r=s.history.filter(x=>x.year>a&&x.year<=b&&x.tag==='地域'&&x.buildingId&&/^(building|housing)-/.test(x.kind??''));
  slow.push({site:i,from:a,fall:r3(f),okYears:ok,housing:h.reduce((o,e)=>(o[e.kind]=(o[e.kind]??0)+1,o),{}),buildings:r.filter(x=>x.kind.startsWith('building-')).reduce((o,x)=>(o[x.kind]=(o[x.kind]??0)+1,o),{})});}
 return {housing,scale,crises,slow,windows};
}

const sha=s=>createHash('sha256').update(s).digest('hex');
let worlds=[];
if(merge){for(let i=0;i<merge;i++)worlds.push(...JSON.parse(await readFile(`${out}/shard-${i}.json`,'utf8')));worlds.sort((a,b)=>cases.findIndex(c=>c.id===a.id)-cases.findIndex(c=>c.id===b.id));}
else{for(const [k,c] of cases.entries()){if(k%shards!==shard)continue;const t=performance.now();
  try{worlds.push({id:c.id,biome:c.biome,seed:c.seed,status:'ok',...await measureWorld(c)});}catch(e){worlds.push({id:c.id,biome:c.biome,seed:c.seed,status:'failed',error:String(e?.stack??e)});}
  console.log(c.id,worlds.at(-1).status,Math.round(performance.now()-t)+'ms');}
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/shard-${shard}.json`,JSON.stringify(worlds));process.exit(0);}}
const ok=worlds.filter(w=>w.status==='ok'),H=ok.map(w=>w.housing),stays=f=>H.flatMap(f);
const waits=ok.flatMap(w=>w.scale.flatMap((x,i)=>x.waits.map(q=>({site:i,...q}))));
const firstOf=k=>{const ws=waits.filter(q=>q.to!==null||q.first[k]!==null);return {fired:waits.filter(q=>q.first[k]!==null).length,delay:distribution(waits.map(q=>q.first[k]).filter(v=>v!==null))};};
const cr=ok.flatMap(w=>w.crises.flatMap(x=>x.districts.map((d,i)=>({id:w.id,year:x.year,site:i,...d}))));
const backOf=k=>{const xs=cr.filter(d=>k==='people'?d.people[0]>0:d[k][1]<d[k][0]);return {n:xs.length,never:xs.filter(d=>d.back[k]===null).length,years:distribution(xs.map(d=>d.back[k]).filter(v=>v!==null))};};
const summary={worlds:worlds.length,failed:worlds.filter(w=>w.status==='failed').map(w=>({id:w.id,error:w.error})),
 housing:{stays:sum(H.map(h=>h.stays)),bySite:[0,1,2].map(i=>sum(H.map(h=>h.bySite[i]))),
  exits:H.reduce((o,h)=>{for(const [k,v] of Object.entries(h.exits))o[k]=(o[k]??0)+v;return o;},{}),
  lenEnded:distribution(stays(h=>h.lenEnded)),lenEnd:distribution(stays(h=>h.lenEnd)),ableShare:distribution(stays(h=>h.ableShare)),backShare:distribution(stays(h=>h.backShare)),firstBack:{never:stays(h=>h.firstBack).filter(v=>v===null).length,years:distribution(stays(h=>h.firstBack).filter(v=>v!==null))},entryFall:distribution(stays(h=>h.entryFall)),
  firstAble:{never:stays(h=>h.firstAble).filter(v=>v===null).length,years:distribution(stays(h=>h.firstAble).filter(v=>v!==null))},
  entryDeclining:sum(H.map(h=>h.entryDeclining)),entryGrowing:sum(H.map(h=>h.entryGrowing)),entryCov:distribution(stays(h=>h.entryCov)),
  built:Object.fromEntries(['all','withSpare','withUnderused','withVacant'].map(k=>[k,sum(H.map(h=>h.built[k]))])),
  atEnd:[0,1,2].map(i=>Object.fromEntries(['occupied','underused','vacant','damaged','ruined'].map(k=>[k,sum(H.map(h=>h.atEnd[i][k]))]))),
  perLived:[0,1,2].map(i=>distribution(H.map(h=>h.perLived[i]).filter(v=>v!==null))),perOccupied:[0,1,2].map(i=>distribution(H.map(h=>h.perOccupied[i]).filter(v=>v!==null)))},
 scale:[0,1,2].map(i=>{const xs=ok.map(w=>w.scale[i]);return {...Object.fromEntries(['years','atMax','pop','facility','trade','coverage','light','onlyCoverage','onlyLight','multiple'].map(k=>[k,distribution(xs.map(x=>x[k]))])),
  ...Object.fromEntries(['ups','downs','downPop','downCov','downBoth'].map(k=>[k,sum(xs.map(x=>x[k]))])),downPopYears:distribution(xs.flatMap(x=>x.downYears.map(d=>d[0]))),downCovYears:distribution(xs.flatMap(x=>x.downYears.map(d=>d[1])))};}),
 waits:{n:waits.length,ended:waits.filter(q=>q.to!==null).length,length:distribution(waits.filter(q=>q.to!==null).map(q=>q.to-q.from)),
  ...Object.fromEntries(['current','S1','S2','S3'].map(k=>[k,firstOf(k)])),cut:waits.filter(q=>q.cut).length,
  check:{ups:sum(ok.flatMap(w=>w.scale.map(x=>x.check.ups))),matched:sum(ok.flatMap(w=>w.scale.map(x=>x.check.matched))),unmatched:ok.flatMap(w=>w.scale.flatMap((x,i)=>x.check.unmatched.map(u=>({id:w.id,site:i,...u})))),extra:ok.flatMap(w=>w.scale.flatMap((x,i)=>x.check.extra.map(u=>({id:w.id,site:i,...u}))))}},
 crises:{n:cr.length,people:backOf('people'),occupied:backOf('occupied'),scale:backOf('scale'),intact:backOf('intact'),
  occupiedLower:cr.filter(d=>d.occupied[1]<d.occupied[0]).length,scaleLower:cr.filter(d=>d.scale[1]<d.scale[0]).length,intactLower:cr.filter(d=>d.intact[1]<d.intact[0]).length},
 slow:{windows:sum(ok.map(w=>w.slow.length)),worlds:ok.filter(w=>w.slow.length).length,
  housing:ok.flatMap(w=>w.slow).reduce((o,x)=>{for(const [k,v] of Object.entries(x.housing))o[k]=(o[k]??0)+v;return o;},{}),
  buildings:ok.flatMap(w=>w.slow).reduce((o,x)=>{for(const [k,v] of Object.entries(x.buildings))o[k]=(o[k]??0)+v;return o;},{}),
  withUnderused:ok.flatMap(w=>w.slow).filter(x=>x.housing.underused).length,fall:distribution(ok.flatMap(w=>w.slow).map(x=>x.fall)),
  grid:Object.fromEntries([[-.1,80],[-.1,90],[-.2,80],[-.2,90],[-.3,80]].map(([f,k])=>[`fall${-f*100}-ok${k}`,{windows:ok.flatMap(w=>w.windows).filter(x=>x[0]<=f&&x[1]>=k).length,worlds:ok.filter(w=>w.windows.some(x=>x[0]<=f&&x[1]>=k)).length}])),
  allFalls:{fall10:ok.flatMap(w=>w.windows).filter(x=>x[0]<=-.1).length,ok85share:distribution(ok.flatMap(w=>w.windows).filter(x=>x[0]<=-.1).map(x=>x[1])),ok90share:distribution(ok.flatMap(w=>w.windows).filter(x=>x[0]<=-.1).map(x=>x[2]))}}};
const results={issue:40,stage:'D4c-2 survey',policy:POLICY,horizon:HORIZON,quick,summary,worlds},json=JSON.stringify(results);
await mkdir(out,{recursive:true});await writeFile(`${out}/report.json`,JSON.stringify({status:summary.failed.length?'FAILED':'PASSED',resultsSha256:sha(json),results},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c2-survey',status:summary.failed.length?'FAILED':'PASSED',worlds:worlds.length,failed:summary.failed.length,resultsSha256:sha(json),out}));
