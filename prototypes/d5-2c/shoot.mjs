// D5-2c-1 prototype (not production): before/after screenshots of the proposed wording on the real production page.
// The page (dist, served by scripts/serve.mjs) opens a v11 slot of a reference C world. "Before" is the page as it is;
// "after" is the same page and the same view with text-overlay.js injected from outside. The display table is computed
// here by text-proposal.mjs from the same slot (restored by the production reader). Checks per case: the slot text, the
// scene canvas and the observed year are the same before and after the overlay.
// Usage: node prototypes/d5-2c/shoot.mjs → artifacts/d5-2c/shots/*.png, artifacts/d5-2c/shoot-log.json
import {spawn,execSync} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {createCivilizationV2World,advanceCivilizationV2World} from '../../dist/story/civilization-rule-v2.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {associationsE1} from '../../dist/story/association-e1.js';
import {presentRecord,presentPending,E1_PROPOSAL,CARD_HEADINGS,HOUSING_LABELS,P} from './text-proposal.mjs';
process.chdir(new URL('../..',import.meta.url).pathname);
const OUT='artifacts/d5-2c/shots';await mkdir(OUT,{recursive:true});
const commit=execSync('git rev-parse --short HEAD').toString().trim();
async function slot(key,make){const f=`artifacts/d5-2c/worlds/${key}.txt`;if(existsSync(f))return readFile(f,'utf8');
 const c=await prepareCheckedWorldSave(await make());if(!c.stored)throw Error('too large');await mkdir('artifacts/d5-2c/worlds',{recursive:true});await writeFile(f,c.stored);return c.stored;}
const SEED=3,YEARS=3000;
const main=await slot(`${SEED}-${YEARS}`,async()=>advanceCivilizationV2World(await createCivilizationV2World(SEED),YEARS,'automatic'));
// a pending branch: run automatically to 2600, then stop at the next branch (the first after that year)
const pend=await slot(`${SEED}-pending`,async()=>advanceCivilizationV2World(await advanceCivilizationV2World(await createCivilizationV2World(SEED),2600,'automatic'),1000,'stop'));
async function table(text){
 const w=restoreWorldSaveV11(await openWorldSaveText(text)),s=w.state??w.terrain.review.state,byId=new Map(s.history.map(r=>[r.id,r])),ctx={byId,housing:s.housing};
 const rec={},titles={};for(const r of s.history){const p=presentRecord(r,ctx);rec[r.id]={title:p.title,body:p.body,causes:p.causes,relations:p.relations};(titles[r.title]??=new Set()).add(p.title);}
 const titleMap=Object.fromEntries(Object.entries(titles).filter(([a,b])=>b.size===1&&![...b][0].startsWith(a)&&[...b][0]!==a).map(([a,b])=>[a,[...b][0]]));
 return {s,byId,T:{ids:s.history.map(r=>r.id),rec,titleMap,headings:CARD_HEADINGS,e1:E1_PROPOSAL,housingLabels:HOUSING_LABELS,
  pending:s.pending?presentPending(s.pending,s.lastDecisionId,byId):null}};
}
const A=await table(main),B=await table(pend);
// the records of the cases (first match in the world)
const H=A.s.history,e1=new Map();const at=Y=>{if(!e1.has(Y))e1.set(Y,associationsE1(A.s,Y));return e1.get(Y);};
const series=(Y,id)=>at(Y).series.filter(q=>q.shortages.some(x=>x.id===id)||q.citing.some(r=>r.id===id));
const pick=f=>H.find(r=>r.year>=300&&r.year<=YEARS-50&&f(r));
const cases={
 shortage:pick(r=>P.shortage.test(r.title)&&series(r.year,r.id).some(q=>q.citing.length>=1&&q.uncitedSamePeriod.length>=1&&q.episodes.length>=1)),
 sparse:pick(r=>P.shortage.test(r.title)&&series(r.year,r.id).some(q=>q.shortages.length===1&&!q.citing.length&&!q.uncitedSamePeriod.length&&!q.episodes.length)),
 twoSeries:pick(r=>r.tag==='選択'&&series(r.year,r.id).length>=2),
 migration:pick(r=>/へ住まいを移す人々$/.test(r.title)&&r.relatedIds?.length),
 reoccupied:pick(r=>r.kind==='housing-reoccupied'),
 underused:pick(r=>r.kind==='housing-underused'&&r.relatedIds?.some(id=>P.shortage.test(A.byId.get(id)?.title??''))),
 reused:pick(r=>r.kind==='housing-reused'),
 scaleDown:pick(r=>P.scale.test(r.title)&&!r.body.startsWith('建物の使い方')),
 repaired:pick(r=>r.kind==='building-repaired'),
};
for(const [k,r] of Object.entries(cases))console.log(k,r?`${r.id} ${r.title}`:'none');
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'5381'},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const overlay=await readFile('prototypes/d5-2c/text-overlay.js','utf8');
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const log={commit,seed:SEED,years:YEARS,browser:browser.version(),cases:{},checks:[]};
const DEV={pc:{viewport:{width:1280,height:900},deviceScaleFactor:1},phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}};
async function open(device,text){const p=await browser.newPage({...DEV[device],reducedMotion:'reduce'});p.on('pageerror',e=>console.error('pageerror',e.message));
 await p.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},text);
 await p.goto('http://127.0.0.1:5381/');await p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});return p;}
