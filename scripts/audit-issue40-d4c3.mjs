// Issue #40 D4c-3 comparison (docs/issue40-d4c3-design.md §9): stage A (base, I1, T0x-X, Kt, T0x, K1, P2) and stage B
// (I2-zero, I2-slow, T1-X, K2) on the base p134-L1-up-C2 + Rp + S1 + HL1, 70 worlds × 5000 years; I3 on the same worlds
// for its identity check. Observers only: the indicator receipts (supports, changes, ageing, carriers), the draw
// receipts, the economy of each year and the final state (memory log, chronicle, settlement ledger).
// HISTORY40_D4C3A_SHARD=i/n runs the worlds of one shard (rows-i.json); HISTORY40_D4C3A_MERGE=n merges into report.json.
// HISTORY40_D4C3A_QUICK=1: 2 worlds × 1500 years.
// HISTORY40_D4C3A_SET=final (§13): base, I2-slow, C-Ix with and without A + B; HISTORY40_D4C3A_GROUP=tuning|acceptance
// (the other seed group; never used to set a value). On acceptance, C-Ix + I3 with and without A + B for I3's identity.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {metricsAt} from '../dist/story/observations.js';
import {legacyNames} from '../dist/story/engine.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {links} from '../dist/story/regional-economy.js';
import {institutionLives,CARRIER_KINDS} from '../dist/story/institutions-d4c3-review.js';
import {DECISION_CATALOG,ACTION_TENDENCY} from '../dist/story/decision-policy-d2b-review.js';
import {allocateSeeds,distribution} from './lib/history40-measures.mjs';

