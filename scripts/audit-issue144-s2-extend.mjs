/**
 * Issue #144 stage 2 (auxiliary, Human review §14): the worlds whose recovery the 5000-year comparison could not see,
 * run on to year 6000 under C2. Never mixed with the fixed 5000-year comparison. Reports each fall's pre-fall peak, the
 * trough, the year the people came back to 95% of the peak (or none by 6000), and the districts, the practices and the
 * scale at 5000 and 6000. Output: artifacts/issue144-s2-extend/report.json.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {populationTotalsBetween,observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {climateDeviation} from '../dist/story/climate-deviation-s2-review.js';
const H=6000,P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
// from artifacts/issue144-s2 (C2): the largest fall within 100 years not back by 5000 (series), and the 4700 excursions
const CASES=[{id:'steppe-7',seed:161,fall:4901,why:'series'},{id:'boreal_forest-6',seed:114,fall:3942,why:'series'},
 {id:'grassland-3',seed:66,fall:4700,why:'excursion'},{id:'temperate_forest-6',seed:69,fall:4700,why:'excursion'},{id:'boreal_forest-4',seed:83,fall:4700,why:'excursion'}];
const rows=[];
for(const c of CASES){
 let w=await createReviewWorld(c.seed,P);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,H-s.year,'automatic');}
 const s=w.terrain.review.state,pop=populationTotalsBetween(s.observation,0,H).map(x=>x.population);
 const from=c.why==='series'?c.fall:c.fall,peak=Math.max(...pop.slice(from-100,from+1)),win=pop.slice(from,Math.min(H,from+400)+1),low=Math.min(...win),trough=from+win.indexOf(low);
 const back=pop.slice(trough).findIndex(v=>v>=.95*peak),at=y=>({people:pop[y],districts:observationAt(s.observation,y).residents.slice(0,3).map(x=>x.population),
  practices:[0,1,2].reduce((a,i)=>a+(siteAt(s.observation.sites,i,y)?.practices.filter(p=>p.active).length??0),0),scale:[0,1,2].map(i=>siteAt(s.observation.sites,i,y)?.scale??null),deviation:climateDeviation(s.seed,y)});
 const row={...c,peak,trough,troughPeople:low,recoveredYear:back<0?null:trough+back,recoveredIn:back<0?null:trough+back-from,at5000:at(5000),at6000:at(6000),
  century:Array.from({length:Math.floor((H-(from-100))/100)},(_,k)=>pop[from-100+100*k])};
 rows.push(row);console.log(JSON.stringify(row));
}
await mkdir('artifacts/issue144-s2-extend',{recursive:true});await writeFile('artifacts/issue144-s2-extend/report.json',JSON.stringify({issue:144,stage:'s2-extend',horizon:H,policy:P,rows},null,1)+'\n');
