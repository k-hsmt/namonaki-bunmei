// D5-2b-1 prototype (not production): the E1 "この記録の背景" UI, injected into the real production page by the
// Playwright driver (shoot.mjs). It never writes to the page's state, storage or canvas: it opens its own copy of the
// world from the v11 slot through the production reader (a separate module instance from the page's), derives E1 at the
// observed year Y with associationsE1, and adds DOM of its own next to the chronicle card and the 「調べる」 history.
// Variant: window.__E1_VARIANT = 'A' (inline disclosure in the card) | 'B' (separate panel: drawer on PC, sheet on phone).
import {openWorldSaveText} from '/story/production-storage.js';
import {restoreWorldSaveV11} from '/story/world-save-v11.js';
import {associationsE1,E1_SITE_NAMES} from '/story/association-e1.js';

const VARIANT=window.__E1_VARIANT==='B'?'B':'A';
const LIST_MAX=6;
const KIND={migration:'移住',housing:'住まい',building:'建物','public-space':'広場・共有地',choice:'選択',scale:'呼び名',other:'その他'};
const EP_KIND={food:'食糧',trade:'交易',recovery:'被害からの立て直し',society:'慣習'};
const EP_STATUS={active:'継続中',resolved:'終結',abandoned:'中断'};
const EP_STEP={started:'始まり',reassessed:'見直し','response-started':'対応の開始','response-failed':'対応の途絶','response-changed':'対応の変更',resolved:'終結',abandoned:'中断'};
const fmt=v=>new Intl.NumberFormat('ja-JP').format(v);
const $=id=>document.getElementById(id);

const text=localStorage.getItem('namonaki-story-v11');
const world=restoreWorldSaveV11(await openWorldSaveText(text));
const state=world.state??world.terrain.review.state;
const byId=new Map(state.history.map(r=>[r.id,r]));
const cache=new Map();// year -> E1View (prototype only; measured, see perf in shoot.mjs)
window.__e1Stats={derive:[],build:[]};
function e1At(Y){let v=cache.get(Y);if(!v){const t=performance.now();v=associationsE1(state,Y);window.__e1Stats.derive.push(performance.now()-t);cache.set(Y,v);}return v;}
/** The observed year Y as the page shows it (rewind label: "Y年 / 現在 C年"). */
function observedYear(){const m=/^([\d,]+)年/.exec($('rewind-label').textContent);return m?Number(m[1].replace(/,/g,'')):null;}
function activeRecord(){const m=/記録\s+(\d+)/.exec($('event-number').textContent);if(!m||!$('choice').hidden)return null;return state.history[Number(m[1])-1]??null;}

/** How a record relates to E1 at Y: the series it belongs to (a shortage) or cites (a citing record); none otherwise. */
export function relationOf(view,id){
 const own=view.series.find(s=>s.shortages.some(x=>x.id===id));
 if(own)return {role:'shortage',series:[own]};
 const cited=view.series.filter(s=>s.citing.some(r=>r.id===id));
 return cited.length?{role:'citing',series:cited}:null;
}

