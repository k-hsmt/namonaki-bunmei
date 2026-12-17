// D5-2c-1 prototype (not production): the display-time wording of the design (docs/issue40-d5-2c-text-design.md).
// Option A + B: the stored record is never changed. Its display text is derived when it is shown, from what the record
// already holds (kind, tag, title pattern, body pattern, relatedIds, buildingId) and, where needed, from the state that
// was saved with it (the housing events). One table per meaning; every view (card, chronicle, E1, 「調べる」) asks the
// same functions, so the same record reads the same everywhere.
// Pure: reads only its arguments. Nothing here draws a random value or writes to the state.
const SITE='(川辺|丘陵|入り江)';
const re=s=>new RegExp('^'+s+'$');
export const P={
 shortage:re(`${SITE}の食糧不足が続く`),
 closure:re(`${SITE}と${SITE}を結ぶ往来が途絶える`),
 scale:re(`${SITE}が(.+)と呼ばれるようになる`),
 settle:re(`${SITE}に再び人が住む`),
 granary:re(`${SITE}で共同備蓄が根づく`),
 lossInst:/が失われる$/,
};
const HOUSING={
 'housing-built':{body:n=>`${n??'数'}戸の家からなる街区が建てられた。`,causes:['地区の人口と、空いている敷地']},
 'housing-underused':{body:()=>'街区の家々の利用が減った。建物と敷地はそのまま残っている。',causes:['5年以上続く食糧不足']},
 'housing-vacated':{body:()=>'街区に住む人がいなくなった。建物と敷地はそのまま残っている。',causes:['9年以上続く食糧不足']},
 'housing-damaged':{body:()=>'災害で街区の建物が傷んだ。',causes:['災害']},
 'housing-ruined':{body:()=>'傷んだ街区は修繕されないまま、廃墟になった。',causes:['修繕されないまま続く食糧不足']},
 'housing-repaired':{body:()=>'街区の建物が修繕された。',causes:['食糧の足りる年と、修繕を担う人口']},
 'housing-reused':{title:s=>`${s}で空き家だった住宅街区に人が住む`,body:()=>'空き家だった街区が、住まいとして使われるようになった。',causes:['食糧の足りる年と、住む人口']},
 'housing-reoccupied':{title:s=>`${s}で住宅街区の利用が増える`,body:()=>'利用の減っていた街区が、住まいとして使われるようになった。',causes:['食糧不足のない年が8年以上続き、住宅に対して人口が多い']},
 'housing-expanded':{body:()=>'街区の家が増やされた。',causes:['地区の人口']},
};
/** The display labels of a housing history line in 「調べる」 (same meaning as the record titles above). */
export const HOUSING_LABELS={reoccupied:'利用が増える',reused:'空き家に人が住む'};
const BUILDING_RECOVERY=new Set(['building-repaired','building-reused']);
const HAZARDS=new Set(['flood','fire','earthquake','storm','landslide','eruption']);

