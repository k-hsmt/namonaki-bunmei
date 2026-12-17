/**
 * Issue #40 D4d E1: observational associations of recurring shortages (docs/issue40-d4d-design.md §4, §9.6). Shown in
 * the production UI as 「この記録の背景」 since D5-2b-2 (docs/issue40-d5-2b-e1-ui.md, src/ui/e1-background-*.ts).
 *
 * A reading aid, derived again on every call from the confirmed records of year Y and before. It is not
 * an episode and is never saved; it reads nothing after Y, uses no RNG and changes no state, episode or experience.
 *
 *  - Series: per district, the records 「<地区>の食糧不足が続く」 in year order; a shortage record within G years of the
 *    previous one of the same district joins its series. G (25) is a display grouping by the interval between records,
 *    not the food episode's recovery condition: a gap in the records does not mean there was no shortage, and a series
 *    is a series of records, not a period of continuous shortage.
 *  - Districts: building and housing records by their buildingId, public-space records by their publicSpaceId; the shortage, scale and migration records only by their
 *    known title / body formats (a migration's title names its destination, its body begins with its origin). Anything
 *    else is unclassified, never guessed.
 *  - Citing records: records of year ≤ Y whose relatedIds name a shortage record of the series. Every reference is kept;
 *    counts are of distinct record ids.
 *  - Uncited records of the same district and period, and the later changes without a citation (from the series' last
 *    shortage record to the next series of the district, or to Y): listed apart, with no relation claimed.
 *  - The course after: the years since the last shortage record and whether the next series has begun by Y. Never a
 *    recovery or a response's success.
 *  - Formal episodes: the episodes (observed at Y) whose transitions cite a shortage record of the series, with their
 *    transitions through Y. Shown beside the series, never merged with it.
 */
import type {CivilizationState,RecordEntry} from './engine.js';
import {episodesAt} from './episodes.js';

export const E1_GROUPING_YEARS=25;
export const E1_SITE_NAMES=Object.freeze(['川辺','丘陵','入り江'] as const);
const SITE_PREFIX:Readonly<Record<string,number>>=Object.freeze({river:0,hill:1,coast:2});
const PUBLIC_SPACE=/^public-(river-bank|hill-side|coast-inlet)-/,PUBLIC_SITES=['river-bank','hill-side','coast-inlet'];
const SITE='(川辺|丘陵|入り江)';
const SHORTAGE=new RegExp(`^${SITE}の食糧不足が続く$`),MIGRATION=new RegExp(`^${SITE}へ住まいを移す人々$`),MIGRATION_FROM=new RegExp(`^${SITE}から、`);
const SCALE=new RegExp(`^${SITE}が(.+)と呼ばれるようになる$`);

export type E1RecordKind='migration'|'housing'|'building'|'public-space'|'choice'|'scale'|'other';
export interface E1Record {
 readonly id:string;readonly year:number;readonly kind:E1RecordKind;readonly title:string;readonly recordKind:string|null;
 /** The district the record is about (null: unclassified). For a migration, its origin. */
 readonly district:number|null;
 /** A migration's destination (its title). */
 readonly destination?:number;
 /** The shortage records of this series it cites (citing records only), every one. */
 readonly cites?:readonly string[];
 /** Every record id it cites (all its relatedIds). */
 readonly relatedIds:readonly string[];
}
export interface E1EpisodeLink {
 readonly episodeId:string;readonly kind:string;readonly status:string;
 readonly citedShortages:readonly string[];
 readonly transitions:readonly {readonly id:string;readonly year:number;readonly kind:string}[];
}
export interface E1Series {
 readonly id:string;readonly district:number;readonly first:number;readonly last:number;
 readonly shortages:readonly {readonly id:string;readonly year:number}[];
 readonly citing:readonly E1Record[];
 /** Distinct citing record ids by kind. */
 readonly citingCounts:Readonly<Record<E1RecordKind,number>>;
 readonly uncitedSamePeriod:readonly E1Record[];
 /** Changes of the district without a citation, after `last` and through `laterUntil`. */
 readonly laterUncited:readonly E1Record[];
 readonly laterUntil:number;
 readonly yearsSinceLast:number;
 /** The first shortage record of the district's next series, when it has begun by Y. */
 readonly nextSeriesFirst:number|null;
 /** Y − last ≤ G: a later record could still join this series. */
 readonly open:boolean;
 readonly episodes:readonly E1EpisodeLink[];
 readonly shortagesInEpisodes:number;
}
export interface E1View {
 readonly year:number;readonly grouping:number;
 readonly series:readonly E1Series[];
 /** Records that cite a shortage record but whose own kind/district could not be read, and shortage-like titles not read. */
 readonly unclassified:readonly string[];
}

