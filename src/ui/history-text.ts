/**
 * Issue #40 D5-2c-2 (docs/issue40-d5-2c-text-design.md §12, design §37): the display wording of the history.
 *
 * The stored records stay as they were generated (the canonical text that E1, the institutions, the episodes and the save
 * check read). What the screen shows is derived here, each time it is drawn, from the canonical record and from what the
 * record is tied to by id at its creation (the housing event it caused, the event before it). The derivation is:
 *  - pure and read-only: no state, RNG, ledger or save is written; nothing here is stored or cached beyond one lookup;
 *  - a whitelist: a record is converted only when its kind / tag, title and body are exactly the generated form of a
 *    known producer. Anything else (an unknown kind or tag, a near-miss title, a body of neither direction, a missing
 *    ledger entry, an unknown choice) keeps its canonical text;
 *  - independent of the observed year and of later history: a record reads the same in every year it is observed.
 *
 * The display types are not RecordEntry: they hold the record id and only the text the screen needs, so a display text
 * can never be put back into the history, passed to E1 or the institutions, or saved.
 */
import type {RecordEntry,Decision,Dimension} from '../story/civilization-state-read.js';
import {decisionTemplatesV1} from '../story/decision-templates-v1.js';
import {DECISION_CATALOG} from '../story/civilization-decision-catalog.js';

/** The display of one record. `converted` tells whether any of the three differs from the canonical text. */
export interface RecordText {
 readonly recordId:string;readonly title:string;readonly body:string;readonly causes:readonly string[];readonly converted:boolean;
}
export type RelationKind='契機'|'災害'|'不足の期間中の記録'|'途絶中の往来'|'同じ対象の前の記録'|'同じ制度の前の喪失'|'前の記録';
/** One citation of a record (relatedIds), in the stored order. */
export interface RelationText {readonly recordId:string;readonly kind:RelationKind;readonly label:string}
export interface EffectText {readonly indicator:Dimension;readonly name:string;readonly direction:'up'|'down';readonly mark:'↑'|'↓'}
export interface PendingOptionText {
 /** The option's index in the pending decision (the choice is made by this index, never by the text). */
 readonly index:number;readonly label:string;readonly action:string;readonly effects:readonly EffectText[];
}
export interface PendingText {
 readonly headline:string;readonly body:string;readonly question:string;readonly note:string;
 readonly options:readonly PendingOptionText[];readonly converted:boolean;
}
/** The housing events the display reads: each by the record it caused (`causeRecordId`), with the block's event before. */
export interface HousingEventLike {
 readonly year:number;readonly seq:number;readonly kind:string;readonly blockId:string;
 readonly after:{readonly condition:string;readonly housingCount:number};readonly causeRecordId?:string;
}

export const HISTORY_TEXT=Object.freeze({
 causesHeading:'原因',
 relationsHeading:'引用している記録',
 pendingHeadline:'歴史に、ひとつの選択が訪れる。',
 pendingBody:'選ばれた方針は、記録として残る。どの選択も、その後の歴史を約束しない。',
 effectNote:'示されているのは、選択が指標に与える作用の方向です。その後の歴史や最終的な値を約束するものではありません。',
});
export const INDICATOR_NAMES:Readonly<Record<Dimension,string>>=Object.freeze({population:'人口',food:'食料',cohesion:'結束',knowledge:'知識',culture:'文化',exchange:'往来'});
const INDICATOR_ORDER:readonly Dimension[]=Object.freeze(['population','food','cohesion','knowledge','culture','exchange']);
/** 「調べる」: the names of the housing changes that the record titles now read differently (others are unchanged). */
export const HOUSING_CHANGE_LABELS:Readonly<Record<string,string>>=Object.freeze({reoccupied:'利用が増える',reused:'空き家に人が住む'});

