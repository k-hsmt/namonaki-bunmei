// Issue #40 D5-2b-0 (docs/issue40-d5-design.md §30.3, §31): the fixed pixel regression reference of the v2 scenes.
//
// The worlds are those of reference C (tests/fixtures/issue40-d5-reference/C.json: the first tuning world of each biome),
// each advanced 3000 years 'automatic' in one go by the production entry. The page opens the world from its v11 file through
// the production reader (openWorldSaveText → restoreWorldSaveV11 → architectureProductionSession) and draws with the
// production drawing: the still frame (drawWorldSession, as the stopped/reduced-motion view, the "調べる" view and the
// comparison panes) and the moving view at fixed seconds (prepareSceneMotion with the world's painter → drawSceneMotion,
// as SceneMotionPlayer paints). The compared value is the SHA-256 of the canvas RGBA (getImageData of the 320×180 canvas),
// never of a PNG; the PNGs are only for viewing.
//
//  MODE=select : choose the scenes (the base rule below plus supplements found by a scan of the confirmed history); the merge
//                writes <OUT>/select/scenes.json. Nothing is drawn.
//  MODE=record : draw the selected scenes; the merge writes <OUT>/record/merged.json, which is copied by hand to
//                tests/fixtures/issue40-d5-2b-pixels.json. Run by hand only (never by tests or CI).
//  MODE=gallery: <OUT>/gallery.html from the reference and the PNGs of <OUT>/png (written by record, or check with PIXELS_PNG=1).
//  MODE=check  : draw the scenes listed in the committed reference and compare every frame hash; any difference fails and
//                names the scene, world, year, site and frame.
//
// Scenes. Base: for the world of index i (C order) and moment m (0 early, 1 formation, 2 long), year = [0,1000,2900][m] +
// 25·((i+m) mod 4), at the 3 sites (river-bank, hill-side, coast-inlet): 9 scenes per world, 63 in all. The offset puts each
// moment of a world in a different season phase (phase = floor(year/25) mod 4) and spreads the four phases over the set.
// Supplements (select only): for each property that no base scene shows, the earliest scene (C order, then year, then site)
// of a scan every 25 years (0..3000, 3 sites) that shows it. Nothing is written into any world.
//
// Every frame is drawn twice on fresh canvases from fresh observations and must give the same hash (within a run). The world
// is hashed (JSON of the restored world, which holds the state, RNG and history) before and after all drawing; they must
// be equal. Nothing in tests/fixtures/issue40-d5-reference is read for writing.
//
// Env: MODE=record|check, PIXELS_SHARD=i/n, PIXELS_MERGE=n, PIXELS_OUT (default artifacts/issue40-d5-2b-pixels),
// PIXELS_FIXTURE (check against another file), PIXELS_PNG=1 (write the PNGs in check mode too; record always writes them),
// PIXELS_PERTURB=<scene id>:<frame> (test of the check itself: one pixel of that frame is changed before hashing),
// CHROMIUM_PATH (browser executable). Exit 1 on any failure. The merge of a check (PIXELS_MERGE) also fails when the scene
// count or the environment (browser, Playwright, Node, platform) differs from the reference.
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {createCivilizationV2World,advanceCivilizationV2World,CIVILIZATION_RULE_V2_ID} from '../dist/story/civilization-rule-v2.js';
import {prepareWorldSaveV11} from '../dist/story/world-save-v11.js';

