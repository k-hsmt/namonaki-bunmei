import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {RECOVERY_SETTINGS_D4C2,REOCCUPY,GROWTH,reoccupyDemand,stepGrowthD4c2,resetGrowthD4c2,checkGrowthSettingD4c2} from '../dist/story/recovery-d4c2-review.js';
import {housingAt} from '../dist/story/housing-history.js';
import {proposeHousingLifecycle,appendHousingLifecycle} from '../dist/story/housing-lifecycle.js';
import {observationAt} from '../dist/story/observations.js';
import {createReviewWorld,advanceReviewWorld,chooseReviewWorld,prepareReviewSave,restoreReviewSave,REVIEW_POLICIES} from '../dist/story/review-save-d2b.js';

// Issue #40 D4c-2 (review-only): reoccupation, the builds and the growth counting (docs/issue40-d4c2-design.md §10).
const BASE='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2',P=BASE+'+recovery-d4c2-';
const block=(id,o={})=>({blockId:id,siteId:'hill-side',footprint:{x:10+(Number(id.slice(-1))*20),y:100,width:18,depth:8},builtYear:0,housingCount:3,condition:'sound',use:'occupied',styleId:'low',styleSeed:1,...o});
const built=(id,year=0)=>({year,seq:Number(id.slice(-1)),kind:'built',blockId:id,after:block(id,{builtYear:year})});
const history=events=>({introducedYear:0,legacyUntracked:false,events});
const at=(id,year,seq,kind,o)=>({year,seq,kind,blockId:id,after:block(id,o)});
const input=(h,o={})=>({history:h,year:100,siteId:'hill-side',population:2000,coverage:.95,shortageYears:0,...o});

test('the settings and the trial values', () => {
 assert.deepEqual(Object.keys(RECOVERY_SETTINGS_D4C2),['r1','rp','rc','r1b1','r1b2','s1','s2','s3','rp-s1','rp-s1-hl1']);
 assert.deepEqual(RECOVERY_SETTINGS_D4C2['rp-s1-hl1'],{id:'rp-s1-hl1',reoccupy:'rp',build:'b0',growth:'s1',links:'hl1'});
 assert.deepEqual([REOCCUPY.elapsed,REOCCUPY.coverage,REOCCUPY.population],[8,.92,900]);
 assert.deepEqual([GROWTH.rise,GROWTH.window,GROWTH.coverage],[22,30,.9]);
 for(const k of Object.keys(RECOVERY_SETTINGS_D4C2))assert.ok(REVIEW_POLICIES.includes(P+k)&&REVIEW_POLICIES.includes(BASE.replace('+population-','+weights-d3e-ab+population-')+'+recovery-d4c2-'+k));
});

test('the demand forms: R1, Rp (O_pre = O_e + 1), Rc; O_e = 0 takes a divisor of 1', () => {
 // entry: 3,000 people over 3 occupied blocks after the transition (O_pre 4)
 assert.equal(reoccupyDemand('r1',3000,2,3000,3),true);// 1000 ≥ 1000
 assert.equal(reoccupyDemand('r1',2999,2,3000,3),false);
 assert.equal(reoccupyDemand('rp',2250,2,3000,3),true);// 750 ≥ 750
 assert.equal(reoccupyDemand('rp',2249,2,3000,3),false);
 assert.equal(reoccupyDemand('rc',1,50,3000,3),true);
 assert.equal(reoccupyDemand('r0',1e9,0,1,1),false);
 assert.equal(reoccupyDemand('r1',1500,0,1500,0),true);assert.equal(reoccupyDemand('r1',1499,0,1500,0),false);
 // a new block raises O: the same people no longer meet the demand
 assert.equal(reoccupyDemand('r1',3000,3,3000,3),false);
});

test('housingAt: reoccupied is only sound underused → occupied, nothing else changes; reused stays vacant-only', () => {
 const base=[built('h1'),at('h1',10,0,'underused',{use:'underused'})];
 assert.equal(housingAt(history([...base,at('h1',30,0,'reoccupied',{use:'occupied'})]),40).blocks[0].use,'occupied');
 assert.throws(()=>housingAt(history([...base,at('h1',30,0,'reoccupied',{use:'occupied',housingCount:4})]),40),/再入居/);
 assert.throws(()=>housingAt(history([built('h1'),at('h1',30,0,'reoccupied',{use:'occupied'})]),40),/再入居/);// from occupied
 assert.throws(()=>housingAt(history([...base,at('h1',20,0,'vacated',{use:'vacant'}),at('h1',30,0,'reoccupied',{use:'occupied'})]),40),/再入居/);// from vacant
 assert.throws(()=>housingAt(history([...base,at('h1',20,0,'damaged',{use:'underused',condition:'damaged'}),at('h1',30,0,'reoccupied',{use:'occupied',condition:'damaged'})]),40),/再入居/);
 assert.throws(()=>housingAt(history([...base,at('h1',30,0,'reused',{use:'occupied'})]),40),/再利用/);
 // underused, damaged and repaired: sound and still underused, so a reoccupation is valid
 const repaired=[...base,at('h1',20,0,'damaged',{use:'underused',condition:'damaged'}),at('h1',30,0,'repaired',{use:'underused',lastRenovatedYear:30})];
 assert.equal(housingAt(history([...repaired,at('h1',40,0,'reoccupied',{use:'occupied',lastRenovatedYear:30})]),40).blocks[0].use,'occupied');
});

