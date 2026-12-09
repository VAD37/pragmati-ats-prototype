// walk.mjs: runs one user task in headless Chromium and measures the effort it costs.
// Usage and the path file format: see CLAUDE.md in this folder.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROBE = fs.readFileSync(path.join(HERE, 'probe.js'), 'utf8');
const VIEWPORT = { width: 1366, height: 768 };
const LIMITS = { layoutShift: 0.1, longJumpsPerStep: 1, scrollsPerStep: 1, screensPerStep: 2, cold: 2, moveTolerancePx: 8, sameWalkClicks: 1 };

function target(page, t) {
  if (typeof t === 'string') t = { text: t };
  let loc;
  if (t.role) loc = page.getByRole(t.role, { name: t.name, exact: t.exact ?? false });
  else if (t.label) loc = page.getByLabel(t.label, { exact: t.exact ?? false });
  else if (t.placeholder) loc = page.getByPlaceholder(t.placeholder);
  else if (t.text) loc = page.getByText(t.text, { exact: t.exact ?? false });
  else if (t.css) loc = page.locator(t.css);
  else throw new Error(`no way to find ${JSON.stringify(t)}`);
  return t.nth != null ? loc.nth(t.nth) : loc.first();
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(150);
}

async function act(page, a, ctx) {
  const T = (k) => target(page, a[k]);
  if (a.click) { await T('click').click(); }
  else if (a.fill) {
    await T('fill').click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(String(a.value ?? ''));
  } else if (a.select) {
    await T('select').click();
    await T('select').selectOption({ label: a.option });
    ctx.extraClicks++; // choosing the option in the open list is a second click
  } else if (a.upload) {
    // read the control before the click: once files are chosen a screen may rename it ("Choose files" becomes "Add more")
    const isLabel = await T('upload').evaluate((/** @type {Element} */ el) => el.tagName === 'LABEL');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), T('upload').click()]);
    await chooser.setFiles(a.files.map((f) => path.resolve(ctx.pathDir, f)));
    // picking the files in the system dialog; a <label> click already shows as two clicks in the probe (label, then its input)
    if (!isLabel) ctx.extraClicks++;
  } else if (a.press) { await page.keyboard.press(a.press); }
  else if (a.wait) { await T('wait').waitFor({ state: a.gone ? 'hidden' : 'visible', timeout: a.timeout ?? 15000 }); }
  else if (a.expect) {
    const ok = await T('expect').isVisible();
    if (!ok) throw new Error(`expected to see ${JSON.stringify(a.expect)}`);
  } else if (a.goto) { ctx.typedAddresses++; await page.goto(new URL(a.goto, ctx.base).href); }
  else if (a.screen) {
    const layout = await page.evaluate(() => window.ux.layout());
    let mainInView = null;
    if (a.main) {
      const box = await page.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }, await T('main').elementHandle());
      mainInView = box.top >= 0 && box.bottom <= VIEWPORT.height;
    }
    const shot = path.join(ctx.out, `${ctx.slug}--${a.screen}.png`);
    await page.screenshot({ path: shot });
    ctx.screens[a.screen] = { ...layout, main: a.main ?? null, mainInView, shot };
  } else if (a.doubt) { ctx.doubts.push(a.doubt); }
  else if (a.think) { await page.waitForTimeout(a.think); }
  else throw new Error(`unknown action ${JSON.stringify(a)}`);
}

function compareLayouts(now, before) {
  const moves = [];
  for (const [name, scr] of Object.entries(now)) {
    const old = before?.[name];
    if (!old) continue;
    const seen = {};
    const key = (c) => { seen[c.on] = (seen[c.on] ?? 0) + 1; return `${c.on}#${seen[c.on]}`; };
    const oldMap = Object.fromEntries(old.controls.map((c) => [key(c), c]));
    for (const k in seen) delete seen[k];
    for (const c of scr.controls) {
      const o = oldMap[key(c)];
      if (!o) continue;
      const d = Math.round(Math.hypot(c.x - o.x, c.y - o.y));
      if (d > LIMITS.moveTolerancePx) moves.push(`${name}: ${c.on} moved ${d}px`);
    }
  }
  return moves;
}