const MODE=process.env.MODE??'check',OUT=process.env.PIXELS_OUT??'artifacts/issue40-d5-2b-pixels';
if(!['select','record','check','gallery'].includes(MODE))throw Error('MODE must be select, record, check or gallery');
const FIXTURE=process.env.PIXELS_FIXTURE??'tests/fixtures/issue40-d5-2b-pixels.json';
const [shard,shards]=(process.env.PIXELS_SHARD??'0/1').split('/').map(Number),MERGE=process.env.PIXELS_MERGE?Number(process.env.PIXELS_MERGE):null;
const PERTURB=process.env.PIXELS_PERTURB??null,WRITE_PNG=MODE==='record'||process.env.PIXELS_PNG==='1';
const H=s=>createHash('sha256').update(s).digest('hex'),J=x=>JSON.stringify(x);
const commit=execSync('git rev-parse HEAD').toString().trim(),dirty=execSync('git status --porcelain -- src scripts package.json package-lock.json tsconfig.json').toString().trim()!=='';
const HORIZON=3000,BASE_YEARS=[0,1000,2900],SITES=['river-bank','hill-side','coast-inlet'],FRAMES=['still','motion0','motion2.5'],SCAN_STEP=25;
const PROPERTIES={
 houses:'住宅がある',civic:'公共建築がある（civic の建物）',publicSpace:'公共空地がある',bridge:'橋がある',field:'畑がある',
 canal:'稼働中の用水路がある',terrainWork:'地形の工事が効いている（hill-side）',damaged:'損傷した建物がある',ruined:'廃墟（ruined）がある',
 fauna:'動物がいる',snow:'雪がある（季節の位相3などの寒い時期）',noStructures:'建物の無い景観（自然だけ）'};
const ref=JSON.parse(await readFile('tests/fixtures/issue40-d5-reference/C.json','utf8'));
const cases=ref.conditions.cases.map((c,index)=>({...c,index}));
const require=createRequire(import.meta.url),playwrightVersion=require('playwright/package.json').version;
const conditions={reference:'issue40-d5-2b-pixels',rule:CIVILIZATION_RULE_V2_ID,worlds:'reference C cases (tests/fixtures/issue40-d5-reference/C.json)',cases:cases.map(({id,seed})=>({id,seed})),
 progression:`createCivilizationV2World(seed) then advanceCivilizationV2World(world, ${HORIZON}, 'automatic') in one go (choices taken by the people, as in reference C c1)`,
 opening:'v11 file (prepareWorldSaveV11) opened in the page by openWorldSaveText → restoreWorldSaveV11 → architectureProductionSession',
 baseScenes:'year = [0,1000,2900][m] + 25·((i+m) mod 4) for world index i and moment m, at sites 0..2',supplements:`earliest scan scene (every ${SCAN_STEP} years, sites 0..2) showing a property no base scene shows`,
 frames:{still:'drawWorldSession(canvas, session, year, site) (stopped, reduced motion, 調べる, comparison panes)','motion0':'drawSceneMotion(canvas, prepareSceneMotion(observation, worldStructurePainter(session)), 0)','motion2.5':'same at 2.5 seconds'},
 season:'the season phase of the observed year (floor(year/25) mod 4); no season transition (the player blends only while running)',
 canvas:'320×180 canvas, its own pixels (no CSS scaling, no device scale: getImageData of the canvas)',hash:'sha256 hex of getImageData(0,0,320,180).data (RGBA bytes, row-major)',
 properties:PROPERTIES};

if(MODE==='gallery')await gallery();else if(MERGE!==null)await merge();else await run();

