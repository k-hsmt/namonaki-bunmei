// Issue #40 D5-3c-0 (docs/issue40-d5-3c-performance-inventory.md), area R: what the scene player rebuilds from year to year,
// and what each part of a redraw costs, on a v11 slot string. A harness page (as tests/browser/season-transition.test.mjs
// does) imports this checkout's dist/ modules; nothing in the page or the world is changed.
// For consecutive confirmed years of one site (the latest LAST years) and for site changes, each step records
//   observe   — observeGeneratedWorldSession (the observation of that year and site),
//   key       — sceneMotionVisualKey + the flora/fauna parts that SceneMotionPlayer.show adds (the same expression),
//   terrainSame / keySame — whether the player would keep its prepared layers (terrain identity and visual key unchanged),
//   prepare   — prepareSceneMotion (backdrop + structures + flora layers), drawn only when the player would rebuild,
//   frame     — one drawSceneMotion (a moving-view frame),
//   still     — drawWorldSession (the still drawing that verifyWorldCandidate does three times per step in main.ts),
//   show      — SceneMotionPlayer.show on a fresh player as the page does it (includes its prepare when it rebuilds).
//   node scripts/perf-issue40-d5-3c-render.mjs NAME=FILE [LAST=12] [REPS=5]
// Output: artifacts/issue40-d5-3c/render-<NAME>.json
import {spawn,execSync} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const PORT=process.env.PORT??'5462',LAST=Number(process.env.LAST??12),REPS=Number(process.env.REPS??5);
const OUT='artifacts/issue40-d5-3c';await mkdir(OUT,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
for(const arg of process.argv.slice(2)){
 const [name,file]=arg.split('=');const json=await readFile(file,'utf8');
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/render-harness',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>render</title><canvas id="scene" width="320" height="180"></canvas><input id="motion" type="checkbox" checked>'}));
 await page.goto(`http://127.0.0.1:${PORT}/render-harness`);
 const result=await page.evaluate(async([json,LAST,REPS])=>{
  const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js');
  const V=await import('/story/world-view.js'),M=await import('/scene/motion-frame.js'),{SceneMotionPlayer}=await import('/scene/motion-player.js');
  const session=V.architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(json)));
  const latest=session.state.year,sites=session.state.sites?.length??3;
  const med=a=>{const s=[...a].sort((x,y)=>x-y);return +s[Math.floor(s.length/2)].toFixed(2);};
  const time=(f,reps=REPS)=>{const t=[];let v;for(let i=0;i<reps;i++){const t0=performance.now();v=f();t.push(performance.now()-t0);}return {ms:med(t),min:+Math.min(...t).toFixed(2),max:+Math.max(...t).toFixed(2),v};};
  const keyOf=o=>{const painter=V.worldStructurePainter(session);return M.sceneMotionVisualKey(o)+(painter?.flora?(f=>JSON.stringify([f.views.map(v=>v?.stage??-1),f.season??null]))(painter.flora(o)):'')+(painter?.faunaKey?.(o)??'');};
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
  const step=(prev,year,site)=>{
   const obs=time(()=>V.observeGeneratedWorldSession(session,year,site)),o=obs.v,k=time(()=>keyOf(o)),painter=V.worldStructurePainter(session);
   const terrainSame=prev?prev.o.ground.terrain===o.ground.terrain:null,keySame=prev?prev.k===k.v:null;
   const prep=time(()=>M.prepareSceneMotion(o,painter),Math.max(2,Math.ceil(REPS/2)));
   const frame=time(()=>M.drawSceneMotion(canvas,prep.v,1.25),REPS);
   const still=time(()=>V.drawWorldSession(canvas,session,year,site),Math.max(2,Math.ceil(REPS/2)));
   // why the key changed: which top-level parts of sceneMotionVisualKey differ
   let keyParts=null;if(prev&&!keySame){try{const a=JSON.parse(M.sceneMotionVisualKey(prev.o)),b=JSON.parse(M.sceneMotionVisualKey(o));keyParts=a.map((x,i)=>JSON.stringify(x)!==JSON.stringify(b[i])?i:-1).filter(i=>i>=0);
    if(M.sceneMotionVisualKey(prev.o)===M.sceneMotionVisualKey(o))keyParts='flora-or-fauna';}catch{keyParts='unparsed';}}
   return {row:{year,site,observeMs:obs.ms,keyMs:k.ms,keyLength:k.v.length,terrainSame,keySame,rebuild:prev?!(terrainSame&&keySame):true,keyParts,
    terrainFormat:o.ground.terrain.format,terrainRevision:o.ground.terrain.revisionId??null,prepareMs:prep.ms,prepareMax:prep.max,frameMs:frame.ms,stillMs:still.ms,stillMax:still.max},o,k:k.v};};
  const years=[];let prev=null;
  for(let y=Math.max(0,latest-LAST+1);y<=latest;y++){const s=step(prev,y,0);years.push(s.row);prev=s;}
  // a past year (half way) and back: the player's prepared layers are replaced both ways
  const past=Math.floor(latest/2),siteRows=[];prev=null;
  for(const [y,site] of [[latest,0],[latest,1],[latest,2],[latest,0],[past,0],[latest,0]]){const s=step(prev,y,site);siteRows.push(s.row);prev=s;}
  // the player as the page uses it: show() on a fresh player, consecutive years then site changes; its counters
  const player=new SceneMotionPlayer(document.getElementById('scene'),document.getElementById('motion'));const shows=[];
  for(const [y,site] of [...Array.from({length:Math.min(LAST,latest+1)},(_,i)=>[latest-Math.min(LAST,latest+1)+1+i,0]),[latest,1],[latest,0],[past,0],[latest,0]]){
   const b=player.preparations,t0=performance.now();player.show(session,y,site,0);const ms=performance.now()-t0;shows.push({year:y,site,showMs:+ms.toFixed(1),prepared:player.preparations-b});}
  player.dispose();
  // three still drawings of one year (what verifyWorldCandidate does for the candidate world in main.ts)
  const three=time(()=>{for(let s=0;s<3;s++)V.drawWorldSession(canvas,session,latest,s);},3);
  return {latest,sites,years,siteRows,shows,verifyThreeStillMs:{ms:three.ms,min:three.min,max:three.max}};
 },[json,LAST,REPS]);
 const out={name,file,commit:execSync('git rev-parse --short HEAD').toString().trim(),srcIdentity:execSync('git rev-parse HEAD:src').toString().trim(),chromium:browser.version(),errors,...result};
 await writeFile(`${OUT}/render-${name}.json`,JSON.stringify(out,null,1));
 const r=result.years;console.error(name,'rebuild',r.filter(x=>x.rebuild).length+'/'+r.length,'terrainChanged',r.filter(x=>x.terrainSame===false).length,'keyChanged',r.filter(x=>x.keySame===false).length,
  'prepare med',r.map(x=>x.prepareMs).sort((a,b)=>a-b)[r.length>>1],'still',r.map(x=>x.stillMs).sort((a,b)=>a-b)[r.length>>1],'three',result.verifyThreeStillMs.ms,'shows',JSON.stringify(result.shows.map(s=>[s.year,s.site,s.showMs,s.prepared])),errors);
 await page.close();
}
await browser.close();process.exit(0);