const SITE='(川辺|丘陵|入り江)';
const exact=(s:string)=>new RegExp('^'+s+'$');
// ---- the generated forms (each copied from its producer; a record that differs in any part is not converted) -------
const SHORTAGE=Object.freeze({title:exact(`${SITE}の食糧不足が続く`),body:'収穫と蓄え、ほかの土地から届く荷を合わせても、暮らしに必要な食糧を賄えない年が続いた。'});
const CLOSURE=exact(`${SITE}と${SITE}を結ぶ往来が途絶える`);
const AGREEMENT=exact(`${SITE}と${SITE}が交易路を共同で維持する`);
const PAUSE=exact(`${SITE}と${SITE}の共同管理が休止する`);
const MIGRATION=exact(`${SITE}へ(?:住まいを移す|新たに定住する)人々`);
const EMPTIED=exact(`${SITE}に人が住まなくなる`);
const RESETTLED=Object.freeze({title:exact(`${SITE}に再び人が住む`),causes:['移住元の食糧事情','移住先の土地と収穫']});
const SCALE=Object.freeze({title:exact(`${SITE}が(集落|村|町|都市)と呼ばれるようになる`),
 grow:'建物の使い方と周囲との関係が、長い年月をかけて変わった。',shrink:'かつての建物や道を残したまま、暮らしの規模が変わった。'});
const HOUSING_BODY='確定した敷地と、それまでの住宅履歴を保ったまま暮らしが変わった。';
const HOUSING_CAUSE='地域の住宅の必要性と維持条件';
const HOUSING_TITLES:Readonly<Record<string,string>>={built:'に住宅街区が築かれる',underused:'で住宅街区の利用が減る',vacated:'で住宅街区が空き家になる',
 damaged:'で住宅街区が損傷する',ruined:'で住宅街区が廃墟となる',repaired:'で住宅街区が修繕される',reused:'で住宅街区が再利用される',reoccupied:'で住宅街区に人が戻る'};
const BUILDING_RECOVERY_CAUSE='維持を担う人と食糧の回復';
const BUILDING_TITLE=exact(`${SITE}の(家屋|畑|集会所|仕事場|市|橋|穀物庫)が(修繕される|再利用される)`);
const LEGACY_LOSS=/^.+が失われる$/;
const HAZARDS:ReadonlySet<string>=new Set(['flood','fire','earthquake','storm','landslide','eruption']);
const SHORTAGE_CITERS:ReadonlySet<string>=new Set(['building-abandoned','housing-underused','housing-vacated']);

// ---- the approved wording (design §12.3) -----------------------------------------------------------------------
const SHORTAGE_TEXT=Object.freeze({title:(s:string)=>`${s}で食糧不足が3年続く`,body:'収穫と蓄え、ほかの土地から届く荷を合わせても、必要な食糧の9割に届かない年が3年続いた。'});
const HOUSING_TEXT:Readonly<Record<string,{title?:(s:string)=>string;body:string;cause:string}>>={
 underused:{body:'街区の家々の利用が減った。建物と敷地はそのまま残っている。',cause:'食糧が必要量の9割に届かない年が5年以上続いた'},
 vacated:{body:'街区に住む人がいなくなった。建物と敷地はそのまま残っている。',cause:'利用が減ってから8年以上が経ち、食糧が必要量の9割に届かない年が9年以上続いた'},
 damaged:{body:'災害で街区の建物が傷んだ。',cause:'災害'},
 ruined:{body:'傷んだ街区は修繕されないまま、廃墟になった。住む人はいない。',cause:'損傷から15年以上修繕されず、食糧が必要量の9割に届かない年が8年以上続いた'},
 reused:{title:s=>`${s}で空き家だった住宅街区に人が住む`,body:'空き家だった街区が、住まいとして使われるようになった。',cause:'空き家になってから3年以上が経ち、食糧事情と人口が住まいを支えられる状態になった'},
 reoccupied:{title:s=>`${s}で住宅街区の利用が増える`,body:'利用の減っていた街区で、住まいの利用が増えた。',cause:'利用が減ってから8年以上が経ち、食糧事情と住宅の需要が再び利用を支えられる状態になった'},
};
const HOUSING_BUILT=Object.freeze({body:(n:number)=>`${n}軒の家からなる街区が築かれた。`,cause:'地区の人口と、街区を建てられる敷地'});
const HOUSING_REPAIRED:Readonly<Record<string,{body:string;cause:string}>>={
 damaged:{body:'傷んでいた街区の建物が修繕された。',cause:'損傷から4年以上が経ち、食糧事情と人口が修繕を支えられる状態になった'},
 ruined:{body:'廃墟になっていた街区の建物が修繕された。修繕の時点では、住む人はいない。',cause:'廃墟になってから12年以上が経ち、食糧事情と人口が修繕を支えられる状態になった'},
};
const BUILDING_RECOVERY:Readonly<Record<string,string>>={
 'building-repaired':'人が住み、食糧が必要量の9割以上に達する年が3年以上続いた',
 'building-reused':'人が住み、食糧が必要量の9割以上に達する年が12年以上続いた',
};
const SCALE_TEXT=(site:string,scale:string,grow:boolean)=>`${site}の暮らしの規模が${scale}へと${grow?'広がる':'縮む'}`;
const RESETTLED_TEXT=(site:string)=>`無人だった${site}に人が移り住む`;

