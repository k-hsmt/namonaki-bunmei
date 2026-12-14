// Issue #40 D5-2b-2 (design §33 §9, §34): screenshots of 「この記録の背景」 on the production page built from src/ (dist,
// served as is), PC and phone, for the Human review; plus an HTML page with the images. The worlds are made by the
// production path (createNewArchitectureWorld → advanceArchitectureWorld 'automatic' → prepareCheckedWorldSave) and put in
// the production slot; the records are chosen by rule from E1 (no hand-picked ids), and reached by their ids.
// Usage: CHROMIUM_PATH=… node scripts/shoot-issue40-d5-2b-e1.mjs   → artifacts/issue40-d5-2b-e1-shots/ (not committed)
import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {prepareCheckedWorldSave} from '../dist/story/production-storage.js';
import {associationsE1} from '../dist/story/association-e1.js';
import {seriesOfRecord,e1BackgroundView} from '../dist/ui/e1-background-model.js';
import {architectureProductionSession} from '../dist/story/world-view.js';
import {historicalSourceOf,historicalTargetsAt,historicalSiteIds} from '../dist/story/historical-records.js';
const OUT=process.env.E1_SHOTS_OUT??'artifacts/issue40-d5-2b-e1-shots',PORT=process.env.PORT??'5380';
await mkdir(`${OUT}/worlds`,{recursive:true});
async function world(seed,years){
 const f=`${OUT}/worlds/${seed}-${years}.txt`;
 const w=await advanceArchitectureWorld((await createNewArchitectureWorld(seed)).architecture,years,'automatic');
 if(!existsSync(f)){const c=await prepareCheckedWorldSave(w);if(!c.stored)throw Error('too large for the slot');await writeFile(f,c.stored);}
 return {w,text:await readFile(f,'utf8'),state:w.terrain.review.state};
}
const size=b=>[b.cited,...b.series.flatMap(s=>[s.citing,s.samePeriod,s.later.list])].reduce((n,l)=>n+(l?l.items.length:0),0);
/** Records chosen by rule at their own year (the chronicle entry observes the record's year). */
function pick(state,last){
 const H=state.history,cache=new Map(),at=Y=>{let v=cache.get(Y);if(!v){v=associationsE1(state,Y);cache.set(Y,v);}return v;};
 const out={};const take=(k,r,extra={})=>{if(!out[k])out[k]={id:r.id,year:r.year,title:r.title,index:H.indexOf(r)+1,...extra};};
 for(const r of H){if(r.year<200||r.year>last-50)continue;const v=at(r.year),rel=seriesOfRecord(v,r.id);if(!rel)continue;const s=rel.series[0];
  const kinds=new Set(s.citing.map(c=>c.kind)).size;
  if(rel.role==='citing'&&kinds>=2&&s.uncitedSamePeriod.length&&s.episodes.length&&s.shortages.length>=2)take('citing',r);
  if(rel.role==='shortage'&&kinds>=2&&s.uncitedSamePeriod.length&&s.episodes.length)take('shortage',r);
  if(rel.role==='shortage'&&s.shortages.length===1&&!s.citing.length&&!s.uncitedSamePeriod.length&&!s.episodes.length)take('sparse',r);
  if(rel.role==='citing'&&rel.series.length>=2&&new Set(rel.series.map(x=>x.district)).size>=2)take('twoSeries',r);
  if(rel.role==='shortage'&&new Set(s.citing.map(c=>c.id)).size>6)take('longList',r);
 }
 return out;
}
/** 「調べる」: a subject whose history links a citing record; at its year (`same`) or observed at the last year (`present`). */
function inspectCase(w,state,last){
 const source=historicalSourceOf(architectureProductionSession(w)),H=state.history,out={};
 const v=associationsE1(state,last);
 for(const [site,siteId] of historicalSiteIds.entries())for(const subj of historicalTargetsAt(source,siteId,last))for(const c of subj.history){
  if(!c.linkedChronicleId||c.year>last-200||c.year<300)continue;const rel=seriesOfRecord(v,c.linkedChronicleId);
  if(rel?.role==='citing'&&rel.series[0].laterUncited.length&&!out.present)out.present={site,subject:subj.title,sourceId:c.sourceId,id:c.linkedChronicleId,year:c.year,observed:last,title:H.find(r=>r.id===c.linkedChronicleId).title};
 }
 return out;
}

