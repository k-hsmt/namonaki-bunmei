/**
 * The recorded RNG phases of the current world (civilization-rule-v2): the bounded draw count the v11 reader re-checks, and
 * the yearly phases the world records (one commit per confirmed year, a continuous RNG chain).
 * Issue #40 D5-2a-2 (docs/issue40-d5-2a2-tests.md §4.2): the audit of the B baseline (`auditBaselineAdvance`) and its
 * comparisons were dropped with the trial; the recorded phases are checked on the v2 world instead.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {SeededRng} from '../dist/engine/rng.js';
import {boundedRngDraws} from '../dist/story/rng-phase-diagnostics.js';
import {createCivilizationV2World,advanceCivilizationV2World,chooseCivilizationV2World} from '../dist/story/civilization-rule-v2.js';

test('bounded RNG diagnostics agree with actual draws, including unsigned wrap',()=>{
 for(const seed of [0,1,42,0xffffffff])for(const n of [0,1,6,64,4096]){
  const rng=new SeededRng(seed);for(let i=0;i<n;i++)rng.next();
  assert.equal(boundedRngDraws(seed,rng.state,4096),n);
 }
 const rng=new SeededRng(42);for(let i=0;i<4097;i++)rng.next();
 assert.throws(()=>boundedRngDraws(42,rng.state,4096));
 for(const args of [[-1,0,64],[0,2**32,64],[0,0,4097],[0,0,1.5]])assert.throws(()=>boundedRngDraws(...args));
});

test('the recorded phases commit every confirmed year once and chain the RNG without a gap',async()=>{
 const origin=await createCivilizationV2World(42),before=JSON.stringify(origin),world=await advanceCivilizationV2World(origin,700,'automatic'),d=world.terrain.economicCoupling;
 assert.equal(JSON.stringify(origin),before);
 const commits=d.phases.filter(p=>p.confirmedAfter>p.confirmedBefore);
 assert.deepEqual(commits.map(p=>p.confirmedAfter),Array.from({length:700},(_,i)=>i+1));
 assert.equal(d.phases[0].rngBefore,origin.terrain.review.state.rngState);assert.equal(d.phases.at(-1).rngAfter,world.terrain.review.state.rngState);
 for(let i=1;i<d.phases.length;i++)assert.equal(d.phases[i-1].rngAfter,d.phases[i].rngBefore);
 for(const p of d.phases)assert.equal(boundedRngDraws(p.rngBefore,p.rngAfter,4096),p.draws);
 assert.ok(d.phases.some(p=>p.pending));assert.ok(d.phases.some(p=>p.phase==='automatic-choice'));
});

test('a pending world records no phase while held; the choice adds one phase without a draw',async()=>{
 const stopped=await advanceCivilizationV2World(await createCivilizationV2World(42),1000,'stop'),last=stopped.terrain.economicCoupling.phases.at(-1);
 assert.ok(stopped.terrain.review.state.pending);assert.equal(last.confirmedBefore,last.confirmedAfter);assert.equal(last.pending,true);
 for(const years of [0,20])assert.deepEqual(await advanceCivilizationV2World(stopped,years,'stop'),stopped);
 const n=stopped.terrain.economicCoupling.phases.length,resumed=await advanceCivilizationV2World(stopped,1,'automatic'),first=resumed.terrain.economicCoupling.phases[n];
 assert.equal(first.phase,'automatic-choice');assert.equal(first.draws,0);
 assert.deepEqual(resumed.terrain.review.state,(await advanceCivilizationV2World(await chooseCivilizationV2World(stopped,'random'),1,'automatic')).terrain.review.state);
});