const districtOf=(r:RecordEntry):number|null=>{
 let m:RegExpExecArray|null;
 if((m=SHORTAGE.exec(r.title)))return E1_SITE_NAMES.indexOf(m[1] as never);
 if(MIGRATION.test(r.title)){m=MIGRATION_FROM.exec(r.body);return m?E1_SITE_NAMES.indexOf(m[1] as never):null;}
 if(r.buildingId&&/^(housing|building)-/.test(r.kind??'')){const p=SITE_PREFIX[r.buildingId.split('-')[0]!];return p===undefined?null:p;}
 if(r.publicSpaceId&&/^public-space-/.test(r.kind??'')){m=PUBLIC_SPACE.exec(r.publicSpaceId);return m?PUBLIC_SITES.indexOf(m[1]!):null;}
 if((m=SCALE.exec(r.title)))return E1_SITE_NAMES.indexOf(m[1] as never);
 return null;
};
const kindOf=(r:RecordEntry):E1RecordKind=>MIGRATION.test(r.title)?'migration':/^housing-/.test(r.kind??'')?'housing':/^building-/.test(r.kind??'')?'building':/^public-space-/.test(r.kind??'')?'public-space':
 r.tag==='選択'?'choice':SCALE.test(r.title)?'scale':'other';
const view=(r:RecordEntry,cites?:readonly string[]):E1Record=>{
 const m=MIGRATION.exec(r.title);
 return Object.freeze({id:r.id,year:r.year,kind:kindOf(r),title:r.title,recordKind:r.kind??null,district:districtOf(r),
  ...(m?{destination:E1_SITE_NAMES.indexOf(m[1] as never)}:{}),...(cites?{cites:Object.freeze([...cites])}:{}),relatedIds:Object.freeze([...(r.relatedIds??[])])});
};
/** A change of a district that the later course lists (housing, buildings, scale). */
const isChange=(k:E1RecordKind)=>k==='housing'||k==='building'||k==='public-space'||k==='scale';

/** A shortage record of E1 (「<地区>の食糧不足が続く」): the one definition shared by the derivation and the UI's entry. */
export function isE1ShortageRecord(r:Pick<RecordEntry,'title'>):boolean {return SHORTAGE.test(r.title);}
/**
 * How a record of year ≤ Y takes part in E1 at Y, without deriving E1 (D5-2b-2, §33.3): 'shortage' when it is a shortage
 * record, 'citing' when its relatedIds name a shortage record of year ≤ Y, null otherwise. The same as the derivation:
 * every shortage record of year ≤ Y belongs to a series, and a citing record is a record of year ≤ Y naming one.
 * `record(id)` looks a record up by its id (undefined when there is none).
 */
export function e1RoleOf(r:RecordEntry,Y:number,record:(id:string)=>RecordEntry|undefined):'shortage'|'citing'|null {
 if(r.year>Y)return null;
 if(isE1ShortageRecord(r))return 'shortage';
 return (r.relatedIds??[]).some(id=>{const q=record(id);return q!==undefined&&q.year<=Y&&isE1ShortageRecord(q);})?'citing':null;
}

