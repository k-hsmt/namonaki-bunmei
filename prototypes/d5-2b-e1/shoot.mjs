// D5-2b-1 prototype driver: the real production page (dist, served as is) with the E1 overlay injected; screenshots
// of each case for variants A/B on PC and phone, plus page-side non-interference checks (slot text, canvas, overlay
// state copy) and timings. Usage: node prototypes/d5-2b-e1/shoot.mjs   (CHROMIUM_PATH optional)
import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {slotText} from './world-cache.mjs';
process.chdir(new URL('../..',import.meta.url).pathname);
const OUT='artifacts/d5-2b-e1/shots';await mkdir(OUT,{recursive:true});
const overlay=await readFile('prototypes/d5-2b-e1/e1-overlay.js','utf8');
const PORT=5370;
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(PORT)},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
process.on('exit',()=>server.kill());
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
const log={cases:[],checks:[],timings:[]};
const DEVICES={pc:{viewport:{width:1280,height:900}},phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}};

async function open(text,variant,device){
 const p=await browser.newPage({...DEVICES[device],reducedMotion:'reduce'});
 p.on('pageerror',e=>console.error('pageerror',e.message));p.on('console',m=>{if(m.type()==='error')console.error('console',m.text());});
 await p.route('**/__proto/e1-overlay.js',r=>r.fulfill({contentType:'text/javascript',body:overlay}));
 await p.addInitScript(([t,v])=>{window.__E1_VARIANT=v;if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},[text,variant]);
 await p.goto(`http://127.0.0.1:${PORT}/`);await p.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:180000});
 const t0=Date.now();await p.addScriptTag({url:'/__proto/e1-overlay.js',type:'module'});await p.waitForFunction(()=>window.__e1?.ready,null,{timeout:60000});
 log.timings.push({what:'overlay load (open own world copy)',variant,device,ms:Date.now()-t0});
 return p;
}
const canvasHash=p=>p.evaluate(()=>document.getElementById('scene').toDataURL()).then(sha);
const slotHash=p=>p.evaluate(()=>localStorage.getItem('namonaki-story-v11')).then(sha);
const stateHash=p=>p.evaluate(()=>JSON.stringify(window.__e1.state)).then(sha);
async function shot(p,name,variant,device,focus){
 const file=`${OUT}/${variant}-${device}-${name}.png`;
 if(focus)await p.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'start'}),focus);
 await p.waitForTimeout(150);await p.screenshot({path:file});return file;
}
async function goTo(p,id){const t=Date.now();await p.evaluate(id=>window.__e1.follow(id),id);await p.waitForFunction(id=>window.__e1.activeRecord()?.id===id,id,{timeout:60000});await p.waitForTimeout(300);return Date.now()-t;}
async function openBg(p,variant,where='.e1-card'){
 const t=Date.now();
 if(variant==='A'){await p.click(`${where} .e1-inline>summary`);await p.waitForSelector(`${where} .e1-content`);}
 else{await p.click(`${where} .e1-open`);await p.waitForSelector('.e1-panel .e1-content');}
 return Date.now()-t;
}
async function closeBg(p,variant,where='.e1-card'){if(variant==='A')await p.click(`${where} .e1-inline>summary`);else await p.click('.e1-panel .e1-close');}

