import assert from 'node:assert/strict';
import test from 'node:test';
import {createCivilizationV2World,advanceCivilizationV2World} from '../dist/story/civilization-rule-v2.js';
import { siteAt } from '../dist/story/settlement-history.js';

// D5-2a-2 (§28 Q4): checked on the v2 world. Seed 11 records a bridge built (75), damaged (1653) and repaired (1661)
// within 2000 years, so every article kind the expectation names below except reuse/abandonment is exercised.
test('new bridge construction and repair articles describe the recorded bridge in that year', async () => {
  const world = await advanceCivilizationV2World(await createCivilizationV2World(11), 2000, 'automatic');
  const state = world.terrain.review.state;
  assert.equal(state.history.some(event=>event.title==='古い橋が修繕される'),false);
  const built = state.history.filter(event=>event.kind==='building-built'&&event.title.includes('橋'));
  assert.ok(built.length>0);
  const kinds = new Set();
  for(const event of state.history.filter(event=>event.buildingId && event.title.includes('橋'))) {
    kinds.add(event.kind);
    const bridge=siteAt(state.observation.sites,0,event.year).buildings.find(b=>b.id===event.buildingId);
    assert.ok(bridge);
    assert.equal(bridge.kind,'bridge');
    assert.equal(bridge.recordId,event.id);
    assert.ok(bridge.builtYear<=event.year);
    const expected = {
      'building-built':'intact','building-repaired':'intact','building-reused':'intact',
      'building-damaged':'damaged','building-abandoned':'ruined',
    };
    assert.equal(bridge.condition,expected[event.kind]);
    if(event.kind==='building-repaired'){
      const prior=siteAt(state.observation.sites,0,event.year-1).buildings.find(b=>b.id===bridge.id);
      assert.equal(prior.condition,'damaged');
    }
  }
  assert.deepEqual([...kinds].sort(),['building-built','building-damaged','building-repaired'],'the scene was chosen for these kinds');
});