/** Choices: the act of each action (templateId/actionId) and the record body of a chosen one (a policy, design §12.5). */
const ACTIONS:Readonly<Record<string,{readonly action:string;readonly policy:string}>>={
 'scarce-stores/share-stores':{action:'蓄えを皆で分ける。',policy:'蓄えを皆で分ける方針がとられた。'},
 'scarce-stores/local-judgement':{action:'蓄えの扱いを集落ごとに決める。',policy:'蓄えの扱いを集落ごとに決める方針がとられた。'},
 'scarce-stores/seek-new-land':{action:'一部の人々が新しい土地へ移る。',policy:'一部の人々が新しい土地へ移る方針がとられた。'},
 'visitors/welcome-to-live':{action:'訪れた人々を迎え入れ、共に暮らす。',policy:'訪れた人々を迎え入れ、共に暮らす方針がとられた。'},
 'visitors/trade-only':{action:'交易は続け、住まいは分ける。',policy:'交易は続け、住まいは分ける方針がとられた。'},
 'visitors/keep-distance':{action:'訪れた人々と、しばらく距離を置く。',policy:'訪れた人々と、しばらく距離を置く方針がとられた。'},
 'bridge-lost/rebuild-together':{action:'人手を集めて、橋を共同で架け直す。',policy:'橋を共同で架け直す方針がとられた。'},
 'bridge-lost/ferry-crossing':{action:'渡し舟で両岸を行き来する。',policy:'渡し舟で両岸を行き来する方針がとられた。'},
 'records-memory/keep-both':{action:'記録と、語り継がれてきた記憶の両方を残す。',policy:'記録と記憶の両方を残す方針がとられた。'},
 'records-memory/record-as-canon':{action:'記録を正本とする。',policy:'記録を正本とする方針がとられた。'},
 'records-memory/oral-keepers':{action:'過去の語りを、語り継ぐ人々に任せる。',policy:'過去の語りを語り継ぐ人々に任せる方針がとられた。'},
 'vacant-homes/repair-keep':{action:'使われない家の手入れを続ける。',policy:'使われない家の手入れを続ける方針がとられた。'},
 'vacant-homes/reuse-materials':{action:'空き家の建材を、別の土地で使う。',policy:'空き家の建材を別の土地で使う方針がとられた。'},
 'surplus/add-stores':{action:'余剰を蓄えに回す。',policy:'余剰を蓄えに回す方針がとられた。'},
 'surplus/festival-share':{action:'祭りを開いて、余剰を分かち合う。',policy:'祭りを開いて余剰を分かち合う方針がとられた。'},
 'surplus/gift-far':{action:'見返りを求めず、余剰を遠くの村へ贈る。',policy:'余剰を遠くの村へ贈る方針がとられた。'},
};
/** label + consequence (both canonical) → template/action of the option, for the presented (issue-based) templates. */
const CHOSEN:ReadonlyMap<string,string>=new Map(DECISION_CATALOG.flatMap((e,i)=>e.issue==='suspended'?[]:
 decisionTemplatesV1[i]!.options.map((o,j)=>[o.label+'\n'+o.consequence,e.templateId+'/'+e.actionIds[j]!] as const)));