/** The proposed display of a stored record. `ctx` = {byId: Map, housing: state.housing | undefined}. */
export function presentRecord(r,ctx){
 let title=r.title,body=r.body,causes=[...r.causes];const why=[];let m;
 if((m=P.shortage.exec(r.title))){title=`${m[1]}で食糧不足が3年続く`;
  body='収穫と蓄え、ほかの土地から届く荷を合わせても、必要な食糧の9割に届かない年が3年続いた。';
  why.push('原則1・4：モデルが保証するのは「3年連続」まで。その後の継続は保証されない');}
 else if(P.closure.test(r.title)){body='荷の受け渡しが止まった。';why.push('原則2：不足の有無と蓄えでの対応は、途絶の条件にない');}
 else if((m=P.scale.exec(r.title))){const up=r.body.startsWith('建物の使い方');title=`${m[1]}が${m[2]}${up?'へ広がる':'へ縮む'}`;
  why.push('原則1：拡大と縮小を題で区別する（本文の型から判別）。「呼ばれる」は呼称の主張');}
 else if((m=P.settle.exec(r.title))){title=`無人だった${m[1]}に人が移り住む`;why.push('原則1：移り住んだのは別の地区の人。帰還は保証されない');}
 else if(BUILDING_RECOVERY.has(r.kind)){causes=['人が住み、食糧の足りる年が続いた'];why.push('原則3：「回復」は前の悪化を前提にする。条件は居住と充足の継続');}
 else if(HOUSING[r.kind]){const h=HOUSING[r.kind],s=/^(川辺|丘陵|入り江)/.exec(r.title)?.[1];
  const n=r.kind==='housing-built'?ctx.housing?.events.find(e=>e.causeRecordId===r.id)?.after.housingCount:undefined;
  if(h.title)title=h.title(s);body=h.body(n);causes=[...h.causes];
  why.push(h.title?'原則1・6：使用状態の変化。住民の同一性（帰還）はモデルにない':'原則1・5：種類ごとの事実。内部用語（確定、履歴）を除く');}
 else if(r.tag==='選択'){const c=CONSEQUENCE[r.title];if(c){body=c;why.push('原則1：結果文は物理的な変化を断定するが、選択が変えるのは指標と制度の記憶');}}
 return {title,body,causes,relations:(r.relatedIds??[]).map(id=>({id,label:relationLabel(r,ctx.byId.get(id))})),changed:title!==r.title||body!==r.body||causes.join('|')!==r.causes.join('|'),why};
}
/** What a relatedIds link is, derived from the two records (B). The word is the same in every view. */
export function relationLabel(r,q){
 if(!q)return '記録';
 if(HAZARDS.has(q.kind))return '災害';
 if(r.tag==='選択')return '契機';
 if(P.shortage.test(q.title))return r.tag==='地域'&&P.shortage.test(r.title)?'記録':'その年の食糧不足';
 if(P.closure.test(q.title))return P.shortage.test(r.title)?'途絶中の往来':'途絶';
 if(r.buildingId&&q.buildingId===r.buildingId)return '同じ対象の前の記録';
 if(r.tag==='継承'&&q.tag==='継承'&&P.lossInst.test(q.title))return '同じ制度の前の喪失';
 return '前の記録';
}
// ---- choices ----------------------------------------------------------------------------------------------------
/** Record body of a chosen action (the record title stays the option label, the stored canon). */
export const CONSEQUENCE={
 '蓄えを共同で分かち合う':'蓄えを共同で分ける方針がとられた。','各集落の判断に任せる':'蓄えの扱いを集落ごとに決める方針がとられた。',
 '新しい土地を探す':'一部の人々が土地を離れる方針がとられた。','迎え入れて共に暮らす':'訪れた人々と共に暮らす方針がとられた。',
 '交易のみを続ける':'往来は続け、住まいは分ける方針がとられた。','しばらく距離を置く':'訪れた人々と距離を置く方針がとられた。',
 '共同で再建する':'橋を共同で架け直す方針がとられた。','渡し舟で行き来する':'舟で行き来する方針がとられた。',
 '両方を残す':'記録と記憶の両方を残す方針がとられた。','記録を正本として扱う':'記録を正本とする方針がとられた。','語り継ぐ人々に委ねる':'過去の語りを語り継ぐ人々に任せる方針がとられた。',
 '建物を修繕して残す':'使われない家の手入れを続ける方針がとられた。','建材を別の土地へ運ぶ':'空き家の建材を別の土地で使う方針がとられた。',
 '蓄えを増やす':'余剰を蓄えに回す方針がとられた。','祭りを開いて分かち合う':'余剰を祭りで分かち合う方針がとられた。','遠くの村へ贈る':'余剰を遠くへ贈る方針がとられた。',
};
/** Option descriptions: the act, then the direction of its effects on the shown values (人口・食料・結束・知識・文化) and 往来. */
export const DESCRIPTION={
 '蓄えを共同で分かち合う':'蓄えを皆で分ける。食料は減り、結束は強まる。','各集落の判断に任せる':'集落ごとに決める。結束は弱まり、往来は増える。',
 '新しい土地を探す':'一部の人々が土地を離れる。人口は減り、食料と往来は増える。',
 '迎え入れて共に暮らす':'共に暮らす。人口と文化は増え、結束はやや弱まる。','交易のみを続ける':'往来は続け、住まいは分ける。往来と文化が増える。',
 'しばらく距離を置く':'しばらく関わらない。往来は減り、結束は強まる。',
 '共同で再建する':'人手を集めて橋を架け直す。結束は強まり、食料は減る。','渡し舟で行き来する':'舟で行き来する。往来と知識が増える。',
 '両方を残す':'記録と記憶の両方を残す。文化が増える。','記録を正本として扱う':'記録を正本とする。結束と知識が増える。','語り継ぐ人々に委ねる':'語り継ぐ人々に任せる。文化は増え、結束はやや弱まる。',
 '建物を修繕して残す':'使われない家の手入れを続ける。食料は減り、文化は増える。','建材を別の土地へ運ぶ':'建材を別の土地で使う。知識と往来が増える。',
 '蓄えを増やす':'余剰を蓄えに回す。食料が増える。','祭りを開いて分かち合う':'祭りで分かち合う。食料は減り、文化と結束は増える。','遠くの村へ贈る':'見返りを求めず遠くへ贈る。食料は減り、往来は増える。',
};
const QUESTION=[
 (src)=>`${src.sites.length?src.sites.join('と')+'で':''}食糧不足が記録された。蓄えをどう扱うか。`,
 ()=>'異なる習慣を持つ人々が訪れた。どう迎えるか。',
 null,null,null,null,
 ()=>'洪水で橋が損傷し、渡れなくなった。どう行き来するか。',
 ()=>'記録を守る人々が現れた。記録と、語り継がれた記憶をどう扱うか。',
 (src)=>`${src.sites[0]??''}の住宅街区が空き家になった。空いた住まいをどう扱うか。`,
 ()=>'どの地区でも食糧の足りる年が5年続いた。共同の余剰をどう使うか。',
];
export const PENDING_CARD={headline:'歴史に、ひとつの選択が訪れる。',body:'どの選択も、その後の歴史を約束しない。選ばれた方針と、その影響だけが記録される。'};
/** The proposed display of a pending branch (the stored question and options stay as they are). */
export function presentPending(pending,templateIndex,byId){
 const sites=[...new Set((pending.review?.sources??[]).map(id=>/^(川辺|丘陵|入り江)/.exec(byId.get(id)?.title??'')?.[1]).filter(Boolean))];
 const q=QUESTION[templateIndex];
 return {...PENDING_CARD,question:q?q({sites}):pending.question,options:pending.options.map(o=>({label:o.label,description:DESCRIPTION[o.label]??o.description}))};
}
// ---- E1 and the other fixed texts ---------------------------------------------------------------------------------
export const E1_PROPOSAL={
 groupingNote:'不足の記録どうしの間が25年以内のものを、ひとつの連なりとして並べています。同じ地区の2つの不足の記録の間には、不足のない年が少なくとも1年あります。',
 relationNote:'ここに並ぶ記録のうち「引用」のないものと不足との関係は、記録には示されていません。',
 noneLine:'この連なりには、不足の記録のほかに並べる記録はありません。',
 episodeKind:{'被害と復旧':'被害と修繕'},
};
export const CARD_HEADINGS={causes:'原因',relations:'引用している記録'};