function judge(r, p, prev) {
  const steps = p.steps ?? 1;
  const c = {};
  const set = (n, pass, why) => { c[n] = { pass, why }; };
  set(1, r.finished && r.doubts.length === 0, r.finished ? `points of doubt ${r.doubts.length}` : `not finished: ${r.error}`);
  const budget = p.budget?.clicks;
  const over = budget != null && r.clicks > budget;
  const up = prev && r.clicks > prev.clicks;
  set(2, budget == null && !prev ? null : !over && !up, `clicks ${r.clicks}${budget != null ? `, budget ${budget}` : ', no budget'}${prev ? `, last round ${prev.clicks}` : ''}`);
  set(3, p.shortest != null ? r.clicks - p.shortest <= LIMITS.cold : null, p.shortest != null ? `cold ${r.clicks}, shortest ${p.shortest}` : 'shortest path not recorded in the path file');
  set(4, r.worstLayoutShift <= LIMITS.layoutShift && r.shiftUnderPointer === 0, `worst shift ${r.worstLayoutShift}, moved under pointer ${r.shiftUnderPointer}`);
  set(5, prev ? r.moves.length === 0 : null, prev ? (r.moves.length ? r.moves.join('; ') : 'no control moved') : 'no last round to compare');
  const travelUp = prev && r.pointerTravelPx > prev.pointerTravelPx;
  set(6, r.longJumps <= LIMITS.longJumpsPerStep * steps && !travelUp, `long jumps ${r.longJumps}, travel ${r.pointerTravelPx}px${prev ? `, last round ${prev.pointerTravelPx}px` : ''}`);
  const hidden = Object.entries(r.screens).filter(([, s]) => s.mainInView === false).map(([n]) => n);
  set(7, hidden.length === 0 && r.scrollGestures <= LIMITS.scrollsPerStep * steps, `scrolls ${r.scrollGestures}${hidden.length ? `, main action below the fold on: ${hidden.join(', ')}` : ''}`);
  const waste = { deadClicks: r.deadClicks, backForward: r.backForward, nativeDialogs: r.nativeDialogs, newTabs: r.newTabs, typedAddresses: r.typedAddresses };
  const wasted = Object.entries(waste).filter(([, v]) => v > 0);
  set(8, wasted.length === 0 && r.screenCount <= LIMITS.screensPerStep * steps, `screens ${r.screenCount}${wasted.length ? ', ' + wasted.map(([k, v]) => `${k} ${v}`).join(', ') : ''}`);
  return c;
}