const quick=process.env.HISTORY40_D4C3A_QUICK==='1',HORIZON=quick?1500:5000,W0=quick?500:1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1';
// HISTORY40_D4C3A_SET=c: stage C (docs/issue40-d4c3-design.md §11): the combinations, their parts and the A + B pair for I3
// HISTORY40_D4C3A_SET=d4c5: Issue #40 D4c-5 stage 2 (docs/issue40-d4c5-design.md §11): {base, I2-slow-i3, C-Ix-i3} × {E0, EA}
// on p134-L1-up-C2 + Rp + S1 + HL1 + I3 + R0, both seed groups, measured as the D4c-3 final (+ the choices' requests at
// the cap from the decisions, the lives lost with a carrier, exchange by windows and lags)
// d4c5: D4c-5 stage 2; d4c5s3: stage 3 (Human review ②: H1 on base + EA and C-Ix + EA)
const S3=process.env.HISTORY40_D4C3A_SET==='d4c5s3',D4C5=process.env.HISTORY40_D4C3A_SET==='d4c5'||S3;
const FINAL=process.env.HISTORY40_D4C3A_SET==='final'||D4C5,STAGE_C=process.env.HISTORY40_D4C3A_SET==='c'||FINAL;
const GROUP=process.env.HISTORY40_D4C3A_GROUP??'tuning';if(!['tuning','acceptance'].includes(GROUP)||(!FINAL&&GROUP!=='tuning'))throw Error('unknown seed group');
const AB=BASE.replace('+population-','+weights-d3e-ab+population-');
const SETTINGS=S3?['base-ea','base-ea-h1','cx-ea','cx-ea-h1']:D4C5?['base','base-ea','i2','i2-ea','cx','cx-ea']:FINAL?['base','i2-slow','c-ix','base-ab','i2-slow-ab','c-ix-ab']:STAGE_C?['base','i2-slow','t1-x','kt','k2','c-ix','c-k','c-ik','c-all','c-all-ka0','c-all-xa0']:['base','i1','t0x-x','kt','t0x','k1','p2','i2-zero','i2-slow','t1-x','k2'],STAGE={'c-ix':'C','c-k':'C','c-ik':'C','c-all':'C','c-all-ka0':'C','c-all-xa0':'C',base:'A',i1:'A','t0x-x':'A',kt:'A',t0x:'A',k1:'A',p2:'A','i2-zero':'B','i2-slow':'B','t1-x':'B',k2:'B'};
const D5='hardship-linked+decisions-d2b+episodes-all-d3e',D5I={base:'i3',i2:'i2-slow-i3',cx:'c-ix-i3'};
const policyOf=k=>D4C5?`${D5}${/-ea(-h1)?$/.test(k)?'+weights-d3e-a':''}+population-d4b-p134-L1-up-C2${k.endsWith('-h1')?'+hardship-d4c1-h1':''}+recovery-d4c2-rp-s1-hl1+institutions-d4c3-${D5I[k.replace(/-ea(-h1)?$/,'')]}+memory-d4c4-r0`:k==='base'?BASE:k==='base-ab'?AB:k==='i3-ab'?AB+'+institutions-d4c3-i3':k.endsWith('-ab')?AB+'+institutions-d4c3-'+k.slice(0,-3):BASE+'+institutions-d4c3-'+k;
const [shard,shards]=(process.env.HISTORY40_D4C3A_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C3A_MERGE??0);
const out=S3?'artifacts/history40-d4c5-s3i-'+GROUP:D4C5?'artifacts/history40-d4c5-s2i-'+GROUP:FINAL?'artifacts/history40-d4c3f-'+GROUP:STAGE_C?'artifacts/history40-d4c3c':'artifacts/history40-d4c3',sha=s=>createHash('sha256').update(s).digest('hex');
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=BIOMES.flatMap(b=>allocation.biomes[b][GROUP].slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const KINDS=['granary','waterworks','trade_network','archive','council','care','migration','fracture'];
const CHOICE_REASON=/選択から備蓄|共同作業の経験が次の世代|異なる記憶を残す|移住者を迎え入れた経験|遠方への往来が次世代|病人を助けた記憶/;
const AGEING_REASON=/長年の維持と環境条件|維持する人々が減り/;
const THRESHOLDS=[20,35,38,43,55,72];
// the engine's recordLegacy mapping, initial values and the choices' amounts (src/story/engine.ts), copied for the recheck
const EVENT_MAP={first_granary:'granary',first_port:'trade_network',first_archive:'archive',first_confederation:'council',first_fragment:'fracture',irrigation:'waterworks',dike:'waterworks',healing:'care',arrival:'migration',trade:'trade_network',council:'council',split:'fracture',writing:'archive',well:'waterworks',bridge_repair:'waterworks',ferry:'trade_network',midwife:'care',tax:'council'};
const INITIAL={granary:45,waterworks:28,trade_network:30,archive:36,council:32,care:25,migration:22,fracture:32};
const CHOICE_GAIN=[[/蓄え|共同で分かち合う/,'granary',18],[/水路|橋|堤|再建/,'waterworks',18],[/記録|正本|両方を残す/,'archive',16],[/迎え入れ|共に暮らす/,'migration',25],[/交易|遠くの村/,'trade_network',15],[/看病/,'care',15]];
const EVENT_REASON=/この経験が後の世代へ受け継がれた。$/;
const r3=v=>v===null||v===undefined||!Number.isFinite(v)?null:Math.round(v*1000)/1000,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,sum=a=>a.reduce((x,y)=>x+y,0);
const fails=[];const check=(ok,msg)=>{if(!ok)fails.push(msg);};
const legaciesAt=(log,year)=>{const m=new Map();for(const e of log){if(e.year>year)break;if(e.action==='lost')m.delete(e.kind);else m.set(e.kind,e.strength);}return m;};

async function runOne(c,setting){
 const receipts=[],draws=[],caps=new Map(),snaps=[];
 const choicesR=[];const o={indicators:r=>receipts.push(r),draw:r=>draws.push(r),economy:x=>caps.set(x.year,x),...(setting.endsWith('-ab')||D4C5?{choice:r=>choicesR.push(r)}:{})};
 let w=await createReviewWorld(c.seed,policyOf(setting));const t0=performance.now();
 // advance in 1000-year steps (the same history as one advance) to read the institutions of the state at each step
 for(let stop=1000;stop<=HORIZON;stop+=1000){
  while(w.terrain.review.state.year<stop||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,stop-s.year,'automatic',o);}
  const s=w.terrain.review.state;snaps.push({year:s.year,legacies:Object.fromEntries(Object.entries(s.memory.legacies).map(([k,v])=>[k,v.strength]))});}
 if(HORIZON%1000)while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,HORIZON-s.year,'automatic',o);}
 const ms=performance.now()-t0,s=w.terrain.review.state,log=s.memory.log,years=receipts.filter(r=>r.kind==='year');
 const tag=`${c.id}/${setting}`;
 // ---- institution lives (IDs from the chronicle; the correspondence is checked by institutionLives itself) ----
 let lives=[];try{lives=institutionLives(s,legacyNames);}catch(e){check(false,tag+' lives: '+e.message);}
 // past observation: the lives open at each step, the log reconstruction and the state read during the run agree
 for(const sn of snaps){const open=institutionLives(s,legacyNames,sn.year).filter(l=>l.to===null).map(l=>l.kind).sort();
  check(JSON.stringify(open)===JSON.stringify(Object.keys(sn.legacies).sort()),tag+' past lives '+sn.year);
  check(JSON.stringify(Object.fromEntries([...legaciesAt(log,sn.year)].sort()))===JSON.stringify(Object.fromEntries(Object.entries(sn.legacies).sort())),tag+' past strengths '+sn.year);}
 // ---- ageing: one draw per existing institution a year; outcome = the log; carriers recomputed from ledger + economy ----
 const logByYear=new Map();for(const e of log){if(!logByYear.has(e.year))logByYear.set(e.year,[]);logByYear.get(e.year).push(e);}
 const age={};let drawsTotal=0,drawsExpected=0,carrierChecked=0;
 const byYearAgeing=new Map();
 for(const r of years){if(!r.ageing)continue;const y=r.year,existing=legaciesAt(log,y-1);drawsTotal+=r.ageing.length;drawsExpected+=existing.size;byYearAgeing.set(y,r.ageing);
  check(JSON.stringify(r.ageing.map(a=>a.kind).sort())===JSON.stringify([...existing.keys()].sort()),tag+' ageing set '+y);
  const q=r.institutionInputs;
  if(q&&(y%7===0)){carrierChecked++;// independent recheck (a sample of years: every 7th)
   const sites=[0,1,2].map(i=>siteAt(s.observation.sites,i,y-1)),inh=sites.map(v=>!!v?.inhabited),pr=k=>sites.some(v=>v?.inhabited&&v.practices.some(p=>p.kind===k&&p.active));
   const intact=(i,k)=>inh[i]?sites[i].buildings.filter(b=>b.kind===k&&b.condition==='intact').length:0,cap=caps.get(y-1);
   const agreements=cap?links.filter(({from,to},j)=>cap.routes[j].agreementRecord&&!cap.routes[j].blocked&&inh[from]&&inh[to]).length:0;
   const marketRoutes=cap?links.filter(({from,to},j)=>!cap.routes[j].blocked&&intact(from,'market')&&intact(to,'market')).length:0;
   check(JSON.stringify(q.carriers)===JSON.stringify({granary:pr('granary'),council:pr('council'),archive:pr('archive'),trade_network:agreements>0||marketRoutes>0}),tag+' carriers '+y);
   check(q.agreements===agreements&&q.marketRoutes===marketRoutes&&q.marketDistricts===[0,1,2].filter(i=>intact(i,'market')).length&&q.workshops===[0,1,2].reduce((a,i)=>a+intact(i,'workshop'),0),tag+' buildings '+y);}
  for(const a of r.ageing){const t=age[a.kind]??={n:0,supportSum:0,lt36:0,lt55:0,ge55:0,carrierYes:0,carrierNo:0,hits:0,hitsCarrier:0,hitsNoCarrier:0,losses:0,lossNoCarrier:0,lossCarrier:0,zeroChance:0};
   const late=y>=W0;if(late){t.n++;t.supportSum+=a.support;a.support<36?t.lt36++:a.support<55?t.lt55++:t.ge55++;if(a.carrier===true)t.carrierYes++;if(a.carrier===false)t.carrierNo++;if(a.chance===0)t.zeroChance++;}
   const hit=a.draw<a.chance,e=(logByYear.get(y)??[]).filter(e=>e.kind===a.kind&&AGEING_REASON.test(e.reason));
   check(e.length===(hit?1:0)&&(!hit||e[0].strength===a.after),tag+' ageing outcome '+y+' '+a.kind);
   if(hit&&late){t.hits++;if(a.carrier===true)t.hitsCarrier++;if(a.carrier===false)t.hitsNoCarrier++;if(a.after===0){t.losses++;if(a.carrier===false)t.lossNoCarrier++;if(a.carrier===true)t.lossCarrier++;}}}}
 check(drawsTotal===drawsExpected,tag+' draw count');
 // D4c-5 (D4c-3 §15.3): the lives lost by ageing in a year with a carrier: the life's start, its years with a carrier, the
 // ageing decays in it, and the strengths of its last log entries
 const lostWithCarrier=[];
 for(const r of years){if(r.year<W0||!r.ageing)continue;for(const a of r.ageing){if(!(a.draw<a.chance&&a.after===0&&a.carrier===true))continue;
  const from=[...log].reverse().find(e=>e.kind===a.kind&&e.action==='formed'&&e.year<r.year)?.year??null;let cy=0,ny=0,decays=0;
  for(const q of years){if(from===null||q.year<=from||q.year>r.year||!q.ageing)continue;const x=q.ageing.find(x=>x.kind===a.kind);if(!x)continue;if(x.carrier===true)cy++;else ny++;if(x.draw<x.chance)decays++;}
  const last=log.filter(e=>e.kind===a.kind&&from!==null&&e.year>=from&&e.year<=r.year).slice(-6).map(e=>[e.year,e.strength,AGEING_REASON.test(e.reason)?'a':CHOICE_REASON.test(e.reason)?'c':'e']);
  lostWithCarrier.push({kind:a.kind,year:r.year,from,carrierYears:cy,noCarrierYears:ny,decays,last});}}
 // ---- formations, strengthenings, weakenings, losses: all 5000 years and from W0 ----
 const gains={};for(const e of log){const g=gains[e.kind]??={all:{},late:{}};const key=e.action+(e.action==='formed'||e.action==='strengthened'?(CHOICE_REASON.test(e.reason)?':choice':':event'):AGEING_REASON.test(e.reason)?':ageing':':other');
  g.all[key]=(g.all[key]??0)+1;if(e.year>=W0)g.late[key]=(g.late[key]??0)+1;}
 const lifeRows=lives.filter(l=>(l.to??HORIZON)>=W0).map(l=>({kind:l.kind,from:l.from,to:l.to,reformed:!!l.previousLossId,gap:l.previousLossId?l.from-s.history.find(h=>h.id===l.previousLossId).year:null}));
 // ---- institution and practice by year (granary, council, archive) ----
 const both={};for(const k of ['granary','council','archive'])both[k]={both:0,institutionOnly:0,practiceOnly:0,none:0};
 for(const r of years){if(r.year<W0||!r.institutionInputs)continue;const ex=legaciesAt(log,r.year-1);
  for(const k of ['granary','council','archive']){const p=r.institutionInputs.practice[k],i=ex.has(k);both[k][p&&i?'both':i?'institutionOnly':p?'practiceOnly':'none']++;}}
 // ---- indicators: levels, supports, the knowledge support's parts, the K1 floor that would bind ----
 const lev={food:[],cohesion:[],knowledge:[],culture:[],exchange:[],population:[]},sup={knowledge:[],exchange:[],culture:[]};let floorWouldBind=0,n=0;
 const parts={archive:[],trade:[],base:[]};
 for(const r of years){if(r.year<W0||!r.inputs)continue;n++;const i=r.inputs;
  sup.knowledge.push(r.supports.knowledge);sup.exchange.push(r.supports.exchange);sup.culture.push(r.supports.culture);
  const kp=r.knowledgeParts??{archive:30*i.archive,trade:30*Math.min(1,i.tradeShare/.5),base:40};parts.archive.push(kp.archive);parts.trade.push(kp.trade);parts.base.push(kp.base);
  if(30*i.archive+30*Math.min(1,i.tradeShare/.5)<40)floorWouldBind++;
  const m=metricsAt(s.observation,r.year);if(m){lev.food.push(m[0]);lev.cohesion.push(m[1]);lev.knowledge.push(m[2]);lev.culture.push(m[3]);}}
 // exchange from every receipt in order (the year's changes and the choices' changes)
 let ex=null;const exSeries=new Map();for(const r of receipts){for(const ch of r.changes)if(ch.dimension==='exchange'){if(ex===null)ex=ch.before;ex=ch.after;}if(r.kind==='year'&&ex!==null)exSeries.set(r.year,ex);}
 for(const [y,v] of exSeries)if(y>=W0)lev.exchange.push(v);
 // the population at the end of year y is the population before the growth of year y + 1 (annual terms)
 const pop=new Map();for(const r of years)if(r.annual)pop.set(r.year-1,r.annual.populationBefore);
 for(const [y,v] of pop)if(y>=W0)lev.population.push(v);
 const inhabitedAt=(y,i)=>!!siteAt(s.observation.sites,i,y)?.inhabited;
 // ---- cohesion: asked up / down, applied, clamped above / below; by source ----
 const coh={askedUp:0,askedDown:0,applied:0,clampTop:0,clampBottom:0,bySource:{}};
 for(const r of receipts){if(r.year<W0)continue;for(const ch of r.changes){if(ch.dimension!=='cohesion')continue;const d=ch.after-ch.before,lost=ch.amount-d;
  if(ch.amount>0)coh.askedUp+=ch.amount;else coh.askedDown+=ch.amount;coh.applied+=d;if(ch.amount>0)coh.clampTop+=lost;else coh.clampBottom-=lost;
  const src=r.kind==='choice'?'choice':ch.source;const b=coh.bySource[src]??={n:0,asked:0,applied:0};b.n++;b.asked+=ch.amount;b.applied+=d;}}
 // ---- districts: poor (coverage < 0.85) and strain-like years against the civilization's cohesion (approximation) ----
 const dist={districtYears:0,poor:0,poorLowCohesion:0,poorHighCohesion:0,recoveryLike:0};
 for(const [y,x] of caps){if(y<W0)continue;const m=metricsAt(s.observation,y);if(!m)continue;x.economy.districts.forEach((d,i)=>{if(!inhabitedAt(y,i))return;dist.districtYears++;const poor=d.coverage<.85;
  if(poor){dist.poor++;if(m[1]<52)dist.poorLowCohesion++;if(m[1]>=68)dist.poorHighCohesion++;}else if(m[1]>=68)dist.recoveryLike++;});}
 // ---- economy: shortage, trade, harvest, agreements ----
 let shortD=0,dY=0,trade=0,routeY=0,agree=0,harvest=0,yN=0;
 for(const [y,x] of caps){if(y<W0)continue;yN++;harvest+=sum(x.economy.harvest);x.economy.districts.forEach((d,i)=>{if(!inhabitedAt(y,i))return;dY++;if(d.coverage<1)shortD++;});
  x.traded.forEach(t=>{routeY++;trade+=t;});x.routes.forEach(rt=>{if(rt.agreementRecord)agree++;});}
 // ---- events: knowledge-gated, disease / famine (count and the population change of their years) ----
 const ev={};let famineLoss=[],diseaseLoss=[];
 for(const d of draws){if(!d.selected||d.year<W0)continue;ev[d.selected]=(ev[d.selected]??0)+1;}
 for(const k of ['famine','disease'])for(const d of draws.filter(d=>d.selected===k&&d.year>=W0)){const a=pop.get(d.year),b=pop.get(d.year-1);
  if(a!==undefined&&b!==undefined)(k==='famine'?famineLoss:diseaseLoss).push((a-b)/b);}
 // ---- the first 1000 years: first writing, first archive, thresholds reached and re-reached; recovery ----
 const kn=[];for(let y=1;y<=HORIZON;y++){const m=metricsAt(s.observation,y);if(m)kn.push([y,m[2]]);}
 const firstAt=t=>kn.find(([,v])=>v>t)?.[0]??null,ups=t=>kn.reduce((a,[,v],i)=>a+(i&&v>t&&kn[i-1][1]<=t?1:0),0);
 const firstWriting=s.history.find(h=>h.kind==='writing')?.year??null,firstArchive=log.find(e=>e.kind==='archive'&&e.action==='formed')?.year??null;
 // stuck: no archive institution, knowledge ≤ 35 (writing's gate) — the longest run of such years
 let run=0,longest=0;for(const [y,v] of kn){const ar=legaciesAt(log,y).has('archive');if(!ar&&v<=35){run++;longest=Math.max(longest,run);}else run=0;}
 const archiveGaps=lifeRows.filter(l=>l.kind==='archive'&&l.gap!==null).map(l=>l.gap);
 // ---- autonomous choice weights (1 + 2 × strength / 100 at the proposal) ----
 const tilt=[];for(const d of s.decisions.filter(d=>d.templateId&&d.year>=W0)){const e=DECISION_CATALOG.find(x=>x.templateId===d.templateId);if(!e)continue;
  const at=new Map();for(const x of log){if(x.year>d.year)break;if(x.year===d.year&&CHOICE_REASON.test(x.reason))continue;if(x.action==='lost')at.delete(x.kind);else at.set(x.kind,x.strength);}
  const ws=e.actionIds.map(a=>{const k=ACTION_TENDENCY[a];return 1+2*Math.min(100,k?(at.get(k)??0):0)/100;});tilt.push(Math.max(...ws)/Math.min(...ws));}
 // ---- experience-weight void exposure (the weights are off on this base: years in which the void would apply) ----
 const voidA=years.filter(r=>r.year>=W0&&legaciesAt(log,r.year-1).has('waterworks')).length,voidB=years.filter(r=>r.year>=W0&&legaciesAt(log,r.year-1).has('granary')).length;
 // ---- the year signature for the draw-path comparison with the base ----
 const sig=new Map();for(const r of years){const a=byYearAgeing.get(r.year)??[];sig.set(r.year,{set:a.map(x=>x.kind).join(','),draws:a.map(x=>x.draw.toFixed(12)).join(','),hits:a.map(x=>x.draw<x.chance?1:0).join('')});}
 for(const d of draws){const g=sig.get(d.year);if(g)g.event=(d.drawn?'1':'0')+':'+(d.selected??'');}
 // ---- stage C: the strength of each institution through the years (end of each year, from the log) ----
 const strength={};{const cur=new Map();let li=0;
  const ST=['granary','council','archive','trade_network','waterworks','care','migration'];
  for(const k of ST)strength[k]={years:0,sum:0,ge90:0,b:[0,0,0,0],gainEvent:0,gainChoice:0,ageingLoss:0,runs90:[],run:0};
  for(let y=1;y<=HORIZON;y++){while(li<log.length&&log[li].year<=y){const e=log[li++],prev=cur.get(e.kind)??0,t=strength[e.kind];
    if(t&&e.year>=W0){const d=e.strength-prev;if(e.action==='formed'||e.action==='strengthened'){if(CHOICE_REASON.test(e.reason))t.gainChoice+=d;else t.gainEvent+=d;}else if(AGEING_REASON.test(e.reason))t.ageingLoss+=d;}
    if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}
   if(y<W0)continue;for(const k of ST){const t=strength[k],v=cur.get(k);if(v===undefined){if(t.run){t.runs90.push(t.run);t.run=0;}continue;}
    t.years++;t.sum+=v;t.b[v<30?0:v<60?1:v<90?2:3]++;if(v>=90){t.ge90++;t.run++;}else if(t.run){t.runs90.push(t.run);t.run=0;}}}
  for(const t of Object.values(strength)){if(t.run)t.runs90.push(t.run);t.longest90=Math.max(0,...t.runs90);t.mean=t.years?r3(t.sum/t.years):null;delete t.runs90;delete t.run;delete t.sum;}}
 // ---- choices: the action taken against the autonomous weights; the tendency of the chosen action ----
 const chosen={n:0,argmax:0,byTendency:{},weightChosen:[],tiltedN:0,argmaxTilted:0,expectedArgmaxTilted:0,expectedChosen:0};
 const choiceByYear=new Map(choicesR.map(c=>[c.year,c]));
 for(const d of s.decisions.filter(d=>d.templateId&&d.year>=W0)){const e=DECISION_CATALOG.find(x=>x.templateId===d.templateId);if(!e)continue;
  const at=new Map();for(const x of log){if(x.year>d.year)break;if(x.year===d.year&&CHOICE_REASON.test(x.reason))continue;if(x.action==='lost')at.delete(x.kind);else at.set(x.kind,x.strength);}
  const ws=e.actionIds.map(a=>{const k=ACTION_TENDENCY[a];return 1+2*Math.min(100,k?(at.get(k)??0):0)/100;}),i=e.actionIds.indexOf(d.actionId);if(i<0)continue;
  // with A + B: the autonomous weights rebuilt from the log are the receipt's own base weights; the draw used the
  // receipt's weights (base × the experience factors), so the expected probabilities are taken from those
  const cr=choiceByYear.get(d.year);if(cr)check(cr.templateId===d.templateId&&cr.base.every((b,j)=>Math.abs(b-ws[j])<1e-9),tag+' choice base '+d.year);
  const wf=cr?cr.weights:ws,mx=Math.max(...ws),tiltedC=mx>Math.min(...ws)+1e-9,isMax=ws[i]>=mx-1e-9,tot=wf.reduce((a,b)=>a+b,0);
  chosen.n++;if(isMax&&tiltedC)chosen.argmax++;chosen.weightChosen.push(ws[i]/(ws.reduce((a,b)=>a+b,0)/ws.length));chosen.expectedChosen+=wf[i]/tot;
  if(tiltedC){chosen.tiltedN++;if(isMax)chosen.argmaxTilted++;chosen.expectedArgmaxTilted+=wf.filter((w,j)=>ws[j]>=mx-1e-9).reduce((a,b)=>a+b,0)/tot;}
  // not mapped to an institution (ACTION_TENDENCY has no entry): not the same as doing nothing
  const tk=ACTION_TENDENCY[d.actionId]??'unmapped';chosen.byTendency[tk]=(chosen.byTendency[tk]??0)+1;}
 chosen.weightChosen=r3(mean(chosen.weightChosen));chosen.expectedArgmaxTilted=r3(chosen.expectedArgmaxTilted);chosen.expectedChosen=r3(chosen.expectedChosen);
 // ---- experience weights (A + B runs only): the voids that actually happened, by candidate ----
 const voids={draw:{},choice:{},drawApplied:0,choiceApplied:0};
 for(const d of draws){if(d.year<W0||!d.weights)continue;for(const x of d.weights){if(x.status==='legacy-void')voids.draw[x.kind]=(voids.draw[x.kind]??0)+1;if(x.status==='applied')voids.drawApplied++;}}
 for(const c of choicesR){if(c.year<W0)continue;for(const x of c.report??[]){if(x.status==='legacy-void')voids.choice[x.kind]=(voids.choice[x.kind]??0)+1;if(x.status==='applied')voids.choiceApplied++;}}
 // ---- housing, settlements, episodes, splits, the districts' actual strain ----
 const housing={};for(const e of s.housing?.events??[])if(e.year>=W0)housing[e.kind]=(housing[e.kind]??0)+1;
 const scale=[];for(let y=W0;y<=HORIZON;y+=10)for(const i of [0,1,2]){const v=siteAt(s.observation.sites,i,y);if(v?.inhabited)scale.push(v.scale);}
 const episodes={};for(const t of s.episodes?.transitions??[])if(t.year>=W0){const k=t.episodeKind+':'+t.kind;episodes[k]=(episodes[k]??0)+1;}
 const splits={civEvent:draws.filter(d=>d.year>=W0&&d.selected==='split').length,districtSplit:s.history.filter(h=>h.year>=W0&&/が別の寄り合いを持つ$/.test(h.title)).length,
  districtRejoin:s.history.filter(h=>h.year>=W0&&/が再び共同の寄り合いに加わる$/.test(h.title)).length,
  civEvent5000:draws.filter(d=>d.selected==='split').length,districtSplit5000:s.history.filter(h=>/が別の寄り合いを持つ$/.test(h.title)).length};
 const strain={districtYears:0,strained:0,strained8:0,recovering:0,strainedHighCohesion:0,approxPoorLow:0};
 for(const r of years){if(r.year<W0||!r.society)continue;const m=metricsAt(s.observation,r.year-1);
  r.society.strain.forEach((v,i)=>{if(!inhabitedAt(r.year-1,i))return;strain.districtYears++;if(v>0){strain.strained++;if(m&&m[1]>=68)strain.strainedHighCohesion++;}if(v>=8)strain.strained8++;if(r.society.recovery[i]>0)strain.recovering++;
   const cap=caps.get(r.year-1);if(cap&&m&&cap.economy.districts[i].coverage<.85&&m[1]<52)strain.approxPoorLow++;});}

 // ---- final (§13): strengthening asked, applied and stopped by the cap (events and choices), from the log in order ----
 // An event's strengthening runs after the year's ageing and before the year's choice; the engine skips it at ≥ 90 and
 // logs nothing, so those are recomputed here (recordLegacy: + min(9, 100 − s) on an existing one, the initial value else).
 const gainsF={};const GF=k=>gainsF[k]??={eventN:0,eventBlocked:0,eventAsked:0,eventApplied:0,choiceN:0,choiceAsked:0,choiceApplied:0,choiceCapped:0,choiceMislabel:0,reqN:0,reqAsked:0,reqGained:0,reqCapped:0,reqZero:0};
 {const cur=new Map(),selByYear=new Map();for(const d of draws)if(d.selected)selByYear.set(d.year,d.selected);
  for(let y=1;y<=HORIZON;y++){const es=logByYear.get(y)??[];let i=0;
   while(i<es.length&&AGEING_REASON.test(es[i].reason)){const e=es[i++];if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}
   const k=EVENT_MAP[selByYear.get(y)];
   if(k){const before=cur.get(k)??0,late=y>=W0,g=GF(k);
    if(before>=90){check(!es.slice(i).some(e=>e.kind===k&&EVENT_REASON.test(e.reason)),tag+' event blocked '+y);if(late){g.eventN++;g.eventBlocked++;g.eventAsked+=9;}}
    else{const e=es[i++],want=before?before+Math.min(9,100-before):INITIAL[k];check(!!e&&e.kind===k&&EVENT_REASON.test(e.reason)&&e.strength===want,tag+' event gain '+y);
     if(e)cur.set(e.kind,e.strength);if(late){g.eventN++;g.eventAsked+=before?9:INITIAL[k];g.eventApplied+=want-before;}}}
   const dec=s.decisions.find(d=>d.year===y);
   // D4c-5: every request of the year's choice, from the decision (the strength before = after the year's ageing and
   // event); with R0 a request that changes nothing leaves no entry, so the entries must be the requests with a gain
   if(dec?.templateId){let withGain=0;for(const [re,kk,n] of CHOICE_GAIN){if(!re.test(dec.label))continue;const b=cur.get(kk)??0,gain=Math.min(100,b+n)-b;if(gain>0)withGain++;
     if(y>=W0){const g=GF(kk);g.reqN++;g.reqAsked+=n;g.reqGained+=gain;if(gain<n)g.reqCapped++;if(gain===0)g.reqZero++;}}
    if(D4C5)check(es.length-i===withGain,tag+' choice entries = requests with a gain '+y);}
   for(;i<es.length;i++){const e=es[i];check(CHOICE_REASON.test(e.reason)&&!!dec,tag+' log entry kind '+y);const before=cur.get(e.kind)??0,asked=CHOICE_GAIN.find(([re,kk])=>kk===e.kind&&re.test(dec?.label??''))?.[2];
    check(asked!==undefined&&e.strength===Math.min(100,before+asked),tag+' choice gain '+y);
    if(y>=W0&&asked!==undefined){const g=GF(e.kind);g.choiceN++;g.choiceAsked+=asked;g.choiceApplied+=e.strength-before;if(before+asked>100)g.choiceCapped++;if(e.action==='weakened'&&e.strength===before)g.choiceMislabel++;}
    if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}}}
 // ---- final: the trade network's carriers by kind (an agreement, a market route, both, none), from the year's inputs ----
 const tradeCarrier={existing:{agreementOnly:0,marketOnly:0,both:0,none:0},all:{agreementOnly:0,marketOnly:0,both:0,none:0}};
 for(const r of years){if(r.year<W0||!r.institutionInputs)continue;const q=r.institutionInputs,c=q.agreements>0&&q.marketRoutes>0?'both':q.agreements>0?'agreementOnly':q.marketRoutes>0?'marketOnly':'none';
  tradeCarrier.all[c]++;if(r.ageing?.some(a=>a.kind==='trade_network'))tradeCarrier.existing[c]++;}
 // ---- final: exchange against the regional state of the same year (Pearson, by world) ----
 const inputsAt=new Map();for(const r of years)if(r.institutionInputs)inputsAt.set(r.year-1,r.institutionInputs);
 const xs={exchange:[],short:[],traded:[],markets:[],agreements:[]};
 for(const [y,v] of exSeries){if(y<W0)continue;const cap=caps.get(y),q=inputsAt.get(y);if(!cap||!q)continue;let dY2=0,sh=0;cap.economy.districts.forEach((d,i)=>{if(!inhabitedAt(y,i))return;dY2++;if(d.coverage<1)sh++;});
  xs.exchange.push(v);xs.short.push(dY2?sh/dY2:0);xs.traded.push(sum(cap.traded));xs.markets.push(q.marketDistricts);xs.agreements.push(q.agreements);}
 const corr=(a,b)=>{const ma=mean(a),mb=mean(b);let sab=0,saa=0,sbb=0;for(let i=0;i<a.length;i++){sab+=(a[i]-ma)*(b[i]-mb);saa+=(a[i]-ma)**2;sbb+=(b[i]-mb)**2;}return saa&&sbb?r3(sab/Math.sqrt(saa*sbb)):null;};
 const exchangeCorr={short:corr(xs.exchange,xs.short),traded:corr(xs.exchange,xs.traded),markets:corr(xs.exchange,xs.markets),agreements:corr(xs.exchange,xs.agreements)};
 // D4c-5 (§4.6): the trade network institution standing (end of the year before, as the inputs), and the same series by
 // 50- and 100-year window means and with the regional state 25 and 50 years earlier (exchange at y, the other at y − lag)
 const exYears=[...exSeries.keys()].filter(y=>y>=W0&&caps.get(y)&&inputsAt.get(y));
 {const st=new Map();const cur=new Set();let li=0;for(let y=1;y<=HORIZON;y++){while(li<log.length&&log[li].year<=y){const e=log[li++];if(e.action==='lost')cur.delete(e.kind);else cur.add(e.kind);}st.set(y,cur.has('trade_network')?1:0);}
  xs.tradeNetwork=exYears.map(y=>st.get(y));
  // D4c-5 stage 3 (Human review ②): the trade network's strength (0 while it does not stand), apart from its standing
  if(S3){const sv=new Map();let cur=0,lj=0;for(let y=1;y<=HORIZON;y++){while(lj<log.length&&log[lj].year<=y){const e=log[lj++];if(e.kind!=='trade_network')continue;cur=e.action==='lost'?0:e.strength;}sv.set(y,cur);}
   xs.tradeStrength=exYears.map(y=>sv.get(y-1)??0);}}
 const exLong=D4C5?{exchange:r3(mean(xs.exchange)),short:r3(mean(xs.short)),traded:r3(mean(xs.traded)),markets:r3(mean(xs.markets)),agreements:r3(mean(xs.agreements)),tradeNetwork:r3(mean(xs.tradeNetwork)),...(S3?{tradeStrength:r3(mean(xs.tradeStrength))}:{})}:null;
 const VARS=['short','traded','markets','agreements','tradeNetwork',...(S3?['tradeStrength']:[])];
 const windowCorr=D4C5?Object.fromEntries([50,100].map(W=>{const g=k=>{const out=[];for(let i=0;i+W<=xs.exchange.length;i+=W)out.push(mean(xs[k].slice(i,i+W)));return out;};return [W,Object.fromEntries(VARS.map(k=>[k,corr(g('exchange'),g(k))]))];})):null;
 const lagCorr=D4C5?Object.fromEntries([0,25,50].map(L=>{const idx=new Map(exYears.map((y,i)=>[y,i]));const a=[],b={};for(const k of VARS)b[k]=[];
  exYears.forEach((y,i)=>{const j=idx.get(y-L);if(j===undefined)return;a.push(xs.exchange[i]);for(const k of VARS)b[k].push(xs[k][j]);});return [L,Object.fromEntries(VARS.map(k=>[k,corr(a,b[k])]))];})):null;
 // ---- final: the experience weights on the drawn candidates: selected with and without the weights, by status ----
 const weighted={};for(const d of draws){if(d.year<W0||!d.weights||!d.drawn)continue;for(const x of d.weights){const w=weighted[x.status+':'+x.kind]??={n:0,selected:0,selectedWithout:0,shareWith:0,shareWithout:0};
  w.n++;if(d.selected===x.kind)w.selected++;if(d.selectedWithout===x.kind)w.selectedWithout++;w.shareWith+=x.shareWith;w.shareWithout+=x.shareWithout;}}
 for(const w of Object.values(weighted)){w.shareWith=r3(w.shareWith);w.shareWithout=r3(w.shareWithout);}
 const choiceWeighted={n:0,changed:0,byStatus:{}};for(const c of choicesR){if(c.year<W0)continue;choiceWeighted.n++;if(c.indexWithout!==c.autonomousIndex)choiceWeighted.changed++;
  for(const x of c.report??[]){const k=x.status+':'+x.kind;choiceWeighted.byStatus[k]=(choiceWeighted.byStatus[k]??0)+1;}}
 // ---- final: the districts' strain against its approximation, district by district and year by year ----
 let strainMismatch=0,strainCompared=0;
 for(const r of years){if(r.year<W0||!r.society)continue;const m=metricsAt(s.observation,r.year-1),cap=caps.get(r.year-1);if(!m||!cap)continue;
  r.society.strain.forEach((v,i)=>{if(!inhabitedAt(r.year-1,i))return;strainCompared++;if((v>0)!==(cap.economy.districts[i].coverage<.85&&m[1]<52))strainMismatch++;});}
 return {row:{id:c.id,biome:c.biome,seed:c.seed,setting,ms:Math.round(ms),
  gainsF,tradeCarrier,exchangeCorr,...(D4C5?{exLong,windowCorr,lagCorr,lostWithCarrier}:{}),weighted,choiceWeighted,strainCheck:{compared:strainCompared,mismatch:strainMismatch},
  strength,chosen,voids,housing,scaleMean:r3(mean(scale)),episodes,splits,strain,
  levels:Object.fromEntries(Object.entries(lev).map(([k,a])=>[k,r3(mean(a))])),
  supports:Object.fromEntries(Object.entries(sup).map(([k,a])=>[k,r3(mean(a))])),knowledgeParts:Object.fromEntries(Object.entries(parts).map(([k,a])=>[k,r3(mean(a))])),
  floorWouldBind:r3(floorWouldBind/Math.max(1,n)),
  age,gains,lives:lifeRows,activeAtEnd:Object.keys(s.memory.legacies),both,cohesion:Object.fromEntries(Object.entries(coh).map(([k,v])=>[k,k==='bySource'?Object.fromEntries(Object.entries(v).map(([s,b])=>[s,{n:b.n,asked:r3(b.asked),applied:r3(b.applied)}])):r3(v)])),
  districts:dist,economy:{shortDistrictShare:r3(shortD/Math.max(1,dY)),tradedPerYear:r3(trade/Math.max(1,yN)),agreementShare:r3(agree/Math.max(1,routeY)),harvestPerYear:r3(harvest/Math.max(1,yN))},
  events:ev,famine:{n:famineLoss.length,meanChange:r3(mean(famineLoss))},disease:{n:diseaseLoss.length,meanChange:r3(mean(diseaseLoss))},
  early:{firstWriting,firstArchive,first:Object.fromEntries(THRESHOLDS.map(t=>[t,firstAt(t)])),upCrossings:Object.fromEntries(THRESHOLDS.map(t=>[t,ups(t)])),stuckLongest:longest,archiveGaps},
  choices:{n:tilt.length,tiltMean:r3(mean(tilt)),tiltedShare:r3(tilt.filter(x=>x>1.0001).length/Math.max(1,tilt.length))},
  voidExposure:{waterworksYears:voidA,granaryYears:voidB},
  checks:{drawsTotal,drawsExpected,carrierChecked,lives:lives.length}},
  sig,state:s,arch:w.architecture,receiptHash:sha(JSON.stringify([draws,choicesR],(k,v)=>k==='ms'||k==='weightMs'?undefined:v))};
}