const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const DEVICES={pc:{viewport:{width:1280,height:900}},phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}};
const shots=[];
async function open(text,device){
 const p=await browser.newPage({...DEVICES[device],reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.errors=errors;
 await p.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},text);
 await p.goto(`http://127.0.0.1:${PORT}/`);await p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});return p;
}
async function goTo(p,id){
 if(!await p.locator(`#timeline li[data-record="${id}"]`).count())await p.click('#toggle-all');
 await p.click(`#timeline li[data-record="${id}"]`);await p.waitForSelector(`#e1-entry [data-e1-entry="card:${id}"]`,{timeout:60000});await p.waitForTimeout(400);
}
const openCard=async(p,id)=>{await p.click(`[data-e1-entry="card:${id}"]`);await p.waitForSelector('#e1-panel[open] .e1-content');await p.waitForTimeout(150);};
async function shot(p,name,device,caption,{scroll}={}){
 if(scroll)await p.evaluate(s=>{const e=document.querySelector(s);e?.scrollIntoView({block:'start'});},scroll);
 await p.waitForTimeout(150);const file=`${OUT}/${device}-${name}.png`;await p.screenshot({path:file});shots.push({name,device,file,caption});
}
const scenes={};
for(const [label,seed,years] of [['desert',3,3000],['tundra',4,3000],['desert-10000',3,10000]]){
 const x=await world(seed,years);scenes[label]={seed,years,records:x.state.history.length,picked:label==='desert-10000'?{}:pick(x.state,years),inspect:label==='desert'?inspectCase(x.w,x.state,years):{},text:x.text,state:x.state};
}
const d=scenes.desert,t=scenes.tundra,L=scenes['desert-10000'];
// the richest background at the last year of the 10,000-year world
{const v=associationsE1(L.state,10000);let best=null,n=-1;for(const r of L.state.history.slice(-400)){const b=e1BackgroundView(v,r.id,L.state.history,10000);if(b&&size(b)>n){n=size(b);best=r;}}L.picked.rich={id:best.id,year:best.year,title:best.title};}
for(const device of ['pc','phone']){
 const p=await open(d.text,device);
 await shot(p,'01-normal-present',device,'通常の観測（砂漠 seed 3、3000年）');
 const c=d.picked.citing;await goTo(p,c.id);await shot(p,'02-chronicle-record',device,`年代記から記録を開く：${c.year}年「${c.title}」（記録${c.index}）`,{scroll:'.paper'});
 await openCard(p,c.id);await shot(p,'03-background-citing',device,'背景を開く（引用する記録が起点）');
 await p.keyboard.press('Escape');await p.waitForTimeout(200);await shot(p,'04-closed',device,'Esc で閉じて観測へ戻る（入口へフォーカスが戻る）');
 const s=d.picked.shortage;await goTo(p,s.id);await openCard(p,s.id);await shot(p,'05-background-shortage',device,`不足の記録が起点：${s.year}年「${s.title}」。引用と同じ時期の記録が並ぶ`);
 await p.evaluate(()=>document.querySelector('#e1-panel .e1-episodes')?.scrollIntoView({block:'center'}));await shot(p,'06-episodes',device,'エピソード（別の記録）の欄');
 await p.click('#e1-panel .e1-close');
 const two=d.picked.twoSeries;await goTo(p,two.id);await openCard(p,two.id);await shot(p,'07-two-series',device,`複数の連なり（地区をまたぐ引用）：${two.year}年「${two.title}」`);
 await p.evaluate(()=>document.querySelectorAll('#e1-panel .e1-series')[1]?.scrollIntoView({block:'start'}));await shot(p,'07b-two-series-second',device,'2つ目の連なり');
 await p.click('#e1-panel .e1-close');
 const sp=d.picked.sparse;await goTo(p,sp.id);await openCard(p,sp.id);await shot(p,'08-sparse',device,`情報が少ない：${sp.year}年「${sp.title}」`);await p.click('#e1-panel .e1-close');
 if(d.picked.longList){const ll=d.picked.longList;await goTo(p,ll.id);await openCard(p,ll.id);
  await p.evaluate(()=>document.querySelector('#e1-panel .e1-more')?.scrollIntoView({block:'center'}));await shot(p,'09-list-folded',device,`一覧の6件＋「ほか n件を表示」：${ll.year}年「${ll.title}」`);
  await p.click('#e1-panel .e1-more');await p.evaluate(()=>document.querySelector('#e1-panel .e1-more')?.scrollIntoView({block:'center'}));await shot(p,'10-list-expanded',device,'一覧を展開した');await p.click('#e1-panel .e1-close');}
 // 「調べる」 at the present: an older citing record keeps the observed year
 const ip=d.inspect.present;await p.click('#return-now').catch(()=>{});await p.waitForFunction(()=>document.getElementById('past-notice').hidden,null,{timeout:60000});
 if(await p.isHidden('#inspector'))await p.click('#inspect-toggle');
 await p.selectOption('#site-select',String(ip.site));await p.waitForTimeout(300);await p.evaluate(()=>{document.getElementById('inspector-records').open=true;});
 await p.locator('#inspector-visible button, #inspector-hidden button',{hasText:ip.subject}).first().click();
 const entry=`[data-e1-entry="inspector:${ip.sourceId}"]`;await p.waitForSelector(entry);await p.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),entry);
 await shot(p,'11-inspect-entry',device,`「調べる」：${ip.subject}の履歴の行（${ip.year}年「${ip.title}」）に入口`);
 await p.click(entry);await p.waitForSelector('#e1-panel[open]');
 await p.evaluate(()=>[...document.querySelectorAll('#e1-panel h4')].find(x=>x.textContent==='この後の記録')?.scrollIntoView({block:'start'}));
 await shot(p,'12-inspect-present-later',device,`古い記録を現在（${ip.observed}年）のまま開く：この後の記録`);
 await p.click('#e1-panel .e1-close');await shot(p,'13-inspect-closed',device,'閉じて「調べる」へ戻る');
 if(p.errors.length)throw Error('page errors: '+p.errors.join('; '));await p.close();
 // tundra: a different tendency (many housing citations)
 const q=await open(t.text,device);const tc=t.picked.citing??t.picked.shortage??t.picked.longList;
 if(tc){await goTo(q,tc.id);await openCard(q,tc.id);await shot(q,'14-tundra',device,`ツンドラ seed 4：${tc.year}年「${tc.title}」`);}
 await q.close();
 // 10,000 years
 const r=await open(L.text,device);const rc=L.picked.rich;await goTo(r,rc.id);await openCard(r,rc.id);await shot(r,'15-10000',device,`1万年の世界（seed 3）：${rc.year}年「${rc.title}」`);await r.close();
 console.log('done',device);
}
const img=async f=>`<img loading="lazy" src="data:image/png;base64,${(await readFile(f)).toString('base64')}" alt="">`;
let body='';const names=[...new Set(shots.map(s=>s.name))];
for(const n of names){const pc=shots.find(s=>s.name===n&&s.device==='pc'),ph=shots.find(s=>s.name===n&&s.device==='phone');
 body+=`<section><h2>${n} · ${(pc??ph).caption}</h2><div class="grid">${pc?`<figure><figcaption>PC 1280×900</figcaption>${await img(pc.file)}</figure>`:''}${ph?`<figure class="phone"><figcaption>スマートフォン 390×844</figcaption>${await img(ph.file)}</figure>`:''}</div></section>`;}
