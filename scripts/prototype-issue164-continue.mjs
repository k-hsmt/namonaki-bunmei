// Issue #164 (D5-3b-1): run the D4a comparison model (tag issue40-d4-final) with a prototype patch applied, past the
// known stop at 4828, and list every birth that needed a fallback stage beyond 5. Investigation only: the patch lives in
// a separate checkout (see docs/issue40-d5-3b-design.md §5), never in this repository's src/.
//   OLD=<patched, built checkout> [UNTIL=6000] [OUT=<json>] node scripts/prototype-issue164-continue.mjs
// Output: artifacts/issue164/prototype-continue.json (git-ignored).
import {writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {execSync} from 'node:child_process';
const OLD=path.resolve(process.env.OLD??'');if(!process.env.OLD)throw Error('set OLD to a patched, built checkout of issue40-d4-final');
const UNTIL=Number(process.env.UNTIL??6000);
const SEED=147,POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-x';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const t0=Date.now(),log=(...a)=>console.error(((Date.now()-t0)/1000).toFixed(0)+'s',...a);
const review=await import(OLD+'/dist/story/review-save-d2b.js');
const commit=execSync('git rev-parse HEAD',{cwd:OLD}).toString().trim();
const patch=execSync('git diff --stat',{cwd:OLD}).toString().trim();
const keyOf=b=>b.ref.kind==='facility'?'F:'+b.ref.id:'H:'+b.ref.blockId;
const births=w=>w.architecture.births;
let w=await review.createReviewWorld(SEED,POLICY);
w=await review.advanceReviewWorld(w,4827,'automatic');
const at4827=sha(w.architecture);
const seen=new Set(births(w).map(b=>keyOf(b)+'@'+b.source.year));
const late=[];let stop=null,year=4827;
while(year<UNTIL){
 try{w=await review.advanceReviewWorld(w,1,'automatic');}catch(e){stop={year:year+1,message:String(e.message??e)};break;}
 year=w.terrain.review.state.year;
 for(const b of births(w)){const k=keyOf(b)+'@'+b.source.year;if(seen.has(k))continue;seen.add(k);
  if(b.envelopeStage>=4||k.startsWith('F:coast-inlet-10@'))late.push({key:keyOf(b),year:b.source.year,stage:b.envelopeStage,storeys:b.features.storeys,
   roof:b.features.roofFamily,subs:b.substitutions.filter(s=>s.reason==='envelope').map(s=>s.axis+':'+s.from+'→'+s.to)});}
 if(year%500===0)log('year',year);
}
const out={commit,patch,seed:SEED,policy:POLICY,until:UNTIL,reached:year,stop,architectureHashAt4827:at4827,
 stage6:late.filter(x=>x.stage===6),stage4plus:late.length,target:late.filter(x=>x.key==='F:coast-inlet-10')};
await mkdir('artifacts/issue164',{recursive:true});
await writeFile(process.env.OUT??'artifacts/issue164/prototype-continue.json',JSON.stringify(out,null,1));
log('reached',year,'stop',stop,'stage6',out.stage6.length);