// ---- content -------------------------------------------------------------------------------------------------------
const h=(tag,cls,...kids)=>{const e=document.createElement(tag);if(cls)e.className=cls;for(const k of kids)if(k!=null)e.append(k);return e;};
let focusId=null;// the record the background was opened for, marked in the lists
function recordLine(r,extra){
 const b=h('button','e1-rec'+(r.id===focusId?' e1-self':''),h('time',null,`${fmt(r.year)}年`),' ',r.title);b.type='button';b.dataset.id=r.id;
 if(extra||r.id===focusId)b.append(h('span','e1-tag',[r.id===focusId?'この記録':null,extra].filter(Boolean).join(' · ')));
 b.onclick=()=>follow(r.id);return h('li',null,b);
}
function list(items,line,emptyText){
 if(!items.length)return h('p','e1-empty',emptyText);
 const ul=h('ul','e1-list');items.slice(0,LIST_MAX).forEach(r=>ul.append(line(r)));
 if(items.length<=LIST_MAX)return ul;
 const rest=h('ul','e1-list');items.slice(LIST_MAX).forEach(r=>rest.append(line(r)));
 return h('div',null,ul,h('details','e1-more',h('summary',null,`ほか ${items.length-LIST_MAX} 件を表示`),rest));
}
const uniq=rs=>{const seen=new Set();return rs.filter(r=>!seen.has(r.id)&&seen.add(r.id));};
function seriesBlock(s,Y,focusId,role){
 const place=E1_SITE_NAMES[s.district];
 const box=h('section','e1-series');
 box.append(h('h4',null,`${place}の食糧不足の記録の連なり`));
 const span=s.first===s.last?`世界暦 ${fmt(s.first)}年`:`世界暦 ${fmt(s.first)}〜${fmt(s.last)}年`;
 box.append(h('p','e1-basic',`${span} · 不足の記録 ${s.shortages.length} 件`));
 const years=h('p','e1-years');s.shortages.forEach((x,i)=>{const b=h('button','e1-year'+(x.id===focusId?' e1-here':''),`${fmt(x.year)}年`);b.type='button';b.onclick=()=>follow(x.id);if(i)years.append(' · ');years.append(b);});
 box.append(years);
 box.append(h('p','e1-note',`不足の記録どうしの間が25年以内のものを、ひとつの連なりとして並べています。記録の間が空いていても、不足がなかったとは限りません。`));
 // explicit citations (direction: the citing record → the shortage it names)
 const citing=uniq(s.citing),same=uniq(s.uncitedSamePeriod);
 if(!citing.length&&!same.length){// a bare series: one quiet line instead of two empty sections
  box.append(h('p','e1-empty','この連なりの不足を名指しで引く記録も、同じ時期のこの地区の移住・住まい・建物の記録もありません。'));
 }else{
 box.append(h('h5',null,'この不足を名指しで引く記録'));
 box.append(list(citing,r=>recordLine(r,`${KIND[r.kind]} · ${r.cites.map(id=>byId.get(id).year).filter((v,i,a)=>a.indexOf(v)===i).map(y=>fmt(y)+'年').join('・')}の不足を引く`),'この連なりの不足を名指しで引く記録はありません。'));
 // same period, no relation claimed
 box.append(h('h5',null,'同じ時期・同じ地区の記録'));
 box.append(h('p','e1-note','不足の記録を引いていません。この連なりとの関係は、記録には示されていません。'));
 box.append(list(same,r=>recordLine(r,KIND[r.kind]),'この期間に、この地区の移住・住まい・建物の記録はほかにありません。'));
 }
 // the course after, through Y only
 box.append(h('h5',null,'この後の記録'));
 const after=h('p','e1-basic');
 if(s.nextSeriesFirst!==null)after.textContent=`最後の不足の記録から、世界暦 ${fmt(s.nextSeriesFirst)}年に${place}の不足が再び記録されるまで（${fmt(s.nextSeriesFirst-s.last)}年）。`;
 else if(s.yearsSinceLast===0)after.textContent=`最後の不足の記録は世界暦 ${fmt(Y)}年、いま観測している年のものです。この後の記録は、まだありません。`;
 else if(s.open)after.textContent=`最後の不足の記録から${fmt(s.yearsSinceLast)}年。世界暦 ${fmt(Y)}年の時点では、この連なりはまだ続きうる間隔です。`;
 else after.textContent=`最後の不足の記録から${fmt(s.yearsSinceLast)}年。世界暦 ${fmt(Y)}年まで、${place}の不足の記録はありません。`;
 box.append(after);
 if(s.yearsSinceLast>0)box.append(h('p','e1-note','この地区の住まい・建物・呼び名の記録のうち、不足の記録を引いていないものです。不足との関係は、記録には示されていません。'));
 if(s.yearsSinceLast>0)box.append(list(uniq(s.laterUncited),r=>recordLine(r,KIND[r.kind]),'この間の、この地区の住まい・建物・呼び名の記録はありません。'));
 // formal episodes: a separate area
 const ep=h('section','e1-episodes',h('h5',null,'正式なエピソード（別の記録）'));
 if(!s.episodes.length)ep.append(h('p','e1-empty','この連なりの不足の記録を出典とする正式なエピソードはありません。'));
 for(const e of s.episodes){
  const steps=e.transitions.filter(t=>t.year<=Y);
  ep.append(h('p','e1-basic',`${EP_KIND[e.kind]??e.kind}のエピソード · 世界暦 ${fmt(Y)}年の時点で${EP_STATUS[e.status]??e.status}`));
  const ul=h('ul','e1-steps');steps.forEach(t=>ul.append(h('li',null,h('time',null,`${fmt(t.year)}年`),' ',EP_STEP[t.kind]??t.kind)));ep.append(ul);
 }
 box.append(ep);
 return box;
}
/** The whole "この記録の背景" content for record id at Y (null when the record has no E1 relation). */
export function backgroundContent(id,Y){
 const t=performance.now();const view=e1At(Y),rel=relationOf(view,id);if(!rel)return null;focusId=id;
 const root=h('div','e1-content');
 root.append(h('p','e1-scope',`世界暦 ${fmt(Y)}年までに確定した記録から`));
 const r=byId.get(id);
 if(rel.role==='citing'){
  const own=rel.series.flatMap(s=>s.citing.filter(c=>c.id===id)).flatMap(c=>c.cites);
  const box=h('section','e1-cites',h('h4',null,'この記録が名指しで引く記録'));
  box.append(list([...new Set(own)].map(i=>byId.get(i)),x=>recordLine(x,'食糧不足'),''));root.append(box);
 }
 for(const s of rel.series)root.append(seriesBlock(s,Y,id,rel.role));
 window.__e1Stats.build.push(performance.now()-t);
 root.dataset.record=r.id;root.dataset.year=String(Y);
 return root;
}

