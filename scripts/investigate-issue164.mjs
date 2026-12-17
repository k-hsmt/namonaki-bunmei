// Issue #164 (D5-3b-0): reproduce the stop of the D4a comparison model and trace the births involved.
// Runs against a built checkout of the tag `issue40-d4-final` (the D4a model; createReviewWorld exists only there):
//   git worktree add --detach <OLD> issue40-d4-final && (cd <OLD> && ln -s <this repo>/node_modules && npm run build)
//   OLD=<OLD> node scripts/investigate-issue164.mjs
// Output: artifacts/issue164/investigation.json (git-ignored). Read-only: the tag's code is not modified; the births are
// re-derived by scripts/lib/issue164-birth-trace.mjs, which is first checked against the recorded ledger at 4827.
import {writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {execSync} from 'node:child_process';
import {loadArchitecture,changesFor,tracedBirths,checkReplica} from './lib/issue164-birth-trace.mjs';
const OLD=path.resolve(process.env.OLD??'');if(!process.env.OLD)throw Error('set OLD to a built checkout of issue40-d4-final');
const SEED=147,POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-x',SITE='coast-inlet',TARGET='F:coast-inlet-10';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const t0=Date.now(),log=(...a)=>console.error(((Date.now()-t0)/1000).toFixed(0)+'s',...a);
const A=await loadArchitecture(OLD);
const review=await import(OLD+'/dist/story/review-save-d2b.js');
const {advanceTerrainProductionWorld}=await import(OLD+'/dist/terrain/terrain-production-progression-v1.js');
const commit=execSync('git rev-parse HEAD',{cwd:OLD}).toString().trim();

// 1. the known stop, through the model's own entry
let w=await review.createReviewWorld(SEED,POLICY);
w=await review.advanceReviewWorld(w,4827,'automatic');
const s=w.terrain.review.state;log('at',s.year,'pending',!!s.pending);
const before=sha(s);let stop=null;
try{await review.advanceReviewWorld(w,1,'automatic');}catch(e){stop=String(e.message??e);}
const unchanged=sha(w.terrain.review.state)===before;
log('stop',stop);

// 2. the replica agrees with the recorded ledger at 4827
const replica=checkReplica(A,w.terrain,w.architecture);log('replica',replica);

// 3. the next year's v8 world, as advanceArchitectureWorld computes it before the architecture step (next())
const captures=[];
const t4828=await advanceTerrainProductionWorld(w.terrain,1,'automatic',{},c=>captures.push(c),review.reviewEventPolicyInternal(POLICY));
const interaction=A.inter.appendInteraction(w.architecture.interaction,captures);
const {grammar,traditions}=w.architecture,ch=changesFor(A,t4828,grammar,traditions,interaction);
const sameChanges=JSON.stringify(ch.traditionChanges.slice(0,w.architecture.traditionChanges.length))===JSON.stringify(w.architecture.traditionChanges);
const L={grammar,traditions,...ch};
const inSite=c=>c.ref.siteId===SITE;
const births=tracedBirths(A,t4828,L,{trace:inSite});
const hold=births.at(-1);log('last',hold.status,JSON.stringify(hold.ref),hold.source.year);

// 4. counterfactuals on the 4828 construction only (one condition at a time; investigation inputs, not rules)
const is4828=c=>keyOf(c)===TARGET&&c.source.year===4828;
const keyOf=c=>c.ref.kind==='facility'?'F:'+c.ref.id:'H:'+c.ref.blockId;
const neighbourAt=(key,year)=>births.filter(b=>b.status==='ok'&&keyOf(b)===key&&b.source.year<=year).at(-1);
const variants={
 'one-storey-inherited':{inherit:(c,i)=>is4828(c)&&i?{...i,features:{...i.features,storeys:1}}:i},
 'mode-current':{inherit:(c,i)=>is4828(c)&&i?{...i,mode:'current'}:i},
 'mode-mixed':{inherit:(c,i)=>is4828(c)&&i?{...i,mode:'mixed'}:i},
 'hall-as-in-4264':{earlier:(c,list)=>is4828(c)?list.map(x=>x.key==='F:coast-inlet-3'?{...x,rect:neighbourAt('F:coast-inlet-3',4264).envelope}:x):list},
 'without-hall':{earlier:(c,list)=>is4828(c)?list.filter(x=>x.key!=='F:coast-inlet-3'):list},
 'extra-stage-minimal':{extraStage:true},
};
const counter={};
for(const [name,variant] of Object.entries(variants)){
 const r=tracedBirths(A,t4828,L,{trace:c=>is4828(c),variant});const b=r.find(x=>keyOf(x)===TARGET&&x.source.year===4828);
 counter[name]={status:b.status,stage:b.envelopeStage??null,storeys:b.features?.storeys??null,roofFamily:b.features?.roofFamily??null,
  stages:(b.trace??[]).map(t=>({why:t.why,storeys:t.spec.storeys,roof:t.spec.roofFamily,eaves:t.spec.eaves,pitch:t.spec.pitch,hits:t.hits.map(h=>h.with+'@'+h.year)})),
  laterHolds:r.at(-1)!==b&&r.at(-1).status!=='ok'?JSON.stringify(r.at(-1).ref):null};
}
log('counterfactuals done');

// 5. the facility's generations, its neighbours in the site, and the site's district facts per year of interest
const gens=births.filter(b=>keyOf(b)===TARGET);
const hall=births.filter(b=>keyOf(b)==='F:coast-inlet-3');
const siteBirths=births.filter(inSite).map(b=>({key:keyOf(b),year:b.source.year,kind:b.source.kind,status:b.status,stage:b.envelopeStage??null,
 storeys:b.features?.storeys??null,roof:b.features?.roofFamily??null,envelope:b.envelope??null,rebuild:b.rebuild??null,adjustments:b.adjustments??null,plot:b.plot}));
const out={issue:164,commit,seed:SEED,policy:POLICY,node:process.version,stop,stateUnchangedAfterStop:unchanged,replica,sameRecordedChanges:sameChanges,
 hold:{status:hold.status,reason:hold.reason,detail:hold.detail,ref:hold.ref,source:hold.source},
 birthInput4828:(({grammar:_g,...x})=>x)(hold.input??{}),grammar:grammar,
 generations:gens.map(b=>({year:b.source.year,kind:b.source.kind,status:b.status,stage:b.envelopeStage??null,features:b.features??null,adjustments:b.adjustments??null,substitutions:b.substitutions??null,rebuild:b.rebuild??null,scale:b.scale,inherit:b.inherit,standing:b.standing,trace:b.trace})),
 hall:hall.map(b=>({year:b.source.year,kind:b.source.kind,stage:b.envelopeStage,features:b.features,adjustments:b.adjustments,rebuild:b.rebuild??null,envelope:b.envelope,scale:b.scale})),
 siteBirths,counterfactuals:counter,ms:Date.now()-t0};
await mkdir('artifacts/issue164',{recursive:true});
await writeFile('artifacts/issue164/investigation.json',JSON.stringify(out,null,1));
log('written');
