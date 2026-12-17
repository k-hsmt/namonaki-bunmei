import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { chromium } from 'playwright';
import { createNewArchitectureWorld } from '../../dist/story/new-world.js';
import { advanceArchitectureWorld } from '../../dist/architecture/production-v1.js';
import { prepareCheckedWorldSave } from '../../dist/story/production-storage.js';
import { architectureProductionSession } from '../../dist/story/world-view.js';
import { chooseWorldSessionAsync } from '../../dist/story/world-session.js';
import { lastObservedYear } from '../../dist/story/civilization-state-read.js';

// Issue #40 D5-2a (docs/issue40-d5-design.md §25): the worlds are current (civilization-rule-v2) worlds in the v11 slot.
// 'migrated pending choice preserves the estimated scene at the migration boundary' (a v0.5 fixture in the v3 slot) is
// removed with the earlier-version readers (§21); refusing earlier slots is checked in h2b-save-load and world-save-v11.
const worldAt = async (seed, years, mode = 'automatic') => advanceArchitectureWorld((await createNewArchitectureWorld(seed)).architecture, years, mode);
const storedOf = async world => (await prepareCheckedWorldSave(world)).stored;

const port = process.env.BROWSER_TEST_PORT ?? '5174';
const origin = `http://127.0.0.1:${port}`;
const saveKey = 'namonaki-story-v11';
const format = new Intl.NumberFormat('ja-JP');
let server;
let browser;

