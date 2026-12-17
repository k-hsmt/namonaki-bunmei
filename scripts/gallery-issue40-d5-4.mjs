// Issue #40 D5-4b (docs/issue40-d5-design.md §48): can a person read the traces of a civilization that lived 10000
// years? A gallery of long worlds of the D5-4a audit (set L), chosen by fixed rules from its measures (not by looking at
// images), including monotonous and odd worlds. The landscapes are the production page (Chromium, the saved world opened
// from the browser slot, the year set with the page's own year slider) at a few years of each world, with the record of
// that year and the civilization's records around it.
// PHASE=worlds : choose (rules below), re-run each chosen world to 10000 on the production path, check it equals the audit
//                (state hash), save it (prepareCheckedWorldSave) → artifacts/issue40-d5-4/gallery/worlds.json, saves/<id>.txt
// PHASE=render : the page at each chosen year and district → png/<id>-<year>-<site>.png, shots.json
// PHASE=html   : gallery.html (WebP, prototypes/d5-2c/to-webp.py)
// PHASE=files  : 10,000-year save files (the form 「記録ファイルを開く」 reads) for the device check; YEARS=9000 for one that can still advance
//                (docs/issue40-d5-4-device-check.md §2) → artifacts/issue40-d5-4/device-files/; SEEDS=s,s,... (default 473,736,144)
import {mkdir,writeFile,readFile} from 'node:fs/promises';import {existsSync} from 'node:fs';import {spawn,execSync,execFileSync} from 'node:child_process';import {once} from 'node:events';
import {createHash} from 'node:crypto';
const PHASE=process.env.PHASE??'worlds',SET=process.env.SET??'L',OUT='artifacts/issue40-d5-4/gallery',HORIZON=10000;
await mkdir(`${OUT}/saves`,{recursive:true});await mkdir(`${OUT}/png`,{recursive:true});
const SITES=['川辺','丘陵','入り江'];
const J=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
const H=s=>createHash('sha256').update(s).digest('hex');
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor((b.length-1)/2)];};

/** The rules (decided before any image is made). Each world once; a rule whose world is taken takes its next one. */
const notOccurred=[];
function choose(rows){const ok=rows.filter(r=>r.status==='ok'&&r.d4d),picked=[],taken=new Set();
 const add=(rule,list,why)=>{const r=list.find(x=>!taken.has(x.id));if(!r)return;taken.add(r.id);picked.push({id:r.id,seed:r.seed,biome:r.biome,rule,why:why(r)});};
 const BIOMES=[...new Set(ok.map(r=>r.biome))];
 // 1. one ordinary world per biome: popLate closest to the biome's median
 for(const b of BIOMES){const xs=ok.filter(r=>r.biome===b),m=median(xs.map(r=>r.d4d.popLate));add('典型（生物群系ごとに後期人口が中央値に最も近い世界）',[...xs].sort((a,c)=>Math.abs(a.d4d.popLate-m)-Math.abs(c.d4d.popLate-m)),r=>`後期人口 ${r.d4d.popLate}（${b}の中央値 ${m}）`);}
 const by=(f,dir=-1)=>[...ok].sort((a,c)=>dir*(f(a)-f(c)));
 add('最大の衰退（100年以内の人口の落ち込みが最大）',by(r=>r.d4d.maxFall100),r=>`100年で ${Math.round(r.d4d.maxFall100*100)}% 減（${r.d4d.maxFallAt}年）、回復 ${r.d4d.recoverIn===null?'なし':r.d4d.recoverIn+'年'}`);
 add('回復しない衰退（落ち込みの後、元の95%に戻らない世界のうち落ち込みが最大）',by(r=>r.d4d.recoverIn===null?r.d4d.maxFall100:-1),r=>`100年で ${Math.round(r.d4d.maxFall100*100)}% 減（${r.d4d.maxFallAt}年）、回復なし`);
 const resettled=r=>(r.d1?.sites??[]).reduce((a,s)=>a+(s.resettled??0),0);
 // a rule with nothing to show takes no world (it is reported as not occurring), never an arbitrary one
 const abandoned=r=>(r.d1?.sites??[]).reduce((a,s)=>a+(s.abandoned??0),0);
 if(ok.some(r=>resettled(r)+abandoned(r)>0))add('廃墟と再定住（地区が無人になり、再び住まわれた回数が最多）',by(r=>resettled(r)*1000+abandoned(r)),r=>`再定住 ${resettled(r)} 回、無人化 ${abandoned(r)} 回`);
 else notOccurred.push('廃墟と再定住：どの世界・地区でも無人化と再定住が起きていない');
 const downs=r=>(r.d1?.sites??[]).reduce((a,s)=>a+(s.scaleDowns??0),0);
 add('地区の縮小（集落の規模が下がった回数が最多）',by(downs),r=>`規模の低下 ${downs(r)} 回`);
 add('単調（1001年以降の文明の記録が最も少ない）',by(r=>r.d4d.density,1),r=>`100年あたり ${r.d4d.density} 件`);
 add('長い空白（文明の記録のない期間が最長）',by(r=>r.d4d.civGap),r=>`${r.d4d.civGap}年（${r.d4d.civGapEnd-r.d4d.civGap+1}〜${r.d4d.civGapEnd}年）`);
 add('最も栄えた（後期人口が最大）',by(r=>r.d4d.popLate),r=>`後期人口 ${r.d4d.popLate}`);
 add('制度の入れ替わりが最多',by(r=>r.d4d.livesAll),r=>`制度の生涯 ${r.d4d.livesAll}`);
 return picked;}

