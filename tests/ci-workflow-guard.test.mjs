/**
 * Issue #40 D5-2a-2 (docs/issue40-d5-design.md §28 Q2): the CI keeps every required verification path of the current
 * specification. It no longer fixes the number of jobs; it checks what each path runs and when.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const config=readFileSync(new URL('../.github/workflows/ci.yml',import.meta.url),'utf8');
const jobsAt=config.indexOf('\njobs:\n');
const blocks=new Map();
for(const m of config.slice(jobsAt).matchAll(/^  ([a-z][a-z0-9-]*):\n/gm))blocks.set(m[1],jobsAt+m.index);
const sorted=[...blocks.entries()].sort((a,b)=>a[1]-b[1]);
const job=name=>{
 const pos=sorted.findIndex(([n])=>n===name);assert.notEqual(pos,-1,'Missing CI job '+name);
 return config.slice(sorted[pos][1],pos+1<sorted.length?sorted[pos+1][1]:config.length);
};
const NORMAL="if: needs.scope.outputs.mode == 'full'",FULL="if: github.event_name == 'workflow_dispatch' && inputs.regression == 'full'";
const fixtureBrowser=()=>JSON.parse(readFileSync(new URL('./fixtures/issue40-d5-2b-pixels.json',import.meta.url),'utf8')).environment.browser;
const shardsOf=block=>{const m=block.match(/shard: \[([0-9, ]+)\]/);return m?m[1].split(',').map(Number):null;};

test('CI: normal CI runs on main pushes, PRs to main and every manual run; a manual run can ask for the full regression',()=>{
 assert.match(config,/^  push:\n    branches: \[main\]$/m);
 assert.match(config,/^  pull_request:\n    branches: \[main\]$/m);
 assert.match(config,/^  workflow_dispatch:\n    inputs:\n      regression:/m);
 assert.match(config,/options: \[normal, full\]/);
 assert.match(config,/cancel-in-progress: \$\{\{ github.event_name == 'pull_request' \}\}/);
});

test('CI: the classifier is the fail-closed gate, and only documentation can skip the regression',()=>{
 const scope=job('scope');
 assert.match(scope,/fetch-depth: 0/);
 assert.match(scope,/node --test tests\/ci-scope.test.mjs/);
 assert.match(scope,/node scripts\/ci-scope.mjs/);
 assert.match(config,/CI_FORCE_FULL: \$\{\{ contains\(github.event.pull_request.labels.\*\.name, 'ci:full'\) \}\}/);
 for(const name of ['node','browser','reference-c','save-base','pixels']){const b=job(name);assert.match(b,/^    needs: scope$/m,name);assert.ok(b.includes(NORMAL),name+' must run whenever the scope is full');}
});

test('CI: type check, build and all Node tests',()=>{
 const b=job('node');
 assert.match(b,/run: npm run build/);
 assert.match(b,/run: node --test tests\/\*\.test\.mjs/);
});

test('CI: browser tests on Chromium and WebKit; a missing browser fails and is reported apart from application failures',()=>{
 const b=job('browser');
 assert.match(b,/REQUIRED_BROWSERS: chromium,webkit/);
 assert.match(b,/name: Fetch browsers \(Chromium, WebKit\)\n        run: npx playwright install --with-deps chromium webkit/);
 assert.match(b,/name: Check that the browsers start\n        run: node scripts\/check-browsers-launch.mjs/);
 assert.match(b,/run: node --test tests\/browser\/\*\.test\.mjs/);
 assert.ok(b.indexOf('Fetch browsers')<b.indexOf('Check that the browsers start')&&b.indexOf('Check that the browsers start')<b.indexOf('Browser tests'),'fetch, then launch, then tests');
 const music=readFileSync(new URL('./browser/music.test.mjs',import.meta.url),'utf8');
 assert.match(music,/REQUIRED_BROWSERS/,'the WebKit tests read the required browsers');
 assert.match(music,/browser launch failure \(not an application failure\)/);
});

test('CI: reference C covers every shard and is merged against the committed reference; the save base runs all 21 worlds',()=>{
 const c=job('reference-c'),shards=shardsOf(c);
 assert.ok(shards,'reference C is sharded');
 assert.deepEqual(shards,shards.map((_,i)=>i),'shards 0..n-1');
 assert.match(c,/SET: C\n          MODE: check\n          HISTORY40_D5_SHARD: \$\{\{ matrix.shard \}\}\/\d+/);
 assert.equal(Number(c.match(/HISTORY40_D5_SHARD: \$\{\{ matrix.shard \}\}\/(\d+)/)[1]),shards.length);
 const merge=job('reference-c-merge');
 assert.match(merge,/needs: reference-c/);
 assert.match(merge,new RegExp(`HISTORY40_D5_MERGE: ${shards.length}\\b`));
 const save=job('save-base');
 assert.match(save,/run: node scripts\/audit-issue40-d5-3a-save.mjs\n        env:\n          MODE: check/);
 assert.doesNotMatch(save,/QUICK/);
});

test('CI: the full regression adds references A and B (every shard, merged) and D1a-v2, on a manual full run only',()=>{
 const ab=job('reference-ab'),shards=shardsOf(ab);
 assert.ok(ab.includes(FULL));
 assert.match(ab,/set: \[A, B\]/);
 assert.deepEqual(shards,shards.map((_,i)=>i));
 assert.equal(Number(ab.match(/HISTORY40_D5_SHARD: \$\{\{ matrix.shard \}\}\/(\d+)/)[1]),shards.length);
 assert.match(ab,/MODE: check/);
 const merge=job('reference-ab-merge');
 assert.match(merge,/needs: reference-ab/);
 assert.match(merge,new RegExp(`HISTORY40_D5_MERGE: ${shards.length}\\b`));
 const d1a=job('d1a-v2');
 assert.ok(d1a.includes(FULL));
 assert.match(d1a,/run: node scripts\/audit-issue40-d1a-v2.mjs\n        env:\n          MODE: check/);
 assert.doesNotMatch(d1a,/QUICK/);
});

test('CI: the pixel reference (D5-2b-2 §33 Q7) is checked in the normal CI, unsharded, on Chromium in its recorded environment',()=>{
 const b=job('pixels');
 assert.ok(b.includes(NORMAL));
 assert.match(b,/timeout-minutes: 15\n/);
 assert.doesNotMatch(b,/matrix|shard: \[/,'one run, no shards');
 assert.match(b,/node-version: 22\.23\.5\n/,'the Node of the recorded reference');
 // the Chromium of the reference (Chrome for Testing 158.0.8127.36, digest checked), not the one Playwright 1.62.1 downloads
 assert.match(b,/https:\/\/storage\.googleapis\.com\/chrome-for-testing-public\/158\.0\.8127\.36\/linux64\/chrome-linux64\.zip\n/);
 assert.match(b,/echo "[0-9a-f]{64}  \$RUNNER_TEMP\/chrome-linux64\.zip" \| sha256sum -c -/);
 assert.match(b,/CHROMIUM_PATH=\$RUNNER_TEMP\/chrome-linux64\/chrome/);
 assert.match(b,/grep -F "Chrome for Testing 158\.0\.8127\.36"/);
 assert.ok(b.includes('158.0.8127.36')&&fixtureBrowser()==='chromium 158.0.8127.36','the version of the reference');
 assert.doesNotMatch(b,/webkit|firefox|playwright install (--with-deps )?chromium/i,'Chromium 158 only');
 assert.match(b,/run: node scripts\/audit-issue40-d5-2b-pixels\.mjs\n        env:\n          MODE: check\n          PIXELS_SHARD: 0\/1\n/);
 assert.match(b,/run: node scripts\/audit-issue40-d5-2b-pixels\.mjs\n        env:\n          MODE: check\n          PIXELS_MERGE: 1\n/);
 assert.equal([...b.matchAll(/audit-issue40-d5-2b-pixels\.mjs\n        env:\n          MODE: (\w+)/g)].every(m=>m[1]==='check'),true,'check only');
 assert.doesNotMatch(b,/PIXELS_PERTURB|PIXELS_FIXTURE|QUICK/,'the committed reference, every scene, unaltered');
 assert.ok(b.indexOf('PIXELS_SHARD')<b.indexOf('PIXELS_MERGE'));
 const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')),fixture=JSON.parse(readFileSync(new URL('./fixtures/issue40-d5-2b-pixels.json',import.meta.url),'utf8'));
 assert.equal(pkg.devDependencies?.playwright??pkg.dependencies?.playwright,fixture.environment.playwright,'the Playwright of the reference');
 assert.equal('v22.23.5',fixture.environment.node);assert.equal(fixture.environment.platform,'linux x64');
 assert.equal(fixture.scenes.length,63);assert.equal(fixture.scenes.length*3,189);
 const script=readFileSync(new URL('../scripts/audit-issue40-d5-2b-pixels.mjs',import.meta.url),'utf8');
 assert.match(script,/\['browser','playwright','node','platform'\]\.filter\(k=>fixture\.environment\[k\]!==environment\[k\]\)/,'an environment difference fails');
});

test('CI: references are only checked, never recorded; every script CI runs exists',()=>{
 assert.doesNotMatch(config,/MODE: record|MODE=record/);
 for(const m of config.matchAll(/node (?:--test )?(scripts\/[\w./-]+\.mjs)/g))assert.ok(existsSync(new URL('../'+m[1],import.meta.url)),m[1]+' is missing');
});