test.before(async () => {
  server = spawn(process.execPath, ['scripts/serve.mjs'], {
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await once(server.stdout, 'data', { signal: AbortSignal.timeout(5000) });
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});

test.after(async () => {
  try {
    await browser?.close();
  } finally {
    server?.kill();
  }
});

async function openSave(t, key, state) {
  const page = await browser.newPage({reducedMotion:'reduce'});
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(origin);
  await page.waitForFunction(() => !document.getElementById('load').disabled, null, { timeout: 120000 });
  await page.evaluate(({ key, state }) => localStorage.setItem(key, state), { key, state });
  await page.locator('#load').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'), null, { timeout: 600000 });
  assert.match(await page.locator('#feedback').textContent(), /保存された歴史を開きました/);
  return page;
}

const decimal = new Intl.NumberFormat('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Issue #29 S2: the status bar shows the confirmed values of the observed year (never a pending draft). */
const confirmedText = state => ['food', 'cohesion', 'knowledge', 'culture'].map(id => `${decimal.format(state[id])} / 100`);
async function assertObservation(page, year, population, pendingYear, metrics) {
  assert.match(await page.locator('#scene-year').textContent(), new RegExp(`^世界暦 ${format.format(year)}年`));
  assert.match(await page.locator('#population').textContent(), new RegExp(`^約 ${format.format(population)} 人`));
  const expectedYear = pendingYear ?? year;
  const pending = pendingYear !== undefined;
  assert.equal(await page.locator('#year').textContent(), `世界暦 ${format.format(expectedYear)}年${pending ? '（未確定）' : ''}`);
  assert.equal(await page.locator('#choice').isVisible(), pending);
  if (metrics) {
    assert.deepEqual(await Promise.all(['food', 'cohesion', 'knowledge', 'culture'].map(id => page.locator(`#${id}`).textContent())), metrics);
  }
}

const populationText = value => `約 ${format.format(Math.round(value))} 人`;
const statusTexts = page => Promise.all(['population', 'food', 'cohesion', 'knowledge', 'culture'].map(id => page.locator(`#${id}`).textContent()));

// Seed 42 stops at its first choice in year 10 (year 9 confirmed). Formerly a v0.4 state stepped to a choice with a
// population effect; no first choice of seed 42 has one under v2, so the resolved year is compared with Node instead.
test('pending choice shows confirmed population through save, reload and resolution', async t => {
  const pending = await worldAt(42, 2000, 'stop'), state = pending.terrain.review.state;
  assert.ok(state.pending);
  const confirmedYear = lastObservedYear(state), pendingYear = state.year;
  assert.ok(confirmedYear < pendingYear);
  const chosen = (await chooseWorldSessionAsync(architectureProductionSession(pending), 0)).state;
  const page = await openSave(t, saveKey, await storedOf(pending));
  assert.match(await page.locator('#scene-year').textContent(), new RegExp(`^世界暦 ${format.format(confirmedYear)}年`));
  assert.equal(await page.locator('#year').textContent(), `世界暦 ${format.format(pendingYear)}年（未確定）`);
  assert.equal(await page.locator('#choice').isVisible(), true);
  const confirmed = await statusTexts(page);
  const canvas = page.locator('#scene');
  const image = await canvas.evaluate(element => element.toDataURL());

  await page.locator('#save').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
  await page.reload();
  await page.locator('#load').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'));
  assert.equal(await page.locator('#year').textContent(), `世界暦 ${format.format(pendingYear)}年（未確定）`);
  assert.deepEqual(await statusTexts(page), confirmed, 'the bar keeps the last confirmed year (never a pending draft)');
  assert.equal(await canvas.evaluate(element => element.toDataURL()), image);

  await page.locator('#options button').nth(0).click();
  await page.waitForFunction(() => !document.getElementById('choice').checkVisibility());
  assert.equal(chosen.year, pendingYear);
  assert.match(await page.locator('#scene-year').textContent(), new RegExp(`^世界暦 ${format.format(pendingYear)}年`));
  assert.equal(await page.locator('#population').textContent(), populationText(chosen.population));
});

// Seed 7, 54 years: the last record (54-22, the river-bank field repaired) is linked to its cause 46-20 (the field damaged).
test('a regional event opens its linked cause in the year it was recorded', async t => {
  const world = await worldAt(7, 54), state = world.terrain.review.state;
  const event = state.history.at(-1);
  const cause = state.history.find(record => record.id === event.relatedIds?.[0]);
  assert.ok(cause);
  const page = await openSave(t, saveKey, await storedOf(world));
  assert.equal(await page.locator('#headline').textContent(), event.title);
  await page.locator('#causes').getByRole('button', { name: new RegExp(cause.title) }).click();
  assert.equal(await page.locator('#headline').textContent(), cause.title);
  assert.equal(await page.locator('#scene-year').textContent(), `世界暦 ${format.format(cause.year)}年`);
  await page.locator('#return-now').click();
  assert.equal(await page.locator('#headline').textContent(), event.title);
});

test('the same location and year show identical building pixels after switching sites and reloading', async t => {
  const page = await openSave(t, saveKey, await storedOf(await worldAt(42, 550)));
  const rewind = page.locator('#rewind-year');
  const rewindTo500 = () => rewind.evaluate(el => {
    el.value = '500';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await rewindTo500();
  const canvas = page.locator('#scene');
  const picture = () => canvas.evaluate(el => el.toDataURL());
  const river = await picture();
  const chooser = page.locator('#site-select');
  await chooser.selectOption('1');
  assert.match(await page.locator('#scene-phase').textContent(), /丘陵/);
  const hills = await picture();
  assert.notEqual(hills, river);
  await page.locator('#save').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'));
  await page.reload();
  await page.locator('#load').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'));
  await rewindTo500();
  await chooser.selectOption('1');
  assert.equal(await picture(), hills);
  assert.equal(await page.locator('#scene-year').textContent(), '世界暦 500年');
});

test('Chromium can save and reload a 10,000-year history', { timeout: 1800000 }, async t => {
  const world = await worldAt(42, 10000), state = world.terrain.review.state;
  const page = await openSave(t, saveKey, await storedOf(world));
  await page.evaluate(key=>localStorage.removeItem(key),saveKey);
  await page.locator('#save').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('ブラウザに保存しました'), null, { timeout: 600000 });
  assert.match(await page.locator('#feedback').textContent(), /ブラウザに保存しました/);
  await page.reload();
  await page.locator('#load').click();
  await page.waitForFunction(()=>document.getElementById('feedback').textContent.includes('保存された歴史を開きました'), null, { timeout: 600000 });
  assert.match(await page.locator('#feedback').textContent(), /保存された歴史を開きました/);
  assert.match(await page.locator('#scene-year').textContent(), /^世界暦 10,000年/);
  assert.equal(await page.locator('#population').textContent(), populationText(state.population));
  const rewind=page.locator('#rewind-year');
  await rewind.evaluate(el=>{
    el.value='500';
    el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.equal(await page.locator('#scene-year').textContent(),'世界暦 500年');
});