const FIXED=[30,300,1000,3000,6000,10000];
const years=(r)=>{const ys=new Set(FIXED);if(r.d4d.maxFallAt){ys.add(Math.max(0,r.d4d.maxFallAt-100));ys.add(Math.min(HORIZON,r.d4d.maxFallAt+30));}return [...ys].sort((a,b)=>a-b);};

if(PHASE==='worlds'){
 const {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World}=await import('../dist/story/civilization-rule-v2.js');
 const {prepareCheckedWorldSave}=await import('../dist/story/production-storage.js');
 const {observationAt}=await import('../dist/story/observations.js');
 const report=JSON.parse(await readFile(`artifacts/issue40-d5-4/${SET}/report.json`,'utf8'));
 const picked=choose(report.rows),out=[];
 for(const p of picked){const r=report.rows.find(x=>x.id===p.id);let w=await createCivilizationV2World(p.seed);
  while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseCivilizationV2World(w,'random'):await advanceCivilizationV2World(w,HORIZON-s.year,'automatic');}
  const s=w.terrain.review.state,same=H(J(s))===r.final.state;if(!same)throw Error(`${p.id}: the re-run differs from the audit`);
  const saved=await prepareCheckedWorldSave(w);if(!saved.stored)throw Error(`${p.id}: too large for the browser slot`);
  await writeFile(`${OUT}/saves/${p.id.replace(':','_')}.txt`,saved.stored);
  const shots=years(r).map(y=>{const o=observationAt(s.observation,y),res=o.residents.slice(0,3).map(x=>x.population);const site=res.indexOf(Math.max(...res));
   const civ=s.history.filter(x=>x.tag!=='地域'&&x.year<=y).slice(-3).map(x=>({year:x.year,title:x.title}));
   return {year:y,site,population:o.population,residents:res,recent:civ};});
  out.push({...p,state:r.final.state,popAt:r.d4d.popAt,shots});console.error(p.id,p.rule,shots.length);}
 await writeFile(`${OUT}/worlds.json`,JSON.stringify({set:SET,commit:execSync('git rev-parse --short HEAD').toString().trim(),notOccurred,worlds:out},null,1));console.log(out.length,'worlds');}