// ---- follow a record (moves the observation to its year through the page's own timeline, a year ≤ Y) ----------------
function follow(id){
 const r=byId.get(id);if(!r)return;
 if(!$('timeline').textContent.includes(r.title)||$('toggle-all').textContent.includes('すべて'))$('toggle-all').click();
 // records of the same year and title (they happen) are told apart by their order; the timeline lists the newest first
 const same=state.history.filter(x=>x.year===r.year&&x.title===r.title),k=same.indexOf(r);
 const lis=[...$('timeline').children].filter(li=>!li.classList.contains('architecture-note')&&li.querySelector('time')?.textContent.startsWith(`世界暦 ${fmt(r.year)}年`)&&li.lastChild.textContent===r.title);
 lis[same.length-1-k]?.click();
 if(VARIANT==='B')closePanel();
}

// ---- variant A: inline disclosure under the card's causes -------------------------------------------------------
// ---- variant B: a separate panel (drawer on PC, bottom sheet on phone) ---------------------------------------------
let panel=null,lastOpener=null;
function openPanel(id,Y,opener){
 const c=backgroundContent(id,Y);if(!c)return;
 closePanel(false);lastOpener=opener;
 const close=h('button','e1-close','閉じる');close.type='button';close.onclick=()=>closePanel();
 const r=byId.get(id);
 panel=h('aside','e1-panel',h('header',null,h('div',null,h('h3',null,'この記録の背景'),h('p','e1-of',`${fmt(r.year)}年 · ${r.title}`)),close),c);
 panel.setAttribute('role','dialog');panel.setAttribute('aria-label','この記録の背景');
 document.body.append(panel);close.focus();
}
function closePanel(restore=true){if(!panel)return;panel.remove();panel=null;if(restore)lastOpener?.focus();}
addEventListener('keydown',e=>{if(e.key==='Escape')closePanel();});

