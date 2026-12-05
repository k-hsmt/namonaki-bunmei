// Issue #40 D4c-4 R0 comparison (docs/issue40-d4c4-design.md §12–13): each of the six settings (base + I3, I2-slow,
// C-Ix + I3, with and without A + B) without and with R0, 70 worlds × 5000 years, GROUP=tuning|acceptance.
// Identity (everything but the memory's unchanged entries):
//  - the institutions shown every year (strengths, formations, losses; the past view's reconstruction), the lives and
//    their ids (I3's links);
//  - the whole state but the memory (population, economy, housing, buildings, scale, rng, history, decisions, episodes,
//    observation ledger), the architecture, the draw and choice receipts (ms removed), the experiences;
//  - the allowed differences: the log without R0 = the log with R0 + the entries that change nothing; lastChanged
//    differs only for a kind whose last entry without R0 is such an entry.
// Measures: the unchanged entries (whole run and from 1001), the choices' growth at the cap rebuilt from the decisions
// and the strength after the year's ageing and events (R0 worlds) and checked against the log without R0, the formal
// responses of the food episodes, and the independent check of the choice-failed experiences.
// A save of the R0 world at 2500 restores (one world per biome). Env: GROUP, HISTORY40_D4C4R0_SHARD=i/n, _MERGE=n, _QUICK=1,
// _CASE=seed:horizon (one world).
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execSync} from 'node:child_process';
import {BIOME_KINDS} from '../dist/climate/initial-climate-v1.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave} from '../dist/story/review-save-d2b.js';
import {legacyNames} from '../dist/story/engine.js';
import {episodesAt} from '../dist/story/episode-d2c-review.js';
import {experiencesThrough,choiceExperiencesThrough} from '../dist/story/experience-weights-d3e-review.js';
import {institutionLives} from '../dist/story/institutions-d4c3-review.js';
import {allocateSeeds} from './lib/history40-measures.mjs';

const GROUP=process.env.GROUP??'tuning';if(!['tuning','acceptance'].includes(GROUP))throw Error('GROUP');
const one=process.env.HISTORY40_D4C4R0_CASE?.split(':').map(Number);// seed:horizon, one world (a check of the code on a known case)
const quick=process.env.HISTORY40_D4C4R0_QUICK==='1'||!!one,HORIZON=one?one[1]:quick?1500:5000,W0=quick?500:1001,PER_BIOME=quick?1:10,BIOMES=quick?['steppe','grassland']:BIOME_KINDS;
const [shard,shards]=(process.env.HISTORY40_D4C4R0_SHARD??'0/1').split('/').map(Number),merge=Number(process.env.HISTORY40_D4C4R0_MERGE??0);
const out=`artifacts/history40-d4c4-r0-${GROUP}`,sha=s=>createHash('sha256').update(s).digest('hex');
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1';
const AB=BASE.replace('+population-','+weights-d3e-ab+population-'),R0='+memory-d4c4-r0';
const SETTINGS={base:BASE+'+institutions-d4c3-i3','base-ab':AB+'+institutions-d4c3-i3','i2-slow':BASE+'+institutions-d4c3-i2-slow','i2-slow-ab':AB+'+institutions-d4c3-i2-slow',
 'c-ix':BASE+'+institutions-d4c3-c-ix-i3','c-ix-ab':AB+'+institutions-d4c3-c-ix-i3'};