async function run(){
 const mine=cases.filter(c=>c.index%shards===shard);
 const fixture=MODE==='check'?JSON.parse(await readFile(FIXTURE,'utf8')):MODE==='record'?JSON.parse(await readFile(`${OUT}/select/scenes.json`,'utf8')):null;
 const port=5340+shard,server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 const rows=[],started=Date.now();let failures=0;
 try{
  for(const c of mine){
   const t0=Date.now();let w=await createCivilizationV2World(c.seed);w=await advanceCivilizationV2World(w,HORIZON,'automatic');const tWorld=Date.now();
   const text=J(await prepareWorldSaveV11(w)),nodeWorld=H(J(w));
   const base=SITES.flatMap((_,site)=>BASE_YEARS.map((b,m)=>({id:`${c.id}-y${b+25*((c.index+m)%4)}-s${site}`,year:b+25*((c.index+m)%4),site,moment:['early','formation','long'][m]})));
   const listed=fixture?fixture.scenes.filter(s=>s.case===c.id).map(({id,year,site,moment})=>({id,year,site,moment})):null;
   if(fixture&&!listed.length)throw Error('No scenes of '+c.id+' in the scene list');
   if(PERTURB&&!(listed??base).some(s=>PERTURB===s.id+':still'||PERTURB===s.id+':motion0'||PERTURB===s.id+':motion2.5')&&PERTURB.startsWith(c.id+'-'))throw Error('PIXELS_PERTURB names no scene and frame of this shard: '+PERTURB);
   const page=await browser.newPage({deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/pixels',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><canvas id="scene" width="320" height="180"></canvas>'}));
   await page.goto(`http://127.0.0.1:${port}/pixels`);
   const result=await page.evaluate(drawInPage,{text,scenes:listed??base,scan:MODE==='select',draw:MODE!=='select',step:SCAN_STEP,horizon:HORIZON,perturb:PERTURB,png:WRITE_PNG});
   await page.close();
   if(errors.length)throw Error('page errors: '+errors.join('; '));
   const row={id:c.id,seed:c.seed,nodeWorld,pageWorld:result.before,unchanged:result.before===result.after,rng:result.rng,ms:{world:tWorld-t0,page:result.ms,total:Date.now()-t0},scenes:result.scenes,scan:result.scan,ua:result.ua};
   if(!row.unchanged){failures++;console.error('FAIL',c.id,'world changed by drawing');}
   for(const s of result.scenes){if(!s.stable){failures++;console.error('FAIL',s.id,'two draws differ',J(s.unstable));}}
   if(MODE==='check'){for(const s of result.scenes){const f=fixture.scenes.find(x=>x.id===s.id);for(const k of FRAMES)if(f.frames[k]!==s.frames[k]){failures++;console.error('FAIL',`${s.id} (${c.id}, seed ${c.seed}, year ${s.year}, site ${s.site} ${SITES[s.site]}) frame ${k}: expected ${f.frames[k].slice(0,16)}… got ${s.frames[k].slice(0,16)}…`);}}
    const fw=fixture.worlds.find(x=>x.id===c.id);if(fw.pageWorld!==row.pageWorld){failures++;console.error('FAIL',c.id,'world hash differs from the reference');}}
   if(WRITE_PNG){await mkdir(`${OUT}/png`,{recursive:true});for(const s of result.scenes)for(const [k,url] of Object.entries(s.png??{}))await writeFile(`${OUT}/png/${s.id}-${k}.png`,Buffer.from(url.split(',')[1],'base64'));}
   for(const s of row.scenes)delete s.png;
   rows.push(row);console.log(c.id,'scenes',result.scenes.length,'ms',J(row.ms),row.unchanged?'unchanged':'CHANGED');
  }
 }finally{await browser.close();server.kill();}
 await mkdir(`${OUT}/${MODE}`,{recursive:true});
 const shardOut={mode:MODE,commit,dirty,shard,shards,node:process.version,playwright:playwrightVersion,browser:browser.version(),failures,ms:Date.now()-started,rows};
 await writeFile(`${OUT}/${MODE}/shard-${shard}-of-${shards}.json`,J(shardOut));
 console.log(`shard ${shard} failures ${failures} ms ${shardOut.ms}`);if(failures)process.exitCode=1;
}

