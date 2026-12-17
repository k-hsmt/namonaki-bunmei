/**
 * Issue #40 D5-2b-2: the one panel of 「この記録の背景」 (design §33 Q1: a drawer from the right on a wide screen, a sheet
 * from the bottom on a narrow one). It is a modal <dialog>: the observation behind it keeps its layout and is inert while
 * the panel is open; the close button, Esc or a press outside closes it, and the focus goes back to the entry that opened
 * it (found again by its key when the page has been redrawn). One panel at a time. It only shows a prepared
 * E1BackgroundView; following a record is handed to the page (its own inspect()), and the panel never touches the world.
 */
import {E1_TEXT,type E1BackgroundView,type E1List} from './e1-background-model.js';

export interface E1PanelContext {
 /** The state and observed year the view was made for: the panel closes as soon as either changes. */
 readonly state:object;readonly year:number;
 /** The key of the entry that opened it (data-e1-entry), to give the focus back. */
 readonly entryKey:string;readonly opener:HTMLElement;
}
const fmt=(v:number)=>new Intl.NumberFormat('ja-JP').format(v);
const h=<K extends keyof HTMLElementTagNameMap>(tag:K,cls?:string,text?:string):HTMLElementTagNameMap[K]=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};

/** An entry button; `key` identifies it again after a redraw (e.g. `card:<record id>`). */
export function e1EntryButton(key:string,open:(button:HTMLButtonElement)=>void):HTMLButtonElement {
 const b=h('button','textbutton e1-entry',E1_TEXT.entry);b.type='button';b.dataset.e1Entry=key;b.setAttribute('aria-haspopup','dialog');
 b.onclick=()=>open(b);return b;
}

let lists=0;
export class E1BackgroundPanel {
 private dialog:HTMLDialogElement|null=null;
 private context:E1PanelContext|null=null;
 private scroll:{x:number;y:number}|null=null;
 constructor(private readonly follow:(recordId:string)=>void){}
 get open():boolean {return this.context!==null;}
 /** The record and year shown (for tests and the page's own checks). */
 get shown():{readonly recordId:string;readonly year:number}|null {const d=this.dialog;return this.context&&d?{recordId:d.dataset.record!,year:this.context.year}:null;}

 show(view:E1BackgroundView,context:E1PanelContext):void {
  if(this.context)this.close(false);
  const d=this.ensure();d.replaceChildren(this.content(view));d.dataset.record=view.recordId;d.dataset.year=String(view.year);
  this.context=context;this.scroll={x:scrollX,y:scrollY};
  d.showModal();d.scrollTop=0;
  (d.querySelector('.e1-close') as HTMLButtonElement).focus({preventScroll:true});
  if(scrollX!==this.scroll.x||scrollY!==this.scroll.y)scrollTo(this.scroll.x,this.scroll.y);
 }
 /** Closes; `restore` gives the focus back to the entry (and keeps the page where it was). */
 close(restore=true):void {
  const d=this.dialog,c=this.context;if(!d||!c)return;
  this.context=null;const at=this.scroll;this.scroll=null;
  if(d.open)d.close();d.replaceChildren();delete d.dataset.record;delete d.dataset.year;// the view is dropped with the content
  if(!restore)return;
  const again=document.querySelector<HTMLElement>(`[data-e1-entry="${CSS.escape(c.entryKey)}"]`)??(c.opener.isConnected?c.opener:null);
  again?.focus({preventScroll:true});
  if(at&&(scrollX!==at.x||scrollY!==at.y))scrollTo(at.x,at.y);
 }
 /** Called on every redraw of the page: an old background never stays once the world or the observed year changed. */
 sync(state:object,year:number):void {const c=this.context;if(c&&(c.state!==state||c.year!==year))this.close(true);}

