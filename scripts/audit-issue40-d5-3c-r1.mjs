// Issue #40 D5-3c-2 (R1, docs/issue40-d5-3c-design.md §4 and §13.1): the production SceneMotionPlayer keeps its prepared
// layers across years while the terrain lineage and revision, the visual key and the painter's year state are unchanged.
// After every show, the frame drawn from the player's layers is compared, RGBA byte for byte and at the same clock
// seconds, with the frame drawn from layers prepared afresh for the same world, year and site.
//   node scripts/audit-issue40-d5-3c-r1.mjs NAME=SAVE.txt ... [FROM=latest-300] [SITES=0,1,2] [JUMPS=150] [STEPS=0]
// Scenarios per save: consecutive years (FROM..latest) on each site; random (year, site) jumps; the same save restored
// again (a new world); another save of the same seed; STEPS real annual steps (advanceWorldSessionAsync) shown in turn;
// with NEWSEED, a newly generated world, then STEPS steps of it (a choice is answered with its first option).
// Output: artifacts/issue40-d5-3c/r1-<NAME>.json
import {spawn} from 'node:child_process';import {once} from 'node:events';import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const PORT=process.env.PORT??'5463';const OUT='artifacts/issue40-d5-3c';await mkdir(OUT,{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');process.on('exit',()=>server.kill());
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/opt/pw-browsers/chromium'});
const pairs=process.argv.slice(2).map(a=>a.split('='));let failed=false;
for(const [name,file] of pairs){
 const json=await readFile(file,'utf8'),other=pairs.find(([n])=>n!==name&&n.split('-')[0]===name.split('-')[0]);
 const otherJson=other?await readFile(other[1],'utf8'):null;
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/r1-harness',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>r1</title><canvas id="scene" width="320" height="180"></canvas><input id="motion" type="checkbox" checked>'}));
 await page.goto(`http://127.0.0.1:${PORT}/r1-harness`);
 const result=await page.evaluate(async([json,otherJson,env])=>{
  const {openWorldSaveText}=await import('/story/production-storage.js'),{restoreWorldSaveV11}=await import('/story/world-save-v11.js');
  const V=await import('/story/world-view.js'),W=await import('/story/world-session.js'),{lastObservedYear:seen}=await import('/story/civilization-state-read.js'),M=await import('/scene/motion-frame.js'),{SceneMotionPlayer}=await import('/scene/motion-player.js');
  const open=async text=>V.architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(text)));
  const player=new SceneMotionPlayer(document.getElementById('scene'),document.getElementById('motion'));
  const a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=320;a.height=b.height=180;
  const rows={compared:0,reused:0,rebuilt:0,mismatches:[],keyMs:[],scenarios:{}};
  const check=(world,year,site,label)=>{
   const before=player.preparations,t0=performance.now();player.show(world,year,site);const showMs=performance.now()-t0;
   const reused=player.preparations===before;if(reused)rows.reused++;else rows.rebuilt++;
   const prepared=player.prepared;if(!prepared)throw Error('no prepared layers: '+label);
   const fresh=M.prepareSceneMotion(V.observeGeneratedWorldSession(world,year,site),V.worldStructurePainter(world));
   for(const t of [0,1.37,5.5]){M.drawSceneMotion(a,prepared,t);M.drawSceneMotion(b,fresh,t);
    const x=a.getContext('2d').getImageData(0,0,320,180).data,y=b.getContext('2d').getImageData(0,0,320,180).data;
    let same=x.length===y.length;for(let i=0;same&&i<x.length;i++)if(x[i]!==y[i])same=false;
    rows.compared++;if(!same){rows.mismatches.push({label,year,site,t,reused});break;}}
   (rows.scenarios[label]??=({shows:0,reused:0,showMs:[]}));rows.scenarios[label].shows++;if(reused)rows.scenarios[label].reused++;rows.scenarios[label].showMs.push(+showMs.toFixed(1));
   return reused;
  };
  let world=await open(json);const latest=seen(world.state),from=Math.max(0,env.FROM??latest-300),sites=env.SITES;
  for(const site of sites)for(let y=from;y<=latest;y++)check(world,y,site,'consecutive');
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/2**32;
  for(let i=0;i<env.JUMPS;i++)check(world,Math.floor(rnd()*(latest+1)),sites[Math.floor(rnd()*sites.length)],'jumps');
  // past and present in turn, as the rewind slider does
  for(let i=0;i<40;i++)check(world,i%2?latest:Math.max(0,latest-1-Math.floor(rnd()*30)),sites[0],'past-present');
  // the same save restored again is a new world: its first show must rebuild
  check(world,latest,sites[0],'before-restore');const again=await open(json);
  rows.restoreRebuilt=!check(again,latest,sites[0],'restored-again');world=again;
  if(otherJson){const o=await open(otherJson),y=Math.min(latest,seen(o.state));check(world,y,sites[0],'before-other');rows.otherRebuilt=!check(o,y,sites[0],'other-world-same-seed');world=o;}
  // real annual steps of the world (new sessions with the same lineage)
  for(let i=0;i<env.STEPS;i++){if(world.state.pending)break;world=await W.advanceWorldSessionAsync(world);check(world,seen(world.state),sites[0],'steps');}
  // a newly generated world (another lineage) shown after the opened one, then advanced by real steps
  if(env.NEWSEED){const {createNewArchitectureWorld}=await import('/story/new-world.js');const fresh=await createNewArchitectureWorld(env.NEWSEED);
   rows.newWorldRebuilt=!check(fresh,seen(fresh.state),sites[0],'new-world');world=fresh;
   for(let i=0;i<env.STEPS;i++){if(world.state.pending)world=await W.chooseWorldSessionAsync(world,0);if(world.state.pending)break;world=await W.advanceWorldSessionAsync(world);check(world,seen(world.state),sites[0],'new-world-steps');}}
  for(const s of Object.values(rows.scenarios)){const v=[...s.showMs].sort((p,q)=>p-q);s.showMedianMs=v[Math.floor(v.length/2)];s.showMaxMs=v.at(-1);delete s.showMs;}
  player.dispose();return rows;
 },[json,otherJson,{FROM:process.env.FROM!==undefined?Number(process.env.FROM):undefined,SITES:(process.env.SITES??'0,1,2').split(',').map(Number),JUMPS:Number(process.env.JUMPS??150),STEPS:Number(process.env.STEPS??0),NEWSEED:process.env.NEWSEED?Number(process.env.NEWSEED):0}]);
 const out={name,file,errors,...result};await writeFile(`${OUT}/r1-${name}.json`,JSON.stringify(out,null,1));
 console.log(JSON.stringify({name,compared:out.compared,reused:out.reused,rebuilt:out.rebuilt,mismatches:out.mismatches.length,restoreRebuilt:out.restoreRebuilt,otherRebuilt:out.otherRebuilt,newWorldRebuilt:out.newWorldRebuilt,errors:errors.length,scenarios:out.scenarios}));
 if(out.mismatches.length||errors.length)failed=true;await page.close();
}
await browser.close();server.kill();if(failed)process.exitCode=1;