/** E1 at year Y: reads only the records (and episode transitions) of year ≤ Y. Pure; never throws on a short history. */
export function associationsE1(s:Readonly<CivilizationState>,Y:number,G=E1_GROUPING_YEARS):E1View {
 if(!Number.isSafeInteger(Y)||Y<0)throw new RangeError('E1: the observed year');
 const recs=s.history.filter(r=>r.year<=Y);
 const shortages=recs.filter(isE1ShortageRecord),shortageIds=new Set(shortages.map(r=>r.id));
 // series per district
 const groups:{district:number;list:RecordEntry[]}[]=[];
 for(const d of [0,1,2]){let cur:RecordEntry[]|null=null;
  for(const r of shortages){if(districtOf(r)!==d)continue;
   if(cur&&r.year-cur[cur.length-1]!.year<=G)cur.push(r);else{cur=[r];groups.push({district:d,list:cur});}}}
 groups.sort((a,b)=>a.list[0]!.year-b.list[0]!.year||a.district-b.district);
 const through=s.episodes?Math.min(Y,s.episodes.committedThrough):null;
 const episodes=through===null?[]:episodesAt(s,through);
 const citesShortage=(r:RecordEntry)=>(r.relatedIds??[]).some(id=>shortageIds.has(id));
 // Issue #40 D5-3c-2 (P4): every series used to scan all the records of year ≤ Y three times, classifying each record
 // again each time. The same classification (districtOf, kindOf, citesShortage, the shortage ids) is read once per call
 // here, and each list below is built from these positions in record order with the same filters, so each value is the
 // one the scans built. Nothing is kept after the call.
 const district=recs.map(districtOf),kind=recs.map(kindOf),cites=recs.map(citesShortage);
 const unclassified=new Set<string>();
 recs.forEach((r,i)=>{if(cites[i]&&kind[i]!=='choice'&&district[i]===null)unclassified.add(r.id);});
 // shortage id → positions of the records naming it (record order); district → positions of its records that are neither
 // a shortage record nor citing one (record order).
 const citedBy=new Map<string,number[]>(),plain=new Map<number,number[]>();
 recs.forEach((r,i)=>{
  for(const id of r.relatedIds??[])if(shortageIds.has(id)){const at=citedBy.get(id);if(!at)citedBy.set(id,[i]);else if(at[at.length-1]!==i)at.push(i);}
  const d=district[i]!;if(d!==null&&!shortageIds.has(r.id)&&!cites[i]){const at=plain.get(d);if(at)at.push(i);else plain.set(d,[i]);}
 });
 const series=groups.map(({district:d,list}):E1Series=>{
  const ids=new Set(list.map(r=>r.id)),first=list[0]!.year,last=list[list.length-1]!.year;
  const next=groups.find(g=>g.district===d&&g.list[0]!.year>last)?.list[0]!.year??null;
  const laterUntil=next===null?Y:next-1;
  const naming=new Set<number>();for(const id of ids)for(const i of citedBy.get(id)??[])naming.add(i);
  const citing=[...naming].sort((a,b)=>a-b).filter(i=>!ids.has(recs[i]!.id)).map(i=>{const r=recs[i]!;return view(r,(r.relatedIds??[]).filter(id=>ids.has(id)));});
  const citingCounts={migration:0,housing:0,building:0,'public-space':0,choice:0,scale:0,other:0} as Record<E1RecordKind,number>;
  for(const id of new Set(citing.map(r=>r.id)))citingCounts[citing.find(r=>r.id===id)!.kind]++;
  const uncited=(from:number,to:number,ok:(k:E1RecordKind)=>boolean)=>(plain.get(d)??[]).filter(i=>recs[i]!.year>=from&&recs[i]!.year<=to&&ok(kind[i]!)).map(i=>view(recs[i]!));
  const uncitedSamePeriod=uncited(first,last,k=>k==='migration'||isChange(k));
  const laterUncited=uncited(last+1,laterUntil,isChange);
  const links:E1EpisodeLink[]=[];for(const e of episodes){const cited=new Set<string>();for(const t of e.transitions)for(const x of t.evidence)if(x.type==='record'&&ids.has(x.id))cited.add(x.id);
   if(cited.size)links.push(Object.freeze({episodeId:e.id,kind:e.kind as string,status:e.status as string,citedShortages:Object.freeze([...cited].sort()),transitions:Object.freeze(e.transitions.map(t=>Object.freeze({id:t.id,year:t.year,kind:t.kind as string})))}));}
  const inEp=new Set(links.flatMap(l=>l.citedShortages));
  return Object.freeze({id:list[0]!.id,district:d,first,last,shortages:Object.freeze(list.map(r=>Object.freeze({id:r.id,year:r.year}))),citing:Object.freeze(citing),
   citingCounts:Object.freeze(citingCounts),uncitedSamePeriod:Object.freeze(uncitedSamePeriod),laterUncited:Object.freeze(laterUncited),laterUntil,
   yearsSinceLast:Y-last,nextSeriesFirst:next,open:next===null&&Y-last<=G,episodes:Object.freeze(links),shortagesInEpisodes:[...ids].filter(id=>inEp.has(id)).length});
 });
 return Object.freeze({year:Y,grouping:G,series:Object.freeze(series),unclassified:Object.freeze([...unclassified].sort())});
}