const allocation=allocateSeeds({tuning:10,acceptance:20});
const cases=one?[{id:'case-'+one[0],biome:'case',seed:one[0]}]:BIOMES.flatMap(b=>allocation.biomes[b][GROUP].slice(0,PER_BIOME).map((seed,rank)=>({id:`${b}-${rank+1}`,biome:b,seed})));
const CHOICE_REASON=/選択から備蓄|共同作業の経験が次の世代|異なる記憶を残す|移住者を迎え入れた経験|遠方への往来が次世代|病人を助けた記憶/;
// the growth a choice asks (engine.ts choose(): the label decides it, in this order)
const GROWTH=[[/蓄え|共同で分かち合う/,'granary',18],[/水路|橋|堤|再建/,'waterworks',18],[/記録|正本|両方を残す/,'archive',16],[/迎え入れ|共に暮らす/,'migration',25],[/交易|遠くの村/,'trade_network',15],[/看病/,'care',15]];
const inc=(o,k,n=1)=>{o[k]=(o[k]??0)+n;};
const fails=[];const check=(ok,msg)=>{if(!ok)fails.push(msg);};
const unchanged=log=>{const cur=new Map(),out=new Set();for(const e of log){if(cur.has(e.kind)&&e.action!=='lost'&&e.strength===cur.get(e.kind))out.add(e);if(e.action==='lost')cur.delete(e.kind);else cur.set(e.kind,e.strength);}return out;};
// the institutions shown for every year 1..H (the past view of main.ts), as one string per year
const shownByYear=(log,H)=>{const m=new Map(),out=[];let i=0;for(let y=1;y<=H;y++){while(i<log.length&&log[i].year<=y){const e=log[i++];if(e.action==='lost')m.delete(e.kind);else m.set(e.kind,e.strength+'/'+e.established);}out.push([...m].sort().join(','));}return out;};

