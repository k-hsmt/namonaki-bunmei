// Issue #40 D4c-3 survey (docs/issue40-d4c3-design.md): what the indicators, the institutions, the district practices
// and the trade are on the current base (p134-L1-up-C2 + Rp + S1 + HL1), read from the runs themselves. Nothing is
// changed: observers only (indicator receipts, the economy of each year, the final state's memory log and records).
// HISTORY40_D4C3_SHARD=i/n runs one shard (rows-i.json); HISTORY40_D4C3_MERGE=n merges them into report.json.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {metricsAt} from '../dist/story/observations.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const quick=process.env.HISTORY40_D4C3_QUICK==='1',HORIZON=quick?1500:5000,W0=quick?500:1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1';
const [shard,shards]=(process.env.HISTORY40_D4C3_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C3_MERGE??0);
const out='artifacts/history40-d4c3-survey',sha=s=>createHash('sha256').update(s).digest('hex');
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b].tuning.slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const KINDS=['granary','waterworks','trade_network','archive','council','care','migration','fracture'];
// production's ageLegacies support of each institution (the D4a setting xkc of the base does not replace it)
const SUPPORT={granary:'food',waterworks:'food',trade_network:'exchange',archive:'knowledge',council:'cohesion',care:'culture',migration:'cohesion',fracture:'-cohesion'};
const PRACTICES={granary:'共同備蓄',council:'寄り合い',archive:'記録の慣習'},SITES=['川辺','丘陵','入り江'];
// the choice reasons of remember() (engine.ts choose()); any other formation or strengthening reason is an event's
const CHOICE_REASON=/選択から備蓄|共同作業の経験が次の世代|異なる記憶を残す|移住者を迎え入れた経験|遠方への往来が次世代|病人を助けた記憶/;
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const corr=(a,b)=>{const ma=mean(a),mb=mean(b);let x=0,y=0,z=0;for(let i=0;i<a.length;i++){x+=(a[i]-ma)*(b[i]-mb);y+=(a[i]-ma)**2;z+=(b[i]-mb)**2;}return y&&z?r3(x/Math.sqrt(y*z)):null;};