/** @param {any} r */
export function moveLines(r) {
  const q = (/** @type {any} */ b) => (b ? `${b.x},${b.y} ${b.w}x${b.h}` : '?');
  return (r.pointerMoves ?? []).map((/** @type {any} */ m) => `moved under pointer: <${m.tag}${m.id ? `#${m.id}` : ''}${m.classes ? `.${m.classes.split(/\s+/).join('.')}` : ''}>${m.testid ? ` data-testid=${m.testid}` : ''} "${m.text ?? ''}" ${q(m.before)} -> ${q(m.after)} on ${m.screen}, ${m.msSinceAction}ms after last click or navigation, shift ${m.value}, then clicked ${m.click} at ${m.clickAtMs}ms`);
}

export async function walk(p, opts) {
  const slug = opts.slug ?? p.slug ?? 'walk';
  const out = path.resolve(opts.out ?? path.join(HERE, '../../.agents/local/user-tester/latest'));
  fs.mkdirSync(out, { recursive: true });
  if (opts.reset) execSync(opts.reset, { stdio: 'inherit', shell: true });
  const base = opts.base ?? process.env.UX_BASE ?? p.base;
  if (!base) throw new Error('no address: pass --base, set UX_BASE, or put base in the path file');

  const browser = await chromium.launch({ headless: !opts.headed }).catch(() => chromium.launch({ headless: !opts.headed, channel: 'chrome' })); // system Chrome when the bundled Chromium is missing
  const context = await browser.newContext({
    viewport: VIEWPORT, deviceScaleFactor: 1, locale: p.locale ?? 'en-US',
    ...(opts.video ? { recordVideo: { dir: out, size: VIEWPORT } } : {}),
  });
  await context.addInitScript(PROBE);
  let popups = 0;
  context.on('page', () => { popups++; });
  const page = await context.newPage();
  popups = 0;
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  const ctx = { base, out, slug, pathDir: opts.pathDir ?? process.cwd(), screens: {}, doubts: [], extraClicks: 0, typedAddresses: 0 };
  let finished = true; let error = null; let at = null;
  try {
    await page.goto(new URL(p.start ?? '/', base).href);
    await settle(page);
    await page.evaluate((t) => window.ux.start(t), p.task ?? slug);
    for (const [i, a] of (p.actions ?? []).entries()) {
      at = i;
      await act(page, a, ctx);
      await settle(page);
    }
    at = null;
  } catch (e) { finished = false; error = `action ${at + 1}: ${e.message.split('\n')[0]}`; }
  await page.waitForTimeout(1100); // let the dead-click timers finish
  const probe = await page.evaluate(() => window.ux.stop()).catch(() => null);
  if (opts.shot) {
    await page.screenshot({ path: path.join(out, `${slug}--end.png`) });
  }
  const visible = opts.shot ? await page.evaluate(() => window.ux.layout().controls.filter((c) => !c.belowFold).map((c) => c.on)).catch(() => []) : undefined;
  const video = opts.video ? await page.video()?.path() : undefined;
  await context.close(); await browser.close();

  const pr = probe && typeof probe === 'object' ? probe : {};
  const r = {
    task: p.task ?? slug, step: p.step, userType: p.userType, client: p.client, when: new Date().toISOString(),
    finished, error, doubts: ctx.doubts,
    clicks: (pr.clicks ?? 0) + ctx.extraClicks, keys: pr.keys ?? 0, seconds: pr.seconds,
    pointerTravelPx: pr.pointerTravelPx ?? 0, longJumps: pr.longJumps ?? 0,
    scrollGestures: pr.scrollGestures ?? 0, scrollPx: pr.scrollPx ?? 0,
    screenCount: pr.screens ?? 0, pageLoads: pr.pageLoads ?? 0, backForward: pr.backForward ?? 0,
    deadClicks: pr.deadClicks ?? 0, worstLayoutShift: pr.worstLayoutShift ?? 0, shiftUnderPointer: pr.shiftUnderPointer ?? 0, pointerMoves: pr.pointerMoves ?? [],
    nativeDialogs: pr.nativeDialogs ?? 0, newTabs: (pr.newTabs ?? 0) + popups, typedAddresses: ctx.typedAddresses,
    consoleErrors: errors, clickLog: pr.clickLog ?? [], dialogs: pr.dialogs ?? [],
    screens: ctx.screens, video, visibleNow: visible,
  };
  const prevFile = opts.prev ? path.join(path.resolve(opts.prev), `${slug}.json`) : null;
  const prev = prevFile && fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : null;
  r.moves = compareLayouts(r.screens, prev?.screens);
  r.checks = judge(r, p, prev);
  fs.writeFileSync(path.join(out, `${slug}.json`), JSON.stringify(r, null, 2));
  return r;
}

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2);
    if (['headed', 'video', 'shot'].includes(k)) o[k] = true; else o[k] = argv[++i];
  }
  return o;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const o = args(process.argv.slice(2));
  if (!o._.length) { console.error('usage: node walk.mjs <path.json> [--base URL] [--out DIR] [--prev DIR] [--reset CMD] [--shot] [--video] [--headed]'); process.exit(2); }
  let worst = 0;
  for (const file of o._) {
    const p = JSON.parse(fs.readFileSync(file, 'utf8'));
    const slug = path.basename(file, '.json');
    const r = await walk(p, { ...o, slug, pathDir: path.dirname(path.resolve(file)) });
    console.log(`\n${slug}: ${r.finished ? 'finished' : 'NOT FINISHED'}, ${r.clicks} clicks, ${r.screenCount} screens, ${r.scrollGestures} scrolls${r.error ? `\n  ${r.error}` : ''}`);
    for (const [n, c] of Object.entries(r.checks)) {
      console.log(`  check ${n}: ${c.pass === null ? 'n/a ' : c.pass ? 'pass' : 'FAIL'}  ${c.why}`);
      if (n === '4' && c.pass === false) for (const l of moveLines(r)) console.log(`    ${l}`);
    }
    if (r.consoleErrors.length) console.log(`  console errors: ${r.consoleErrors.length}`);
    if (r.visibleNow) console.log(`  on screen now: ${r.visibleNow.join(' | ')}`);
    if (!r.finished) worst = Math.max(worst, 2);
    else if (Object.values(r.checks).some((c) => c.pass === false)) worst = Math.max(worst, 1);
  }
  process.exit(worst);
}
