// Issue #40 D5-4b (docs/issue40-d5-design.md §48): the game played through once, as a person would, on the production
// build (Chromium; a PC width and a phone width — the phone is an emulated viewport, NOT a real device).
//   create (seed) → advance and watch → autoplay to a choice → choose → read the chronicle and a background (E1) →
//   observe the past → return to the present → save → advance (X) → reload (the slot opens) → advance the same (Y = X?)
//   → export a file → open it in a fresh page (same year and record?).
// Every step is timed; page errors are collected; screenshots of what a person sees at each step.
// Usage: npm run build && node scripts/walkthrough-issue40-d5-4.mjs   (SEED=147 by default; VIEWPORTS=pc,phone)
// Output: artifacts/issue40-d5-4/walkthrough/<viewport>/NN-<step>.png and walkthrough.json
import {spawn,execSync} from 'node:child_process';import {once} from 'node:events';import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const SEED=Number(process.env.SEED??147),PORT=process.env.PORT??'5394',ORIGIN=`http://127.0.0.1:${PORT}/`;
const OUT='artifacts/issue40-d5-4/walkthrough';await mkdir(OUT,{recursive:true});
const VIEWPORTS={pc:{viewport:{width:1280,height:900}},phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}};
const commit=execSync('git rev-parse --short HEAD').toString().trim();
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
const ready=p=>p.waitForFunction(()=>!document.getElementById('save').disabled&&!document.getElementById('step').disabled||!!document.querySelector('#choice:not([hidden])'),null,{timeout:600000});
const facts=p=>p.evaluate(()=>({year:document.getElementById('year').textContent,headline:document.getElementById('headline').textContent,population:document.getElementById('population').textContent,
 records:document.querySelectorAll('#timeline li').length,choice:!document.getElementById('choice').hidden,past:!document.getElementById('past-notice').hidden,feedback:document.getElementById('feedback').textContent,
 sceneYear:document.getElementById('scene-year').textContent,scrollY:Math.round(scrollY)}));
const report={commit,seed:SEED,note:'Chromium only; the phone is an emulated 390×844 viewport, not a real device',viewports:{}};