const scenes=JSON.parse(await readFile('artifacts/d5-2b-e1/scenes-3000.json','utf8'));
const desert=scenes.worlds.find(w=>w.seed===3).found;
const W3000=await slotText(3,3000),Wpresent=await slotText(3,desert.presentCiting.worldYears);
for(const device of ['pc','phone'])for(const variant of ['A','B']){
 const p=await open(W3000,variant,device);
 const slot0=await slotHash(p),state0=await stateHash(p);
 await shot(p,'01-normal-present',variant,device);
 // chronicle → a citing record (past view at its year)
 const c=desert.citingRich;const tGo=await goTo(p,c.id);
 const canvasBefore=await canvasHash(p);
 await shot(p,'02-chronicle-record',variant,device,'.paper');
 const tOpen=await openBg(p,variant);await shot(p,'03-chronicle-background-citing',variant,device,variant==='A'?'.e1-card':null);
 log.timings.push({what:'open background (first, citing record)',variant,device,goMs:tGo,openMs:tOpen});
 await closeBg(p,variant);await p.waitForTimeout(200);
 const canvasAfter=await canvasHash(p);await shot(p,'04-closed-back-to-observation',variant,device,variant==='B'?null:'.paper');
 log.checks.push({what:'canvas unchanged by open/close at the same year',variant,device,ok:canvasBefore===canvasAfter});
 const tRe=await openBg(p,variant);log.timings.push({what:'re-open (same record, year)',variant,device,openMs:tRe});await closeBg(p,variant);
 // a shortage record with citations, same-period records and a formal episode
 await goTo(p,desert.shortageRich.id);await openBg(p,variant);await shot(p,'05-shortage-citation-vs-same-period',variant,device,variant==='A'?'.e1-card':null);
 if(variant==='B'){await p.evaluate(()=>document.querySelector('.e1-panel .e1-episodes')?.scrollIntoView({block:'center'}));await shot(p,'06-episode-area',variant,device);}
 else{await p.evaluate(()=>document.querySelector('.e1-card .e1-episodes')?.scrollIntoView({block:'center'}));await shot(p,'06-episode-area',variant,device);}
 await closeBg(p,variant);
 // sparse
 await goTo(p,desert.sparse.id);await openBg(p,variant);await shot(p,'07-sparse',variant,device,variant==='A'?'.e1-card':null);await closeBg(p,variant);
 // a record citing two series
 await goTo(p,desert.citesTwoSeries.id);await openBg(p,variant);await shot(p,'08-cites-two-series',variant,device,variant==='A'?'.e1-card':null);await closeBg(p,variant);
 // an unrelated record: no entry
 const unrelated=await p.evaluate(()=>{const s=window.__e1.state,Y=window.__e1.observedYear(),v=window.__e1.e1At(Y);return s.history.filter(r=>r.year<=Y&&r.year>Y-200).reverse().find(r=>!window.__e1.relationOf(v,r.id))?.id;});
 await goTo(p,unrelated);const noEntry=await p.$('.e1-card')===null;log.checks.push({what:'no entry on an unrelated record',variant,device,record:unrelated,ok:noEntry});
 await shot(p,'09-unrelated-no-entry',variant,device,'.paper');
 // 「調べる」 → a building whose history links a citing record
 const ins=desert.inspect;await goTo(p,ins.id);
 if(await p.isHidden('#inspector'))await p.click('#inspect-toggle');
 await p.selectOption('#site-select',String(ins.site));await p.waitForTimeout(300);
 await p.evaluate(()=>{const d=document.getElementById('inspector-records');if(d&&'open' in d)d.open=true;});
 await p.locator('#inspector-visible button, #inspector-hidden button',{hasText:ins.subject}).first().click();
 await p.waitForSelector('#inspector-history .e1-inspect',{timeout:30000});
 await p.evaluate(()=>document.querySelector('#inspector-history .e1-inspect')?.scrollIntoView({block:'center'}));
 await shot(p,'10-inspect-entry',variant,device);
 const li='#inspector-history li:has(.e1-inspect)';
 if(variant==='A'){await p.click(`${li} .e1-inline>summary`);await p.waitForSelector(`${li} .e1-content`);await p.evaluate(s=>document.querySelector(s)?.scrollIntoView({block:'start'}),`${li} .e1-content`);}
 else{await p.click(`${li} .e1-open`);await p.waitForSelector('.e1-panel .e1-content');}
 await shot(p,'11-inspect-background',variant,device);
 if(variant==='B')await closeBg(p,variant);
 // 「調べる」 in the present: an older citing record, so its later course (through Y) shows
 const ip=desert.inspectPresent;await p.click('#return-now');await p.waitForFunction(()=>document.getElementById('past-notice').hidden,null,{timeout:60000});
 if(await p.isHidden('#inspector'))await p.click('#inspect-toggle');
 await p.selectOption('#site-select',String(ip.site));await p.waitForTimeout(300);
 await p.evaluate(()=>{const d=document.getElementById('inspector-records');if(d&&'open' in d)d.open=true;});
 await p.locator('#inspector-visible button, #inspector-hidden button',{hasText:ip.subject}).first().click();
 const li2=`#inspector-history li:has(.e1-inspect):has(time:text("世界暦 ${new Intl.NumberFormat('ja-JP').format(ip.year)}年"))`;
 await p.waitForSelector(li2,{timeout:30000});
 if(variant==='A'){await p.click(`${li2} .e1-inline>summary`);await p.waitForSelector(`${li2} .e1-content`);await p.evaluate(()=>[...document.querySelectorAll('#inspector-history .e1-content h5')].find(x=>x.textContent==='この後の記録')?.scrollIntoView({block:'start'}));}
 else{await p.click(`${li2} .e1-open`);await p.waitForSelector('.e1-panel .e1-content');await p.evaluate(()=>[...document.querySelectorAll('.e1-panel h5')].find(x=>x.textContent==='この後の記録')?.scrollIntoView({block:'start'}));}
 await shot(p,'11b-inspect-present-later-course',variant,device);
 if(variant==='B')await closeBg(p,variant);
 const slot1=await slotHash(p),state1=await stateHash(p);
 log.checks.push({what:'slot text unchanged',variant,device,ok:slot0===slot1},{what:'overlay state copy unchanged (JSON)',variant,device,ok:state0===state1});
 await p.close();
 // present view in a world whose latest record cites a shortage
 const q=await open(Wpresent,variant,device);
 await shot(q,'12-present-entry',variant,device,'.paper');await openBg(q,variant);await shot(q,'13-present-background',variant,device,variant==='A'?'.e1-card':null);
 await q.close();
 log.cases.push({variant,device});console.log('done',variant,device);
}
const stats={};
await writeFile('artifacts/d5-2b-e1/shoot-log.json',JSON.stringify({...log,scenes:desert,stats},null,1));
console.log(JSON.stringify(log.checks.filter(c=>!c.ok)),JSON.stringify(log.timings));
await browser.close();server.kill();
