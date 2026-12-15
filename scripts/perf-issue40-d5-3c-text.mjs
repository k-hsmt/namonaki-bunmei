// Issue #40 D5-3c-0 (docs/issue40-d5-3c-performance-inventory.md), areas H and E: the chronicle wording (ui/history-text),
// the rebuild lines of the chronicle (worldArchitectureChronicle, run on every render in main.ts) and the E1 derivation
// (associationsE1, run when the background panel opens), in Node on v11 slot strings. Read-only.
//   node --expose-gc scripts/perf-issue40-d5-3c-text.mjs NAME=FILE ...  [REPS=10] [PROFILE=NAME: CPU profile of associationsE1 there]
// Output: artifacts/issue40-d5-3c/text.json (one row per world)
import {performance} from 'node:perf_hooks';import {readFile,writeFile,mkdir} from 'node:fs/promises';import {execSync} from 'node:child_process';import path from 'node:path';import {Session} from 'node:inspector/promises';import {summarizeProfile} from './lib/perf-profile.mjs';
const D=path.resolve('dist'),imp=p=>import(path.join(D,p)),REPS=Number(process.env.REPS??10);
const {openWorldSaveText}=await imp('story/production-storage.js'),{restoreWorldSaveV11}=await imp('story/world-save-v11.js');
const V=await imp('story/world-view.js'),{associationsE1,e1RoleOf}=await imp('story/association-e1.js'),{HistoryText}=await imp('ui/history-text.js');
const {lastObservedYear}=await imp('story/civilization-rule-v2.js').catch(()=>({}));
const stats=a=>{const s=[...a].sort((x,y)=>x-y),q=p=>s[Math.min(s.length-1,Math.floor(p*(s.length-1)+.5))];return {n:s.length,median:+q(.5).toFixed(2),min:+s[0].toFixed(2),max:+s.at(-1).toFixed(2),...(s.length>=10?{p95:+q(.95).toFixed(2)}:{})};};
const time=(f,reps=REPS)=>{const t=[];let v;for(let i=0;i<reps;i++){const t0=performance.now();v=f();t.push(performance.now()-t0);}return {first:+t[0].toFixed(2),warm:stats(t.length>1?t.slice(1):t),v};};
const rows=[];
for(const arg of process.argv.slice(2)){
 const [name,file]=arg.split('=');const session=V.architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(await readFile(file,'utf8'))));
 const s=session.state,latest=s.observation?.confirmedThrough??s.year,past=Math.floor(latest/2),lookup=id=>s.history.find(r=>r.id===id);
 const ht=time(()=>new HistoryText(s.history,s.housing?.events)),text=ht.v;
 const titles=time(()=>{const t=new HistoryText(s.history,s.housing?.events);for(const r of s.history)t.title(r);}),
  allTexts=time(()=>{const t=new HistoryText(s.history,s.housing?.events);for(const r of s.history){t.text(r);t.relations(r);}},3);
 const chronicle=time(()=>V.worldArchitectureChronicle(session));
 // the render's per-record work for the expanded chronicle: the title of every confirmed record, with a cached HistoryText
 const timelineTitles=time(()=>{for(const r of s.history)text.title(r);});
 const roles=time(()=>{let n=0;for(const r of s.history)if(e1RoleOf(r,latest,lookup))n++;return n;});
 const e1Latest=time(()=>associationsE1(s,latest),Math.max(3,Math.ceil(REPS/2))),e1Past=time(()=>associationsE1(s,past),Math.max(3,Math.ceil(REPS/2)));
 const e1=e1Latest.v;
 let e1Profile=null;if(process.env.PROFILE===name){const ss=new Session();ss.connect();await ss.post('Profiler.enable');await ss.post('Profiler.setSamplingInterval',{interval:50});await ss.post('Profiler.start');
  for(let i=0;i<5;i++)associationsE1(s,latest);const {profile}=await ss.post('Profiler.stop');ss.disconnect();e1Profile={runs:5,...summarizeProfile(profile,{top:20})};}
 rows.push({name,file,year:latest,e1Profile,records:s.history.length,housingEvents:s.housing?.events?.length??null,
  historyTextNew:ht,titlesAll:titles,textsAndRelationsAll:allTexts,timelineTitlesCached:timelineTitles,worldArchitectureChronicle:{...chronicle,v:chronicle.v.length},
  e1Roles:{...roles},e1Latest:{first:e1Latest.first,warm:e1Latest.warm},e1Past:{year:past,first:e1Past.first,warm:e1Past.warm},
  e1Shape:Object.fromEntries(Object.entries(e1).map(([k,v])=>[k,Array.isArray(v)?v.length:typeof v==='object'&&v?Object.keys(v).length:v]))});
 for(const k of ['historyTextNew','titlesAll','textsAndRelationsAll','timelineTitlesCached'])delete rows.at(-1)[k].v;
 console.error(name,JSON.stringify({records:s.history.length,ht:ht.warm.median,chronicle:chronicle.warm.median,roles:roles.warm.median,e1:e1Latest.first+'/'+e1Latest.warm.median,e1past:e1Past.warm.median}));
}
await mkdir('artifacts/issue40-d5-3c',{recursive:true});
await writeFile('artifacts/issue40-d5-3c/text.json',JSON.stringify({script:'perf-issue40-d5-3c-text',commit:execSync('git rev-parse --short HEAD').toString().trim(),srcIdentity:execSync('git rev-parse HEAD:src').toString().trim(),node:process.version,reps:REPS,rows},null,1));