const fingerprint=p=>p.evaluate(()=>({slot:localStorage.getItem('namonaki-story-v11').length+':'+[...localStorage.getItem('namonaki-story-v11')].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7),
 scene:document.getElementById('scene').toDataURL(),year:document.getElementById('rewind-label').textContent}));
async function record(p,id){await p.evaluate(()=>{const t=document.getElementById('toggle-all');if(t.textContent.includes('すべて'))t.click();});
 await p.locator(`#timeline li[data-record="${id}"]`).click();await p.waitForTimeout(300);}
const shot=async(p,sel,name)=>{const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();await el.screenshot({path:`${OUT}/${name}.png`});};
async function both(device,text,T,name,go,sel,label){
 for(const v of ['before','after']){const p=await open(device,text);await go(p);
  if(v==='after'){const f0=await fingerprint(p);await p.evaluate(t=>{window.__D52C=t;},T);await p.addScriptTag({content:overlay});await p.waitForFunction(()=>window.__d52cReady);await p.waitForTimeout(200);
   const f1=await fingerprint(p);log.checks.push({case:name,device,ok:f0.slot===f1.slot&&f0.scene===f1.scene&&f0.year===f1.year,what:'保存データ・情景の画素・観測年が差し込みの前後で同じ'});}
  await shot(p,sel,`${name}-${device}-${v}`);await p.close();}
 log.cases[name]=label;
}
const card='.paper .chapter-body';
const openE1=async p=>{await p.locator('#e1-entry button').click();await p.waitForSelector('#e1-panel[open] .e1-content');};
const label=r=>r?{id:r.id,year:r.year,title:r.title,index:H.indexOf(r)+1,site:/^(川辺|丘陵|入り江)/.exec(r.title)?.[1]??null}:null;
for(const device of ['pc','phone']){
 await both(device,main,A.T,'01-timeline',async p=>{await p.evaluate(()=>{const t=document.getElementById('toggle-all');t.click();});},'.archive',{what:'年代記（現在・3000年、全件表示の先頭）'});
 for(const [k,name,what] of [['shortage','02-card-shortage','不足の記録カード（過去の観測）'],['migration','03-card-migration','移住の記録カード（関連の種類）'],['reoccupied','04-card-housing-reoccupied','住宅「人が戻る」の記録カード'],['reused','05-card-housing-reused','空き家の再利用の記録カード'],['scaleDown','06-card-scale-down','規模の縮小の記録カード'],['repaired','07-card-building-repaired','建物の修繕の記録カード'],['twoSeries','08-card-choice-record','不足を引く選択の記録カード']]){
  const r=cases[k];if(!r)continue;await both(device,main,A.T,name,p=>record(p,r.id),card,{what,record:label(r)});}
 for(const [k,name,what] of [['shortage','09-e1-shortage','E1：不足の記録（引用・同じ時期・この後・エピソード）'],['sparse','10-e1-sparse','E1：情報の少ない連なり'],['twoSeries','11-e1-two-series','E1：2つの連なりを引く記録'],['underused','12-e1-housing','E1：住宅の利用減少の記録（不足を引用する）']]){
  const r=cases[k];if(!r)continue;await both(device,main,A.T,name,async p=>{await record(p,r.id);if(!await p.locator('#e1-entry button').count())throw Error('no E1 entry for '+r.id);await openE1(p);},'#e1-panel[open]',{what,record:label(r)});}
 const r=cases.reoccupied;
 if(r){await both(device,main,A.T,'13-inspect-housing',async p=>{await record(p,r.id);await p.locator('#inspect-toggle').click();await p.locator('#inspector-records summary').click();
  const site=/^(川辺|丘陵|入り江)/.exec(r.title)[1];await p.selectOption('#site-select',String(['川辺','丘陵','入り江'].indexOf(site)));await p.waitForTimeout(200);
  const b=p.locator('#inspector-records button',{hasText:'住宅街区'});await b.first().click();await p.waitForTimeout(200);},'#inspector',{what:'「調べる」：住宅街区の履歴（過去の観測）',record:label(r)});}
 await both(device,pend,B.T,'14-choice-pending','async'===''?null:async()=>{},'.paper .chapter-body',{what:'分かれ道（保留中）',pending:{year:B.s.year,question:B.s.pending?.question,template:B.s.lastDecisionId}});
}
log.pendingWorld={year:B.s.year,template:B.s.lastDecisionId};
await writeFile('artifacts/d5-2c/shoot-log.json',JSON.stringify(log,null,1));await browser.close();server.kill();
console.log('checks',log.checks.filter(c=>c.ok).length,'/',log.checks.length);