if(PHASE==='render'){
 const {chromium}=await import('playwright');const PORT=process.env.PORT??'5396';
 const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
 const {worlds,commit}=JSON.parse(await readFile(`${OUT}/worlds.json`,'utf8')),shots=[];
 for(const w of worlds){const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce',deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(t=>{if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('namonaki-story-v11',t);}},await readFile(`${OUT}/saves/${w.id.replace(':','_')}.txt`,'utf8'));
  await page.goto(`http://127.0.0.1:${PORT}/`);await page.waitForFunction(()=>!document.getElementById('save').disabled,null,{timeout:300000});
  for(const s of w.shots){
   await page.evaluate(({y,site})=>{const sel=document.getElementById('site-select');sel.value=String(site);sel.dispatchEvent(new Event('change'));
    const r=document.getElementById('rewind-year');r.value=String(y);r.dispatchEvent(new Event('input'));},{y:s.year,site:s.site});
   await page.waitForFunction(y=>document.getElementById('scene-year').textContent.replace(/\D/g,'')===String(y),s.year,{timeout:60000}).catch(()=>{});
   await page.waitForTimeout(500);
   const file=`${w.id.replace(':','_')}-${s.year}-${s.site}.png`;await page.locator('.scene-frame').screenshot({path:`${OUT}/png/${file}`});
   const text=await page.evaluate(()=>({sceneYear:document.getElementById('scene-year').textContent,phase:document.getElementById('scene-phase').textContent,atmosphere:document.getElementById('scene-atmosphere').textContent,
    residents:document.getElementById('site-residents').textContent,streetscape:document.getElementById('site-streetscape').textContent,environment:document.getElementById('site-environment').textContent,headline:document.getElementById('headline').textContent,kind:document.getElementById('kind').textContent}));
   shots.push({id:w.id,year:s.year,site:s.site,file,...text});}
  if(errors.length)console.error(w.id,'page errors',errors);shots.push(...errors.map(e=>({id:w.id,error:e})));await page.close();console.error(w.id,'rendered');}
 await browser.close();await writeFile(`${OUT}/shots.json`,JSON.stringify({commit,shots},null,1));}