async function survey(c){
 const receipts=[],caps=new Map();
 const o={indicators:r=>receipts.push(r),economy:x=>caps.set(x.year,x)};
 let w=await createReviewWorld(c.seed,POLICY);
 while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,HORIZON-s.year,'automatic',o);}
 const s=w.terrain.review.state,years=receipts.filter(r=>r.kind==='year'),byYear=new Map(years.map(r=>[r.year,r]));
 // --- the attribution of each indicator's changes (1001..end): asked, applied, lost to the 0..100 clamp ---
 const attr={};
 const add=(dim,src,ch)=>{const k=dim+'|'+src,a=attr[k]??={asked:0,applied:0,clampLost:0,n:0};a.n++;a.asked+=ch.amount;a.applied+=ch.after-ch.before;a.clampLost+=ch.amount-(ch.after-ch.before);};
 const cohesionAnnual={};
 for(const r of receipts){if(r.year<W0)continue;
  for(const ch of r.changes){const src=r.kind==='choice'?'choice':ch.source.startsWith('event:')?'event':ch.source;add(ch.dimension,src,ch);
   if(ch.dimension==='cohesion'&&ch.source==='annual'){const k=String(r3(ch.amount));cohesionAnnual[k]=(cohesionAnnual[k]??0)+1;}}}
 // --- the indicators' levels, their supports, and the floor ---
 const lev={knowledge:[],culture:[],exchange:[],cohesion:[],food:[]};
 let kFloor=0,kAtOrAboveSupport=0,xAtOrAboveSupport=0,cFloor=0,n=0;const band={k20:0,k35:0,k38:0,k43:0,k55:0,k72:0,k36:0},coh={at100:0,lt55:0,lt40:0};
 const tradeShare=[],tradeNetwork=[],archiveIn=[],practices=[];
 const sup={knowledge:[],exchange:[],culture:[],kConstShare:[],cConstShare:[],kNoConst:[],cNoConst:[]};
 for(const r of years){if(r.year<W0||!r.inputs)continue;n++;
  const st=r.changes,last=(d,b)=>{const xs=st.filter(c=>c.dimension===d);return xs.length?xs.at(-1).after:b;};
  const k=r.supports.knowledge,x=r.supports.exchange,cu=r.supports.culture,i=r.inputs;
  const kForm=30*i.archive+30*Math.min(1,i.tradeShare/.5)+40,cForm=60*Math.min(1,i.practicesActive/6)+40;
  if(kForm<=40+1e-9)kFloor++;if(cForm<=40+1e-9)cFloor++;
  sup.knowledge.push(k);sup.exchange.push(x);sup.culture.push(cu);sup.kConstShare.push(40/k);sup.cConstShare.push(40/cu);sup.kNoConst.push(kForm-40);sup.cNoConst.push(cForm-40);
  tradeShare.push(i.tradeShare);tradeNetwork.push(i.tradeNetwork);archiveIn.push(i.archive);practices.push(i.practicesActive);
  const m=metricsAt(s.observation,r.year);// confirmed end of year
  if(m){const [food,cohesion,knowledge,culture]=m;lev.food.push(food);lev.cohesion.push(cohesion);lev.knowledge.push(knowledge);lev.culture.push(culture);
   if(knowledge>=k-1e-9)kAtOrAboveSupport++;if(knowledge>20)band.k20++;if(knowledge>35)band.k35++;if(knowledge>38)band.k38++;if(knowledge>43)band.k43++;if(knowledge>55)band.k55++;if(knowledge>72)band.k72++;if(knowledge<36)band.k36++;
   if(cohesion>=100-1e-9)coh.at100++;if(cohesion<55)coh.lt55++;if(cohesion<40)coh.lt40++;}}
 // exchange is not in the confirmed metrics: read it from the receipts (the last change of the year, or carried over)
 let ex=null;for(const r of receipts.filter(r=>r.kind==='year')){const xs=r.changes.filter(c=>c.dimension==='exchange');if(xs.length)ex=xs.at(-1).after;
  else if(ex===null){const any=r.changes.find(c=>c.dimension==='exchange');if(any)ex=any.before;}
  if(r.year>=W0&&ex!==null){lev.exchange.push(ex);if(r.supports.exchange!==undefined&&ex>=r.supports.exchange-1e-9)xAtOrAboveSupport++;}}
 // --- shortage and trade (the economy of each year) ---
 let shortDistrictYears=0,districtYears=0,tradeRouteYears=0,routeYears=0,agreementYears=0,deficitTrade=0,tradedTotal=0,importsTotal=0,anyShort=0,yearsN=0;
 for(const [y,x] of caps){if(y<W0)continue;yearsN++;const ds=x.economy.districts;let short=false;
  ds.forEach(d=>{districtYears++;if(d.coverage<1){shortDistrictYears++;short=true;}});if(short)anyShort++;
  x.traded.forEach(t=>{routeYears++;if(t>0)tradeRouteYears++;tradedTotal+=t;});
  importsTotal+=x.economy.imports.reduce((a,b)=>a+b,0);
  x.routes.forEach(rt=>{if(rt.agreementRecord)agreementYears++;});}
 // --- institutions: each life from its formation to its loss, with how it formed and what supported it ---
 const lives=[],open={},gains={},log=s.memory.log;
 for(const e of log){const g=gains[e.kind]??={formedEvent:0,formedChoice:0,strengthenedEvent:0,strengthenedChoice:0,weakened:0,lost:0,lostByAge:0};
  const byChoice=CHOICE_REASON.test(e.reason);
  if(e.action==='formed'){g[byChoice?'formedChoice':'formedEvent']++;open[e.kind]={kind:e.kind,from:e.year,by:byChoice?'choice':'event',reason:e.reason.split('。')[0],peak:e.strength,reinforced:0,prevLost:lives.filter(l=>l.kind===e.kind).at(-1)?.to??null};}
  else if(e.action==='strengthened'){g[byChoice?'strengthenedChoice':'strengthenedEvent']++;if(open[e.kind]){open[e.kind].reinforced++;open[e.kind].peak=Math.max(open[e.kind].peak,e.strength);}}
  else if(e.action==='weakened')g.weakened++;
  else if(e.action==='lost'){g.lost++;if(/維持する人々が減り/.test(e.reason))g.lostByAge++;const l=open[e.kind];if(l){l.to=e.year;lives.push(l);delete open[e.kind];}}}
 for(const l of Object.values(open)){l.to=null;lives.push(l);}
 // the support each institution read in its life (production: an indicator), by stress class (<36, <55, ≥55)
 const stress={};for(const l of lives){const lo=Math.max(l.from,W0),hi=l.to??HORIZON;if(hi<W0)continue;const t=stress[l.kind]??={lt36:0,lt55:0,ge55:0};
  for(let y=lo;y<=hi;y++){const m=metricsAt(s.observation,Math.max(0,y-1));if(!m)continue;const [food,cohesion,knowledge,culture]=m;
   let v;const k=SUPPORT[l.kind];if(k==='food')v=food;else if(k==='cohesion')v=cohesion;else if(k==='-cohesion')v=100-cohesion;else if(k==='knowledge')v=knowledge;else if(k==='culture')v=culture;
   else{const r=byYear.get(y);const xs=r?.changes.filter(c=>c.dimension==='exchange')??[];v=xs.length?xs[0].before:null;}
   if(v===null||v===undefined)continue;if(v<36)t.lt36++;else if(v<55)t.lt55++;else t.ge55++;}}
 // institution and district practice together, by year (granary, council, archive)
 const both={};for(const kind of ['granary','council','archive']){const t=both[kind]={both:0,institutionOnly:0,practiceOnly:0,none:0};
  for(const r of years){if(r.year<W0||!r.inputs)continue;const inst=lives.some(l=>l.kind===kind&&l.from<=r.year-1&&(l.to===null||l.to>r.year-1)),prac=r.inputs.practiceSites[kind]>0;
   t[inst&&prac?'both':inst?'institutionOnly':prac?'practiceOnly':'none']++;}}
 // the practice records (district, kind): took root, ended, inherited
 const prac={};for(const h of s.history){const m=h.title.match(/^(川辺|丘陵|入り江)(?:で|が)(共同備蓄|寄り合い|記録の慣習)(?:が|を)(根づく|途絶える|受け継ぐ)$/);if(!m||h.year<W0)continue;const k=m[2]+':'+m[3];prac[k]=(prac[k]??0)+1;}
 // society: splits and rejoins, and the cohesion in their year
 const splits=s.history.filter(h=>h.year>=W0&&/が別の寄り合いを持つ$/.test(h.title)).map(h=>metricsAt(s.observation,h.year)?.[1]);
 const rejoins=s.history.filter(h=>h.year>=W0&&/が再び共同の寄り合いに加わる$/.test(h.title)).map(h=>metricsAt(s.observation,h.year)?.[1]);
 const span=n||1;
 return {id:c.id,biome:c.biome,seed:c.seed,
  attr,cohesionAnnual,
  levels:Object.fromEntries(Object.entries(lev).map(([k,a])=>[k,r3(mean(a))])),
  shares:{knowledgeSupportAtFloor:r3(kFloor/span),cultureSupportAtFloor:r3(cFloor/span),knowledgeAtOrAboveSupport:r3(kAtOrAboveSupport/span),exchangeAtOrAboveSupport:r3(xAtOrAboveSupport/span),
   knowledge:Object.fromEntries(Object.entries(band).map(([k,v])=>[k,r3(v/span)])),cohesion:Object.fromEntries(Object.entries(coh).map(([k,v])=>[k,r3(v/span)]))},
  supports:Object.fromEntries(Object.entries(sup).map(([k,v])=>[k,r3(mean(v))])),
  inputs:{tradeShare:r3(mean(tradeShare)),tradeNetwork:r3(mean(tradeNetwork)),archive:r3(mean(archiveIn)),practicesActive:r3(mean(practices))},
  economy:{shortDistrictShare:r3(shortDistrictYears/Math.max(1,districtYears)),anyShortShare:r3(anyShort/Math.max(1,yearsN)),tradeRouteShare:r3(tradeRouteYears/Math.max(1,routeYears)),agreementShare:r3(agreementYears/Math.max(1,routeYears)),
   tradedPerYear:r3(tradedTotal/Math.max(1,yearsN)),importsEqualTraded:importsTotal===tradedTotal},
  institutions:{gains,lives:lives.filter(l=>(l.to??HORIZON)>=W0).map(l=>({kind:l.kind,from:l.from,to:l.to,by:l.by,reason:l.reason,peak:l.peak,reinforced:l.reinforced,gap:l.prevLost===null?null:l.from-l.prevLost})),stress,both,activeAtEnd:Object.keys(s.memory.legacies)},
  practices:prac,society:{splits:splits.length,rejoins:rejoins.length,splitCohesion:splits,rejoinCohesion:rejoins}};
}

