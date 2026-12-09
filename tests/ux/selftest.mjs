// selftest.mjs: proves walk.mjs catches what it claims to catch, on fixture pages.
// Run: npm run selftest. Exit 0 = every expectation met.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk } from './walk.mjs';
import { measure } from './screen-check.mjs';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const server = http.createServer((req, res) => {
  const f = path.join(HERE, 'fixture', path.basename(new URL(req.url, 'http://x').pathname));
  if (!fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': 'text/html' }).end(fs.readFileSync(f));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ux-selftest-'));
const p = JSON.parse(fs.readFileSync(path.join(HERE, 'paths/selftest.json'), 'utf8'));

let bad = 0;
const expect = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (got ${got})`); if (!ok) bad++; };
try {
  const a = await walk(p, { base, out, slug: 'selftest' });
  expect('walk finishes', a.finished, a.error ?? 'finished');
  expect('6 clicks: 5 buttons and the click into the text box', a.clicks === 6, a.clicks);
  expect('1 dead click', a.deadClicks === 1, a.deadClicks);
  expect('1 browser pop-up', a.nativeDialogs === 1, a.nativeDialogs);
  expect('2 screens', a.screenCount === 2, a.screenCount);
  expect('layout shift over 0.1', a.worstLayoutShift > 0.1, a.worstLayoutShift);
  expect('at least 2 long mouse jumps', a.longJumps >= 2, a.longJumps);
  expect('a scroll to reach Save', a.scrollGestures >= 1, a.scrollGestures);
  expect('Save is below the fold', a.screens.two.mainInView === false, a.screens.two.mainInView);
  expect('keys typed', a.keys >= 14, a.keys);
  for (const n of [1, 2, 4, 6, 7, 8]) expect(`check ${n} fails`, a.checks[n].pass === false, a.checks[n].why);
  expect('check 3 fails: cold 6 is 3 over the shortest path of 3', a.checks[3].pass === false, a.checks[3].why);
  expect('check 5 not measured without a last round', a.checks[5].pass === null, a.checks[5].why);

  const b = await walk({ ...p, start: '/one.html?move=1' }, { base, out: path.join(out, 'next'), slug: 'selftest', prev: out });
  expect('second round: Add job moved 40px is caught', b.checks[5].pass === false && /Add job moved 40px/.test(b.checks[5].why), b.checks[5].why);

  const c = await walk(JSON.parse(fs.readFileSync(path.join(HERE, 'paths/selftest-clean.json'), 'utf8')), { base, out, slug: 'clean', shot: true });
  expect('clean page: 2 clicks, no dead clicks', c.clicks === 2 && c.deadClicks === 0, `${c.clicks} clicks, ${c.deadClicks} dead`);
  for (const n of [1, 2, 3, 4, 6, 7, 8]) expect(`clean page: check ${n} passes`, c.checks[n].pass === true, c.checks[n].why);
  expect('clean page: end screenshot and visible controls', fs.existsSync(path.join(out, 'clean--end.png')) && c.visibleNow.length > 0, c.visibleNow.join(' | '));

  // screen-check on the two screen fixtures
  const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'screens.json'), 'utf8'));
  const sc = { id: 'fixture', contract: '', persona: '', route: '', clickBudget: 1, primary: 'Upload 3 files', cvPreview: true, tier1: [{ label: 'Heading', locator: { css: 'h1' } }, { label: 'Upload button', locator: { role: 'button', name: '^Upload 3' } }], neverShown: ['\\brun\\b'] };
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  const page = await (await browser.newContext({ viewport: spec.viewport })).newPage();
  const rowsFor = async (/** @type {string} */ f) => { await page.goto(`${base}/${f}`); const rows = await measure(spec, sc, page, path.join(out, f + '.png'), { lang: 'en' }); return Object.fromEntries(rows.map((r) => [r.gate, r])); };
  const bad = await rowsFor('screen-bad.html');
  expect('screen-check bad page: U4 FAIL with 2 primaries', bad.U4?.pass === false && /^2 primary/.test(bad.U4.text), bad.U4?.text);
  expect('screen-check bad page: U6 FAIL on the word run', bad.U6?.pass === false && /run/i.test(bad.U6.text), bad.U6?.text);
  expect('screen-check bad page: U7 FAIL on 11px text', bad.U7?.pass === false && /font 11px/.test(bad.U7.text), bad.U7?.text);
  expect('screen-check bad page: U10 FAIL on the download link', bad.U10?.pass === false, bad.U10?.text);
  expect('screen-check bad page: U1 PASS', bad.U1?.pass === true, bad.U1?.text);
  const good = await rowsFor('screen-clean.html');
  for (const g of ['U1', 'U4', 'U6', 'U7', 'U10']) expect(`screen-check clean page: ${g} PASS`, good[g]?.pass === true, good[g]?.text);
  expect('screen-check clean page: disabled and inert primaries are not counted', /^1 primary/.test(good.U4?.text ?? ''), good.U4?.text);
  await browser.close();
} finally {
  server.close();
}
console.log(bad ? `\n${bad} expectation(s) not met` : '\nall expectations met');
process.exit(bad ? 1 : 0);