// the first year where a setting's year differs from the base's, and what differs first in that year
function divergence(base,other){
 for(const [y,a] of base){const b=other.get(y);if(!b)return {year:y,what:'missing'};
  if(a.set!==b.set)return {year:y,what:'institution-set'};
  if(a.draws!==b.draws)return {year:y,what:'ageing-draw-values'};
  if(a.hits!==b.hits)return {year:y,what:'ageing-outcome-same-draws'};
  if(a.event!==b.event)return {year:y,what:'event'};}
 return null;
}

async function world(c){
 const rows=[];let baseSig=null,baseState=null,baseArch=null;
 if(D4C5){const ref={};for(const setting of SETTINGS){const r=await runOne(c,setting),ea=setting.endsWith('-ea');
   if(S3){ref[setting]=r.sig;r.row.divergence=setting==='base-ea'?null:divergence(ref[setting.endsWith('-h1')?setting.slice(0,-3):'base-ea'],r.sig);}
   else if(setting==='base'||setting==='base-ea'){ref[ea]=r.sig;r.row.divergence=null;}else r.row.divergence=divergence(ref[ea],r.sig);r.row.stateSha=sha(JSON.stringify(r.state));rows.push(r.row);}
  return rows;}
 if(FINAL){// divergence against base (without A + B) or base A + B; I3's identity on C-Ix (acceptance group)
  const ref={},keep={};for(const setting of SETTINGS){const r=await runOne(c,setting),ab=setting.endsWith('-ab');
   if(setting==='base'||setting==='base-ab'){ref[ab]=r.sig;r.row.divergence=null;}else r.row.divergence=divergence(ref[ab],r.sig);
   if(setting==='c-ix'||setting==='c-ix-ab')keep[setting]=r;rows.push(r.row);}
  if(GROUP==='acceptance')for(const [k,i3] of [['c-ix','c-ix-i3'],['c-ix-ab','c-ix-i3-ab']]){const a=keep[k],b=await runOne(c,i3);b.row.divergence=divergence(a.sig,b.sig);
   const strip=s=>JSON.stringify({...s,history:s.history.map(({relatedIds,...h})=>/^legacy-formed-/.test(h.kind??'')?h:{...h,relatedIds})});
   check(strip(b.state)===strip(a.state)&&JSON.stringify(b.arch)===JSON.stringify(a.arch),c.id+' '+i3+' identity');check(b.row.divergence===null,c.id+' '+i3+' draws');
   // the experience weights: every draw and choice receipt the same (so no experience is applied twice through a link)
   check(b.receiptHash===a.receiptHash,c.id+' '+i3+' receipts');
   check(JSON.stringify(b.row.voids)===JSON.stringify(a.row.voids)&&JSON.stringify(b.row.chosen)===JSON.stringify(a.row.chosen)&&JSON.stringify(b.row.episodes)===JSON.stringify(a.row.episodes),c.id+' '+i3+' weights');
   const lives=institutionLives(b.state,legacyNames);let linked=0;for(const l of lives){const f=b.state.history.find(h=>h.id===l.id);if(l.previousLossId){linked++;check(JSON.stringify(f.relatedIds)===JSON.stringify([l.previousLossId]),c.id+' '+i3+' link');}else check(f.relatedIds===undefined,c.id+' '+i3+' no link');}
   b.row.linked=linked;rows.push(b.row);}
  return rows;}
 for(const setting of SETTINGS){const r=await runOne(c,setting);if(setting==='base'){baseSig=r.sig;baseState=r.state;baseArch=r.arch;r.row.divergence=null;}else r.row.divergence=divergence(baseSig,r.sig);rows.push(r.row);}
 // I3 identity: the same world as the base but for the re-formation records' relatedIds (stage C: with A + B on)
 if(STAGE_C){const a=await runOne(c,'base-ab'),b=await runOne(c,'i3-ab');a.row.divergence=null;b.row.divergence=divergence(a.sig,b.sig);
  const strip=s=>JSON.stringify({...s,history:s.history.map(({relatedIds,...h})=>/^legacy-formed-/.test(h.kind??'')?h:{...h,relatedIds})});
  check(strip(b.state)===strip(a.state)&&JSON.stringify(b.arch)===JSON.stringify(a.arch),c.id+' i3-ab identity');check(b.row.divergence===null,c.id+' i3-ab draws');
  check(JSON.stringify(b.row.voids)===JSON.stringify(a.row.voids)&&JSON.stringify(b.row.chosen)===JSON.stringify(a.row.chosen)&&JSON.stringify(b.row.episodes)===JSON.stringify(a.row.episodes),c.id+' i3-ab weights');
  const lives=institutionLives(b.state,legacyNames);let linked=0;for(const l of lives){const f=b.state.history.find(h=>h.id===l.id);if(l.previousLossId){linked++;check(JSON.stringify(f.relatedIds)===JSON.stringify([l.previousLossId]),c.id+' i3-ab link');}else check(f.relatedIds===undefined,c.id+' i3-ab no link');}
  b.row.linked=linked;rows.push(a.row,b.row);return rows;}
 {const r=await runOne(c,'i3'),strip=s=>JSON.stringify({...s,history:s.history.map(({relatedIds,...h})=>/^legacy-formed-/.test(h.kind??'')?h:{...h,relatedIds})});
  check(strip(r.state)===strip(baseState)&&JSON.stringify(r.arch)===JSON.stringify(baseArch),c.id+' i3 identity');
  const lives=institutionLives(r.state,legacyNames);let linked=0;
  for(const l of lives){const f=r.state.history.find(h=>h.id===l.id);if(l.previousLossId){linked++;check(JSON.stringify(f.relatedIds)===JSON.stringify([l.previousLossId]),c.id+' i3 link '+l.id);}else check(f.relatedIds===undefined,c.id+' i3 no link '+l.id);}
  rows.push({id:c.id,biome:c.biome,seed:c.seed,setting:'i3',identity:true,linked,lives:lives.length});}
 return rows;
}

