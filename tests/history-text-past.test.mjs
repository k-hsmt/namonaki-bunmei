/**
 * Issue #40 D5-2c-2 (instructions §6.5): past observation. A world stopped at year Y and the same world carried on to a
 * later year show the same display for every record of year ≤ Y: title, body, causes, citations and their kinds, the
 * ledger-derived parts (housing counts, the state before a repair) and the E1 background at Y.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewArchitectureWorld} from '../dist/story/new-world.js';
import {advanceArchitectureWorld} from '../dist/architecture/production-v1.js';
import {associationsE1,e1RoleOf} from '../dist/story/association-e1.js';
import {e1BackgroundView} from '../dist/ui/e1-background-model.js';
import {HistoryText} from '../dist/ui/history-text.js';

const stateOf=w=>w.terrain.review.state;
test('a record reads the same in the world stopped at its year and in a later world observing that year',async()=>{
 const Y=700,stopped=await advanceArchitectureWorld((await createNewArchitectureWorld(3)).architecture,Y,'automatic');
 const later=await advanceArchitectureWorld(stopped,Y+500,'automatic');
 const a=stateOf(stopped),b=stateOf(later);assert.ok(b.history.length>a.history.length,'the later world has later records');
 const A=new HistoryText(a.history,a.housing?.events),B=new HistoryText(b.history,b.housing?.events);
 let converted=0,relations=0,backgrounds=0;
 const ea=associationsE1(a,Y),eb=associationsE1(b,Y),byA=new Map(a.history.map(r=>[r.id,r]));
 for(const r of a.history){const q=b.history.find(x=>x.id===r.id);assert.deepEqual(q,r,'the canonical record is the same');
  assert.deepEqual(B.text(q),A.text(r),r.id);assert.deepEqual(B.relations(q),A.relations(r),r.id);converted+=A.text(r).converted?1:0;relations+=A.relations(r).length;
  if(e1RoleOf(r,Y,id=>byA.get(id))){backgrounds++;
   assert.deepEqual(e1BackgroundView(eb,r.id,b.history,Y+500,x=>B.title(x)),{...e1BackgroundView(ea,r.id,a.history,Y,x=>A.title(x)),hint:e1BackgroundView(eb,r.id,b.history,Y+500,x=>B.title(x)).hint},r.id);}
 }
 assert.ok(converted>50&&relations>50&&backgrounds>5,`cases: ${converted} converted, ${relations} citations, ${backgrounds} backgrounds`);
});