test('the lifecycle proposes a reoccupation only with the option and every condition; one per district a year, block order', () => {
 const h=history([built('h1'),built('h2'),at('h1',80,0,'underused',{use:'underused'}),at('h2',81,0,'underused',{use:'underused'})]);
 const yes=()=>true;
 assert.equal(proposeHousingLifecycle(input(h)),null);// production: no option
 assert.deepEqual([proposeHousingLifecycle(input(h,{reoccupy:yes}))?.kind,proposeHousingLifecycle(input(h,{reoccupy:yes}))?.blockId],['reoccupied','h1']);
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:yes,year:88}))?.kind,'reoccupied');// e = 8
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:yes,year:87})),null);// e = 7 (h2: 6)
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:yes,coverage:.9199})),null);
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:yes,shortageYears:1})),null);
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:yes,population:899})),null);
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:b=>b.blockId==='h2'}))?.blockId,'h2');// demand fails for h1
 assert.equal(proposeHousingLifecycle(input(h,{reoccupy:()=>false})),null);
 // a damaged underused block is not reoccupied (the existing repair comes first)
 const d=history([built('h1'),at('h1',80,0,'underused',{use:'underused'}),at('h1',85,0,'damaged',{use:'underused',condition:'damaged'})]);
 assert.equal(proposeHousingLifecycle(input(d,{reoccupy:yes,coverage:.93})),null);
 // the commit is checked by the reducer
 const p=proposeHousingLifecycle(input(h,{reoccupy:yes}));const next=appendHousingLifecycle(h,100,p,'100-1');
 assert.deepEqual(housingAt(next,100,'hill-side').blocks.map(b=>b.use),['occupied','underused']);
});

test('growth S1–S3: thresholds, misses, resets, the rise year itself; a counter of another setting is rejected', () => {
 const run=(form,seq)=>{const site={};let first=null;seq.forEach(([st,con,c],y)=>{if(stepGrowthD4c2(site,form,st,con,c)&&first===null)first=y;});return {first,site};};
 const ok=n=>Array.from({length:n},()=>[true,false,.95]),miss=[true,false,.85];
 assert.equal(run('s1',ok(22)).first,21);
 // S1: one miss takes one year off: 21 good + 1 miss + 2 good = 22 on the 24th year
 assert.equal(run('s1',[...ok(21),miss,...ok(2)]).first,23);
 assert.equal(run('s1',[...ok(21),[false,false,.95],...ok(21)]).first,null);// structural failure resets
 assert.equal(run('s1',[...ok(21),[true,true,.95],...ok(21)]).first,null);// contraction resets
 assert.equal(run('s1',[...ok(21),[true,true,.95],...ok(22)]).first,43);
 // S2: 22 of the last 30
 assert.equal(run('s2',[...ok(10),...Array(8).fill(miss),...ok(12)]).first,29);
 assert.equal(run('s2',[...ok(10),...Array(9).fill(miss),...ok(12)]).first,null);// 22 of 31 → the window holds 21
 // S3: the 22-year mean ≥ 0.9 and the year itself ≥ 0.9
 assert.equal(run('s3',[...ok(21),[true,false,.95]]).first,21);
 assert.equal(run('s3',[...Array(11).fill([true,false,.96]),...Array(10).fill([true,false,.85]),[true,false,.9]]).first,21);// mean .9068
 assert.equal(run('s3',[...Array(21).fill([true,false,.99]),[true,false,.89]]).first,null);// mean ≥ .9 but the year < .9
 const s={};stepGrowthD4c2(s,'s2',true,false,.95);assert.throws(()=>stepGrowthD4c2(s,'s1',true,false,.95),/another setting/);
 resetGrowthD4c2(s);assert.deepEqual(s,{growthRule:'s2',growthTrail:[]});
 assert.throws(()=>checkGrowthSettingD4c2([{growthRule:'s1'}],'s2'),/another setting/);
 assert.throws(()=>checkGrowthSettingD4c2([{growthRule:'s1'}],'s0'),/another setting/);
 checkGrowthSettingD4c2([{},{growthRule:'s3'}],'s3');
});

