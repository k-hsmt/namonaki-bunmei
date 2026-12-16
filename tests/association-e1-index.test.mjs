// Issue #40 D5-3c-2 (P4, docs/issue40-d5-3c-design.md §6 and §13.1): associationsE1 reads the classification of each
// record once per call instead of once per series. The derivation before the change is kept on the test side
// (tests/helpers/association-e1-before-d5-3c.mjs) and the two must give the same value (deep equality of the JSON, which
// keeps order, counts and citations) — on the saved worlds at the years named below (not every integer year; the full
// integer-year comparison is scripts/audit-issue40-d5-3c-e1.mjs), at other grouping widths, and on synthetic histories
// with citations the natural runs do not make. Neither derivation may change the state.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {associationsE1,E1_GROUPING_YEARS} from '../dist/story/association-e1.js';
import {associationsE1Before} from './helpers/association-e1-before-d5-3c.mjs';
import {openWorldSaveText} from '../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../dist/story/world-save-v11.js';
import {architectureProductionSession} from '../dist/story/world-view.js';

const stateOf=async name=>architectureProductionSession(restoreWorldSaveV11(await openWorldSaveText(await readFile(new URL(`./fixtures/issue40-d5-2c-v11/${name}.txt`,import.meta.url),'utf8')))).state;
const same=(s,y,G,label)=>assert.equal(JSON.stringify(associationsE1(s,y,G)),JSON.stringify(associationsE1Before(s,y,G)),`${label} year ${y} G ${G}`);

test('P4: the saved worlds give the same E1 at every 53rd year (499th for 10,000 years), the latest year and series boundaries ±1',async()=>{
 for(const [name,step,boundaries] of [['seed3-3000',53,Infinity],['seed3-pending',53,Infinity],['seed3-10000',499,4]]){
  const s=await stateOf(name),history=JSON.stringify(s.history),latest=s.observation?.confirmedThrough??s.year,years=new Set([0,latest]);
  for(let y=0;y<=latest;y+=step)years.add(y);
  for(const x of associationsE1Before(s,latest).series.slice(-boundaries))for(const y of [x.first-1,x.first,x.last,x.last+1,x.last+E1_GROUPING_YEARS,x.last+E1_GROUPING_YEARS+1])if(y>=0&&y<=latest)years.add(y);
  for(const y of years)same(s,y,E1_GROUPING_YEARS,name);
  for(const G of [0,1,7,100])for(const y of step>100?[latest]:[latest>>1,latest])same(s,y,G,name);
  assert.equal(JSON.stringify(s.history),history,'E1 does not change the history');
 }
});

test('P4: synthetic citations (several shortage records of a series, repeated ids, later shortages, unclassified, choices) give the same E1',()=>{
 let seed=4040;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/2**32,pick=a=>a[Math.floor(rnd()*a.length)];
 const SITES=['川辺','丘陵','入り江'],BUILD=['river','hill','coast','sea'];
 for(let n=0;n<120;n++){
  const history=[];let year=0;
  for(let i=0;i<150;i++){year+=Math.floor(rnd()*6);const site=pick(SITES),earlier=history.filter(()=>rnd()<.08).map(r=>r.id),shortIds=history.filter(r=>r.title.endsWith('の食糧不足が続く')).map(r=>r.id);
   const relatedIds=rnd()<.4&&shortIds.length?[pick(shortIds),...(rnd()<.3?[pick(shortIds),pick(shortIds)]:[]),...earlier.slice(0,2)]:earlier.slice(0,1);
   const r=pick([
    ()=>({tag:'地域',title:`${site}の食糧不足が続く`,body:'x'}),
    ()=>({tag:'地域',title:`${site}へ住まいを移す人々`,body:`${pick(SITES)}から、人々が移った。`}),
    ()=>({tag:'地域',title:`${site}へ住まいを移す人々`,body:'どこからか、人々が移った。'}),
    ()=>({tag:'建築',title:'家が建つ',body:'x',kind:'housing-built',buildingId:`${pick(BUILD)}-${i}`}),
    ()=>({tag:'建築',title:'倉が建つ',body:'x',kind:'building-built',buildingId:`${pick(BUILD)}-${i}`}),
    ()=>({tag:'建築',title:'広場',body:'x',kind:'public-space-opened',publicSpaceId:`public-${pick(['river-bank','hill-side','coast-inlet','sky'])}-${i}`}),
    ()=>({tag:'地域',title:`${site}が町と呼ばれるようになる`,body:'x'}),
    ()=>({tag:'選択',title:'選ぶ',body:'x'}),
    ()=>({tag:'出来事',title:'嵐',body:'x'}),
   ])();
   history.push({id:`${year}-${i}`,year,causes:[],...r,...(relatedIds.length||rnd()<.5?{relatedIds}:{})});
  }
  const s={history},before=JSON.stringify(s);
  for(const y of [0,Math.floor(year/3),Math.floor(year/2),year,year+10])for(const G of [0,5,25])same(s,y,G,'synthetic '+n);
  assert.equal(JSON.stringify(s),before);
 }
});

test('P4: the invalid observed year is refused as before',()=>{
 const s={history:[]};
 for(const y of [-1,1.5,NaN,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>associationsE1(s,y),RangeError);
 assert.equal(JSON.stringify(associationsE1(s,0)),JSON.stringify(associationsE1Before(s,0)));
});
