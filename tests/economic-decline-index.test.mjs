// Issue #40 D5-3c-2 (P5, docs/issue40-d5-3c-design.md §3.2.3 and §13.1): the economic replay looks up a district's
// decline record through an index grouped by (year, title) instead of scanning the whole history every year. The index
// must return exactly what the previous scan returned — the same record object, the first in history order, or none —
// on real histories and on adversarial ones (duplicates, the first duplicate with another cause, other tags, a year given
// as a string, titles that differ only after the site name, records out of year order). The scan is kept here as the
// reference (test side only).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {declineRecordFinderInternal} from '../dist/irrigation/economic-proof-internal.js';
import {openWorldSaveText} from '../dist/story/production-storage.js';
import {restoreWorldSaveV11} from '../dist/story/world-save-v11.js';

const scan=(history,year,title)=>history.find(h=>h.year===year&&h.tag==='地域'&&h.title===title&&h.causes[0]==='人口の減少');
const SITES=['川辺','丘陵','入り江'],TITLES=SITES.map(s=>`${s}に人が住まなくなる`);
function assertSameLookups(history,years,label){
 const find=declineRecordFinderInternal(history);let found=0;
 for(const year of years)for(const title of [...TITLES,'川辺に人が住まなくなる ','川辺に再び人が住む']){
  const a=scan(history,year,title),b=find(year,title);assert.equal(b,a,`${label}: year ${year} ${title}`);if(a)found++;
 }return found;
}

test('P5: on the saved worlds every (year, district) lookup returns what the scan returned',async()=>{
 for(const name of ['seed3-3000','seed3-10000','seed3-pending']){
  const w=restoreWorldSaveV11(await openWorldSaveText(await readFile(new URL(`./fixtures/issue40-d5-2c-v11/${name}.txt`,import.meta.url),'utf8')));
  const s=w.terrain.review.state,years=Array.from({length:s.year+2},(_,i)=>i);
  assertSameLookups(s.history,years,name);
  // The same history with a decline record of each district added in three years (the natural runs have none: §44).
  const extra=[...s.history];for(const [k,year] of [[0,17],[1,s.year>>1],[2,s.year]].entries()){const [i,y]=year;extra.push({id:`${y}-x${k}`,year:y,tag:'地域',title:TITLES[i],body:'',causes:['人口の減少'],important:true});}
  extra.sort((a,b)=>a.year-b.year);assert.equal(assertSameLookups(extra,years,name+' with declines'),3);
 }
});

test('P5: adversarial histories (duplicates, other causes first, other tags, string years, unordered) give the same first match',()=>{
 let seed=20261216;const rnd=()=>(seed=(seed*1103515245+12345)>>>0)/2**32,pick=a=>a[Math.floor(rnd()*a.length)];
 let matches=0;
 for(let n=0;n<300;n++){
  const history=[],length=Math.floor(rnd()*120);
  for(let i=0;i<length;i++){
   const year=Math.floor(rnd()*12),yearValue=rnd()<.05?String(year):year;
   history.push({id:`${n}-${i}`,year:yearValue,tag:pick(['地域','地域','地域','災害','選択']),title:pick([...TITLES,...TITLES,'川辺に再び人が住む','川辺に人が住まなくなる ','丘陵の食糧不足が続く']),body:'',causes:pick([['人口の減少'],['人口の減少','この年の出来事'],['住む人の減少','隣の地区への移住'],[],['人口の減少 ']]),important:rnd()<.5});
  }
  if(rnd()<.5)history.sort((a,b)=>Number(a.year)-Number(b.year));
  matches+=assertSameLookups(history,[-1,...Array.from({length:13},(_,i)=>i),'3',3.5],'random '+n);
 }
 assert.ok(matches>200,`only ${matches} matching lookups`);
});

test('P5: the first match in history order wins when several records match',()=>{
 const r=(id,causes)=>({id,year:5,tag:'地域',title:TITLES[1],body:'',causes});
 const history=[r('a',['住む人の減少']),r('b',['人口の減少','この年の出来事']),r('c',['人口の減少'])];
 assert.equal(declineRecordFinderInternal(history)(5,TITLES[1]).id,'b');assert.equal(scan(history,5,TITLES[1]).id,'b');
 assert.equal(declineRecordFinderInternal(history)(5,TITLES[0]),undefined);
 assert.equal(declineRecordFinderInternal([])(5,TITLES[1]),undefined);
});
