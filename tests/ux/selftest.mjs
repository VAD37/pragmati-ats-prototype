// selftest.mjs: proves walk.mjs catches what it claims to catch, on fixture pages.
// Run: npm run selftest. Exit 0 = every expectation met.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk, moveLines } from './walk.mjs';
import { measure, watchProgress, langProblem, assertNotError, report, isLocal } from './screen-check.mjs';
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

  // a button that moves under the pointer: the record names it, and the exit code is 1
  const pt = await walk(JSON.parse(fs.readFileSync(path.join(HERE, 'paths/selftest-pointer.json'), 'utf8')), { base, out, slug: 'pointer' });
  const pm = pt.pointerMoves.find((/** @type {{ testid: string }} */ m) => m.testid === 'pay-button');
  expect('pointer page: check 4 fails', pt.checks[4].pass === false && pt.shiftUnderPointer === 1, pt.checks[4].why);
  expect('pointer page: the record names the Pay button, both rectangles, screen and delay', !!pm && pm.tag === 'button' && /pay/.test(pm.classes) && pm.text === 'Pay' && pm.after.y - pm.before.y >= 70 && pm.screen === '/ptr.html' && pm.msSinceAction > 400 && pm.msSinceAction < 2000, JSON.stringify(pm));
  expect('pointer page: a line is printed under check 4', moveLines(pt).some((/** @type {string} */ l) => /data-testid=pay-button "Pay"/.test(l)), moveLines(pt).join(' / '));
  const exitCode = await new Promise((resolve) => {
    const ch = spawn(process.execPath, [path.join(HERE, 'walk.mjs'), path.join(HERE, 'paths/selftest-pointer.json'), '--base', base, '--out', path.join(out, 'exit')], { cwd: HERE });
    let stdout = ''; ch.stdout.on('data', (d) => { stdout += d; });
    ch.on('close', (status) => resolve({ status, stdout }));
  });
  expect('pointer page: walk.mjs exits 1 and prints the move line', exitCode.status === 1 && /moved under pointer: <button/.test(exitCode.stdout), `exit ${exitCode.status}`);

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
  for (const g of ['U1', 'U4', 'U6', 'U7', 'U10', 'U11']) expect(`screen-check clean page: ${g} PASS`, good[g]?.pass === true, good[g]?.text);
  expect('screen-check clean page: disabled and inert primaries are not counted', /^1 primary/.test(good.U4?.text ?? ''), good.U4?.text);
  const noIcon = await rowsFor('screen-noicon.html');
  expect('U11: a primary button without an icon FAILS', noIcon.U11?.pass === false && /primary without icon/.test(noIcon.U11.text), noIcon.U11?.text);
  expect('U11: clean page passes', good.U11?.pass === true, good.U11?.text);
  const scUp = { ...sc, id: 'upload' };
  const rowsUp = async (/** @type {string} */ f) => { await page.goto(`${base}/${f}`); const rows = await measure(spec, scUp, page, path.join(out, f + '.png'), { lang: 'en' }); return Object.fromEntries(rows.map((r) => [r.gate, r])); };
  const noPanel = await rowsUp('screen-import-none.html');
  expect('U11: the upload screen with no import panel FAILS', noPanel.U11?.pass === false && /no \.import-panel/.test(noPanel.U11.text), noPanel.U11?.text);
  const zeroRows = await rowsUp('screen-import-zero.html');
  expect('U11: an import panel with zero rows FAILS', zeroRows.U11?.pass === false && /no \.import-row/.test(zeroRows.U11.text), zeroRows.U11?.text);
  const emptySvg = await rowsUp('screen-import-emptysvg.html');
  expect('U11: an empty svg does not count as an icon', emptySvg.U11?.pass === false && /1 import row\(s\) without icon/.test(emptySvg.U11.text), emptySvg.U11?.text);
  const longImp = await rowsFor('screen-import-long.html');
  expect('U11: a 25-word import panel FAILS', longImp.U11?.pass === false && /import panel 25 words, cap 10/.test(longImp.U11.text), longImp.U11?.text);
  const bareImp = await rowsFor('screen-import-bare.html');
  expect('U11: an import row without an icon FAILS', bareImp.U11?.pass === false && /1 import row\(s\) without icon/.test(bareImp.U11.text), bareImp.U11?.text);
  await page.goto(`${base}/screen-import-long.html`);
  const longVi = Object.fromEntries((await measure(spec, sc, page, path.join(out, 'long-vi.png'), { lang: 'vi' })).map((r) => [r.gate, r]));
  expect('U11: the same panel FAILS in vi at cap 15', longVi.U11?.pass === false && /cap 15/.test(longVi.U11.text), longVi.U11?.text);
  const spec2 = { ...sc, id: 'layout', cvPreview: false, primaryName: '^Upload', tier1: [{ label: 'Heading', locator: { css: 'h1' } }, { label: 'Far item', locator: { text: 'Far tier-one' } }, { label: 'Not there', locator: { text: 'Never there' } }] };
  await page.goto(`${base}/screen-layout-bad.html`);
  const lay = Object.fromEntries((await measure(spec, spec2, page, path.join(out, 'layout.png'), { lang: 'en' })).map((r) => [r.gate, r]));
  expect('layout bad page: U1 FAIL, below the fold and missing', lay.U1?.pass === false && /below the fold: Far item/.test(lay.U1.text) && /missing: Not there/.test(lay.U1.text), lay.U1?.text);
  expect('layout bad page: U4 FAIL, 2 primaries styled only by --act-fill, one wrong name', lay.U4?.pass === false && /^2 primary/.test(lay.U4.text) && /Other thing/.test(lay.U4.text), lay.U4?.text);
  expect('layout bad page: U7 FAIL on scrollWidth and contrast at 16 px', lay.U7?.pass === false && /scrollWidth 2016/.test(lay.U7.text) && /contrast 2\./.test(lay.U7.text), lay.U7?.text);
  const noTab = Object.fromEntries((await measure(spec, { ...spec2, cvPreview: true }, page, path.join(out, 'notab.png'), { lang: 'en' })).map((r) => [r.gate, r]));
  expect('no CV tab: U10 FAIL, not a silent pass', noTab.U10?.pass === false && /no "Read the CV" tab/.test(noTab.U10.text), noTab.U10?.text);
  await page.goto(`${base}/screen-leak.html`);
  const leak = Object.fromEntries((await measure(spec, { ...sc, id: 'guest', cvPreview: false, noLeak: true }, page, path.join(out, 'leak.png'), { lang: 'en' })).map((r) => [r.gate, r]));
  expect('leak page: S-leak FAIL on @ and a phone number', leak['S-leak']?.pass === false && /@/.test(leak['S-leak'].text) && /phone/.test(leak['S-leak'].text), leak['S-leak']?.text);
  // the progress frame: the starting line and the numbered line both count; no line at all is UNREACHED, never a pass
  const psc = spec.screens.find((/** @type {{ id: string }} */ x) => x.id === 'progress');
  await page.goto(`${base}/screen-progress-start.html`);
  const w1 = await watchProgress(page, psc, spec, path.join(out, 'progress-start.png'), 4000);
  expect('progress: the starting line "Reading 12 CVs…" is the tier-1 item', w1.shot && [...w1.seen].some((x) => /^Reading line/.test(x)) && ![...w1.seen].includes('N still reading'), [...w1.seen].join(' | '));
  await page.goto(`${base}/screen-progress-late.html`);
  const w2 = await watchProgress(page, psc, spec, path.join(out, 'progress-late.png'), 4000);
  expect('progress: the numbered line that arrives late is waited for, with "still reading"', w2.shot && [...w2.seen].some((x) => /^Reading line/.test(x)) && w2.seen.has('N still reading'), [...w2.seen].join(' | '));
  await page.goto(`${base}/screen-progress-late.html?none=1`);
  let noLine = '';
  try { await watchProgress(page, psc, spec, path.join(out, 'progress-none.png'), 1500); } catch (e) { noLine = String(/** @type {Error} */ (e).message); }
  expect('progress: no reading line throws (UNREACHED)', /no reading line/.test(noLine), noLine);
  await page.goto(`${base}/screen-error.html`);
  let threw = '';
  try { await assertNotError(page); } catch (e) { threw = String(/** @type {Error} */ (e).message); }
  expect('error page: a reach step throws, the page is never measured', /did not work/.test(threw), threw);
  const logged = console.log; console.log = () => {};
  const code = report([{ id: 'guest', status: 'unreached', error: 'x', rows: [] }]);
  console.log = logged;
  expect('an unreached screen makes the exit code 2', code === 2, code);
  expect('--lang: only en and vi are accepted (EN, fr, a typo exit 2)', !langProblem('en') && !langProblem('vi') && /must be en or vi/.test(langProblem('EN')) && !!langProblem('fr') && !!langProblem(''), langProblem('EN'));
  expect('a non-local base is not local', isLocal('http://localhost:18730') && isLocal('http://127.0.0.1:1') && !isLocal('https://pragmati-demo.vad37.com'), 'isLocal');
  // budgets only go down: each demo path stays within the flow.md stage sums
  const flow = fs.readFileSync(path.join(HERE, '../../.agents/ux/flow.md'), 'utf8');
  const bud = [...flow.matchAll(/Budget \*\*(\d+)\*\*/g)].map((m) => Number(m[1]));
  const sums = { 1: bud[0] ?? 0, 2: (bud[0] ?? 0) + (bud[1] ?? 0) + (bud[2] ?? 0), 3: 0, 4: 0, 5: (bud[0] ?? 0) + 2 + (bud[6] ?? 0), 6: (bud[0] ?? 0) + 2 + (bud[8] ?? 0) };
  sums[3] = sums[2] + (bud[3] ?? 0); sums[4] = sums[3] + (bud[4] ?? 0);
  for (const f of fs.readdirSync(path.join(HERE, 'paths')).filter((x) => /^demo-\d/.test(x))) {
    const n = /** @type {1|2|3|4|5|6} */ (Number(f[5]));
    const pf = JSON.parse(fs.readFileSync(path.join(HERE, 'paths', f), 'utf8'));
    expect(`${f}: budget ${pf.budget.clicks} is within the flow.md sum ${sums[n]}`, pf.budget.clicks <= sums[n], pf.budget.clicks);
  }
  await browser.close();
} finally {
  server.close();
}
console.log(bad ? `\n${bad} expectation(s) not met` : '\nall expectations met');
process.exit(bad ? 1 : 0);