function cardEntry(){
 const r=activeRecord(),Y=observedYear(),old=document.querySelector('.e1-card');
 if(old&&r&&old.dataset.key===`${r.id}@${Y}`&&old.previousElementSibling===$('causes'))return;// same record and year: keep it as it is
 old?.remove();
 if(panel&&panel.querySelector('.e1-content').dataset.year!==String(Y))closePanel(false);
 if(!r||Y===null||r.year>Y)return;
 const rel=relationOf(e1At(Y),r.id);if(!rel)return;// unrelated records get nothing (no empty field)
 const wrap=h('div','e1-card');wrap.dataset.key=`${r.id}@${Y}`;
 if(VARIANT==='A'){
  const d=h('details','e1-inline',h('summary',null,'この記録の背景'));
  d.addEventListener('toggle',()=>{if(d.open&&!d.querySelector('.e1-content'))d.append(backgroundContent(r.id,Y));});
  wrap.append(d);
 }else{const b=h('button','e1-open','この記録の背景 →');b.type='button';b.onclick=()=>openPanel(r.id,Y,b);wrap.append(b);}
 $('causes').after(wrap);
}
function inspectorEntries(){
 const Y=observedYear();if(Y===null)return;const view=e1At(Y);
 for(const li of $('inspector-history').children){
  if(li.querySelector('.e1-inspect'))continue;
  const note=li.querySelector('.chronicle'),time=li.querySelector('time');if(!note||!time)continue;
  const title=note.textContent.replace(/^年代記：/,''),year=Number(time.textContent.replace(/[^\d]/g,''));
  const r=state.history.find(x=>x.year===year&&x.title===title);if(!r||!relationOf(view,r.id))continue;
  if(VARIANT==='A'){const d=h('details','e1-inline e1-inspect',h('summary',null,'この記録の背景'));
   d.addEventListener('toggle',()=>{if(d.open&&!d.querySelector('.e1-content'))d.append(backgroundContent(r.id,Y));});li.append(d);}
  else{const b=h('button','e1-open e1-inspect','この記録の背景 →');b.type='button';b.onclick=()=>openPanel(r.id,Y,b);li.append(b);}
 }
}
const style=document.createElement('style');style.textContent=`
.e1-card{margin-top:18px}
.e1-inline>summary,.e1-open{cursor:pointer;color:#52695d;font-size:13px;min-height:44px;display:inline-flex;align-items:center;background:none;border:0;padding:0 4px;font:inherit;font-size:13px}
.e1-inline>summary:hover,.e1-open:hover{text-decoration:underline}
.e1-inline[open]>summary{font-weight:600}
.e1-content{font-size:13px;line-height:1.75;color:#2e332f}
.e1-inline .e1-content{border-left:2px solid #d9d6c8;padding:6px 0 4px 14px;margin:4px 0 0 4px}
.e1-scope{color:#85867e;font-size:12px;margin:0 0 8px}
.e1-content h4{font-size:14px;margin:14px 0 2px;font-weight:600}
.e1-content h5{font-size:12px;margin:14px 0 2px;color:#5c5f57;font-weight:600}
.e1-content p{margin:2px 0}
.e1-note{color:#85867e;font-size:12px}
.e1-empty{color:#6d6f68;font-size:12px}
.e1-list,.e1-steps{list-style:none;margin:2px 0;padding:0}
.e1-rec{display:block;width:100%;text-align:left;background:none;border:0;padding:6px 2px;min-height:36px;font:inherit;color:inherit;cursor:pointer;border-bottom:1px solid #efede5}
.e1-rec:hover{background:#f6f4ed}
.e1-rec time,.e1-steps time{color:#85867e;font-variant-numeric:tabular-nums;margin-right:4px}
.e1-tag{display:block;color:#85867e;font-size:11px}
.e1-self{box-shadow:inset 3px 0 0 #b9b39a}
.e1-year{background:none;border:0;padding:4px 2px;min-height:32px;font:inherit;color:#52695d;cursor:pointer}
.e1-year.e1-here{font-weight:700;text-decoration:underline}
.e1-more>summary{cursor:pointer;color:#52695d;font-size:12px;padding:6px 0}
.e1-episodes{margin-top:16px;padding:8px 12px;background:#f4f2ea;border-radius:3px}
.e1-episodes h5{margin-top:2px}
.e1-cites{padding-bottom:4px;border-bottom:1px solid #e1dfd5}
.e1-panel{position:fixed;top:0;right:0;bottom:0;width:min(420px,100vw);background:#fffefb;border-left:1px solid #e1dfd5;box-shadow:-12px 0 40px #2d37201a;overflow:auto;z-index:50;padding:0 20px 28px}
.e1-panel header{position:sticky;top:0;background:#fffefb;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:16px 0 8px;border-bottom:1px solid #e1dfd5}
.e1-panel h3{margin:0;font-size:15px}
.e1-of{margin:2px 0 0;color:#85867e;font-size:12px}
.e1-close{min-height:44px;min-width:56px;background:none;border:1px solid #d9d6c8;border-radius:3px;color:#52695d;font:inherit;font-size:13px;cursor:pointer}
.e1-inspect{margin-left:4px}
@media(max-width:600px){.e1-panel{top:auto;left:0;width:100vw;max-height:72vh;border-left:0;border-top:1px solid #e1dfd5;border-radius:10px 10px 0 0;box-shadow:0 -12px 40px #2d372026}}
`;document.head.append(style);

const obs=new MutationObserver(()=>{cardEntry();inspectorEntries();});
for(const id of ['event-number','rewind-label','inspector-history'])obs.observe($(id),{childList:true,characterData:true,subtree:id!=='inspector-history'});
cardEntry();inspectorEntries();
window.__e1={ready:true,follow,variant:VARIANT,e1At,relationOf,backgroundContent,observedYear,activeRecord,openPanel,closePanel,state};