const siteOf=(title:string)=>/^(川辺|丘陵|入り江)/.exec(title)?.[1];
const sitePair=(title:string)=>{for(const p of [CLOSURE,AGREEMENT,PAUSE]){const m=p.exec(title);if(m)return [m[1],m[2]].sort().join('|');}return undefined;};
const sameList=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((x,i)=>x===b[i]);

/**
 * The lookups one drawing of the page shares (made for one history, dropped with the drawing). Each record's text is
 * derived from the record and what it is tied to by id; the lookups never decide the text by position or by count.
 */
export class HistoryText {
 private byId:Map<string,RecordEntry>|null=null;
 private housing:Map<string,{event:HousingEventLike;before?:HousingEventLike}>|null=null;
 private readonly memo=new Map<string,RecordText>();
 constructor(private readonly history:readonly RecordEntry[],private readonly housingEvents:readonly HousingEventLike[]|undefined){}

 record(id:string):RecordEntry|undefined {
  this.byId??=new Map(this.history.map(r=>[r.id,r]));return this.byId.get(id);
 }
 private housingOf(recordId:string){
  if(!this.housing){
   const m=new Map<string,{event:HousingEventLike;before?:HousingEventLike}>(),last=new Map<string,HousingEventLike>();
   const events=[...(this.housingEvents??[])].sort((a,b)=>a.year-b.year||a.seq-b.seq);
   for(const e of events){const before=last.get(e.blockId);if(e.causeRecordId!==undefined)m.set(e.causeRecordId,before?{event:e,before}:{event:e});last.set(e.blockId,e);}
   this.housing=m;
  }
  return this.housing.get(recordId);
 }
 /** The display of record `r` (title, body, causes). */
 text(r:RecordEntry):RecordText {
  const hit=this.memo.get(r.id);if(hit)return hit;
  const t=this.derive(r);
  const out=Object.freeze({recordId:r.id,title:t.title,body:t.body,causes:Object.freeze([...t.causes]),
   converted:t.title!==r.title||t.body!==r.body||!sameList(t.causes,r.causes)});
  this.memo.set(r.id,out);return out;
 }
 title(r:RecordEntry):string {return this.text(r).title;}
 private derive(r:RecordEntry):{title:string;body:string;causes:readonly string[]} {
  const same={title:r.title,body:r.body,causes:r.causes};let m:RegExpExecArray|null;
  if(r.tag==='地域'&&r.kind===undefined){
   if((m=SHORTAGE.title.exec(r.title))&&r.body===SHORTAGE.body)return {title:SHORTAGE_TEXT.title(m[1]!),body:SHORTAGE_TEXT.body,causes:r.causes};
   if((m=SCALE.title.exec(r.title))&&(r.body===SCALE.grow||r.body===SCALE.shrink))return {...same,title:SCALE_TEXT(m[1]!,m[2]!,r.body===SCALE.grow)};
   if((m=RESETTLED.title.exec(r.title))&&sameList(r.causes,RESETTLED.causes))return {...same,title:RESETTLED_TEXT(m[1]!)};
   return same;
  }
  if(r.tag!=='地域'&&r.tag!=='選択')return same;
  if(r.tag==='選択'){
   const key=CHOSEN.get(r.title+'\n'+r.body),a=key?ACTIONS[key]:undefined;
   return a?{...same,body:a.policy}:same;
  }
  if(r.kind?.startsWith('housing-')){
   const kind=r.kind.slice(8),site=siteOf(r.title);
   if(!site||r.title!==site+HOUSING_TITLES[kind]||r.body!==HOUSING_BODY||!sameList(r.causes,[HOUSING_CAUSE]))return same;
   const tied=this.housingOf(r.id);
   if(!tied||tied.event.kind!==kind||tied.event.blockId!==r.buildingId||tied.event.year!==r.year)return same;// the ledger does not confirm it
   if(kind==='built')return {...same,body:HOUSING_BUILT.body(tied.event.after.housingCount),causes:[HOUSING_BUILT.cause]};
   if(kind==='repaired'){const from=tied.before?HOUSING_REPAIRED[tied.before.after.condition]:undefined;return from?{...same,body:from.body,causes:[from.cause]}:same;}
   const h=HOUSING_TEXT[kind];if(!h)return same;
   return {title:h.title?h.title(site):r.title,body:h.body,causes:[h.cause]};
  }
  if(r.kind&&BUILDING_RECOVERY[r.kind]&&BUILDING_TITLE.test(r.title)&&sameList(r.causes,[BUILDING_RECOVERY_CAUSE])){
   const ok=r.kind==='building-repaired'?r.title.endsWith('修繕される'):r.title.endsWith('再利用される');
   return ok?{...same,causes:[BUILDING_RECOVERY[r.kind]!]}:same;
  }
  return same;
 }
 /** What each citation of `r` is (relatedIds, in the stored order), from the two records (design §12.4). */
 relations(r:RecordEntry):readonly RelationText[] {
  return Object.freeze((r.relatedIds??[]).flatMap(id=>{const q=this.record(id);
   return q?[Object.freeze({recordId:id,kind:relationKind(r,q),label:`〔${relationKind(r,q)}〕`})]:[];}));
 }
}

