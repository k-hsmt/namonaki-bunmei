// D5-2b-1 prototype checks (Node): E1 leaves the state untouched, E1 at Y from a later world equals E1 from the world
// stopped at Y, E1 is the same after a v11 save/restore round trip; and the timings of the parts at 3,000 / 10,000 years.
// Usage: node prototypes/d5-2b-e1/verify.mjs   → artifacts/d5-2b-e1/verify.json
import {writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {isDeepStrictEqual} from 'node:util';
import {performance} from 'node:perf_hooks';
import {createCivilizationV2World,advanceCivilizationV2World} from '../../dist/story/civilization-rule-v2.js';
import {associationsE1} from '../../dist/story/association-e1.js';
import {episodesAt} from '../../dist/story/episodes.js';
import {prepareCheckedWorldSave,openWorldSaveText} from '../../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../../dist/story/world-save-v11.js';
import {slotText} from './world-cache.mjs';
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,16);
const out={checks:[],timings:[]};const check=(what,ok,detail)=>{out.checks.push({what,ok,...detail});console.log(ok?'ok  ':'FAIL',what,detail?JSON.stringify(detail):'');};
const stateOf=w=>w.state??w.terrain.review.state;
const open=async text=>stateOf(restoreWorldSaveV11(await openWorldSaveText(text)));
const rel=(v,id)=>v.series.some(s=>s.shortages.some(x=>x.id===id))||v.series.some(s=>s.citing.some(r=>r.id===id));

// 1. non-interference: the state (history, RNG, episodes) before and after E1 at many years, the slot text re-made
const SEED=3,Ys=[0,250,377,500,1000,1788,2000,2509,2999,3000];
const w3000=await advanceCivilizationV2World(await createCivilizationV2World(SEED),3000,'automatic');const s=stateOf(w3000);
const before=sha(s),rng0=JSON.stringify(s.rngState);const saveBefore=(await prepareCheckedWorldSave(w3000)).stored;
for(const Y of Ys)associationsE1(s,Y);
check('E1 leaves the state unchanged (JSON hash)',sha(s)===before,{before,after:sha(s)});
check('E1 leaves the RNG state unchanged',JSON.stringify(s.rngState)===rng0);
check('the save made after E1 is the same text',(await prepareCheckedWorldSave(w3000)).stored===saveBefore);
// 2. past observation: the world advanced only to Y gives the same E1 at Y (and at earlier years) as the 3000-year world
for(const Y of [377,1081,2509]){
 const wy=await advanceCivilizationV2World(await createCivilizationV2World(SEED),Y,'automatic'),sy=stateOf(wy);
 for(const y of [...new Set([Math.floor(Y/2),Y])])check(`E1 at ${y}: world stopped at ${Y} = world at 3000`,isDeepStrictEqual(associationsE1(sy,y),associationsE1(s,y)),{seed:SEED});
}
// 3. save/restore: E1 from the restored world equals E1 from the world it was saved from
const restored=await open(saveBefore);
for(const Y of [377,1788,3000])check(`E1 at ${Y} after v11 save/restore`,isDeepStrictEqual(associationsE1(restored,Y),associationsE1(s,Y)));
check('E1 is not in the save (no E1 field in the v11 file)',!/"uncitedSamePeriod"|"laterUncited"|"citingCounts"/.test((await prepareCheckedWorldSave(w3000)).file));

// 3b. the entry decision without deriving E1: a record has a background iff it is a shortage record, or it names a
// shortage record (every shortage record of year ≤ Y is in some series). Checked against E1 itself.
const SHORT=/^(川辺|丘陵|入り江)の食糧不足が続く$/;
const cheap=(st,r)=>{const by=new Map(st.history.map(x=>[x.id,x]));return SHORT.test(r.title)||(r.relatedIds??[]).some(id=>{const q=by.get(id);return q&&q.year<=r.year&&SHORT.test(q.title);});};
for(const [seed,label] of [[3,'desert'],[4,'tundra'],[6,'temperate_forest']]){
 const st=seed===SEED?s:stateOf(await advanceCivilizationV2World(await createCivilizationV2World(seed),3000,'automatic'));
 const v=associationsE1(st,3000);let bad=0,n=0;for(const r of st.history){n++;if(cheap(st,r)!==rel(v,r.id))bad++;}
 // at each record's own year (the chronicle entry), for every 7th record
 let bad2=0,n2=0;for(const r of st.history.filter((_,i)=>i%7===0)){n2++;if(cheap(st,r)!==rel(associationsE1(st,r.year),r.id))bad2++;}
 check(`entry decision without E1 = E1 relation (${label}, Y=3000: ${n} records; own years: ${n2})`,bad===0&&bad2===0,{bad,bad2});
}
// 4. timings
const time=(f,n=1)=>{const t=performance.now();let r;for(let i=0;i<n;i++)r=f();return {ms:(performance.now()-t)/n,r};};
for(const [years,text] of [[3000,saveBefore],[10000,await slotText(SEED,10000)]]){
 const st=await open(text),H=st.history,Y=Math.max(...H.map(r=>r.year));
 const row={years,records:H.length};
 row.e1First=time(()=>associationsE1(st,Y)).ms;
 row.e1Again=time(()=>associationsE1(st,Y),5).ms;// no cache in E1: a re-display without a cache derives again
 const view=associationsE1(st,Y);row.series=view.series.length;
 row.recordFilter=time(()=>H.filter(r=>r.year<=Y),20).ms;
 row.shortageMatch=time(()=>H.filter(r=>/^(川辺|丘陵|入り江)の食糧不足が続く$/.test(r.title)),20).ms;
 row.episodesAt=st.episodes?time(()=>episodesAt(st,Math.min(Y,st.episodes.committedThrough)),5).ms:null;
 row.idMap=time(()=>new Map(H.map(r=>[r.id,r])),20).ms;
 row.relationOneRecord=time(()=>rel(view,H.at(-1).id),200).ms;
 row.relationAllRecords=time(()=>H.filter(r=>rel(view,r.id)).length).ms;
 row.citingTotal=view.series.reduce((a,x)=>a+x.citing.length,0);row.samePeriodTotal=view.series.reduce((a,x)=>a+x.uncitedSamePeriod.length,0);
 // a year switch: E1 at 20 other years (each a full derivation)
 const ys=Array.from({length:20},(_,i)=>Math.round(Y*(i+1)/21));row.yearSwitchEach=time(()=>ys.forEach(y=>associationsE1(st,y))).ms/ys.length;
 row.viewJsonBytes=JSON.stringify(view).length;
 out.timings.push(row);console.log(JSON.stringify(row));
}
await writeFile('artifacts/d5-2b-e1/verify.json',JSON.stringify(out,null,1));
if(out.checks.some(c=>!c.ok))process.exitCode=1;
