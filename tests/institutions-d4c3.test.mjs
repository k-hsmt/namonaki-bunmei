import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {INSTITUTION_SETTINGS_D4C3,supportsD4c3,institutionLives,previousLossRecord} from '../dist/story/institution-rules.js';
import {supportsOf,INDICATOR_SETTINGS_D4A} from '../dist/story/indicator-support.js';
import {legacyNames} from '../dist/story/engine.js';
import {siteAt} from '../dist/story/settlement-history.js';
import {links} from '../dist/story/regional-economy.js';
import {createRuleWorld,advanceRuleWorld,chooseRuleWorld} from './helpers/rule-world.mjs';

// Issue #40 D4c-3: the institutions' ageing by carriers, the supports, P2 and I3 (docs/issue40-d4c3-design.md §9). D5-1b: I3
// (production ageing, the re-formation's link to the loss) is part of civilization-rule-v2; the worlds are its production
// worlds. The worlds of I2 (ageing by carriers), its controlled cases (ctl-*), P2, and the comparisons of I3 with the rule
// without it were removed with the review worlds, and so were the review saves (v11, D5-3a).
const XKC=INDICATOR_SETTINGS_D4A.xkc;
const run=async(H,seed=5,obs={})=>{let w=await createRuleWorld(seed);
 while(w.terrain.review.state.year<H||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random',obs):await advanceRuleWorld(w,H-s.year,'automatic',obs);}return w;};
const observed=async(H,seed=5)=>{const receipts=[],caps=new Map();const w=await run(H,seed,{indicators:r=>receipts.push(r),economy:x=>caps.set(x.year,x)});return {w,s:w.terrain.review.state,years:receipts.filter(r=>r.kind==='year'),caps};};
// the institutions existing at the end of `year` (the same reconstruction as the past view of main.ts)
const legaciesAt=(log,year)=>{const m=new Map();for(const e of log.filter(e=>e.year<=year)){if(e.action==='lost')m.delete(e.kind);else m.set(e.kind,e.strength);}return m;};

// D5-1b: only I3 remains. The tests of the unadopted ageing by carriers (I1, I2-zero, I2-slow, the controlled carriers),
// the other supports (T0x, T1, Kt, K1, K2, Ka0, Xa0) and the stage C combinations went with them.
test('the setting: I3 alone', () => {
 assert.deepEqual(Object.keys(INSTITUTION_SETTINGS_D4C3),['i3']);
 assert.deepEqual(INSTITUTION_SETTINGS_D4C3.i3,{id:'i3',links:'i3'});
});

test('supports: I3 reads the same exchange and knowledge as xkc; it needs xkc', () => {
 const i={tradeShare:.3,tradeNetwork:.4,archive:.5,practicesActive:3,practiceSites:{granary:0,council:0,archive:1/3},coverage:1,cohesion:70};
 for(const a of [0,.2,.5,1])for(const t of [0,.1,.3,.6])for(const n of [0,.4,1]){const x={...i,archive:a,tradeShare:t,tradeNetwork:n},d=supportsD4c3(x,XKC),xkc=supportsOf(x,XKC);
  assert.equal(d.exchange,xkc.exchange);assert.equal(d.knowledge,xkc.knowledge);assert.deepEqual(d.knowledgeParts,{archive:30*a,trade:30*Math.min(1,t/.5),base:40,floor:40});}
 // the floor of xkc never binds: the constant 40 is inside the formula (max(40, x + 40) = x + 40 for x ≥ 0)
 for(const a of [0,.2,1])for(const t of [0,.1,.6])assert.equal(supportsOf({...i,archive:a,tradeShare:t},XKC).knowledge,30*a+30*Math.min(1,t/.5)+40);
 assert.throws(()=>supportsD4c3(i,{...XKC,floorKnowledge:0}),/xkc/);
});

test('in a world: carriers and inputs recomputed from the ledger and the economy; one draw per institution a year; outcomes match the log', async () => {
 const {s,years,caps}=await observed(1500);
 let checked=0,draws=0;
 for(const r of years){if(!r.institutionInputs)continue;const y=r.year,q=r.institutionInputs;
  const sites=[0,1,2].map(i=>siteAt(s.observation.sites,i,y-1)),inh=sites.map(v=>!!v?.inhabited);
  const pr=k=>sites.some(v=>v?.inhabited&&v.practices.some(p=>p.kind===k&&p.active));
  const intact=(i,k)=>inh[i]?sites[i].buildings.filter(b=>b.kind===k&&b.condition==='intact').length:0;
  const cap=caps.get(y-1);assert.ok(cap,'economy of the year before');
  const agreements=links.filter(({from,to},j)=>cap.routes[j].agreementRecord&&!cap.routes[j].blocked&&inh[from]&&inh[to]).length;
  const marketRoutes=links.filter(({from,to},j)=>!cap.routes[j].blocked&&intact(from,'market')&&intact(to,'market')).length;
  assert.deepEqual(q.inhabited,inh);assert.deepEqual(q.practice,{granary:pr('granary'),council:pr('council'),archive:pr('archive')});
  assert.equal(q.agreements,agreements);assert.equal(q.marketRoutes,marketRoutes);
  assert.equal(q.marketDistricts,[0,1,2].filter(i=>intact(i,'market')).length);assert.equal(q.workshops,[0,1,2].reduce((a,i)=>a+intact(i,'workshop'),0));
  assert.deepEqual(q.carriers,{granary:pr('granary'),council:pr('council'),archive:pr('archive'),trade_network:agreements>0||marketRoutes>0});
  // exactly the institutions existing at the start of the year, one draw each; I3 keeps production's ageing (no carrier)
  const existing=legaciesAt(s.memory.log,y-1);
  assert.deepEqual(r.ageing.map(a=>a.kind).sort(),[...existing.keys()].sort(),'year '+y);
  for(const a of r.ageing){assert.equal(a.before,existing.get(a.kind));assert.equal(a.rule,'production');assert.equal(a.carrier,null);draws++;
   const hit=a.draw<a.chance,e=s.memory.log.filter(e=>e.year===y&&e.kind===a.kind&&(e.action==='weakened'||e.action==='lost')&&/長年の維持|維持する人々が減り/.test(e.reason));
   assert.equal(e.length,hit?1:0,`${y} ${a.kind}`);if(hit){assert.equal(e[0].strength,Math.max(0,a.before-a.loss));assert.equal(a.after,e[0].strength);}}
  checked++;}
 assert.ok(checked>1400&&draws>0,`${checked} ${draws}`);
});

test('institutions and practices stay independent; a re-formation is never automatic', async () => {
 // D5-1b: on the production world of seed 7 (was the base world of seed 7 and the I2 world of seed 4)
 const {s,years}=await observed(3000,7),lives=institutionLives(s,legacyNames);
 let practiceOnly=0,institutionOnly=0;
 for(const r of years){if(!r.institutionInputs)continue;const ex=legaciesAt(s.memory.log,r.year-1);
  for(const k of ['granary','council','archive']){const p=r.institutionInputs.practice[k];if(p&&!ex.has(k))practiceOnly++;if(!p&&ex.has(k))institutionOnly++;}}
 assert.ok(practiceOnly>0,`practice-only years: ${practiceOnly}, institution-only years: ${institutionOnly}`);
 // a re-formation's year has an event of a mapped kind or a choice, and its reason is not ageing
 for(const l of lives.filter(l=>l.previousLossId)){const e=s.memory.log.find(e=>e.year===l.from&&e.kind===l.kind&&e.action==='formed');assert.doesNotMatch(e.reason,/維持する人々が減り|長年の維持/);
  assert.ok(s.history.some(h=>h.year===l.from&&h.id!==l.id&&(h.tag==='選択'||h.kind&&!h.kind.startsWith('legacy-'))),l.id);}
 // a practice's end never cites an institution's record (society.ts reads no institution: population, strain, emptying)
 const legacyIds=new Set(s.history.filter(h=>h.tag==='継承').map(h=>h.id));
 for(const h of s.history.filter(h=>/が途絶える$/.test(h.title)))assert.ok(!(h.relatedIds??[]).some(id=>legacyIds.has(id)),h.id);
});

test('institution lives: each formation and loss matches one chronicle record; past observation up to the year', async () => {
 for(const policy of ['civilization-rule-v2']){
  let w=await createRuleWorld(3);const snaps=[];
  for(let y=250;y<=2500;y+=250){while(w.terrain.review.state.year<y||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await chooseRuleWorld(w,'random'):await advanceRuleWorld(w,y-s.year,'automatic');}
   const s=w.terrain.review.state;snaps.push({y:s.year,legacies:Object.fromEntries(Object.entries(s.memory.legacies).map(([k,v])=>[k,v.strength]))});}
  const s=w.terrain.review.state,lives=institutionLives(s,legacyNames);
  assert.ok(lives.length>5);
  // IDs are the formation records, unique; a loss record is the one of its year with its title
  assert.equal(new Set(lives.map(l=>l.id)).size,lives.length);
  for(const l of lives){const f=s.history.find(h=>h.id===l.id);assert.equal(f.kind,'legacy-formed-'+l.kind);assert.equal(f.year,l.from);
   if(l.lossId){const x=s.history.find(h=>h.id===l.lossId);assert.equal(x.title,legacyNames[l.kind]+'が失われる');assert.equal(x.year,l.to);}}
  // same-year loss and re-formation: ageing runs before the event, so the loss record comes first and both match
  const same=lives.filter(l=>l.previousLossId&&s.history.find(h=>h.id===l.previousLossId).year===l.from);
  for(const l of same)assert.ok(s.history.findIndex(h=>h.id===l.previousLossId)<s.history.findIndex(h=>h.id===l.id));
  // past observation: the lives open at y, the log reconstruction and the state at y agree; nothing after y is read
  for(const {y,legacies} of snaps){const open=institutionLives(s,legacyNames,y).filter(l=>l.to===null).map(l=>l.kind).sort();
   assert.deepEqual(open,Object.keys(legacies).sort(),policy+' '+y);assert.deepEqual(Object.fromEntries(legaciesAt(s.memory.log,y)),legacies);}
 }
 // a record without its log entry, or a log entry with two records, is rejected
 const s=(await run(800,3)).terrain.review.state,formed=s.history.find(h=>h.kind?.startsWith('legacy-formed-'));
 assert.throws(()=>institutionLives({...s,history:[...s.history,{...formed,id:'x-1'}]},legacyNames),/matches 2/);
 assert.throws(()=>institutionLives({...s,memory:{...s.memory,log:s.memory.log.filter(e=>!(e.year===formed.year&&e.action==='formed'&&'legacy-formed-'+e.kind===formed.kind))}},legacyNames),/./);
});

// D5-1b: I3 was compared here with the rule without it (the same world but the re-formation records); what stays is the link
test('I3: a re-formation record cites the loss it follows, and only a re-formation cites one', async () => {
 for(const seed of [5,9]){
  const sb=(await run(2500,seed)).terrain.review.state;
  const lives=institutionLives(sb,legacyNames);let n=0;
  for(const l of lives){const f=sb.history.find(h=>h.id===l.id);
   if(l.previousLossId){n++;assert.deepEqual(f.relatedIds,[l.previousLossId]);}else assert.equal(f.relatedIds,undefined);}
  assert.ok(n>0);
 }
 // the link is found from the chronicle alone (pure)
 const h=[{id:'1-0',tag:'継承',title:'記録の習慣が根づく',kind:'legacy-formed-archive'},{id:'5-1',tag:'継承',title:'記録の習慣が失われる'},{id:'6-0',tag:'継承',title:'共同の穀物庫が失われる'}];
 assert.equal(previousLossRecord(h,'archive',legacyNames.archive),'5-1');
 assert.equal(previousLossRecord(h.slice(0,1),'archive',legacyNames.archive),undefined);
 assert.equal(previousLossRecord([],'archive',legacyNames.archive),undefined);
});

test('determinism: the same seed twice gives the same world', async () => {
 assert.equal(JSON.stringify((await run(1200,4)).terrain.review.state),JSON.stringify((await run(1200,4)).terrain.review.state));
});

// D5-1b: production worlds of seeds 5 and 9 (were the I2-slow and I3 review worlds of seed 5); the save hash was read too (v11)
test('the readers (past institutions, records) never run the D4c-3 producer functions', () => {
 const code=String.raw`import{registerHooks}from'node:module';
 registerHooks({load(u,c,n){const r=n(u,c);if(!u.endsWith('/institution-rules.js'))return r;const s=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8');
  const m=s.replace(/export function (institutionInputsD4c3|supportsD4c3|previousLossRecord)\(([^)]*)\)(:[^{]+)? ?\{/g,'$& if(globalThis.__blockD4c3)throw Error("blocked producer $1");');
  if((m.match(/blocked producer/g)??[]).length!==3)throw Error('missing reader guard '+(m.match(/blocked producer/g)??[]).length);return {...r,source:m};}});
 const R=await import(new URL('../tests/helpers/rule-world.mjs',BASE).href),{historicalSourceOf}=await import(new URL('../dist/story/historical-records.js',BASE).href);
 const {institutionLives}=await import(new URL('../dist/story/institution-rules.js',BASE).href),{legacyNames}=await import(new URL('../dist/story/engine.js',BASE).href);
 const out=[];
 for(const seed of [5,9]){let w=await R.createRuleWorld(seed);globalThis.__blockD4c3=false;
  while(w.terrain.review.state.year<1500||w.terrain.review.state.pending){const s=w.terrain.review.state;w=s.pending?await R.chooseRuleWorld(w,'random'):await R.advanceRuleWorld(w,1500-s.year,'automatic');}
  globalThis.__blockD4c3=true;const s=w.terrain.review.state;historicalSourceOf({architecture:w});
  for(let y=0;y<=1500;y+=100)out.push(institutionLives(s,legacyNames,y).length>=0?'':'x');
  try{await R.advanceRuleWorld(w,1,'automatic');out.push('ran');}catch(x){out.push(/blocked producer/.test(String(x))?'blocked':'other '+x);}}
 console.log(out.filter(Boolean).join(' '));`.replaceAll('BASE',JSON.stringify(import.meta.url));
 assert.equal(execFileSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8'}).trim(),'blocked blocked');
});
