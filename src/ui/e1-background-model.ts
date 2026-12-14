/**
 * Issue #40 D5-2b-2: what 「この記録の背景」 shows for one record at the observed year Y (docs/issue40-d5-2b-e1-ui.md,
 * design §33). Pure: from E1 at Y (associationsE1) and the record id, it picks the series the record belongs to or
 * cites, and turns them into display data and the approved wording. No DOM, no state is written, nothing after Y.
 *
 *  - The entry exists only for a shortage record or a record citing a shortage record of year ≤ Y (e1RoleOf).
 *  - Citations (relatedIds) are kept apart from the records of the same period and from the later records, which carry
 *    no claimed relation. Episodes are a separate part. No recovery, success or failure is asserted by this text.
 *  - Lists keep the E1 order (the history order: by year, then record order). The first LIST_INITIAL are shown, plus the
 *    opened record when it lies further down; the rest are counted exactly and shown on request.
 */
import {E1_GROUPING_YEARS,E1_SITE_NAMES,type E1Record,type E1RecordKind,type E1Series,type E1View} from '../story/association-e1.js';

export const LIST_INITIAL=6;
export const E1_RECORD_KIND_LABELS:Readonly<Record<E1RecordKind,string>>=Object.freeze({migration:'移住',housing:'住まい',building:'建物','public-space':'広場・共有地',choice:'選択',scale:'呼び名',other:'その他'});
/** Display names only (§33 Q3); the identifiers, definitions and transitions of the episodes are unchanged. */
export const EPISODE_KIND_LABELS:Readonly<Record<string,string>>=Object.freeze({food:'食糧',trade:'交易',recovery:'被害と復旧',society:'共同体の変化'});
export const EPISODE_STATUS_LABELS:Readonly<Record<string,string>>=Object.freeze({active:'継続中',resolved:'終結',abandoned:'打ち切り'});
export const EPISODE_STEP_LABELS:Readonly<Record<string,string>>=Object.freeze({started:'始まり',reassessed:'見直し','response-started':'対応の開始','response-failed':'対応の途絶','response-changed':'対応の変更',resolved:'終結',abandoned:'打ち切り'});

export interface E1Item {readonly id:string;readonly year:number;readonly title:string;
 /** The tag under the title (kind, direction of the citation); "この記録" for the opened record. */
 readonly note:string;readonly self:boolean}
export interface E1List {
 readonly items:readonly E1Item[];
 /** Ids shown before expanding: the first LIST_INITIAL, and the opened record when it lies further down. */
 readonly initial:ReadonlySet<string>;
 /** items.length − initial.size: exactly the records left out until expanded. */
 readonly hidden:number;
 readonly empty:string;
}
export interface E1SeriesView {
 readonly id:string;readonly heading:string;readonly basic:string;
 readonly shortages:readonly {readonly id:string;readonly year:number;readonly self:boolean}[];
 readonly groupingNote:string;
 /** null: neither citations nor records of the same period; `bare` says so in one line. */
 readonly citing:E1List|null;readonly samePeriod:E1List|null;readonly bare:string|null;
 readonly later:{readonly sentence:string;readonly list:E1List|null};
 readonly episodes:readonly {readonly id:string;readonly heading:string;readonly steps:readonly {readonly id:string;readonly year:number;readonly label:string}[]}[];
}
export interface E1BackgroundView {
 readonly recordId:string;readonly year:number;readonly role:'shortage'|'citing';
 readonly title:string;readonly subtitle:string;
 readonly scope:string;
 /** Shown once, only while observing a past year (a later year can be observed). */
 readonly hint:string|null;
 /** The shortage records the opened record cites (citing records only), each once, in record order. */
 readonly cited:E1List|null;
 readonly series:readonly E1SeriesView[];
}
export const E1_TEXT=Object.freeze({
 entry:'この記録の背景',
 cited:'この記録が引用している記録',
 citing:'この不足を引用する記録',
 samePeriod:'同じ時期・同じ地区の記録',
 samePeriodNote:'不足の記録を引用していません。この連なりとの関係は、記録には示されていません。',
 later:'この後の記録',
 laterNote:'不足の記録を引用していない、この地区の住まい・建物・呼び名の記録です。不足との関係は、記録には示されていません。',
 episodes:'エピソード（別の記録）',
 noEpisode:'この連なりの不足の記録を出典とするエピソードはありません。',
 hint:'後の年を観測すると、その時点までの記録を辿ることができます。',
 groupingNote:`不足の記録どうしの間が${E1_GROUPING_YEARS}年以内のものを、ひとつの連なりとして並べています。記録の間が空いていても、不足がなかったとは限りません。`,
 self:'この記録',
 shortage:'食糧不足',
});
const fmt=(v:number)=>new Intl.NumberFormat('ja-JP').format(v);

function list(items:readonly E1Item[],empty:string):E1List {
 const initial=new Set(items.slice(0,LIST_INITIAL).map(i=>i.id));
 for(const i of items)if(i.self)initial.add(i.id);
 return Object.freeze({items:Object.freeze([...items]),initial,hidden:items.length-initial.size,empty});
}
const uniq=<T extends {id:string}>(rs:readonly T[])=>{const seen=new Set<string>();return rs.filter(r=>!seen.has(r.id)&&(seen.add(r.id),true));};
const yearsOf=(ids:readonly string[],year:(id:string)=>number|undefined)=>[...new Set(ids.map(year).filter((y):y is number=>y!==undefined))];