/** The kind of the citation r → q, by the producer of r (a whitelist); 〔前の記録〕 when it is not one of them. */
export function relationKind(r:RecordEntry,q:RecordEntry):RelationKind {
 if(r.tag==='選択')return '契機';
 const qShortage=q.tag==='地域'&&q.kind===undefined&&SHORTAGE.title.test(q.title);
 const rClosure=r.tag==='地域'&&r.kind===undefined&&CLOSURE.test(r.title);
 if(HAZARDS.has(q.kind??'')&&(r.kind==='building-damaged'||r.kind==='housing-damaged'||rClosure))return '災害';
 if(qShortage){
  if(r.kind!==undefined&&SHORTAGE_CITERS.has(r.kind))return '不足の期間中の記録';
  if(r.tag==='地域'&&r.kind===undefined&&(MIGRATION.test(r.title)||EMPTIED.test(r.title)||RESETTLED.title.test(r.title)||
   (SCALE.title.test(r.title)&&r.body===SCALE.shrink)))return '不足の期間中の記録';
 }
 if(r.tag==='地域'&&r.kind===undefined&&q.tag==='地域'&&q.kind===undefined&&CLOSURE.test(q.title)&&(SHORTAGE.title.test(r.title)||PAUSE.test(r.title)))return '途絶中の往来';
 if(r.buildingId!==undefined&&r.buildingId===q.buildingId)return '同じ対象の前の記録';
 if(r.publicSpaceId!==undefined&&r.publicSpaceId===q.publicSpaceId)return '同じ対象の前の記録';
 const pair=r.kind===undefined&&r.tag==='地域'?sitePair(r.title):undefined;
 if(pair!==undefined&&q.kind===undefined&&q.tag==='地域'&&pair===sitePair(q.title))return '同じ対象の前の記録';
 if(r.tag==='地域'&&r.kind===undefined&&q.tag==='地域'&&q.kind===undefined){
  const to=RESETTLED.title.exec(r.title)?.[1],from=EMPTIED.exec(q.title)?.[1];
  if(to!==undefined&&to===from)return '同じ対象の前の記録';
 }
 if(r.tag==='継承'&&r.kind?.startsWith('legacy-formed-')&&q.tag==='継承'&&q.kind===undefined&&LEGACY_LOSS.test(q.title))return '同じ制度の前の喪失';
 return '前の記録';
}

/** The direction of each indicator an option moves (from its own impacts; zero moves nothing and is not shown). */
export function effectsOf(impacts:Partial<Record<Dimension,number>>):readonly EffectText[] {
 return Object.freeze(INDICATOR_ORDER.flatMap(k=>{const v=impacts[k];if(v===undefined||v===0||!Number.isFinite(v))return [];
  const up=v>0;return [Object.freeze({indicator:k,name:INDICATOR_NAMES[k],direction:up?'up' as const:'down' as const,mark:up?'↑' as const:'↓' as const})];}));
}

