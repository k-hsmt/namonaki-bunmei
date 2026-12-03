/**
 * Issue #40 D4c-1b (supplementary survey; Human review of D4c-1, Q3): what the existing records already tell, for the
 * three worlds and years of the D4c-1 chronicle comparison. A display prototype only: no new record, no effect on the
 * world, no save change, no RNG drawn (the runs are the base policy's own; the reading is done afterwards).
 *  - base (p134-L1-up-C2): the existing episodes (D3a food, D3b trade, D3c recovery, D3d society) and the regional
 *    records, ordered by year, with the district, the object (district, route, building, housing), the record IDs and
 *    the episodes' source records. An episode is read with episodesAt(state, year): every transition is shown at its own
 *    year and the status of an episode is that known at the end of the window (nothing later is used).
 *  - the readability check: a shortage's start, a confirmed response, a failed response, a move, a building or housing
 *    change, a recovery; the regional records no episode cites; records cited by two episodes or more.
 *  - quiet (base, H1, W1, H1W): the years with no civilization record and with no record at all; runs ≥ 50 / ≥ 100.
 * Output: docs/issue40-d4c1b-episodes.md and artifacts/history40-d4c1b-episodes/report.json.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {episodesAt} from '../dist/story/episode-d2c-review.js';

const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
const SETTINGS={base:BASE,H1:BASE+'+hardship-d4c1-h1',W1:BASE+'+hardship-d4c1-w1',H1W:BASE+'+hardship-d4c1-h1w'};
// the windows of docs/issue40-d4c1-chronicles.md
const CASES=[{id:'desert-1',seed:3,from:2150,to:2500},{id:'tundra-6',seed:115,from:4150,to:4500},{id:'temperate_forest-1',seed:6,from:1500,to:1999}];
const SITE=[['川辺','river'],['丘陵','hill'],['入り江','coast']];
const districtOfTitle=t=>{const i=SITE.findIndex(([n])=>t.startsWith(n));return i<0?null:i;};
const districtOfKey=k=>{const i=SITE.findIndex(([,p])=>k.includes(':'+p));return i<0?null:i;};
const D=i=>i===null||i===undefined?'—':SITE[i][0];
const KIND={food:'食糧',trade:'交易',recovery:'災害の復旧',society:'社会の変容'};
const TR={started:'始まり',reassessed:'見直し','response-started':'対応の開始','response-changed':'対応の変更','response-failed':'対応の失敗',resolved:'解決',abandoned:'断念'};
const targetsOf=(e,st)=>e.kind==='food'?(st.districts??[]).map(i=>`地区:${D(i)}`):e.kind==='trade'?(st.routes??[]).map(i=>`交易路:${i}`):
 e.kind==='recovery'?Object.keys(st.objects??{}).map(k=>`${k}（${D(districtOfKey(k))}）`):(st.sites??[]).map(i=>`地区:${D(i)}`);
const responseOf=st=>!st?.response?null:typeof st.response==='string'?st.response:`${st.response.kind}（${st.response.record??''}）`;

async function runTo(seed,policy,to){let w=await createReviewWorld(seed,policy);
 while(w.terrain.review.state.year<to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,to-s.year,'automatic');}
 return w.terrain.review.state;}
function quietOf(s,from,to){const civ=new Set(s.history.filter(h=>h.tag!=='地域').map(h=>h.year)),any=new Set(s.history.map(h=>h.year));
 const runs=set=>{const r=[];let st=null;for(let y=from;y<=to+1;y++){const q=y<=to&&!set.has(y);if(q&&st===null)st=y;if(!q&&st!==null){r.push([st,y-1]);st=null;}}return r;};
 const rc=runs(civ),ra=runs(any),len=r=>r[1]-r[0]+1,long=r=>r.reduce((a,x)=>len(x)>len(a)?x:a,[0,-1]);
 return {years:to-from+1,civQuiet:rc.reduce((a,x)=>a+len(x),0),anyQuiet:ra.reduce((a,x)=>a+len(x),0),civLongest:long(rc),anyLongest:long(ra),
  civRuns50:rc.filter(x=>len(x)>=50).length,civRuns100:rc.filter(x=>len(x)>=100).length,anyRuns50:ra.filter(x=>len(x)>=50).length,anyRuns100:ra.filter(x=>len(x)>=100).length};}

const md=['# Issue #40 D4c-1b｜既存のエピソードと地域の記録の読み取り（年代記の読み比べと同じ期間）','',
 '- 補足調査（D4c-1 Humanレビュー Q3）。`scripts/audit-issue40-d4c1b-episodes.mjs` が書き出した。表示の試作のみ：新しい記録の生成・世界への作用・保存の形式の変更・乱数の消費はない。',
 '- base（p134-L1-up-C2）の世界。既存のエピソード（D3a 食糧・D3b 交易・D3c 災害の復旧・D3d 社会の変容）と地域の記録を、年の順に並べる。',
 '- エピソードは `episodesAt(状態, 期間の終わり)` で読む。各段階はその年に表示し、状態は期間の終わりの時点で分かっていたもの（それより後の情報は使わない）。',
 '- 地区は記録の題名の最初の語（川辺・丘陵・入り江）、または対象のID（building:river-…、housing:hill-…）から読む。',''];
const out=[];
for(const c of CASES){
 md.push(`## ${c.id}（seed ${c.seed}）${c.from}〜${c.to}年`,'');
 const states={};for(const [name,policy] of Object.entries(SETTINGS))states[name]=await runTo(c.seed,policy,c.to);
 const s=states.base,recs=s.history.filter(h=>h.year>=c.from&&h.year<=c.to),byId=new Map(s.history.map(h=>[h.id,h]));
 const eps=episodesAt(s,c.to).filter(e=>(e.endedYear===null||e.endedYear>=c.from)&&e.startedYear<=c.to);
 // the citations: which episode cites which record (origins and evidence of transitions in the window or before)
 const cites=new Map();for(const e of eps)for(const t of e.transitions)for(const ev of t.evidence)if(ev.type==='record'){const a=cites.get(ev.id)??new Set();a.add(e.id);cites.set(ev.id,a);}
 // the listing
 const lines=[],events=[];
 for(const h of recs)events.push({year:h.year,order:0,h});
 for(const e of eps)for(const t of e.transitions)if(t.year>=c.from&&t.year<=c.to)events.push({year:t.year,order:1,e,t});
 events.sort((a,b)=>a.year-b.year||a.order-b.order);
 let fold=null;const flush=()=>{if(fold){lines.push(fold.ids.length>1?`- ${fold.first}〜${fold.last} 地域［${D(fold.d)}］${fold.title}〔まとめ：${fold.ids.length}件〕 ids ${fold.ids.join(', ')}${fold.cited.size?`　← 引用：${[...fold.cited].join(', ')}`:''}`:
  `- ${fold.first} 地域［${D(fold.d)}］${fold.title}（${fold.kind??'—'}） id ${fold.ids[0]}${fold.cited.size?`　← 引用：${[...fold.cited].join(', ')}`:''}`);fold=null;}};
 for(const x of events){
  if(x.h&&x.h.tag==='地域'){const h=x.h,d=districtOfTitle(h.title)??(h.buildingId?districtOfKey(':'+h.buildingId):null),ci=cites.get(h.id)??new Set();
   if(fold&&fold.title===h.title&&!ci.size&&!fold.cited.size){fold.ids.push(h.id);fold.last=h.year;continue;}
   flush();fold={title:h.title,d,kind:h.kind,first:h.year,last:h.year,ids:[h.id],cited:ci};continue;}
  flush();
  if(x.h){const h=x.h,ci=cites.get(h.id);lines.push(`- ${h.year} 文明〔${h.tag}〕${h.title} id ${h.id}${ci?`　← 引用：${[...ci].join(', ')}`:''}`);continue;}
  const {e,t}=x,st=t.state??{};lines.push(`- ${t.year} 　〈${KIND[e.kind]} ${e.id}〉${TR[t.kind]??t.kind}${t.reason?`（${t.reason}）`:''}　対象：${targetsOf(e,st).join('・')||'—'}${responseOf(st)?`　対応：${responseOf(st)}`:''}　根拠：${t.evidence.map(v=>v.type==='record'?`記録 ${v.id}`:v.type==='ledger'?`台帳 ${v.key}@${v.year}`:`エピソード ${v.id}`).join('、')}`);}
 flush();
 md.push('### 年の順の一覧（base）','','- 「地域［地区］」は地域の記録。「〈…〉」はエピソードの段階。「← 引用」はその記録を根拠に挙げたエピソード。','',...lines,'');
 // the episodes
 md.push('### エピソードの一覧（期間の終わりの時点）','','| エピソード | 種類 | 対象 | 始まり | 出典の記録 | 段階（年:種類） | 期間の終わりの状態 |','|---|---|---|---|---|---|---|');
 for(const e of eps){const last=e.transitions.at(-1)?.state??{},status=e.status==='active'?'継続中':e.status==='resolved'?`解決（${e.endedYear}）`:`断念（${e.endedYear}）`;
  md.push(`| ${e.id} | ${KIND[e.kind]} | ${targetsOf(e,last).join('・')||'—'} | ${e.startedYear} | ${e.originRecordIds.join(', ')} | ${e.transitions.map(t=>`${t.year}:${TR[t.kind]??t.kind}${t.reason?`(${t.reason})`:''}`).join(' / ')} | ${status} |`);}
 md.push('');
 // readability
 const tr=eps.flatMap(e=>e.transitions.filter(t=>t.year>=c.from&&t.year<=c.to).map(t=>({e,t})));
 const regional=recs.filter(h=>h.tag==='地域'),uncited=regional.filter(h=>!cites.has(h.id)),multi=[...cites].filter(([id,set])=>set.size>1&&byId.get(id)?.year>=c.from&&byId.get(id)?.year<=c.to);
 const count=(f)=>tr.filter(f).length,byTitle=a=>Object.entries(a.reduce((o,h)=>{const k=h.kind??h.title.replace(/^(川辺|丘陵|入り江)(の|で|が|へ|に)?/,'');o[k]=(o[k]??0)+1;return o;},{})).sort((a,b)=>b[1]-a[1]);
 const read={
  shortageRecords:regional.filter(h=>/の食糧不足が続く$/.test(h.title)).length,
  foodStarted:count(x=>x.e.kind==='food'&&x.t.kind==='started'),foodSpread:count(x=>x.e.kind==='food'&&x.t.reason==='shortage-spread'),
  responses:tr.filter(x=>x.t.kind==='response-started'||x.t.kind==='response-changed').map(x=>`${x.t.year} ${x.e.id} ${responseOf(x.t.state)}`),
  failed:tr.filter(x=>x.t.kind==='response-failed').map(x=>`${x.t.year} ${x.e.id}`),
  moves:regional.filter(h=>/へ住まいを移す人々$/.test(h.title)).length,
  buildings:regional.filter(h=>/^(building|housing)-/.test(h.kind??'')).length,
  recovering:tr.filter(x=>x.t.reason==='supply-recovering'||x.t.reason==='burden-eased'||x.t.kind==='resolved').map(x=>`${x.t.year} ${x.e.id} ${x.t.kind}${x.t.reason?`(${x.t.reason})`:''}`),
  abandoned:tr.filter(x=>x.t.kind==='abandoned').map(x=>`${x.t.year} ${x.e.id}`),
  regional:regional.length,uncited:uncited.length,uncitedKinds:byTitle(uncited).slice(0,8),multi:multi.map(([id,set])=>`${id}（${byId.get(id)?.title}）：${[...set].join('・')}`)};
 md.push('### 読み取りの確認（base、この期間）','',
  `- 不足の記録（「…の食糧不足が続く」）：${read.shortageRecords}件。食糧のエピソードの始まり：${read.foodStarted}件、広がり（shortage-spread）：${read.foodSpread}件。`,
  `- 確認できた対応（response-started / changed）：${read.responses.length?read.responses.join('；'):'なし'}`,
  `- 対応の失敗：${read.failed.length?read.failed.join('；'):'なし'}。断念：${read.abandoned.length?read.abandoned.join('；'):'なし'}`,
  `- 移住の記録（「…へ住まいを移す人々」）：${read.moves}件。建物・住宅の変化の記録：${read.buildings}件。`,
  `- 回復・解決：${read.recovering.length?read.recovering.join('；'):'なし'}`,
  `- 地域の記録 ${read.regional}件のうち、どのエピソードにも引用されないもの：${read.uncited}件（多い順：${read.uncitedKinds.map(([k,n])=>`${k} ${n}`).join('、')}）。`,
  `- 二つ以上のエピソードに引用された記録：${read.multi.length?read.multi.join('；'):'なし'}`,'');
 // quiet
 const quiet=Object.fromEntries(Object.entries(states).map(([k,st])=>[k,quietOf(st,c.from,c.to)]));
 md.push('### 静かな年（4設定）','','| 設定 | 文明の記録のない年 | 記録が一つもない年 | 文明の記録のない最長の連続 | 記録が一つもない最長の連続 | 文明の記録のない連続 ≥50年・≥100年 | 記録のない連続 ≥50年・≥100年 |','|---|---|---|---|---|---|---|');
 for(const [k,q] of Object.entries(quiet))md.push(`| ${k} | ${q.civQuiet}／${q.years} | ${q.anyQuiet}／${q.years} | ${q.civLongest[1]-q.civLongest[0]+1}（${q.civLongest[0]}〜${q.civLongest[1]}） | ${q.anyLongest[1]-q.anyLongest[0]+1}（${q.anyLongest[0]}〜${q.anyLongest[1]}） | ${q.civRuns50}・${q.civRuns100} | ${q.anyRuns50}・${q.anyRuns100} |`);
 md.push('');
 out.push({case:c.id,episodes:eps.map(e=>({id:e.id,kind:e.kind,startedYear:e.startedYear,status:e.status,endedYear:e.endedYear,origins:e.originRecordIds,transitions:e.transitions.map(t=>[t.year,t.kind,t.reason??null])})),read,quiet});
 console.log('done',c.id);
}
await mkdir('artifacts/history40-d4c1b-episodes',{recursive:true});await writeFile('artifacts/history40-d4c1b-episodes/report.json',JSON.stringify(out,null,1)+'\n');
await writeFile('docs/issue40-d4c1b-episodes.md',md.join('\n')+'\n');