// save and restore mid-way (sample: the first two worlds of the shard; I2-slow, I2-zero, T1-X, K2)
async function saves(c){const out=[];
 const go=async(w,H)=>{while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const t=w.terrain.review.state;w=t.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,H-t.year,'automatic');}return w;};
 for(const k of S3?['base-ea-h1','cx-ea-h1']:D4C5?['i2','cx-ea']:FINAL?['i2-slow','c-ix','i2-slow-ab','c-ix-ab']:STAGE_C?['c-all','c-ik','c-all-ka0','c-all-xa0']:['i2-slow','i2-zero','t1-x','k2'])for(const y of [1777,3333]){let w=await go(await createReviewWorld(c.seed,policyOf(k)),y);
  const back=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(w))));
  const a=await go(back,y+300),b=await go(w,y+300);const same=JSON.stringify(a.terrain.review.state)===JSON.stringify(b.terrain.review.state);check(same,c.id+' save '+k+' '+y);out.push({setting:k,year:y,same});}
 return out;}

let rows=[],saveRows=[],failsAll=[];
if(merge){for(let i=0;i<merge;i++){const d=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));rows.push(...d.rows);saveRows.push(...d.saves);failsAll.push(...d.fails);}}
else{const mine=cases.filter((c,i)=>i%shards===shard);
 for(const [i,c] of mine.entries()){const t=performance.now();rows.push(...await world(c));if(i<2)saveRows.push(...(await saves(c)).map(x=>({id:c.id,...x})));console.log(c.id,Math.round(performance.now()-t)+'ms',fails.length+' fails');}
 failsAll=fails;
 if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({rows,saves:saveRows,fails}));console.log(JSON.stringify({type:'issue40-d4c3-shard',shard,rows:rows.length,fails:fails.length}));process.exit();}}