/** Evaluated in the page. */
async function drawInPage({text,scenes,scan,draw,step,horizon,perturb,png}){
 const t0=performance.now();
 const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js');
 const {architectureProductionSession,observeGeneratedWorldSession,worldStructurePainter,drawWorldSession}=await import('/story/world-view.js');
 const {prepareSceneMotion,drawSceneMotion}=await import('/scene/motion-frame.js');
 const world=restoreWorldSaveV11(await openWorldSaveText(text)),session=architectureProductionSession(world),painter=worldStructurePainter(session);
 const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
 const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const before=await sha(JSON.stringify(world)),tOpen=performance.now();
 const sites=['river-bank','hill-side','coast-inlet'],events=world.terrain.terrainHistory?.events??[];
 const props=(o,year)=>{const objs=o.snapshot.objects,season=painter.flora(o).season;return {
  houses:objs.some(b=>b.kind==='house'),civic:objs.some(b=>b.civic),publicSpace:(o.snapshot.publicSpaces?.length??0)>0,bridge:objs.some(b=>b.kind==='bridge'),field:objs.some(b=>b.kind==='field'),
  canal:Boolean(o.ground.channelView?.introduced&&o.ground.channelView.channel),terrainWork:events.some(e=>e.site===o.ground.site&&e.effectiveYear<=year),
  damaged:objs.some(b=>b.condition==='damaged'),ruined:objs.some(b=>b.condition==='ruined'||b.kind==='ruin'),fauna:painter.faunaKey(o)!=='none',snow:(season?.snow??0)>0,noStructures:objs.length===0,
  phase:season?.phase??null,objects:objs.length};};
 let scanned=null;
 if(scan){const found={};let n=0;const ts=performance.now();
  for(let year=0;year<=horizon;year+=step)for(let site=0;site<3;site++){const p=props(observeGeneratedWorldSession(session,year,site),year);n++;for(const [k,v] of Object.entries(p))if(v===true&&!found[k])found[k]={year,site};}
  scanned={observations:n,ms:Math.round(performance.now()-ts),first:found};}
 const canvas=()=>{const c=document.createElement('canvas');c.width=320;c.height=180;return c;};
 const frameOf=async(kind,year,site,id)=>{const c=canvas();
  if(kind==='still')drawWorldSession(c,session,year,site);
  else drawSceneMotion(c,prepareSceneMotion(observeGeneratedWorldSession(session,year,site),painter),kind==='motion0'?0:2.5);
  if(c.width!==320||c.height!==180)throw Error('canvas size changed');
  const ctx=c.getContext('2d');if(perturb===id+':'+kind){const d=ctx.getImageData(0,0,1,1);d.data[0]^=1;ctx.putImageData(d,0,0);}
  return {hash:hex(await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,320,180).data)),url:png?c.toDataURL('image/png'):null};};
 const out=[];const tDraw=performance.now();
 for(const s of scenes){const p=props(observeGeneratedWorldSession(session,s.year,s.site),s.year),frames={},again={},urls={};
  if(!draw){out.push({...s,properties:p,stable:true,unstable:[]});continue;}
  for(const k of ['still','motion0','motion2.5']){const a=await frameOf(k,s.year,s.site,s.id),b=await frameOf(k,s.year,s.site,s.id);frames[k]=a.hash;again[k]=b.hash;if(a.url&&k!=='motion2.5')urls[k]=a.url;}
  const unstable=Object.keys(frames).filter(k=>frames[k]!==again[k]);
  out.push({...s,properties:p,frames,stable:unstable.length===0,unstable,png:png?urls:undefined});}
 const ms={open:Math.round(tOpen-t0),draw:Math.round(performance.now()-tDraw)};
 const after=await sha(JSON.stringify(world));
 return {before,after,rng:String(world.terrain.review.state.rngState),scenes:out,scan:scanned,ms,ua:navigator.userAgent};
}