for(const [vp,opts] of Object.entries(VIEWPORTS).filter(([k])=>(process.env.VIEWPORTS??'pc,phone').split(',').includes(k))){
 const dir=`${OUT}/${vp}`;await mkdir(dir,{recursive:true});
 const context=await browser.newContext({...opts,deviceScaleFactor:1,acceptDownloads:true});const p=await context.newPage();
 const errors=[],missing=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()!=='error')return;const u=m.location()?.url??'';if(u.endsWith('/favicon.ico'))missing.push('404 /favicon.ico (no icon in the build; the browser asks for it)');else errors.push('console: '+m.text()+' '+u);});
 p.on('response',r=>{if(r.status()>=400)missing.push(r.status()+' '+r.url().replace(ORIGIN,'/'));});
 const steps=[];let n=0;
 const step=async(name,fn,shot='viewport')=>{const t=performance.now();let error=null;try{await fn();}catch(e){error=String(e?.message??e).slice(0,300);}
  const ms=Math.round(performance.now()-t),f=await facts(p).catch(()=>null),file=`${String(++n).padStart(2,'0')}-${name}.png`;
  if(shot==='viewport')await p.screenshot({path:`${dir}/${file}`}).catch(()=>{});else if(shot)await p.locator(shot).first().screenshot({path:`${dir}/${file}`}).catch(()=>{});
  steps.push({name,ms,error,facts:f,file:shot?file:null});console.error(vp,name,ms,'ms',error??'',f?.year,f?.headline?.slice(0,30));};
 await step('open',async()=>{await p.goto(ORIGIN);await ready(p);});
 await step('create',async()=>{await p.fill('#seed',String(SEED));await p.click('#restart');await p.locator('#save-dialog-actions button',{hasText:'新しい文明を始める'}).click();await p.waitForFunction(t=>document.getElementById('feedback').textContent.includes(t),'新しい文明が生まれました',{timeout:120000});await ready(p);});
 await step('scene-at-start',async()=>{await p.locator('.scene-frame').scrollIntoViewIfNeeded();},'.scene-frame');
 for(let i=1;i<=5;i++)await step(`advance-${i}`,async()=>{await p.click('#step');await ready(p);},i===5?'viewport':null);
 await step('autoplay-to-choice',async()=>{await p.selectOption('#speed','rapid');await p.click('#play');
  await p.waitForSelector('#choice:not([hidden])',{timeout:900000});});
 await step('choice',async()=>{await p.locator('#choice').scrollIntoViewIfNeeded();},'.chapter-body');
 await step('choose',async()=>{await p.locator('#options button').first().click();await p.waitForSelector('#choice',{state:'hidden',timeout:300000});await ready(p);},'.chapter-body');
 await step('chronicle',async()=>{await p.click('#toggle-all').catch(()=>{});await p.locator('#timeline').scrollIntoViewIfNeeded();},'.archive');
 // a past record with a background (E1): records from the middle of the chronicle, in turn, until one shows the entry
 await step('open-past-record',async()=>{const items=p.locator('#timeline li[data-record]');const k=await items.count();
  for(let i=Math.floor(k*0.6);i>=0;i--){await items.nth(i).click();await p.waitForTimeout(400);if(await p.locator('#e1-entry:not([hidden])').count())return;}
  throw Error('no record of the chronicle has a background entry');});
 await step('past-scene',async()=>{await p.locator('.scene-frame').scrollIntoViewIfNeeded();},'.paper');
 await step('background-e1',async()=>{const b=p.locator('#e1-entry:not([hidden]) button, #e1-entry:not([hidden]) [data-e1-entry]').first();
  if(!await b.count())throw Error('no background entry on this record');await b.click();await p.waitForSelector('#e1-panel[open]',{timeout:10000});});
 await step('close-e1',async()=>{await p.keyboard.press('Escape');await p.waitForTimeout(300);});
 await step('return-now',async()=>{await p.locator('#return-now').scrollIntoViewIfNeeded();await p.click('#return-now');await p.waitForTimeout(500);});
 let saved=null;
 await step('save',async()=>{await p.click('#save');await p.waitForFunction(()=>/保存しました/.test(document.getElementById('feedback').textContent),null,{timeout:300000});saved=await facts(p);},'.savesection');
 const advance3=async()=>{for(let i=0;i<3;i++){await p.click('#step');await ready(p);if(await p.locator('#choice:not([hidden])').count()){await p.locator('#options button').first().click();await p.waitForSelector('#choice',{state:'hidden',timeout:300000});await ready(p);}}};
 let X=null,Y=null;
 await step('advance-after-save',async()=>{await advance3();X=await facts(p);});
 await step('reload-opens-slot',async()=>{await p.reload();await p.waitForFunction(()=>/保存された歴史を開きました/.test(document.getElementById('feedback').textContent),null,{timeout:300000});await ready(p);
  const f=await facts(p);if(f.year!==saved.year||f.headline!==saved.headline)throw Error(`opened ${f.year} ${f.headline}, saved ${saved.year} ${saved.headline}`);});
 await step('advance-after-open',async()=>{await advance3();Y=await facts(p);if(X.year!==Y.year||X.headline!==Y.headline||X.population!==Y.population)throw Error(`continued differently: ${JSON.stringify(X)} vs ${JSON.stringify(Y)}`);});
 let file=null;
 await step('export',async()=>{const [d]=await Promise.all([p.waitForEvent('download',{timeout:300000}),p.click('#export')]);file=`${dir}/export.json`;await d.saveAs(file);},'.savesection');
 const before=await facts(p);
 await step('import-in-fresh-page',async()=>{const c2=await browser.newContext({...opts,deviceScaleFactor:1});const q=await c2.newPage();q.on('pageerror',e=>errors.push('import page: '+e.message));
  await q.goto(ORIGIN);await ready(q);await q.setInputFiles('#import-file',file);
  await q.waitForFunction(()=>/開きました/.test(document.getElementById('feedback').textContent),null,{timeout:300000});await ready(q);
  const f=await facts(q);await q.screenshot({path:`${dir}/import.png`});await c2.close();if(f.year!==before.year||f.headline!==before.headline)throw Error(`imported ${f.year} ${f.headline}, exported ${before.year} ${before.headline}`);},null);
 report.viewports[vp]={steps,errors,missing,saved,X,Y,exportBytes:file?(await readFile(file)).length:null};
 await context.close();}
await browser.close();await writeFile(`${OUT}/walkthrough.json`,JSON.stringify(report,null,1));
const bad=Object.entries(report.viewports).flatMap(([vp,r])=>[...r.steps.filter(s=>s.error).map(s=>`${vp} ${s.name}: ${s.error}`),...r.errors.map(e=>`${vp} error: ${e}`)]);
console.log(bad.length?bad.join('\n'):'walkthrough: no step failed, no page error');process.exit(0);