 private ensure():HTMLDialogElement {
  if(this.dialog)return this.dialog;
  const d=h('dialog','e1-panel');d.id='e1-panel';d.setAttribute('aria-labelledby','e1-panel-title');
  d.addEventListener('cancel',e=>{e.preventDefault();this.close(true);});// Esc
  d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.close(true);});// a press outside
  document.body.append(d);this.dialog=d;return d;
 }
 private go(id:string):void {this.close(false);this.follow(id);}
 private recordButton(i:{id:string;year:number;title:string;note:string;self:boolean}):HTMLElement {
  const b=i.self?h('div','e1-rec e1-self'):h('button','e1-rec');if(b instanceof HTMLButtonElement){b.type='button';b.onclick=()=>this.go(i.id);}
  else b.setAttribute('aria-current','true');
  b.dataset.record=i.id;
  b.append(h('time',undefined,`${fmt(i.year)}年`),document.createTextNode(i.title),h('span','e1-tag',i.note));return b;
 }
 private list(l:E1List):HTMLElement {
  if(!l.items.length)return h('p','e1-empty',l.empty);
  const wrap=h('div','e1-listwrap'),ul=h('ul','e1-list');ul.id=`e1-list-${++lists}`;
  for(const i of l.items){const li=h('li');li.hidden=!l.initial.has(i.id);li.append(this.recordButton(i));ul.append(li);}
  wrap.append(ul);
  if(l.hidden>0){
   const more=`ほか ${l.hidden}件を表示`,t=h('button','textbutton e1-more',more);t.type='button';t.setAttribute('aria-expanded','false');t.setAttribute('aria-controls',ul.id);
   t.onclick=()=>{const open=t.getAttribute('aria-expanded')!=='true';t.setAttribute('aria-expanded',String(open));t.textContent=open?'折りたたむ':more;
    for(const li of ul.children)(li as HTMLElement).hidden=!open&&!l.initial.has((li.firstElementChild as HTMLElement).dataset.record!);};
   wrap.append(t);
  }
  return wrap;
 }
 private content(v:E1BackgroundView):HTMLElement {
  const root=h('div','e1-content');
  const head=h('header','e1-head'),titles=h('div'),title=h('h2',undefined,v.title);title.id='e1-panel-title';
  titles.append(title,h('p','e1-of',v.subtitle));
  const close=h('button','e1-close','閉じる');close.type='button';close.onclick=()=>this.close(true);
  head.append(titles,close);root.append(head);
  root.append(h('p','e1-scope',v.scope));if(v.hint)root.append(h('p','e1-hint',v.hint));
  for(const n of v.notes)root.append(h('p','e1-note e1-panel-note',n));
  if(v.cited){const s=h('section','e1-cited');s.append(h('h3',undefined,E1_TEXT.cited),this.list(v.cited));root.append(s);}
  for(const x of v.series){
   const s=h('section','e1-series');s.dataset.series=x.id;
   s.append(h('h3',undefined,x.heading),h('p','e1-basic',x.basic));
   const years=h('p','e1-years');
   x.shortages.forEach((q,i)=>{if(i)years.append(' · ');
    const b=q.self?h('span','e1-year e1-here',`${fmt(q.year)}年`):h('button','e1-year',`${fmt(q.year)}年`);
    if(b instanceof HTMLButtonElement){b.type='button';b.onclick=()=>this.go(q.id);}else b.setAttribute('aria-current','true');
    b.dataset.record=q.id;years.append(b);});
   s.append(years);
   if(x.bare)s.append(h('p','e1-empty',x.bare));
   if(x.citing){s.append(h('h4',undefined,E1_TEXT.citing),this.list(x.citing));}
   if(x.samePeriod){s.append(h('h4',undefined,E1_TEXT.samePeriod),this.list(x.samePeriod));}
   // the period after the last shortage record stays (a period, not an absence of shortage); an empty list is left out
   if(x.later.sentence!==null||x.later.list){s.append(h('h4',undefined,E1_TEXT.later));if(x.later.sentence!==null)s.append(h('p','e1-basic',x.later.sentence));}
   if(x.later.list){s.append(h('p','e1-note',E1_TEXT.laterScope),this.list(x.later.list));}
   if(!x.episodes.length){root.append(s);continue;}
   const ep=h('section','e1-episodes');ep.append(h('h4',undefined,E1_TEXT.episodes));
   for(const e of x.episodes){ep.append(h('p','e1-basic',e.heading));const ul=h('ul','e1-steps');ul.dataset.episode=e.id;
    for(const t of e.steps){const li=h('li');li.append(h('time',undefined,`${fmt(t.year)}年`),document.createTextNode(t.label));ul.append(li);}ep.append(ul);}
   s.append(ep);root.append(s);
  }
  return root;
 }
}