test('in a world: R1 reoccupations recomputed independently; B2 holds exactly the build years of a reoccupation or reuse', async () => {
 const policy=P+'r1b2',caps=new Map();let w=await createReviewWorld(5,policy);
 const step=async H=>{while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;
  w=s.pending?await chooseReviewWorld(w,'random',{economy:c=>caps.set(c.year,c)}):await advanceReviewWorld(w,H-s.year,'automatic',{economy:c=>caps.set(c.year,c)});}};
 await step(1800);
 const s=w.terrain.review.state,ev=s.housing.events,sites=['river-bank','hill-side','coast-inlet'];let checked=0;
 for(const e of ev.filter(e=>e.kind==='reoccupied')){
  const i=sites.indexOf(e.after.siteId),u=ev.filter(x=>x.blockId===e.blockId&&x.kind==='underused'&&x.year<e.year).at(-1),last=ev.filter(x=>x.blockId===e.blockId&&x.year<e.year).at(-1);
  const occ=y=>housingAt(s.housing,y,e.after.siteId).blocks.filter(b=>b.condition==='sound'&&b.use==='occupied').length;
  const Pe=observationAt(s.observation,u.year).residents[i].population,P0=observationAt(s.observation,e.year).residents[i].population;
  const O=occ(e.year)-1;// the view after the reoccupation has this block occupied
  const d=caps.get(e.year).economy.districts[i];
  assert.ok(e.year-last.year>=8&&d.coverage>=.92&&d.shortageYears===0&&P0>=900,'conditions '+e.year);
  assert.ok(P0/(O+1)>=Pe/Math.max(1,occ(u.year)),'demand '+e.year);checked++;
 }
 assert.ok(checked>0,'no reoccupation in the control world');
 // B2: in a build year (every 60 years, people ≥ 900), a district with a reoccupation or a reuse gets no new block, and
 // the holds are exactly those years
 let held=0;for(let y=60;y<=1800;y+=60)for(const [i,site] of sites.entries()){
  if(observationAt(s.observation,y).residents[i].population<900)continue;
  const same=ev.filter(e=>e.year===y&&e.after.siteId===site);
  if(same.some(e=>e.kind==='reoccupied'||e.kind==='reused')){held++;assert.ok(!same.some(e=>e.kind==='built'),'built in a held year '+y);}}
 const holds=w.terrain.review.diagnostics.holds;
 assert.equal(sites.reduce((a,site)=>a+(holds[site+':housing:reoccupation-first']??0),0),held);
 const save=await prepareReviewSave(w);const back=await restoreReviewSave(JSON.parse(JSON.stringify(save)));
 assert.equal(JSON.stringify(back.terrain.review.state.housing),JSON.stringify(s.housing));
});

test('save and restore with an S2 counter mid-way; the same seed gives the same history', async () => {
 const go=async(policy,H)=>{let w=await createReviewWorld(9,policy);while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,H-s.year,'automatic');}return w;};
 const a=await go(P+'s2',1200),sites=a.terrain.review.state.observation.sites;
 assert.ok(sites.every(x=>x.growthRule==='s2'&&Array.isArray(x.growthTrail)));
 const restored=await restoreReviewSave(JSON.parse(JSON.stringify(await prepareReviewSave(a))));
 let x=restored,y=a;
 const adv=async w=>{while(w.terrain.review.state.year<1600||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,1600-s.year,'automatic');}return w;};
 x=await adv(x);y=await adv(y);
 assert.equal(JSON.stringify(x.terrain.review.state),JSON.stringify(y.terrain.review.state));
 const b=await go(P+'s2',1200);assert.equal(JSON.stringify(b.terrain.review.state),JSON.stringify(a.terrain.review.state));
});