/** The question of a presented branch, from its trigger records (design §12.5); null when they are not the known forms. */
function questionOf(templateId:string,sources:readonly RecordEntry[]):string|null {
 const sites=(re:RegExp)=>{const out:string[]=[];for(const q of sources){const m=re.exec(q.title);if(!m)return null;if(!out.includes(m[1]!))out.push(m[1]!);}return out;};
 switch(templateId){
  case 'scarce-stores':{
   if(!sources.length||sources.some(q=>q.tag!=='地域'||q.kind!==undefined))return null;
   const s=sites(SHORTAGE.title);return s&&s.length?`${s.join('と')}で食糧不足が3年続いた。蓄えをどう扱うか。`:null;}
  case 'visitors':return sources.length===1&&sources[0]!.kind==='arrival'&&sources[0]!.title==='遠方から旅人が訪れる'?'遠方から旅人が訪れた。どう迎えるか。':null;
  case 'bridge-lost':{
   const damage=sources.find(q=>q.kind==='building-damaged'),flood=sources.find(q=>q.kind==='flood');
   const m=damage?exact(`${SITE}の橋が損傷する`).exec(damage.title):null;
   return sources.length===2&&m&&flood?.title==='大河が堤を越える'?`大河が堤を越え、${m[1]}の橋が損傷した。両岸の行き来をどうするか。`:null;}
  case 'records-memory':{
   if(!sources.length)return null;const parts:string[]=[];
   for(const q of sources){
    if(q.kind==='first_archive'&&q.title==='記録を守る人々が現れる'){parts.push('記録を守る人々が現れた。');continue;}
    const m=exact(`${SITE}で記録の慣習が根づく`).exec(q.title);if(m&&q.tag==='地域'){parts.push(`${m[1]}で記録の慣習が根づいた。`);continue;}
    return null;
   }
   return parts.join('')+'記録と、語り継がれてきた記憶をどう扱うか。';}
  case 'vacant-homes':{
   const q=sources[0],m=q&&q.kind==='housing-vacated'?exact(`${SITE}で住宅街区が空き家になる`).exec(q.title):null;
   return sources.length===1&&m?`${m[1]}で住宅街区が空き家になった。空いた住まいをどう扱うか。`:null;}
  case 'surplus':return sources.length===0?'どの地区でも、食糧が必要量の9割以上に達する年が5年続いた。余剰をどう使うか。':null;
  default:return null;
 }
}

/**
 * The display of a pending branch. The question comes from its trigger records; each option keeps its index and label
 * (the stored canon), with its act and the direction of its own impacts. An unknown template or option keeps the stored
 * question and description (and still shows the directions, which come from the impacts themselves).
 */
export function presentPending(pending:Decision,text:HistoryText):PendingText {
 const review=pending.review,entry=review?DECISION_CATALOG.find(e=>e.templateId===review.templateId):undefined;
 const sources=review?review.sources.map(id=>text.record(id)):[];
 const known=sources.every((q):q is RecordEntry=>q!==undefined);
 const question=review&&entry&&known?questionOf(review.templateId,sources as RecordEntry[]):null;
 let converted=question!==null;
 const options=Object.freeze(pending.options.map((o,index)=>{
  const actionId=review&&entry&&review.actionIds.length===pending.options.length?review.actionIds[index]:undefined;
  const a=actionId!==undefined?ACTIONS[review!.templateId+'/'+actionId]:undefined;if(a)converted=true;
  return Object.freeze({index,label:o.label,action:a?a.action:o.description,effects:effectsOf(o.impacts)});
 }));
 return Object.freeze({headline:HISTORY_TEXT.pendingHeadline,body:HISTORY_TEXT.pendingBody,question:question??pending.question,
  note:HISTORY_TEXT.effectNote,options,converted});
}

/** 「調べる」: the name of a housing change (the same meaning as the record titles). */
export function housingChangeLabel(kind:string,label:string):string {
 const to=HOUSING_CHANGE_LABELS[kind];if(!to)return label;
 const from=({reoccupied:'人が戻る',reused:'再利用'} as Record<string,string>)[kind]!;
 return label.startsWith(from)?to+label.slice(from.length):label;
}

/** Test and audit use only: every action of the presented templates has its wording. */
export const ACTION_KEYS:readonly string[]=Object.freeze(Object.keys(ACTIONS));