const meta={commit:process.env.E1_SHOTS_COMMIT??null,scenes:Object.fromEntries(Object.entries(scenes).map(([k,v])=>[k,{seed:v.seed,years:v.years,records:v.records,picked:v.picked,inspect:v.inspect}]))};
await writeFile(`${OUT}/scenes.json`,JSON.stringify(meta,null,1));
await writeFile(`${OUT}/index.html`,`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>E1 本番画面</title>
<style>body{font-family:system-ui,"Noto Sans JP",sans-serif;background:#f6f4ed;color:#2e332f;margin:0;padding:16px;line-height:1.6}h1{font-size:20px}h2{font-size:15px;margin:28px 0 6px}.grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px}figure{margin:0;background:#fffefb;border:1px solid #e1dfd5;padding:8px}img{width:100%;height:auto;display:block}figcaption{font-size:12px;color:#5c5f57}@media(max-width:700px){.grid{grid-template-columns:1fr}}</style>
<h1>「この記録の背景」本番画面（D5-2b-2）</h1><p>src/ からビルドした本番のページ。世界は本番の経路で作り、保存の枠に入れて開いた。記録は E1 から規則で選び、記録 ID で開いた。対象コミット：${meta.commit??'（未記入）'}。場面の記録：scenes.json。</p>${body}</html>`);
console.log(JSON.stringify(meta.scenes,null,0).slice(0,1500));
await browser.close();process.exit(0);