test('the readers (past housing, records, settlement views, save hash) never run the D4c-2 producer functions', () => {
 // Fact: historical-records and generated-state-review import engine.js, which statically loads every review module
 // (D4a, D4b, D4c-1 and this one), so the module is loaded. A reader must not run it: after the worlds are made, the
 // hook makes its functions throw, and the past observations are read again.
 const code=String.raw`import{registerHooks}from'node:module';
 registerHooks({load(u,c,n){const r=n(u,c);if(!u.endsWith('/recovery-d4c2-review.js'))return r;const s=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8');
  const m=s.replace(/export function (stepGrowthD4c2|resetGrowthD4c2|reoccupyDemand|checkGrowthSettingD4c2)\(([^)]*)\)(:[a-z]+)? \{/g,'$& if(globalThis.__blockD4c2)throw Error("blocked producer $1");');
  if((m.match(/blocked producer/g)??[]).length!==4)throw Error('missing reader guard');return {...r,source:m};}});
 const R=await import(new URL('../dist/story/review-save-d2b.js',BASE).href),{historicalSourceOf,historicalSubjectAt,housingTargetOfRoofPart}=await import(new URL('../dist/story/historical-records.js',BASE).href);
 const {housingAt}=await import(new URL('../dist/story/housing-history.js',BASE).href),{siteAt}=await import(new URL('../dist/story/settlement-history.js',BASE).href);
 const P='hardship-linked+decisions-d2b+episodes-all-d3e+population-d4b-p134-L1-up-C2+recovery-d4c2-',out=[];
 for(const [k,H] of [['r1b2',1800],['s1',1500]]){let w=await R.createReviewWorld(5,P+k);globalThis.__blockD4c2=false;
  while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await R.chooseReviewWorld(w,'random'):await R.advanceReviewWorld(w,H-s.year,'automatic');}
  globalThis.__blockD4c2=true;const s=w.terrain.review.state,src=historicalSourceOf({architecture:w});
  const e=s.housing.events.find(e=>e.kind==='reoccupied');
  if(e){const sub=historicalSubjectAt(src,housingTargetOfRoofPart({blockId:e.blockId}),e.year);out.push(sub.history.at(-1).kind,housingAt(s.housing,e.year-1).blocks.find(b=>b.blockId===e.blockId).use);}
  for(let y=0;y<=H;y+=100)for(const i of [0,1,2])siteAt(s.observation.sites,i,y);
  out.push((await R.prepareReviewSave(w)).historySha256.length);
  try{await R.advanceReviewWorld(w,1,'automatic');out.push('ran');}catch(x){out.push(/blocked producer/.test(String(x))?'blocked':'other');}}
 console.log(out.join(' '));`.replaceAll('BASE',JSON.stringify(import.meta.url));
 // the advance after the block proves the guard is live: the producer does run on a new year
 assert.equal(execFileSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8'}).trim(),'reoccupied underused 64 blocked 64 blocked');
});

test('HL1 changes only the relatedIds of the housing records: the same world otherwise, with A + B too', async () => {
 const go=async(policy,H)=>{let w=await createReviewWorld(5,policy);while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseReviewWorld(w,'random'):await advanceReviewWorld(w,H-s.year,'automatic');}return w.terrain.review.state;};
 const strip=s=>JSON.stringify({...s,history:s.history.map(({relatedIds,...r})=>/^housing-(underused|vacated|reoccupied)$/.test(r.kind??'')?r:{...r,relatedIds})});
 for(const base of [P,BASE.replace('+population-','+weights-d3e-ab+population-')+'+recovery-d4c2-']){
  const a=await go(base+'rp-s1',1800),b=await go(base+'rp-s1-hl1',1800);
  assert.equal(strip(b),strip(a));assert.notEqual(JSON.stringify(b.history),JSON.stringify(a.history));
  const byId=new Map(b.history.map(r=>[r.id,r]));let n=0;
  for(const r of b.history.filter(r=>/^housing-(underused|vacated|reoccupied)$/.test(r.kind))){n++;
   const e=b.housing.events.find(e=>e.causeRecordId===r.id);assert.ok(e&&r.relatedIds?.length===1,r.id);const cited=byId.get(r.relatedIds[0]);
   if(r.kind==='housing-reoccupied'){const u=b.housing.events.filter(x=>x.blockId===e.blockId&&x.kind==='underused'&&x.year<e.year).at(-1);assert.equal(cited.id,u.causeRecordId);}
   else{assert.match(cited.title,/の食糧不足が続く$/);assert.ok(cited.year<=r.year&&cited.title.startsWith(r.title.slice(0,2)));}}
  assert.ok(n>0);
 }
});

test('a save is rejected when its policy names another setting', async () => {
 let w=await createReviewWorld(5,P+'s1');w=await advanceReviewWorld(w,300,'automatic');while(w.terrain.review.state.pending)w=await chooseReviewWorld(w,'random');
 const save=JSON.parse(JSON.stringify(await prepareReviewSave(w)));await restoreReviewSave(save);
 for(const other of [P+'s3',P+'rp-s1',BASE])await assert.rejects(restoreReviewSave({...save,policy:other}),/differs|does not reach/);
});
