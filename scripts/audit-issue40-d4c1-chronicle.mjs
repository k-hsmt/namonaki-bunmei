/**
 * Issue #40 D4c-1 (auxiliary, Human judgement material; not a completion condition): the chronicles of base, H1, W1 and
 * H1W side by side, for the same world and the same years, in full chronological order (never a selection).
 *  - desert-1 (seed 3), 2150..2500 (the dry excursion of 2200); tundra-6 (seed 115), 4150..4500 (the cold excursion of
 *    4200); one temperate-forest world (seed 6) over a whole 500-year era whose excursion is wet or hot (little effect).
 *  - civilization records and regional records apart; consecutive regional records of the same title (vacant homes,
 *    shortages, …) are folded into one line with their years and count, and the folding is marked;
 *  - per window: events, years with no civilization record, B and the draw probability at each draw (same draw).
 * Output: docs/issue40-d4c1-chronicles.md and artifacts/history40-d4c1-chronicle/report.json.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {populationTotalsBetween} from '../dist/story/observations.js';
import {calmClimateTarget} from '../dist/environment/progression-v1.js';

const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
const SETTINGS={base:BASE,H1:BASE+'+hardship-d4c1-h1',W1:BASE+'+hardship-d4c1-w1',H1W:BASE+'+hardship-d4c1-h1w'};
const kindOf=g=>Math.abs(g.humidity)>=32?(g.humidity<0?'乾燥':'湿潤'):Math.abs(g.temperature)>=32?(g.temperature<0?'寒冷':'高温'):'なし';
// the temperate world's era: the first era from 1000 whose excursion is wet or hot
const temperateSeed=6;let era=1000;for(let e=1000;e<=4500;e+=500){const k=kindOf(calmClimateTarget(temperateSeed,e+200,0));if(k==='湿潤'||k==='高温'){era=e;break;}}
const CASES=[{id:'desert-1',seed:3,from:2150,to:2500},{id:'tundra-6',seed:115,from:4150,to:4500},{id:'temperate_forest-1',seed:temperateSeed,from:era,to:era+499}];

const md=['# Issue #40 D4c-1｜年代記の読み比べ（base・H1・W1・H1W）','',
 '- 補助のHuman判断の材料（完了の条件ではない）。`scripts/audit-issue40-d4c1-chronicle.mjs` が書き出した。',
 '- 同じ世界・同じ期間の記録を、設定ごとに**すべて時系列で**並べる（選んだ抜粋ではない）。',
 '- 文明全体の記録（「文明」）と地域の記録（「地域」）を分ける。地域の記録で、同じ題名が続くものは1行にまとめ、年と件数を書く（「〔まとめ〕」と表示）。',
 '- 表の B・抽選の確率は、各年の抽選の時点の値（同じ抽選の記録から）。base は B を計算しない（設定がないため。表では「—」）。',''];
const out=[];
for(const c of CASES){
 md.push(`## ${c.id}（seed ${c.seed}）${c.from}〜${c.to}年`,'');
 const g=calmClimateTarget(c.seed,c.from-(c.from%500)+200,0);md.push(`- この期間の気候の振れ：${kindOf(g)}（${c.from-(c.from%500)+200}〜${c.from-(c.from%500)+299}年の目標。湿度 ${g.humidity}・気温 ${g.temperature}）`,'');
 const rows=[];
 for(const [name,policy] of Object.entries(SETTINGS)){
  const draws=new Map();let w=await createReviewWorld(c.seed,policy);
  while(w.terrain.review.state.year<c.to||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,c.to-s.year,'automatic',{draw:r=>draws.set(r.year,r)});}
  const s=w.terrain.review.state,pop=populationTotalsBetween(s.observation,0,c.to).map(x=>x.population),rec=s.history.filter(h=>h.year>=c.from&&h.year<=c.to);
  const civ=rec.filter(h=>h.tag!=='地域'),reg=rec.filter(h=>h.tag==='地域'),civYears=new Set(civ.map(h=>h.year));
  const ds=[...Array(c.to-c.from+1)].map((_,k)=>draws.get(c.from+k)).filter(Boolean),hasB=ds.some(d=>d.burden!==undefined),Bs=ds.map(d=>d.burden??0),ps=ds.map(d=>d.probability);
  // the longest run of years with no civilization record
  let quiet=0,run=0;for(let y=c.from;y<=c.to;y++){run=civYears.has(y)?0:run+1;quiet=Math.max(quiet,run);}
  const row={setting:name,people:[pop[c.from],Math.min(...pop.slice(c.from,c.to+1)),pop[c.to]],civilization:civ.length,regional:reg.length,events:ds.filter(d=>d.selected).length,
   quietYears:(c.to-c.from+1)-civYears.size,longestQuiet:quiet,Bmax:hasB?+Math.max(0,...Bs).toFixed(3):'—',B02:hasB?Bs.filter(b=>b>=.2).length:'—',B05:hasB?Bs.filter(b=>b>=.5).length:'—',pMean:+(ps.reduce((a,b)=>a+b,0)/ps.length).toFixed(3),pMax:+Math.max(...ps).toFixed(3)};
  rows.push(row);
  // the listing: civilization records one by one; regional records folded when the same title runs on
  const lines=[];let fold=null;const flush=()=>{if(fold){lines.push(fold.n>1?`- ${fold.first}〜${fold.last} 地域：${fold.title}　〔まとめ：${fold.n}件〕`:`- ${fold.first} 地域：${fold.title}`);fold=null;}};
  for(const h of rec){if(h.tag==='地域'){if(fold&&fold.title===h.title){fold.last=h.year;fold.n++;continue;}flush();fold={title:h.title,first:h.year,last:h.year,n:1};continue;}
   flush();const d=draws.get(h.year);lines.push(`- ${h.year} 文明〔${h.tag}〕：${h.title}${d&&d.selected===h.kind?(d.burden!==undefined?`（B ${d.burden.toFixed(2)}、確率 ${d.probability.toFixed(2)}）`:`（確率 ${d.probability.toFixed(2)}）`):''}`);}
  flush();
  out.push({case:c.id,...row,lines});
  md.push(`### ${name}`,'',...lines,'');
 }
 md.push('#### 集計','','| 設定 | 人口（初め・最小・終わり） | 文明の記録 | 地域の記録 | 抽選で成立した出来事 | 文明の記録のない年 | その最長の連続 | B の最大 | B≥0.2 の年 | B≥0.5 の年 | 抽選の確率（平均・最大） |','|---|---|---|---|---|---|---|---|---|---|---|');
 for(const r of rows)md.push(`| ${r.setting} | ${r.people.join('・')} | ${r.civilization} | ${r.regional} | ${r.events} | ${r.quietYears} | ${r.longestQuiet} | ${r.Bmax} | ${r.B02} | ${r.B05} | ${r.pMean}・${r.pMax} |`);
 md.push('');console.log('done',c.id);
}
await mkdir('artifacts/history40-d4c1-chronicle',{recursive:true});await writeFile('artifacts/history40-d4c1-chronicle/report.json',JSON.stringify(out,null,1)+'\n');
await writeFile('docs/issue40-d4c1-chronicles.md',md.join('\n')+'\n');