/** The series the record takes part in at view.year: its own series (a shortage) or every series it cites. */
export function seriesOfRecord(view:E1View,id:string):{role:'shortage'|'citing';series:readonly E1Series[]}|null {
 const own=view.series.find(s=>s.shortages.some(x=>x.id===id));
 if(own)return {role:'shortage',series:[own]};
 const cited=view.series.filter(s=>s.citing.some(r=>r.id===id));
 return cited.length?{role:'citing',series:cited}:null;
}

function seriesView(s:E1Series,Y:number,focus:string,year:(id:string)=>number|undefined):E1SeriesView {
 const place=E1_SITE_NAMES[s.district]!;
 const item=(r:E1Record,note:string):E1Item=>({id:r.id,year:r.year,title:r.title,note:r.id===focus?E1_TEXT.self:note,self:r.id===focus});
 const citing=uniq(s.citing),same=uniq(s.uncitedSamePeriod),later=uniq(s.laterUncited);
 const bare=!citing.length&&!same.length;
 let sentence:string;
 if(s.nextSeriesFirst!==null)sentence=`最後の不足の記録から、世界暦 ${fmt(s.nextSeriesFirst)}年に${place}の不足が再び記録されるまで（${fmt(s.nextSeriesFirst-s.last)}年）。`;
 else if(s.yearsSinceLast===0)sentence=`最後の不足の記録は、観測している世界暦 ${fmt(Y)}年のものです。`;
 else if(s.open)sentence=`最後の不足の記録から${fmt(s.yearsSinceLast)}年。間が${E1_GROUPING_YEARS}年以内のため、世界暦 ${fmt(Y)}年の時点では、この連なりは区切られていません。`;
 else sentence=`最後の不足の記録から${fmt(s.yearsSinceLast)}年。世界暦 ${fmt(Y)}年まで、${place}の不足の記録はありません。`;
 return Object.freeze({
  id:s.id,heading:`${place}の食糧不足の記録の連なり`,
  basic:`${s.first===s.last?`世界暦 ${fmt(s.first)}年`:`世界暦 ${fmt(s.first)}〜${fmt(s.last)}年`} · 不足の記録 ${s.shortages.length}件`,
  shortages:Object.freeze(s.shortages.map(x=>({id:x.id,year:x.year,self:x.id===focus}))),
  groupingNote:E1_TEXT.groupingNote,
  citing:bare?null:list(citing.map(r=>item(r,`${E1_RECORD_KIND_LABELS[r.kind]} · ${yearsOf(r.cites??[],year).map(y=>`${fmt(y)}年`).join('・')}の不足を引用`)),'この連なりの不足を引用する記録はありません。'),
  samePeriod:bare?null:list(same.map(r=>item(r,E1_RECORD_KIND_LABELS[r.kind])),'この期間に、この地区の移住・住まい・建物の記録はほかにありません。'),
  bare:bare?'この連なりの不足を引用する記録も、同じ時期のこの地区の移住・住まい・建物の記録もありません。':null,
  later:Object.freeze({sentence,list:s.yearsSinceLast>0?list(later.map(r=>item(r,E1_RECORD_KIND_LABELS[r.kind])),'この間の、この地区の住まい・建物・呼び名の記録はありません。'):null}),
  episodes:Object.freeze(s.episodes.map(e=>Object.freeze({id:e.episodeId,
   heading:`${EPISODE_KIND_LABELS[e.kind]??e.kind}のエピソード · 世界暦 ${fmt(Y)}年の時点で${EPISODE_STATUS_LABELS[e.status]??e.status}`,
   steps:Object.freeze(e.transitions.filter(t=>t.year<=Y).map(t=>({id:t.id,year:t.year,label:EPISODE_STEP_LABELS[t.kind]??t.kind})))}))),
 });
}

/**
 * The background of record `id` at E1's year (view.year), or null when the record has none. `history` is the state's
 * history (read only; used for the titles, years and order of the cited records); `latest` is the last confirmed year
 * (a past view gets the hint). The lookup built here lives only for this call.
 */
export function e1BackgroundView(view:E1View,id:string,history:readonly {readonly id:string;readonly year:number;readonly title:string}[],latest:number):E1BackgroundView|null {
 const Y=view.year,rel=seriesOfRecord(view,id);if(!rel)return null;
 const at=new Map<string,number>();history.forEach((q,i)=>at.set(q.id,i));
 const r=at.has(id)?history[at.get(id)!]!:null;if(!r||r.year>Y)return null;
 const year=(x:string)=>{const i=at.get(x);return i!==undefined&&history[i]!.year<=Y?history[i]!.year:undefined;};
 let cited:E1List|null=null;
 if(rel.role==='citing'){
  const ids=new Set(rel.series.flatMap(s=>s.citing.filter(c=>c.id===id).flatMap(c=>c.cites??[])));
  const items=[...ids].map(x=>at.get(x)).filter((i):i is number=>i!==undefined&&history[i]!.year<=Y).sort((a,b)=>a-b)
   .map(i=>({id:history[i]!.id,year:history[i]!.year,title:history[i]!.title,note:E1_TEXT.shortage,self:false}));
  cited=list(items,'');
 }
 return Object.freeze({recordId:id,year:Y,role:rel.role,title:E1_TEXT.entry,subtitle:`世界暦 ${fmt(r.year)}年 · ${r.title}`,
  scope:`世界暦${fmt(Y)}年までの記録を表示しています。`,hint:Y<latest?E1_TEXT.hint:null,cited,
  series:Object.freeze(rel.series.map(s=>seriesView(s,Y,id,year)))});
}