async function merge(){
 const shardsOut=[];for(let i=0;i<MERGE;i++){const f=`${OUT}/${MODE}/shard-${i}-of-${MERGE}.json`;if(!existsSync(f))throw Error('missing '+f);shardsOut.push(JSON.parse(await readFile(f,'utf8')));}
 const meta=new Set(shardsOut.map(s=>J([s.commit,s.dirty,s.mode,s.browser,s.playwright,s.node])));if(meta.size!==1)throw Error('shards of different runs: '+[...meta].join(' | '));
 const rows=shardsOut.flatMap(s=>s.rows).sort((a,b)=>cases.findIndex(c=>c.id===a.id)-cases.findIndex(c=>c.id===b.id));
 if(rows.length!==cases.length||new Set(rows.map(r=>r.id)).size!==cases.length)throw Error('missing or duplicated worlds');
 const failures=shardsOut.reduce((n,s)=>n+s.failures,0),s0=shardsOut[0];
 const environment={browser:'chromium '+s0.browser,userAgent:rows[0].ua,playwright:s0.playwright,node:s0.node,platform:process.platform+' '+process.arch,deviceScaleFactor:1};
 if(MODE==='check'){
  const fixture=JSON.parse(await readFile(FIXTURE,'utf8'));
  const n=rows.reduce((k,r)=>k+r.scenes.length,0);if(n!==fixture.scenes.length){console.error('FAIL scene count',n,'vs',fixture.scenes.length);process.exitCode=1;}
  // D5-2b-2 (§33 Q7): the reference holds only in its recorded environment; a different browser, Playwright, Node or
  // platform fails (to be investigated, never answered by recording again).
  const envDiff=['browser','playwright','node','platform'].filter(k=>fixture.environment[k]!==environment[k]);
  for(const k of envDiff){console.error('FAIL environment',k,'is',environment[k],'; the reference was recorded with',fixture.environment[k]);process.exitCode=1;}
  console.log(J({type:'issue40-d5-2b-pixels',mode:'check',status:failures||process.exitCode?'FAILED':'PASSED',failures,scenes:n,frames:n*FRAMES.length,reference:fixture.sha256,environmentDiffers:envDiff,ms:Math.max(...shardsOut.map(s=>s.ms))}));
  if(failures)process.exitCode=1;return;
 }
 if(failures)throw Error(MODE+' run has failures; nothing written');
 if(MODE==='select'){
  // Supplements: properties that no base scene shows, from the scans (C order, earliest year, then site).
  const base=rows.flatMap(r=>r.scenes.map(s=>({case:r.id,seed:r.seed,id:s.id,year:s.year,site:s.site,moment:s.moment,reason:`基本の場面（${s.moment}、季節の位相 ${s.properties.phase}）`,properties:s.properties})));
  const supplements=[];
  for(const k of Object.keys(PROPERTIES).filter(k=>!base.some(s=>s.properties[k]))){
   const r=rows.find(r=>r.scan.first[k]);if(!r){supplements.push({property:k,found:false});continue;}
   const {year,site}=r.scan.first[k],id=`${r.id}-y${year}-s${site}`;const same=supplements.find(x=>x.id===id);
   if(same){same.reason+=`・${PROPERTIES[k]}`;same.properties.push(k);continue;}
   supplements.push({property:k,found:true,case:r.id,seed:r.seed,id,year,site,moment:'supplement',reason:`補い：基本の場面に無い性質（${PROPERTIES[k]}）`,properties:[k]});}
  const scenes=[...base.map(({properties:_,...s})=>s),...supplements.filter(s=>s.found).map(({property:_p,found:_f,properties:_q,...s})=>s)];
  await mkdir(`${OUT}/select`,{recursive:true});
  await writeFile(`${OUT}/select/scenes.json`,J({commit,dirty,scenes,supplements,scans:rows.map(r=>({id:r.id,scan:r.scan}))},null,1));
  console.log(J({type:'issue40-d5-2b-pixels',mode:'select',base:base.length,supplements,written:`${OUT}/select/scenes.json`}));return;
 }
 const selected=JSON.parse(await readFile(`${OUT}/select/scenes.json`,'utf8'));
 const scenes=rows.flatMap(r=>r.scenes.map(s=>({case:r.id,seed:r.seed,...s,reason:selected.scenes.find(x=>x.id===s.id).reason})));
 const record={reference:'issue40-d5-2b-pixels',recordedAt:{commit,dirty},environment,conditions,
  worlds:rows.map(r=>({id:r.id,seed:r.seed,pageWorld:r.pageWorld,nodeWorld:r.nodeWorld,rng:r.rng,unchanged:r.unchanged,ms:r.ms})),
  supplements:selected.supplements.map(({properties:_,...s})=>s),
  scenes:scenes.map(({id,case:c,seed,year,site,moment,reason,properties,frames})=>({id,case:c,seed,year,site,siteName:SITES[site],moment,reason,properties,frames}))};
 record.sha256=H(J({conditions:record.conditions,scenes:record.scenes.map(s=>[s.id,s.frames])}));
 await mkdir(`${OUT}/record`,{recursive:true});await writeFile(`${OUT}/record/merged.json`,J(record,null,1));
 console.log(J({type:'issue40-d5-2b-pixels',mode:'record',scenes:record.scenes.length,frames:record.scenes.length*FRAMES.length,sha256:record.sha256,written:`${OUT}/record/merged.json`}));
}