async function run(c,policy,ab,saveAt){const draws=[],choices=[];const o={draw:r=>draws.push(r),...(ab?{choice:r=>choices.push(r)}:{})};let save=null;
 let w=await createReviewWorld(c.seed,policy);
 const to=async H=>{while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random',o):await advanceReviewWorld(w,H-s.year,'automatic',o);}};
 if(saveAt){await to(saveAt);save=await prepareReviewSave(w);}await to(HORIZON);
 return {w,save,receiptHash:sha(JSON.stringify([draws,choices],(k,v)=>k==='ms'||k==='weightMs'?undefined:v))};}

function compare(tag,a,b){const sa=a.w.terrain.review.state,sb=b.w.terrain.review.state,la=sa.memory.log,lb=sb.memory.log;
 const noop=unchanged(la);
 // the allowed differences
 check(unchanged(lb).size===0,tag+' R0 left an unchanged entry');
 const rest=la.filter(e=>!noop.has(e));check(rest.length===lb.length&&rest.every((e,i)=>JSON.stringify(e)===JSON.stringify(lb[i])),tag+' log = R0 log + unchanged entries');
 for(const k of new Set([...Object.keys(sa.memory.legacies),...Object.keys(sb.memory.legacies)])){const x=sa.memory.legacies[k],y=sb.memory.legacies[k];
  check(!!x&&!!y,tag+' legacy present '+k);if(!x||!y)continue;
  check(x.strength===y.strength&&x.established===y.established&&x.origin===y.origin,tag+' legacy '+k);
  const lastA=la.filter(e=>e.kind===k).at(-1),lastB=lb.filter(e=>e.kind===k).at(-1);
  check(x.lastChanged===lastA.year&&y.lastChanged===lastB.year,tag+' lastChanged = its last entry '+k);
  if(x.lastChanged!==y.lastChanged)check(noop.has(lastA),tag+' lastChanged differs only after an unchanged entry '+k);}
 // the identities
 check(JSON.stringify({...sa,memory:null})===JSON.stringify({...sb,memory:null}),tag+' state but memory');
 check(JSON.stringify(a.w.architecture)===JSON.stringify(b.w.architecture),tag+' architecture');
 check(a.receiptHash===b.receiptHash,tag+' receipts');
 const ya=shownByYear(la,HORIZON),yb=shownByYear(lb,HORIZON);check(ya.every((v,i)=>v===yb[i]),tag+' institutions shown every year');
 const t=s=>s.episodes.committedThrough;check(JSON.stringify([experiencesThrough(sa,t(sa)),choiceExperiencesThrough(sa,t(sa))])===JSON.stringify([experiencesThrough(sb,t(sb)),choiceExperiencesThrough(sb,t(sb))]),tag+' experiences');
 let lives=['',''];try{lives=[JSON.stringify(institutionLives(sa,legacyNames)),JSON.stringify(institutionLives(sb,legacyNames))];}catch(e){check(false,tag+' lives: '+e.message);}
 check(lives[0]===lives[1],tag+' institution lives and ids');
 return noop;}

// the choices' growth, rebuilt from the decisions and the strength after the year's ageing and events (R0 world);
// checked against the log without R0, where the choice's own entry gives the strength before and after
function growth(tag,sa,sb){const g={choices:0,requests:{},capped:{},cut:{},asked:0,gained:0};
 const before=(log,k,y)=>{let v=0;for(const e of log){if(e.year>y)break;if(e.kind!==k||(e.year===y&&CHOICE_REASON.test(e.reason)))continue;v=e.action==='lost'?0:e.strength;}return v;};
 for(const d of sb.decisions){if(d.year<W0)continue;g.choices++;
  for(const [re,k,n] of GROWTH){if(!re.test(d.label))continue;inc(g.requests,k);const b=before(sb.memory.log,k,d.year),gain=Math.min(100,b+n)-b;g.asked+=n;g.gained+=gain;if(gain<n)inc(g.capped,k);if(gain===0)inc(g.cut,k);
   // without R0 the choice's entry is there (or, at 0 before, the formation): the same before and after
   const own=sa.memory.log.find(e=>e.year===d.year&&e.kind===k&&CHOICE_REASON.test(e.reason));check(!!own&&own.strength===b+gain&&before(sa.memory.log,k,d.year)===b,tag+' choice growth rebuilt '+d.year+' '+k);}}
 return g;}

// the food episodes' formal responses, and the independent check of the choice-failed experiences
function responses(tag,s){const r={started:{},changed:{},failed:{}},byId=new Map(s.history.map(x=>[x.id,x]));
 const eps=episodesAt(s,s.episodes.committedThrough).filter(e=>e.kind==='food');
 for(const e of eps)for(const t of e.transitions){if(t.year<W0)continue;const kind=t.state?.response?.kind?.startsWith('decision:')?'decision':t.state?.response?.kind;
  if(t.kind==='response-started')inc(r.started,kind);if(t.kind==='response-changed')inc(r.changed,kind);if(t.kind==='response-failed')inc(r.failed,kind);}
 // choice-failed: its root is a choice record of a scarce-stores decision; its year the first response-failed with that choice as the response
 const first=new Map();for(const e of eps)for(const t of e.transitions)if(t.kind==='response-failed'&&t.state?.response?.kind?.startsWith('decision:')){const id=t.state.response.record;if(!first.has(id)||first.get(id).year>t.year)first.set(id,t);}
 const B=choiceExperiencesThrough(s,s.episodes.committedThrough).filter(x=>x.type==='choice-failed');
 for(const x of B){const t=first.get(x.root),c=byId.get(x.root),d=c&&s.decisions.find(d=>d.year===c.year&&d.templateId==='scarce-stores');
  check(!!t&&t.year===x.year&&t.id===x.transition&&c?.tag==='選択'&&d?.actionId===x.actionId&&t.state.response.kind==='decision:'+x.actionId,tag+' choice-failed independent');}
 check(B.length===first.size,tag+' choice-failed count');
 return {...r,choiceFailed:B.length};}

async function world(c,withSave){const rows=[];
 for(const [k,p] of Object.entries(SETTINGS)){const ab=k.endsWith('-ab'),tag=c.id+'/'+k;
  const a=await run(c,p,ab),b=await run(c,p+R0,ab,withSave?2500:0);
  const noop=compare(tag,a,b),sa=a.w.terrain.review.state,sb=b.w.terrain.review.state;
  const byKind={},late={};for(const e of noop){inc(byKind,e.kind);if(e.year>=W0)inc(late,e.kind);}
  let save=null;if(withSave){const back=await restoreReviewSave(b.save);check(JSON.stringify(back.terrain.review.state)===JSON.stringify((await (async()=>{let w=await createReviewWorld(c.seed,p+R0);while(w.terrain.review.state.year<2500||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,2500-s.year,'automatic');}return w;})()).terrain.review.state),tag+' save restores');
   let rejected=false;try{await restoreReviewSave({...b.save,policy:p});}catch{rejected=true;}check(rejected,tag+' relabelled save rejected');save={year:2500,restored:true,rejected};}
  rows.push({id:c.id,seed:c.seed,setting:k,unchanged:{all:noop.size,byKind,from1001:late},logLength:[sa.memory.log.length,sb.memory.log.length],
   lastChangedDiff:Object.keys(sa.memory.legacies).filter(x=>sa.memory.legacies[x].lastChanged!==sb.memory.legacies[x]?.lastChanged).length,
   growth:growth(tag,sa,sb),responses:responses(tag,sb),save,stateSha:[sha(JSON.stringify(sa)),sha(JSON.stringify(sb))]});}
 return rows;}