let rows=[];
if(merge){for(let i=0;i<merge;i++)rows.push(...JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8')).rows);const order=new Map(cases.map((c,i)=>[c.id,i]));rows.sort((a,b)=>order.get(a.id)-order.get(b.id));}
else{for(const [i,c] of cases.entries())if(i%shards===shard){const t=performance.now();rows.push(await survey(c));console.log(c.id,Math.round(performance.now()-t)+'ms');}
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({rows}));console.log(JSON.stringify({type:'issue40-d4c3-survey-shard',shard,worlds:rows.length}));process.exit();}}

// --- summary over the worlds ---
const D=f=>distribution(rows.map(f).filter(v=>v!==null&&v!==undefined&&Number.isFinite(v)));
const attrSum={};for(const r of rows)for(const [k,a] of Object.entries(r.attr)){const t=attrSum[k]??={asked:[],applied:[],clampLost:[],n:[]};for(const q of ['asked','applied','clampLost','n'])t[q].push(a[q]);}
const attrMed=Object.fromEntries(Object.entries(attrSum).sort().map(([k,t])=>[k,{n:distribution(t.n).median,asked:r3(distribution(t.asked).median),applied:r3(distribution(t.applied).median),clampLost:r3(distribution(t.clampLost).median),appliedP10:r3(distribution(t.applied).p10),appliedP90:r3(distribution(t.applied).p90),worlds:t.n.length}]));
const lives=rows.flatMap(r=>r.institutions.lives.map(l=>({...l,world:r.id})));
const inst=Object.fromEntries(KINDS.map(k=>{const ls=lives.filter(l=>l.kind===k),closed=ls.filter(l=>l.to!==null);
 const g=rows.map(r=>r.institutions.gains[k]).filter(Boolean),sum=f=>g.reduce((a,x)=>a+x[f],0);
 const st=rows.map(r=>r.institutions.stress[k]).filter(Boolean),tot=st.reduce((a,x)=>a+x.lt36+x.lt55+x.ge55,0);
 const reasons={};for(const l of ls){const key=l.by+':'+l.reason;reasons[key]=(reasons[key]??0)+1;}
 return [k,{lives:ls.length,perWorld:D(r=>r.institutions.lives.filter(l=>l.kind===k).length),lifespan:distribution(closed.map(l=>l.to-l.from)),reformGap:distribution(ls.filter(l=>l.gap!==null).map(l=>l.gap)),
  formedEvent:sum('formedEvent'),formedChoice:sum('formedChoice'),strengthenedEvent:sum('strengthenedEvent'),strengthenedChoice:sum('strengthenedChoice'),weakened:sum('weakened'),lost:sum('lost'),lostByAge:sum('lostByAge'),
  reinforcedPerLife:distribution(ls.map(l=>l.reinforced)),peak:distribution(ls.map(l=>l.peak)),
  supportShare:tot?{lt36:r3(st.reduce((a,x)=>a+x.lt36,0)/tot),lt55:r3(st.reduce((a,x)=>a+x.lt55,0)/tot),ge55:r3(st.reduce((a,x)=>a+x.ge55,0)/tot)}:null,
  activeAtEnd:rows.filter(r=>r.institutions.activeAtEnd.includes(k)).length,
  topReasons:Object.entries(reasons).sort((a,b)=>b[1]-a[1]).slice(0,6)}];}));