/** A page for looking at the reference: every scene's still and moving (0 s) frames, with its conditions and properties. */
async function gallery(){
 const ref=JSON.parse(await readFile(FIXTURE,'utf8')),esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const img=async(id,k)=>{const f=`${OUT}/png/${id}-${k}.png`;return existsSync(f)?`<img alt="${esc(id+' '+k)}" src="data:image/png;base64,${(await readFile(f)).toString('base64')}">`:'<span class="missing">PNG なし</span>';};
 const label={houses:'住宅',civic:'公共建築',publicSpace:'公共空地',bridge:'橋',field:'畑',canal:'用水路',terrainWork:'地形の工事',damaged:'損傷',ruined:'廃墟',fauna:'動物',snow:'雪',noStructures:'建物なし'};
 let body='';
 for(const c of ref.conditions.cases){body+=`<h2>${esc(c.id)}（seed ${c.seed}）</h2><div class="grid">`;
  for(const s of ref.scenes.filter(s=>s.case===c.id)){const tags=Object.keys(label).filter(k=>s.properties[k]).map(k=>label[k]).join('・');
   body+=`<figure><div class="pair">${await img(s.id,'still')}${await img(s.id,'motion0')}</div><figcaption><b>${s.year}年・${esc(s.siteName)}</b>（${esc(s.moment)}・季節 ${s.properties.phase}・建物 ${s.properties.objects}）<br>${esc(tags)}<br><code>${s.frames.still.slice(0,12)}</code></figcaption></figure>`;}
  body+='</div>';}
 const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>固定の画素の基準</title><style>
:root{--bg:#f6f4ef;--fg:#222;--muted:#666;--card:#fff}@media (prefers-color-scheme:dark){:root{--bg:#1c1c1c;--fg:#eee;--muted:#aaa;--card:#2a2a2a}}
body{background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,sans-serif;margin:0;padding:16px}h1{font-size:20px}h2{font-size:16px;margin-top:28px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:12px}figure{margin:0;background:var(--card);padding:8px;border-radius:6px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:4px}img{width:100%;image-rendering:pixelated;display:block}figcaption{font-size:12px;color:var(--muted);margin-top:4px}code{font-size:11px}</style>
<h1>v2 の景観の固定の画素の基準（D5-2b-0）</h1><p>各場面：左＝静止画（drawWorldSession）、右＝動く表示の 0 秒（drawSceneMotion）。比較はキャンバスの RGBA の SHA-256（下の値は静止画の先頭12桁）。基準 ${esc(ref.sha256.slice(0,16))}…、記録したコミット ${esc(ref.recordedAt.commit.slice(0,10))}、${esc(ref.environment.browser)}、Playwright ${esc(ref.environment.playwright)}。</p>${body}</html>`;
 await writeFile(`${OUT}/gallery.html`,html);console.log(`${OUT}/gallery.html`,html.length,'bytes');
}
