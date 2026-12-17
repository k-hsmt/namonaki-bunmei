// Issue #164 (D5-3b-1): save/restore, past recomputation and tamper rejection around a stage-6 birth, on the D4a
// comparison model (tag issue40-d4-final) with the prototype patch applied in a separate checkout. Investigation only.
//   OLD=<patched, built checkout> [OUT=<json>] node scripts/prototype-issue164-save.mjs
// Output: artifacts/issue164/prototype-save.json (git-ignored).
import {writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {execSync} from 'node:child_process';
const OLD=path.resolve(process.env.OLD??'');if(!process.env.OLD)throw Error('set OLD to a patched, built checkout of issue40-d4-final');
const SEED=147,POLICY='hardship-linked+decisions-d2b+episodes-all-d3e+indicators-d4a-x',TARGET='coast-inlet-10';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const review=await import(OLD+'/dist/story/review-save-d2b.js');
const P=await import(OLD+'/dist/architecture/production-v1.js');
const out={commit:execSync('git rev-parse HEAD',{cwd:OLD}).toString().trim(),patch:execSync('git diff --stat',{cwd:OLD}).toString().trim(),checks:{}};
const check=(name,ok,detail)=>{out.checks[name]={ok:!!ok,...(detail===undefined?{}:{detail})};console.error(ok?'ok  ':'FAIL',name,detail??'');};
const policy=review.reviewEventPolicyInternal(POLICY);

let w=await review.createReviewWorld(SEED,POLICY);
w=await review.advanceReviewWorld(w,4830,'automatic');
const births=w.architecture.births,i6=births.findIndex(b=>b.ref.id===TARGET&&b.source.year===4828);
check('stage-6 birth recorded at 4828',i6>=0&&births[i6].envelopeStage===6,births[i6]&&{stage:births[i6].envelopeStage,storeys:births[i6].features.storeys});

// past recomputation: the ledger is a pure function of the history
const expected=P.expectedArchitectureLedger(w.terrain,w.architecture.interaction);
check('recomputed ledger equals the recorded one',sha(expected)===sha(w.architecture));

// review save (operations replay) round trip
const rs=await review.prepareReviewSave(w);const rw=await review.restoreReviewSave(JSON.parse(JSON.stringify(rs)));
check('review save restores the same history',sha(rw.architecture)===sha(w.architecture)&&sha(rw.terrain.review.state)===sha(w.terrain.review.state));

// continuation after the review save round trip
{const a=await review.advanceReviewWorld(w,30,'automatic'),b=await review.advanceReviewWorld(rw,30,'automatic');
 check('restored world continues identically for 30 years',sha(a.architecture)===sha(b.architecture)&&sha(a.terrain.review.state)===sha(b.terrain.review.state));}

// tamper: the review world cannot be written as a v9 architecture save (the model refuses review-only event policies),
// so the reader's own rule is applied directly: a recorded ledger is accepted only if it equals the recomputation.
const accept=ledger=>JSON.stringify(P.expectedArchitectureLedger(w.terrain,ledger.interaction))===JSON.stringify(ledger);
check('untampered ledger accepted by the recomputation rule',accept(JSON.parse(JSON.stringify(w.architecture))));
for(const [name,edit] of [['envelopeStage 6→5',b=>{b.envelopeStage=5;}],['storeys 1→2',b=>{b.features.storeys=2;}],
 ['storey substitution removed',b=>{b.substitutions=b.substitutions.filter(s=>s.axis!=='storeys');}],['roof back to R04',b=>{b.features.roofFamily='R04';}]]){
 const t=JSON.parse(JSON.stringify(w.architecture));edit(t.births[i6]);check('tamper rejected: '+name,!accept(t));
}
await mkdir('artifacts/issue164',{recursive:true});
await writeFile(process.env.OUT??'artifacts/issue164/prototype-save.json',JSON.stringify(out,null,1));