if(PHASE==='html'){
 const {worlds,commit,set,notOccurred=[]}=JSON.parse(await readFile(`${OUT}/worlds.json`,'utf8')),{shots}=JSON.parse(await readFile(`${OUT}/shots.json`,'utf8'));
 const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const img=f=>existsSync(f)?`<img loading="lazy" alt="" src="data:image/webp;base64,${execFileSync('python3',['-I','prototypes/d5-2c/to-webp.py',f,'1'],{maxBuffer:1<<28}).toString('base64')}">`:'<p>（画像なし）</p>';
 let body=notOccurred.length?`<p class="rule">起きていない場面（規則に当てはまる世界がなく、画像はない）：${notOccurred.map(esc).join('／')}</p>`:'';
 for(const w of worlds){body+=`<section><h2>${esc(w.id)} · seed ${w.seed} · ${esc(w.biome)}</h2><p class="rule">${esc(w.rule)}：${esc(w.why)}</p><p class="meta">人口（1000年ごと）：${Object.entries(w.popAt).map(([y,v])=>`${y}年 ${v}`).join(' / ')}</p><div class="row">`;
  // labels for comparing (the years are years() above: fixed 30…10000, and the two around the largest fall)
  const fall=w.shots.map(s=>s.year).filter(y=>!FIXED.includes(y)),label=y=>y===fall[0]&&fall.length===2?'衰退前':y===fall[1]?'衰退後':y<=300?'初期':'長期経過';
  for(const s of w.shots){const t=shots.find(x=>x.id===w.id&&x.year===s.year&&x.site===s.site)??{},l=label(s.year);
   body+=`<figure>${img(`${OUT}/png/${t.file}`)}<figcaption><span class="tag t-${l}">${l}</span> <b>${s.year}年 · ${SITES[s.site]}</b>（文明全体 ${s.population}人、地区 ${s.residents.join('/')}）<br>${esc(t.phase)} · ${esc(t.atmosphere)}<br><span class="rec">この年の記録：${esc(t.headline)}</span><br><span class="rec">直前の文明の記録：${s.recent.map(r=>`${r.year}年 ${esc(r.title)}`).join(' / ')||'なし'}</span></figcaption></figure>`;}
  body+='</div></section>';}
 const html=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>D5-4 長期世界</title>
<style>:root{font-family:system-ui,sans-serif;background:#f6f4ed;color:#2e332f}body{margin:0 auto;max-width:1500px;padding:16px}h2{font-size:16px;margin:28px 0 2px}.rule{margin:0;font-size:13px}.meta{font-size:12px;color:#6f7369;margin:2px 0 8px}
.row{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}figure{margin:0;background:#fff;border:1px solid #e1dfd5;padding:6px;min-width:0}img{width:100%;height:auto;display:block}figcaption{font-size:12px;line-height:1.5;margin-top:4px}.rec{color:#52695d}.tag{display:inline-block;padding:0 6px;border-radius:3px;color:#fff;font-size:11px}.t-初期{background:#5b7f9a}.t-長期経過{background:#6b6b5b}.t-衰退前{background:#4f8a5b}.t-衰退後{background:#a8553f}</style></head>
<body><h1>Issue #40 D5-4b — 1万年の世界の風景と記録</h1><p class="meta">D5-4a 監査（集合 ${esc(set)}）の世界から、指標に基づく固定の規則で選んだ世界（画像を見て選んでいない）。commit ${esc(commit)} の本番ビルドの画面（Chromium、PC 幅）。保存した 10,000年の世界をブラウザの保存枠から開き、画面の年のスライダーで年を合わせ、その年に最も人の多い地区を表示。全て実例（合成の場面なし）。画像は WebP。</p><p class="meta">見比べ方：各世界の画像は年の順。<b>初期</b>（30・300年）と<b>長期経過</b>（1000・3000・6000・10000年）を比べると、1000年以降の風景の変化の程度が分かる。<b>衰退前</b>（最大の落ち込みの100年前）と<b>衰退後</b>（その30年後）は隣り合って並ぶ（落ち込みの年が固定の年と重なる世界は、その分の画像がない）。</p>${body}</body></html>`;
 await writeFile(`${OUT}/gallery.html`,html);console.log(`${OUT}/gallery.html`,Math.round(html.length/1024),'KB');}

if(PHASE==='files'){
 const {createCivilizationV2World,advanceCivilizationV2World}=await import('../dist/story/civilization-rule-v2.js');
 const {prepareCheckedWorldSave,openWorldSaveText}=await import('../dist/story/production-storage.js');
 // the seeds alone make the files (no audit report needed); where this gallery's worlds.json exists, each re-run is checked against the audit
 const worlds=existsSync(`${OUT}/worlds.json`)?JSON.parse(await readFile(`${OUT}/worlds.json`,'utf8')).worlds:[],dir='artifacts/issue40-d5-4/device-files';await mkdir(dir,{recursive:true});
 const YEARS=Number(process.env.YEARS??HORIZON);if(!Number.isSafeInteger(YEARS)||YEARS<1||YEARS>HORIZON)throw Error('YEARS: 1..10000');
 for(const seed of (process.env.SEEDS??'473,736,144').split(',').map(Number)){
  // YEARS below 10000 makes a world that can still advance (the device check's long observation); only 10000 is compared with the audit
  const w=await advanceCivilizationV2World(await createCivilizationV2World(seed),YEARS,'automatic'),known=YEARS===HORIZON?worlds.find(x=>x.seed===seed):undefined;
  if(known&&H(J(w.terrain.review.state))!==known.state)throw Error(`${known.id}: the re-run differs from the audit`);
  const saved=await prepareCheckedWorldSave(w);await openWorldSaveText(saved.file);
  const f=`${dir}/namonaki-${seed}-${YEARS}.json`;await writeFile(f,saved.file);console.log(known?.id??'(not in the gallery)',f,saved.file.length,known?'same as the audit':'');}}
