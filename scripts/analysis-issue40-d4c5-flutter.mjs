// Issue #40 D4c-5 (Human review ②, recovery): the one short rise-and-fall of a settlement scale in stage 2 (tuning,
// i2 + EA, desert-1, district 1: a fall within 50 years of its rise). Read-only: the run is replayed with the economy
// captured, and around the rise and the fall each year is read with the comparison audit's own reconstruction (S1's
// counter, the structural conditions, the contraction: people under the scale's floor, coverage under 0.75).
import {mkdir,writeFile} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
import {observationAt} from '../dist/story/observations.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {links} from '../dist/story/regional-economy.js';
import {allocateSeeds} from './lib/history40-measures.mjs';
const HORIZON=5000,I=1,FLOORS=[0,950,2800,8500],W0=1001;
const POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+weights-d3e-a+population-d4b-p134-L1-up-C2+recovery-d4c2-rp-s1-hl1+institutions-d4c3-i2-slow-i3+memory-d4c4-r0';
const seed=allocateSeeds({tuning:10,acceptance:20}).biomes.desert.tuning[0];
const caps=[];let w=await createReviewWorld(seed,POLICY);
while(w.terrain.review.state.year<HORIZON||w.terrain.review.state.pending){const s=w.terrain.review.state;
 w=s.pending?await chooseReviewWorld(w,'random',{economy:x=>caps.push(x)}):await advanceReviewWorld(w,HORIZON-s.year,'automatic',{economy:x=>caps.push(x)});}
const s=w.terrain.review.state,cap=new Map(caps.map(x=>[x.year,x]));
const view=y=>siteAt(s.observation.sites,I,y),pop=y=>observationAt(s.observation,y).residents[I].population,cov=y=>cap.get(y)?.economy.districts[I].coverage??1;
const tradeYears=y=>Math.max(0,...links.map((l,j)=>l.from===I||l.to===I?[...Array(20)].filter((_,q)=>(cap.get(y-q)?.traded[j]??0)>0).length:0));
const rows=[];let cnt=0,lastUp=null;const events=[];
for(let y=1;y<=HORIZON;y++){const v=view(y-1),now=view(y);if(!v?.inhabited){cnt=0;continue;}
 const f=v.buildings.filter(b=>b.condition==='intact'),has=q=>f.some(b=>b.kind===q),pp=pop(y),cv=cov(y);let structural=null,contraction=null;
 if(v.scale<3){const need=[[1600,['field','hall'],0],[4100,['market','workshop'],3],[12500,['market','workshop'],5]][v.scale];
  structural=pp>=need[0]&&need[1].every(has)&&!(v.scale===2&&f.filter(b=>b.kind==='workshop').length<2)&&tradeYears(y)>=need[2];contraction=pp<FLOORS[v.scale]||cv<.75;
  if(!structural||contraction)cnt=0;else cnt=cv>=.9?cnt+1:Math.max(0,cnt-1);}
 const changed=!!(now&&now.scale!==v.scale);
 rows.push({y,scale:v.scale,next:now?.scale,people:pp,floor:FLOORS[v.scale],coverage:Math.round(cv*1000)/1000,shortageYears:cap.get(y)?.economy.districts[I].shortageYears,
  intact:Object.entries(f.reduce((o,b)=>(o[b.kind]=(o[b.kind]??0)+1,o),{})).map(([k,n])=>k+':'+n).join(' '),structural,contraction,counter:cnt,tradeYears:tradeYears(y)});
 if(changed){events.push({year:y,from:v.scale,to:now.scale,sinceUp:lastUp===null?null:y-lastUp});if(now.scale>v.scale)lastUp=y;cnt=0;}}
const fl=events.find(e=>e.to<e.from&&e.sinceUp!==null&&e.sinceUp<=50&&e.year>=W0);
const around=fl?rows.filter(r=>r.y>=fl.year-fl.sinceUp-25&&r.y<=fl.year+5):[];
const recs=fl?s.history.filter(h=>h.year>=fl.year-fl.sinceUp-25&&h.year<=fl.year+5&&(h.tag!=='地域'||/丘陵/.test(h.title))).map(h=>h.year+' '+h.tag+' '+h.title):[];
const out={seed,policy:POLICY,district:I,events,flutter:fl,around,records:recs};
await mkdir('artifacts/history40-d4c5-flutter',{recursive:true});await writeFile('artifacts/history40-d4c5-flutter/report.json',JSON.stringify(out,null,1));
console.log(JSON.stringify({events,flutter:fl},null,0));
for(const r of around)console.log(r.y,'s'+r.scale+'>'+r.next,'P',r.people,'/',r.floor,'cov',r.coverage,'short',r.shortageYears,'str',r.structural,'con',r.contraction,'cnt',r.counter,'tr',r.tradeYears,'|',r.intact);
console.log(recs.join('\n'));
