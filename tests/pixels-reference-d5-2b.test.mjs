// Issue #40 D5-2b-0 (docs/issue40-d5-design.md §30.3, §31): the fixed pixel reference is only read by tests and CI.
// Drawing the scenes needs Chromium and about a minute (scripts/audit-issue40-d5-2b-pixels.mjs MODE=check); this test checks
// the committed reference itself and that nothing updates it automatically.
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const ref=JSON.parse(await readFile('tests/fixtures/issue40-d5-2b-pixels.json','utf8'));
const script=await readFile('scripts/audit-issue40-d5-2b-pixels.mjs','utf8'),ci=await readFile('.github/workflows/ci.yml','utf8');
const C=JSON.parse(await readFile('tests/fixtures/issue40-d5-reference/C.json','utf8'));

test('the reference covers the reference C worlds with three frames per scene and its own digest',()=>{
 assert.deepEqual(ref.conditions.cases,C.conditions.cases.map(({id,seed})=>({id,seed})));
 const frames=['still','motion0','motion2.5'];assert.ok(ref.scenes.length>=63);
 for(const s of ref.scenes){assert.deepEqual(Object.keys(s.frames).sort(),[...frames].sort());for(const k of frames)assert.match(s.frames[k],/^[0-9a-f]{64}$/);
  assert.ok(Number.isSafeInteger(s.year)&&s.year>=0&&s.year<=3000);assert.ok([0,1,2].includes(s.site));assert.ok(s.reason.length>0);}
 assert.equal(new Set(ref.scenes.map(s=>s.id)).size,ref.scenes.length);
 for(const c of ref.conditions.cases)assert.equal(ref.scenes.filter(s=>s.case===c.id&&s.moment!=='supplement').length,9);
 assert.equal(ref.sha256,createHash('sha256').update(JSON.stringify({conditions:ref.conditions,scenes:ref.scenes.map(s=>[s.id,s.frames])})).digest('hex'));
 assert.ok(ref.worlds.every(w=>w.unchanged),'drawing left every world unchanged when recorded');
 assert.equal(ref.recordedAt.dirty,false);
});

test('only the hand-run record mode writes, never to the committed reference; CI never records',()=>{
 assert.doesNotMatch(script,/writeFile\(\s*FIXTURE/);assert.doesNotMatch(script,/writeFile\([^)]*issue40-d5-reference/,'never writes the A/B/C references');
 for(const m of script.matchAll(/writeFile\(([^,]+),/g))assert.match(m[1],/OUT|png/,'writes only under PIXELS_OUT: '+m[1]);
 assert.match(script,/MODE==='check'/);
 assert.doesNotMatch(ci,/audit-issue40-d5-2b-pixels[^\n]*MODE=record|MODE=record[^\n]*audit-issue40-d5-2b-pixels/);
 assert.doesNotMatch(ci,/MODE:\s*record/);
});
