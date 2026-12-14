// D5-2c-1 prototype (not production): shows the proposed wording on the real production page, injected from outside by
// shoot.mjs. It only rewrites text that the page has already put in the DOM (and adds two small headings in the record
// card). The display table (window.__D52C) is computed in Node by text-proposal.mjs from the same world. It never writes
// to the page's state, storage or canvases; production code keeps rebuilding its DOM and this re-applies after it.
(()=>{
const T=window.__D52C;if(!T)throw Error('no table');
const $=id=>document.getElementById(id);
const lastText=el=>[...el.childNodes].reverse().find(n=>n.nodeType===3&&n.textContent.trim());
function card(){
 const choice=$('choice');
 if(choice&&!choice.hidden&&T.pending){
  $('story').textContent=T.pending.body;$('question').textContent=T.pending.question;
  for(const b of $('options').querySelectorAll('.option')){const l=b.querySelector('strong')?.textContent;const o=T.pending.options.find(x=>x.label===l);if(o)b.querySelector('span').textContent=o.description;}
  return;}
 const m=/記録\s+(\d+)/.exec($('event-number').textContent);if(!m)return;const id=T.ids[Number(m[1])-1],p=T.rec[id];if(!p)return;
 $('headline').textContent=p.title;$('story').textContent=p.body;
 const causes=$('causes');if(causes.dataset.d52c===id)return;
 const links=[...causes.querySelectorAll('button')];causes.replaceChildren();
 const head=t=>{const s=document.createElement('span');s.className='d52c-head';s.textContent=t;s.style.cssText='background:none;border:0;padding:0 2px 0 0;color:#6b6d64;font-size:.85em;';return s;};
 if(p.causes.length){causes.append(head(T.headings.causes));for(const c of p.causes){const s=document.createElement('span');s.textContent=c;causes.append(s);}}
 if(links.length){causes.append(head(T.headings.relations));links.forEach((b,i)=>{const rel=p.relations[i];if(rel){const q=T.rec[rel.id];b.textContent=`〔${rel.label}〕${b.textContent.split(' · ')[0]} · ${q?.title??''}`;}causes.append(b);});}
 causes.dataset.d52c=id;
}
function timeline(){for(const li of document.querySelectorAll('#timeline li[data-record]')){const p=T.rec[li.dataset.record];const n=lastText(li);if(p&&n&&n.textContent!==p.title)n.textContent=p.title;}}
function e1(){
 const d=$('e1-panel')?.querySelector('.e1-content');if(!d||d.dataset.d52c==='1')return;
 for(const b of d.querySelectorAll('.e1-rec[data-record]')){const p=T.rec[b.dataset.record];const n=lastText(b);if(p&&n)n.textContent=p.title;}
 const of=d.querySelector('.e1-of');if(of){for(const [a,b] of Object.entries(T.titleMap))if(of.textContent.endsWith(a))of.textContent=of.textContent.slice(0,-a.length)+b;}
 let first=true,anyList=false;
 for(const s of d.querySelectorAll('.e1-series')){
  const notes=[...s.querySelectorAll('p.e1-note')];if(notes[0]){if(first)notes[0].textContent=T.e1.groupingNote;else notes[0].remove();}first=false;
  notes.slice(1).forEach(n=>n.remove());
  // empty lists: the heading and its "ありません" line go; one line when nothing is left besides the shortages
  let shown=0;
  for(const h of [...s.querySelectorAll(':scope > h4')]){const next=h.nextElementSibling;
   if(h.textContent==='この後の記録'){const list=next?.nextElementSibling;if(!list||!list.classList.contains('e1-listwrap')){next?.remove();h.remove();}else shown++;continue;}
   if(next?.classList.contains('e1-empty')){next.remove();h.remove();}else shown++;}
  const ep=s.querySelector('.e1-episodes');if(ep&&ep.querySelector('.e1-empty'))ep.remove();else if(ep)shown++;
  for(const p of ep?.querySelectorAll('p.e1-basic')??[])for(const [a,b] of Object.entries(T.e1.episodeKind))p.textContent=p.textContent.replace(a,b);
  const bare=s.querySelector(':scope > p.e1-empty');
  if(!shown){if(bare)bare.textContent=T.e1.noneLine;else{const p=document.createElement('p');p.className='e1-empty';p.textContent=T.e1.noneLine;s.append(p);}}
  else{bare?.remove();anyList=true;}
 }
 if(anyList){const at=d.querySelector('.e1-hint')??d.querySelector('.e1-scope');const p=document.createElement('p');p.className='e1-note d52c-rel';p.textContent=T.e1.relationNote;at?.after(p);}
 d.dataset.d52c='1';
}
function inspector(){
 const name=$('inspector-name')?.textContent??'',housing=name.includes('住宅街区');
 for(const div of document.querySelectorAll('#inspector-history li > div')){
  const n=[...div.childNodes].find(x=>x.nodeType===3);if(n&&housing){const [label,...rest]=n.textContent.split(' · ');const k={人が戻る:'reoccupied',再利用:'reused'}[label];if(k)n.textContent=[T.housingLabels[k],...rest].join(' · ');}
  const note=div.querySelector('.chronicle');if(note){const t=note.textContent.replace(/^年代記：/,'');if(T.titleMap[t])note.textContent='年代記：'+T.titleMap[t];}
 }
}
let busy=false;
function apply(){if(busy)return;busy=true;try{card();timeline();e1();inspector();}finally{busy=false;}}
const mo=new MutationObserver(()=>{mo.disconnect();apply();mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['open','hidden']});});
apply();mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['open','hidden']});
window.__d52cReady=true;
})();