const bothSum=Object.fromEntries(['granary','council','archive'].map(k=>{const t={both:0,institutionOnly:0,practiceOnly:0,none:0};for(const r of rows)for(const q in t)t[q]+=r.institutions.both[k][q];const n=Object.values(t).reduce((a,b)=>a+b,0);return [k,Object.fromEntries(Object.entries(t).map(([q,v])=>[q,r3(v/n)]))];}));
const pracSum={};for(const r of rows)for(const [k,v] of Object.entries(r.practices))pracSum[k]=(pracSum[k]??0)+v;
const cohAnnual={};for(const r of rows)for(const [k,v] of Object.entries(r.cohesionAnnual))cohAnnual[k]=(cohAnnual[k]??0)+v;
const xs=f=>rows.map(f);
const summary={worlds:rows.length,policy:POLICY,from:W0,horizon:HORIZON,
 levels:Object.fromEntries(['food','cohesion','knowledge','culture','exchange'].map(k=>[k,D(r=>r.levels[k])])),
 shares:{knowledgeSupportAtFloor:D(r=>r.shares.knowledgeSupportAtFloor),cultureSupportAtFloor:D(r=>r.shares.cultureSupportAtFloor),knowledgeAtOrAboveSupport:D(r=>r.shares.knowledgeAtOrAboveSupport),exchangeAtOrAboveSupport:D(r=>r.shares.exchangeAtOrAboveSupport),
  knowledge:Object.fromEntries(Object.keys(rows[0].shares.knowledge).map(k=>[k,D(r=>r.shares.knowledge[k])])),cohesion:Object.fromEntries(Object.keys(rows[0].shares.cohesion).map(k=>[k,D(r=>r.shares.cohesion[k])]))},
 inputs:Object.fromEntries(Object.keys(rows[0].inputs).map(k=>[k,D(r=>r.inputs[k])])),
 supports:Object.fromEntries(Object.keys(rows[0].supports).map(k=>[k,D(r=>r.supports[k])])),
 economy:{shortDistrictShare:D(r=>r.economy.shortDistrictShare),anyShortShare:D(r=>r.economy.anyShortShare),tradeRouteShare:D(r=>r.economy.tradeRouteShare),agreementShare:D(r=>r.economy.agreementShare),tradedPerYear:D(r=>r.economy.tradedPerYear),importsEqualTraded:rows.every(r=>r.economy.importsEqualTraded)},
 // across the worlds: does more shortage go with more trade, and more trade with higher exchange and knowledge?
 correlations:{shortage_trade:corr(xs(r=>r.economy.shortDistrictShare),xs(r=>r.inputs.tradeShare)),trade_exchange:corr(xs(r=>r.inputs.tradeShare),xs(r=>r.levels.exchange)),trade_knowledge:corr(xs(r=>r.inputs.tradeShare),xs(r=>r.levels.knowledge)),
  shortage_exchange:corr(xs(r=>r.economy.shortDistrictShare),xs(r=>r.levels.exchange)),shortage_knowledge:corr(xs(r=>r.economy.shortDistrictShare),xs(r=>r.levels.knowledge)),archive_knowledge:corr(xs(r=>r.inputs.archive),xs(r=>r.levels.knowledge))},
 attribution:attrMed,cohesionAnnual:cohAnnual,institutions:inst,institutionAndPractice:bothSum,practices:pracSum,
 institutionsPerWorld:D(r=>r.institutions.lives.length),
 society:{splits:rows.reduce((a,r)=>a+r.society.splits,0),rejoins:rows.reduce((a,r)=>a+r.society.rejoins,0),splitCohesion:distribution(rows.flatMap(r=>r.society.splitCohesion).filter(v=>v!=null)),rejoinCohesion:distribution(rows.flatMap(r=>r.society.rejoinCohesion).filter(v=>v!=null))}};
const resultsJson=JSON.stringify({summary,rows});
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:sha(resultsJson),commit,dirtyWorktree:dirty,summary,rows},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c3-survey',worlds:rows.length,resultsSha256:sha(resultsJson),out}));