let rows=[],failsAll=[];
if(merge){for(let i=0;i<merge;i++){const d=JSON.parse(await readFile(`${out}/rows-${i}.json`,'utf8'));rows.push(...d.rows);failsAll.push(...d.fails);}}
else{const firstOfBiome=new Set(one?[]:BIOMES.map(b=>cases.find(c=>c.biome===b).id));
 for(const [i,c] of cases.entries()){if(i%shards!==shard)continue;const t=performance.now();rows.push(...await world(c,!quick&&firstOfBiome.has(c.id)));console.log(c.id,Math.round(performance.now()-t)+'ms',fails.length+' fails');}
 failsAll=fails;if(shards>1){await mkdir(out,{recursive:true});await writeFile(`${out}/rows-${shard}.json`,JSON.stringify({rows,fails}));process.exit();}}

const addAll=objs=>{const t={};for(const o of objs)for(const [k,v] of Object.entries(o??{}))if(typeof v==='number')inc(t,k,v);else if(v&&typeof v==='object'&&!Array.isArray(v))t[k]=addAll([t[k]??{},v]);return t;};
const summary={group:GROUP,horizon:HORIZON,from:W0,worlds:new Set(rows.map(r=>r.id)).size,fails:failsAll.length,failSamples:failsAll.slice(0,20),settings:{}};
for(const k of Object.keys(SETTINGS)){const rs=rows.filter(r=>r.setting===k);
 summary.settings[k]={worlds:rs.length,unchanged:addAll(rs.map(r=>r.unchanged)),worldsWithUnchanged:rs.filter(r=>r.unchanged.all).length,
  identicalStates:rs.filter(r=>r.stateSha[0]===r.stateSha[1]).length,lastChangedDiff:rs.reduce((a,r)=>a+r.lastChangedDiff,0),
  growth:addAll(rs.map(r=>r.growth)),responses:addAll(rs.map(r=>r.responses)),saves:rs.filter(r=>r.save?.restored&&r.save?.rejected).length};}
const resultsJson=JSON.stringify({summary,rows});
let commit=null,dirty=null;try{commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim();dirty=execSync('git status --porcelain',{encoding:'utf8'}).trim().length>0;}catch{}
await mkdir(out,{recursive:true});
await writeFile(`${out}/report.json`,JSON.stringify({resultsSha256:sha(resultsJson),commit,dirtyWorktree:dirty,summary,rows},null,1)+'\n');
console.log(JSON.stringify({type:'issue40-d4c4-r0',group:GROUP,worlds:summary.worlds,fails:failsAll.length,resultsSha256:sha(resultsJson),out}));