// ---- summary by setting ----
const D=(rs,f)=>distribution(rs.map(f).filter(v=>v!==null&&v!==undefined&&Number.isFinite(v)));
const summary={horizon:HORIZON,from:W0,worlds:new Set(rows.map(r=>r.id)).size,fails:failsAll.length,failSamples:failsAll.slice(0,20),saves:{n:saveRows.length,same:saveRows.filter(x=>x.same).length},
 i3:{worlds:rows.filter(r=>r.setting==='i3').length,linked:sum(rows.filter(r=>r.setting==='i3').map(r=>r.linked)),lives:sum(rows.filter(r=>r.setting==='i3').map(r=>r.lives))},settings:{}};
for(const k of [...SETTINGS,...(FINAL?['c-ix-i3','c-ix-i3-ab']:STAGE_C?['base-ab','i3-ab']:[])]){const rs=rows.filter(r=>r.setting===k);if(!rs.length)continue;
 const inst=Object.fromEntries(KINDS.map(kind=>{const ls=rs.flatMap(r=>r.lives.filter(l=>l.kind===kind)),closed=ls.filter(l=>l.to!==null),A=rs.map(r=>r.age[kind]).filter(Boolean),S=f=>sum(A.map(a=>a[f]));
  const gsum=(q,key)=>sum(rs.map(r=>r.gains[kind]?.[q]?.[key]??0));
  return [kind,{lives:ls.length,closed:closed.length,censored:ls.length-closed.length,lifespanClosed:distribution(closed.map(l=>l.to-Math.max(l.from,0))),reformGap:distribution(ls.filter(l=>l.gap!==null).map(l=>l.gap)),
   activeAtEnd:rs.filter(r=>r.activeAtEnd.includes(kind)).length,
   formed:{all:{event:gsum('all','formed:event'),choice:gsum('all','formed:choice')},late:{event:gsum('late','formed:event'),choice:gsum('late','formed:choice')}},
   strengthened:{all:gsum('all','strengthened:event')+gsum('all','strengthened:choice'),late:gsum('late','strengthened:event')+gsum('late','strengthened:choice')},
   lost:{all:gsum('all','lost:ageing'),late:gsum('late','lost:ageing'),other:gsum('all','lost:other')},
   ageing:{n:S('n'),support:r3(S('supportSum')/Math.max(1,S('n'))),lt36:r3(S('lt36')/Math.max(1,S('n'))),lt55:r3(S('lt55')/Math.max(1,S('n'))),ge55:r3(S('ge55')/Math.max(1,S('n'))),
    carrierShare:S('carrierYes')+S('carrierNo')?r3(S('carrierYes')/(S('carrierYes')+S('carrierNo'))):null,zeroChance:S('zeroChance'),
    hits:S('hits'),hitsCarrier:S('hitsCarrier'),hitsNoCarrier:S('hitsNoCarrier'),losses:S('losses'),lossCarrier:S('lossCarrier'),lossNoCarrier:S('lossNoCarrier')}}];}));
 const bothSum=Object.fromEntries(['granary','council','archive'].map(kind=>{const t={both:0,institutionOnly:0,practiceOnly:0,none:0};for(const r of rs)for(const q in t)t[q]+=r.both[kind][q];const n=sum(Object.values(t));return [kind,Object.fromEntries(Object.entries(t).map(([q,v])=>[q,r3(v/Math.max(1,n))]))];}));
 const coh=f=>D(rs,r=>r.cohesion[f]);const srcs=[...new Set(rs.flatMap(r=>Object.keys(r.cohesion.bySource)))];
 const evKinds=['writing','first_archive','first_terrace','first_library','apprentice','pottery','craft','disease','famine','trade','market','arrival','isolation','first_port','dispute','reconciliation','split','first_confederation'];
 summary.settings[k]={stage:STAGE[k],worlds:rs.length,msMedian:D(rs,r=>r.ms).median,
  levels:Object.fromEntries(Object.keys(rs[0].levels).map(q=>[q,D(rs,r=>r.levels[q])])),
  supports:Object.fromEntries(Object.keys(rs[0].supports).map(q=>[q,D(rs,r=>r.supports[q])])),knowledgeParts:Object.fromEntries(Object.keys(rs[0].knowledgeParts).map(q=>[q,D(rs,r=>r.knowledgeParts[q])])),
  floorWouldBind:D(rs,r=>r.floorWouldBind),institutions:inst,institutionsPerWorld:D(rs,r=>r.lives.length),institutionAndPractice:bothSum,
  cohesion:{askedUp:coh('askedUp'),askedDown:coh('askedDown'),applied:coh('applied'),clampTop:coh('clampTop'),clampBottom:coh('clampBottom'),
   bySource:Object.fromEntries(srcs.map(q=>[q,{n:D(rs,r=>r.cohesion.bySource[q]?.n??0).median,asked:D(rs,r=>r.cohesion.bySource[q]?.asked??0).median,applied:D(rs,r=>r.cohesion.bySource[q]?.applied??0).median}]).sort((a,b)=>Math.abs(b[1].applied)-Math.abs(a[1].applied)).slice(0,14))},
  districts:{poorShare:D(rs,r=>r.districts.poor/Math.max(1,r.districts.districtYears)),poorLowCohesionShareOfPoor:D(rs,r=>r.districts.poor?r.districts.poorLowCohesion/r.districts.poor:null),poorHighCohesionShareOfPoor:D(rs,r=>r.districts.poor?r.districts.poorHighCohesion/r.districts.poor:null)},
  economy:Object.fromEntries(Object.keys(rs[0].economy).map(q=>[q,D(rs,r=>r.economy[q])])),
  events:Object.fromEntries(evKinds.map(e=>[e,{total:sum(rs.map(r=>r.events[e]??0)),median:D(rs,r=>r.events[e]??0).median}])),
  famine:{n:sum(rs.map(r=>r.famine.n)),meanChange:D(rs,r=>r.famine.meanChange)},disease:{n:sum(rs.map(r=>r.disease.n)),meanChange:D(rs,r=>r.disease.meanChange)},
  early:{firstWriting:D(rs,r=>r.early.firstWriting),neverWriting:rs.filter(r=>r.early.firstWriting===null).length,firstArchive:D(rs,r=>r.early.firstArchive),neverArchive:rs.filter(r=>r.early.firstArchive===null).length,
   first:Object.fromEntries(THRESHOLDS.map(t=>[t,{median:D(rs,r=>r.early.first[t]).median,never:rs.filter(r=>r.early.first[t]===null).length}])),
   upCrossings:Object.fromEntries(THRESHOLDS.map(t=>[t,D(rs,r=>r.early.upCrossings[t]).median])),stuckLongest:D(rs,r=>r.early.stuckLongest),archiveGap:distribution(rs.flatMap(r=>r.early.archiveGaps))},
  choices:{tiltMean:D(rs,r=>r.choices.tiltMean),tiltedShare:D(rs,r=>r.choices.tiltedShare)},
  voidExposure:{waterworksYears:D(rs,r=>r.voidExposure.waterworksYears),granaryYears:D(rs,r=>r.voidExposure.granaryYears)},
  divergence:k==='base'?null:{diverged:rs.filter(r=>r.divergence).length,firstYear:D(rs,r=>r.divergence?.year),what:Object.fromEntries([...new Set(rs.map(r=>r.divergence?.what??'none'))].map(w=>[w,rs.filter(r=>(r.divergence?.what??'none')===w).length]))},
  checks:{drawsEqual:rs.every(r=>r.checks.drawsTotal===r.checks.drawsExpected),carrierChecked:sum(rs.map(r=>r.checks.carrierChecked))},
  ...(rs[0].strength?{strength:Object.fromEntries(Object.keys(rs[0].strength).map(q=>{const T=rs.map(r=>r.strength[q]),y=sum(T.map(t=>t.years));
    return [q,{years:D(rs,r=>r.strength[q].years),mean:D(rs,r=>r.strength[q].mean),ge90Share:y?r3(sum(T.map(t=>t.ge90))/y):null,bands:y?[0,1,2,3].map(b=>r3(sum(T.map(t=>t.b[b]))/y)):null,
     longest90:D(rs,r=>r.strength[q].longest90),gainEvent:D(rs,r=>r.strength[q].gainEvent),gainChoice:D(rs,r=>r.strength[q].gainChoice),ageingLoss:D(rs,r=>r.strength[q].ageingLoss)}];})),
   chosen:{n:sum(rs.map(r=>r.chosen.n)),argmaxShare:r3(sum(rs.map(r=>r.chosen.argmax))/Math.max(1,sum(rs.map(r=>r.chosen.n)))),weightChosen:D(rs,r=>r.chosen.weightChosen),
    byTendency:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.chosen.byTendency)))].map(q=>[q,sum(rs.map(r=>r.chosen.byTendency[q]??0))]))},
   voids:{draw:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.voids.draw)))].map(q=>[q,sum(rs.map(r=>r.voids.draw[q]??0))])),choice:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.voids.choice)))].map(q=>[q,sum(rs.map(r=>r.voids.choice[q]??0))])),
    drawApplied:sum(rs.map(r=>r.voids.drawApplied)),choiceApplied:sum(rs.map(r=>r.voids.choiceApplied))},
   housing:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.housing)))].map(q=>[q,D(rs,r=>r.housing[q]??0).median])),scaleMean:D(rs,r=>r.scaleMean),
   episodes:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.episodes)))].sort().map(q=>[q,sum(rs.map(r=>r.episodes[q]??0))])),
   splits:Object.fromEntries(Object.keys(rs[0].splits).map(q=>[q,sum(rs.map(r=>r.splits[q]))])),
   ...(rs[0].gainsF?{gainsF:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.gainsF)))].map(q=>[q,Object.fromEntries(Object.keys(rs.find(r=>r.gainsF[q]).gainsF[q]).map(f=>[f,sum(rs.map(r=>r.gainsF[q]?.[f]??0))]))])),
    tradeCarrier:Object.fromEntries(['existing','all'].map(w=>[w,Object.fromEntries(['agreementOnly','marketOnly','both','none'].map(c=>[c,sum(rs.map(r=>r.tradeCarrier[w][c]))]))])),
    exchangeCorr:Object.fromEntries(Object.keys(rs[0].exchangeCorr).map(q=>[q,D(rs,r=>r.exchangeCorr[q])])),
    weighted:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.weighted)))].sort().map(q=>[q,Object.fromEntries(['n','selected','selectedWithout','shareWith','shareWithout'].map(f=>[f,r3(sum(rs.map(r=>r.weighted[q]?.[f]??0)))]))])),
    choiceWeighted:{n:sum(rs.map(r=>r.choiceWeighted.n)),changed:sum(rs.map(r=>r.choiceWeighted.changed)),byStatus:Object.fromEntries([...new Set(rs.flatMap(r=>Object.keys(r.choiceWeighted.byStatus)))].sort().map(q=>[q,sum(rs.map(r=>r.choiceWeighted.byStatus[q]??0))]))},
    strainCheck:{compared:sum(rs.map(r=>r.strainCheck.compared)),mismatch:sum(rs.map(r=>r.strainCheck.mismatch))},
    chosenTilted:{n:sum(rs.map(r=>r.chosen.tiltedN)),argmax:sum(rs.map(r=>r.chosen.argmaxTilted)),expectedArgmax:r3(sum(rs.map(r=>r.chosen.expectedArgmaxTilted))),expectedChosenAll:r3(sum(rs.map(r=>r.chosen.expectedChosen)))},
    linked:rs[0].linked!==undefined?sum(rs.map(r=>r.linked)):undefined,
    // D4c-5: exchange across worlds (the worlds' long-term means) first, then within the worlds (windows, lags)
    ...(rs[0].exLong?{exchangeAcross:Object.fromEntries(['short','traded','markets','agreements','tradeNetwork',...(S3?['tradeStrength']:[])].map(q=>{const ok=rs.filter(r=>r.exLong.exchange!==null&&r.exLong[q]!==null);
      const a=ok.map(r=>r.exLong.exchange),b=ok.map(r=>r.exLong[q]),ma=mean(a),mb=mean(b);let sab=0,saa=0,sbb=0;a.forEach((v,i)=>{sab+=(v-ma)*(b[i]-mb);saa+=(v-ma)**2;sbb+=(b[i]-mb)**2;});return [q,{worlds:ok.length,r:saa&&sbb?r3(sab/Math.sqrt(saa*sbb)):null}];})),
     exchangeLevel:D(rs,r=>r.exLong.exchange),
     windowCorr:Object.fromEntries(Object.keys(rs[0].windowCorr).map(W=>[W,Object.fromEntries(Object.keys(rs[0].windowCorr[W]).map(q=>[q,D(rs,r=>r.windowCorr[W][q])]))])),
     lagCorr:Object.fromEntries(Object.keys(rs[0].lagCorr).map(L=>[L,Object.fromEntries(Object.keys(rs[0].lagCorr[L]).map(q=>[q,D(rs,r=>r.lagCorr[L][q])]))])),
     lostWithCarrier:{n:sum(rs.map(r=>r.lostWithCarrier.length)),byKind:Object.fromEntries([...new Set(rs.flatMap(r=>r.lostWithCarrier.map(x=>x.kind)))].map(q=>[q,rs.flatMap(r=>r.lostWithCarrier).filter(x=>x.kind===q).length])),
      lifespan:distribution(rs.flatMap(r=>r.lostWithCarrier.filter(x=>x.from!==null).map(x=>x.year-x.from))),carrierShare:distribution(rs.flatMap(r=>r.lostWithCarrier.map(x=>x.carrierYears/Math.max(1,x.carrierYears+x.noCarrierYears)))),
      decays:distribution(rs.flatMap(r=>r.lostWithCarrier.map(x=>x.decays))),samples:rs.flatMap(r=>r.lostWithCarrier.map(x=>({id:r.id,...x}))).slice(0,S3?Infinity:12)}}:{})}:{}),
   strain:{strainedShare:D(rs,r=>r.strain.strained/Math.max(1,r.strain.districtYears)),strained8:sum(rs.map(r=>r.strain.strained8)),recoveringShare:D(rs,r=>r.strain.recovering/Math.max(1,r.strain.districtYears)),
    strainedHighCohesion:sum(rs.map(r=>r.strain.strainedHighCohesion)),strained:sum(rs.map(r=>r.strain.strained)),approxPoorLow:sum(rs.map(r=>r.strain.approxPoorLow))}}:{})};
}
const resultsJson=JSON.stringify({summary,rows});
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:sha(resultsJson),commit,dirtyWorktree:dirty,summary,rows,saves:saveRows},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c3',worlds:summary.worlds,fails:failsAll.length,saves:summary.saves,resultsSha256:sha(resultsJson),out}));
