// Issue #40 D4c-2 (§12 extra check): where the event draws of a reoccupation setting part from base.
// For each world whose draws diverged in the comparison run, both runs are advanced one year at a time and compared year
// by year: the RNG state at the end of the year, the decisions taken, the branch presented, the draw receipt and the
// records. The first RNG difference is attributed to what differed in that year (or before it with the same RNG).
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld} from '../dist/story/review-save-d2b.js';
const SRC=process.env.D4C2_REPORT??'artifacts/history40-d4c2/report.json',RUN=process.env.D4C2_RUN??'rp';
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2';
const rep=JSON.parse(await readFile(SRC,'utf8'));
const targets=rep.results.worlds.filter(w=>w.runs[RUN]?.d4c2?.divergence?.drawYear!=null).filter(w=>!process.env.D4C2_ONLY||process.env.D4C2_ONLY.split(',').includes(w.id)).map(w=>({id:w.id,seed:w.seed,...w.runs[RUN].d4c2.divergence}));
async function trace(seed,policy,to){const years=[];let w=await createReviewWorld(seed,policy),draw=null;
 const o={draw:r=>{draw=[r.probability,r.drawn?1:0,r.selected,JSON.stringify(r.facts)];}};
 while(w.terrain.review.state.year<to){const s0=w.terrain.review.state;
  if(s0.pending){w=await chooseReviewWorld(w,'random');continue;}
  draw=null;w=await advanceReviewWorld(w,1,'stop',o);const s=w.terrain.review.state;
  years[s.year]={rng:s.rngState,decisions:JSON.stringify(s.decisions.filter(d=>d.year===s.year)),pending:s.pending?(s.pending.review?.templateId??s.pending.question):null,
   draw:JSON.stringify(draw),records:s.history.filter(h=>h.year===s.year).map(h=>h.title).join('|'),
   vacated:s.history.filter(h=>h.year===s.year&&h.kind==='housing-vacated').length,inputs:JSON.stringify([s.population,s.food,s.cohesion,s.drought,s.epidemic])};}
 return years;}
const out=[];
for(const t of targets){const a=await trace(t.seed,BASE,t.drawYear+1),b=await trace(t.seed,BASE+'+recovery-d4c2-'+RUN,t.drawYear+1);
 const first=k=>{for(let y=1;y<a.length;y++)if(a[y]?.[k]!==b[y]?.[k])return y;return null;};
 const rngY=first('rng'),decY=first('decisions'),penY=first('pending'),drawY=first('draw'),recY=first('records'),inY=first('inputs');
 const at=(y,x)=>y==null?null:{base:x[y],run:undefined};
 // the year's own content where the RNG first parts
 const why=rngY==null?null:{decisionsDiffer:a[rngY].decisions!==b[rngY].decisions,pendingDiffer:a[rngY].pending!==b[rngY].pending,drawDiffer:a[rngY].draw!==b[rngY].draw,
  base:{decisions:a[rngY].decisions,pending:a[rngY].pending,draw:a[rngY].draw.slice(0,160)},run:{decisions:b[rngY].decisions,pending:b[rngY].pending,draw:b[rngY].draw.slice(0,160)}};
 // the presented branches up to the RNG's divergence: which templates differ
 const branches=x=>x.map((v,y)=>v?.pending?y+':'+v.pending:null).filter(Boolean);
 const ba=branches(a.slice(0,(rngY??a.length)+1)),bb=branches(b.slice(0,(rngY??b.length)+1));
 const onlyBase=ba.filter(x=>!bb.includes(x)),onlyRun=bb.filter(x=>!ba.includes(x));
 const vacBase=a.reduce((n,v)=>n+(v?.vacated??0),0),vacRun=b.reduce((n,v)=>n+(v?.vacated??0),0);
 const row={id:t.id,seed:t.seed,auditDrawYear:t.drawYear,recordYear:recY,inputsYear:inY,rngYear:rngY,decisionsYear:decY,pendingYear:penY,drawYear:drawY,why,branchesOnlyBase:onlyBase,branchesOnlyRun:onlyRun,vacatedBase:vacBase,vacatedRun:vacRun};
 out.push(row);console.log(JSON.stringify(row));}
await mkdir('artifacts/history40-d4c2-analysis',{recursive:true});
await writeFile(`artifacts/history40-d4c2-analysis/draw-path-${RUN}${process.env.D4C2_TAG??''}.json`,JSON.stringify({source:SRC,run:RUN,worlds:out},null,1)+'\n');
