// screen-check.mjs: one command for GATES rows U1, U4, U6, U7, U10, U11 (and the guest no-leak text) on the demo-path screens.
// Usage: node screen-check.mjs --base <url> [--user u_si_recruiter] [--screen <id>...] [--out <dir>] [--lang vi]
//        [--job <url>] [--guest <url> --password <pw>] [--reset] [--live [--write]]   (--reset runs scripts/demo-reset.mjs first and reads its links)
// Exit 0 all PASS, 1 any FAIL, 2 a screen could not be reached. Facts per screen: screens.json. Docs: CLAUDE.md.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/**
 * @typedef {{ role?: string, name?: string, text?: string, css?: string }} Loc
 * @typedef {{ label: string, locator: Loc, optional?: boolean }} Tier1
 * @typedef {{ id: string, contract: string, persona: string, route: string, via?: string, clickBudget: number, primary: string, primaryChoice?: string, primaryMax?: number, primaryMin?: number, primaryName?: string, cvPreview?: boolean, noLeak?: boolean, tier1: Tier1[], neverShown: string[] }} Screen
 * @typedef {{ viewport: { width: number, height: number }, limits: { tier1Max: number, primaryExactly: number, minFontPx: number, minContrast: number, maxCls: number, importWordsMax: number, importWordsMaxVi: number }, screens: Screen[] }} Spec
 * @typedef {{ gate: string, pass: boolean | null, text: string }} Row
 * @typedef {{ id: string, status: 'ok' | 'unreached', error?: string, shot?: string, rows: Row[] }} Result
 * @typedef {{ base: string, user: string, out: string, lang: string, screen: string[], job?: string, guest?: string, password?: string, reset: boolean, live: boolean, write: boolean }} Opts
 */

/** @param {string[]} argv @returns {Opts} */
export function parseArgs(argv) {
  /** @type {Opts} */
  const o = { base: process.env.UX_BASE ?? '', user: 'u_si_recruiter', out: path.join(HERE, '../../.agents/local/user-tester/screen-check'), lang: 'en', screen: [], reset: false, live: false, write: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '';
    const v = () => argv[++i] ?? '';
    if (a === '--base') o.base = v();
    else if (a === '--user') o.user = v();
    else if (a === '--out') o.out = path.resolve(v());
    else if (a === '--lang') o.lang = v();
    else if (a === '--job') o.job = v();
    else if (a === '--guest') o.guest = v();
    else if (a === '--password') o.password = v();
    else if (a === '--reset') o.reset = true;
    else if (a === '--live') o.live = true;
    else if (a === '--write') o.write = true;
    else if (a === '--screen') { while (argv[i + 1] && !argv[i + 1]?.startsWith('--')) o.screen.push(argv[++i] ?? ''); }
  }
  o.base = o.base.replace(/\/$/, '');
  return o;
}

/** @param {import('playwright').Page} page @param {Loc} l */
function locate(page, l) {
  if (l.role) return page.getByRole(/** @type {any} */ (l.role), { name: new RegExp(l.name ?? '', 'i') }).first();
  if (l.text) return page.getByText(new RegExp(l.text, 'i')).first();
  return page.locator(l.css ?? 'body').first();
}

/** Runs inside the page. Returns what the gates need from the DOM. */
function inPage(/** @type {{ primaryChoice: string | null }} */ arg) {
  const probe = document.createElement('i');
  probe.style.background = 'var(--act-fill)';
  document.body.appendChild(probe);
  const actFill = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  /** @param {string} c @returns {[number, number, number, number]} */
  const rgba = (c) => {
    if (!cx) return [0, 0, 0, 1];
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 255) / 255];
  };
  /** @param {[number, number, number, number]} c */
  const lum = (c) => { const f = (/** @type {number} */ v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  /** @param {Element} el */
  const shown = (el) => {
    const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  };
  /** @param {Element} el */
  const bgOf = (el) => {
    /** @type {Element | null} */ let e = el;
    while (e) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== 'none') return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0.95) return c;
      e = e.parentElement;
    }
    return /** @type {[number, number, number, number]} */ ([255, 255, 255, 1]);
  };
  const primaries = [];
  for (const el of document.querySelectorAll('button, a, [role=button]')) {
    if (!shown(el)) continue;
    if (el.closest('[inert], [aria-hidden="true"]')) continue;
    if (/** @type {HTMLButtonElement} */ (el).disabled || el.getAttribute('aria-disabled') === 'true') continue;
    const choice = arg.primaryChoice ? el.matches(arg.primaryChoice) : false;
    const filled = choice || el.classList.contains('primary') || getComputedStyle(el).backgroundColor === actFill;
    if (!filled) continue;
    primaries.push({ icon: [...el.querySelectorAll('svg[aria-hidden="true"]')].some((v) => v.children.length > 0), name: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50), choice });
  }
  let smallest = { px: 999, text: '' };
  /** @type {{ ratio: number, text: string }[]} */ const contrast = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = (n.textContent || '').trim();
    const el = n.parentElement;
    if (!t || !el || !shown(el) || el.closest('script, style, noscript, [aria-hidden="true"]')) continue;
    const s = getComputedStyle(el);
    const px = parseFloat(s.fontSize);
    if (px < smallest.px) smallest = { px, text: t.slice(0, 40) };
    const bg = bgOf(el);
    if (!bg) continue;
    const fg = rgba(s.color);
    const a = fg[3];
    const mix = /** @type {[number, number, number, number]} */ ([fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]);
    const l1 = lum(mix), l2 = lum(bg);
    contrast.push({ ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05), text: t.slice(0, 40) });
  }
  contrast.sort((a, b) => a.ratio - b.ratio);
  const downloads = [...document.querySelectorAll('a[download], a[href$=".pdf"], a[href$=".docx"], a[href$=".doc"], a[href*="/file"], a[href*="download"], iframe[src*=".pdf"], embed')].filter(shown).map((a) => (a.textContent || a.getAttribute('href') || '').trim().slice(0, 40));
  const dlWords = [...document.querySelectorAll('a, button, [role=button]')].filter(shown).map((e) => (e.textContent || '').trim()).filter((t) => /\bdownload\b|tải xuống|tải về/i.test(t)).map((t) => t.slice(0, 40));
  return {
    text: document.body.innerText + '\n' + [...document.querySelectorAll('[placeholder],[title],[aria-label],img[alt],input[value]')].map((e) => [e.getAttribute('placeholder'), e.getAttribute('title'), e.getAttribute('aria-label'), e.getAttribute('alt'), /** @type {HTMLInputElement} */ (e).value].filter(Boolean).join(' ')).join('\n'),
    importPanel: (() => { // U11: words in the import panel (tokens holding a letter or digit) and its rows without an svg
      const p = document.querySelector('.import-panel');
      if (!p || !shown(p)) return null;
      const words = (/** @type {HTMLElement} */ (p).innerText.match(/\S+/g) || []).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      const rows = [...p.querySelectorAll('.import-row')];
      return { words, rows: rows.length, bare: rows.filter((r) => ![...r.querySelectorAll('svg[aria-hidden="true"]')].some((v) => v.children.length > 0)).length };
    })(),
    shortlisted: Boolean(document.querySelector('.cv-sl.on')),
    sentBar: Boolean(document.querySelector('.sb-status')), // the "Sent to ..." status of the shortlist bar
    scrollWidth: document.documentElement.scrollWidth,
    primaries, smallest, worst: contrast.slice(0, 3), downloads: [...new Set([...downloads, ...dlWords])],
    cls: /** @type {any} */ (window).__cls ?? 0,
  };
}

const CLS_INIT = `window.__cls = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) { void e; }`;

export const ERROR_PAGE = /did not load|did not work|went wrong|nothing found|page not found|404|try again\.|không tải được|^không tìm thấy\.?$/im;
/** A reach step is not done until the page is not an error page: throws when one is showing. @param {import('playwright').Page} page */
export async function assertNotError(page) {
  const t = await page.evaluate(() => document.body.innerText);
  const m = ERROR_PAGE.exec(t);
  if (m) throw new Error(`error page on screen: "${m[0]}"`);
}

/** Polls the reading line from the moment it is called (right after the Upload click): notes which tier-1 items showed fully above the fold,
 * shoots the first frame with the line, stops once the contract's first item (the "Reading N CVs…" start line or the numbered line) was seen
 * and a short while more (1.5 s) for the numbered items. The line is found by its `.readline` hook, not by words, so it works in Vietnamese.
 * @param {import('playwright').Page} page @param {Screen | undefined} sc @param {Spec} spec @param {string} shotPath @param {number} [maxMs] */
export async function watchProgress(page, sc, spec, shotPath, maxMs = 25000) {
  const seen = new Set();
  let shot = false;
  let firstAt = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const line = (await page.locator('.readline').count()) > 0 && (await page.locator('.readline').first().isVisible().catch(() => false));
    for (const t of line ? sc?.tier1 ?? [] : []) {
      const loc = locate(page, t.locator);
      const box = (await loc.count()) ? await loc.boundingBox().catch(() => null) : null;
      if (box && box.y >= 0 && box.y + box.height <= spec.viewport.height && (await loc.isVisible().catch(() => false))) seen.add(t.label);
    }
    if (line && !shot) { await page.screenshot({ path: shotPath }); shot = true; firstAt = Date.now(); }
    if (shot && seen.size >= (sc?.tier1.length ?? 1)) break; // every item seen
    if (shot && !line) break;
    if (shot && Date.now() - firstAt > 1500) break;
    await page.waitForTimeout(100);
  }
  if (!shot) throw new Error(`no reading line appeared within ${Math.round(maxMs / 1000)} s of Upload`);
  return { seen, shot };
}

/** @param {Spec} spec @param {Screen} sc @param {import('playwright').Page} page @param {string} shotPath @param {{ lang: string, seen?: Set<string>, shotDone?: boolean }} o @returns {Promise<Row[]>} */
export async function measure(spec, sc, page, shotPath, o) {
  const L = spec.limits;
  if (sc.id !== 'progress') await page.waitForTimeout(1000); // the progress line is short-lived: look at once, no settle wait
  if (!o.shotDone) await page.screenshot({ path: shotPath });
  const d = await page.evaluate(inPage, { primaryChoice: sc.primaryChoice ?? null });
  /** @type {Row[]} */ const rows = [];
  const en = o.lang === 'en';

  // U1: tier-1 locators present and above the fold, at most 3
  /** @type {string[]} */ const missing = [];
  /** @type {string[]} */ const below = [];
  let found = 0;
  await page.evaluate(() => scrollTo(0, 0));
  if (en) {
    for (const t of sc.tier1) {
      if (o.seen) { // a short-lived state: the poll recorded which items were above the fold while it showed
        if (o.seen.has(t.label)) found++; else if (!t.optional) missing.push(t.label);
        continue;
      }
      const loc = locate(page, t.locator);
      const box = (await loc.count()) ? await loc.boundingBox().catch(() => null) : null;
      if (!box || !(await loc.isVisible().catch(() => false))) { if (!t.optional) missing.push(t.label); continue; }
      found++;
      if (box.y < 0 || box.y + box.height > spec.viewport.height) below.push(t.label);
    }
  }
  const u1ok = sc.tier1.length <= L.tier1Max && missing.length === 0 && below.length === 0;
  rows.push({ gate: 'U1', pass: en ? u1ok : null, text: en ? `${found}/${sc.tier1.length} tier-1 above the fold` + (missing.length ? `; missing: ${missing.join(', ')}` : '') + (below.length ? `; below the fold: ${below.join(', ')}` : '') : 'n/a (contract words are English)' });

  // U4: exactly one visible, enabled, non-inert primary (a choice set such as the sign-in cards counts as one)
  const names = d.primaries.map((p) => p.name.slice(0, 32));
  const count = d.primaries.filter((p) => !p.choice).length + (d.primaries.some((p) => p.choice) ? 1 : 0);
  // the job page owes the "Send shortlist" primary when someone is on the shortlist and nothing was sent; otherwise it has none
  const lo = sc.id === 'job' ? (d.shortlisted && !d.sentBar ? 1 : 0) : sc.primaryMin ?? sc.primaryMax ?? L.primaryExactly;
  const hi = sc.primaryMax ?? L.primaryExactly;
  const wrongName = en && sc.primaryName && !sc.primaryChoice ? d.primaries.filter((p) => !new RegExp(sc.primaryName ?? '', 'i').test(p.name)).map((p) => p.name.slice(0, 32)) : [];
  const u4ok = count >= lo && count <= hi && wrongName.length === 0;
  rows.push({ gate: 'U4', pass: u4ok, text: `${count} primary: ${names.join(' | ') || 'none'}${wrongName.length ? `; not the contract's "${sc.primaryName}": ${wrongName.join(' | ')}` : ''}` });

  // U11: every visible primary button holds an aria-hidden svg; the import panel is short and every row has a mark
  const noIcon = d.primaries.filter((p) => !p.choice && !p.icon).map((p) => p.name.slice(0, 32));
  const cap = en ? L.importWordsMax : L.importWordsMaxVi;
  const ip = d.importPanel;
  const u11bad = [];
  if (noIcon.length) u11bad.push(`primary without icon: ${noIcon.join(' | ')}`);
  if (ip && ip.words > cap) u11bad.push(`import panel ${ip.words} words, cap ${cap}`);
  if (sc.id === 'upload' && (!ip || ip.rows === 0)) u11bad.push(ip ? 'import panel has no .import-row' : 'no .import-panel on the upload screen');
  if (ip && ip.bare > 0) u11bad.push(`${ip.bare} import row(s) without icon`);
  rows.push({ gate: 'U11', pass: u11bad.length === 0, text: u11bad.length ? u11bad.join('; ') : `${d.primaries.length ? 'every primary has an icon' : 'no primary'}${ip ? `; import panel ${ip.words} words (cap ${cap}), ${ip.rows} rows with icon` : ''}` });

  // U6: never-shown words in visible text
  const hits = [];
  for (const w of sc.neverShown) { const m = new RegExp(w, 'i').exec(d.text); if (m) hits.push(`"${m[0]}"`); }
  rows.push({ gate: 'U6', pass: en ? hits.length === 0 : null, text: en ? (hits.length ? `hit ${hits.join(', ')}` : 'no hits') : 'n/a (contract words are English)' });

  // U7: no sideways scroll, font floor, contrast, layout shift
  const w3 = d.worst.map((c) => `${c.ratio.toFixed(1)} "${c.text}"`).join('; ');
  const bad = [];
  if (d.scrollWidth > spec.viewport.width) bad.push(`scrollWidth ${d.scrollWidth}`);
  if (d.smallest.px < L.minFontPx) bad.push(`font ${d.smallest.px}px`);
  if ((d.worst[0]?.ratio ?? 21) < L.minContrast) bad.push(`contrast ${d.worst[0]?.ratio.toFixed(1)}`);
  if (d.cls > L.maxCls) bad.push(`cls ${d.cls.toFixed(3)}`);
  rows.push({ gate: 'U7', pass: bad.length === 0, text: `${bad.length ? bad.join(', ') + '; ' : ''}scrollW ${d.scrollWidth}, smallest ${d.smallest.px}px "${d.smallest.text}", cls ${d.cls.toFixed(3)}, worst contrast ${w3}` });

  if (sc.cvPreview) {
    const tab = page.getByTestId('ql-tab-cv');
    let opened = false;
    if (await tab.count()) { await tab.click().catch(() => {}); opened = true; }
    await page.waitForTimeout(800);
    const d2 = await page.evaluate(inPage, { primaryChoice: null });
    if (!opened) rows.push({ gate: 'U10', pass: false, text: 'no "Read the CV" tab to open' });
    else rows.push({ gate: 'U10', pass: d2.downloads.length === 0, text: d2.downloads.length ? `download offered: ${d2.downloads.join(', ')}` : 'no download link in the CV preview' });
  }
  if (sc.noLeak) {
    const leaks = [];
    if (/@/.test(d.text)) leaks.push('"@"');
    const ph = /(\+?\d[\d\s().-]{7,}\d)/.exec(d.text);
    if (ph) leaks.push(`phone-like "${ph[1]}"`);
    rows.push({ gate: 'S-leak', pass: leaks.length === 0, text: leaks.length ? `visible: ${leaks.join(', ')}` : 'no @, no phone-like run' });
  }
  return rows;
}

/** One line of complaint when --lang is not `en` or `vi` (a typo would run the English checks on another language), else ''. @param {string} lang */
export const langProblem = (lang) => (lang === 'en' || lang === 'vi' ? '' : `--lang must be en or vi, got "${lang}"`);

/** @param {string} base */
export const isLocal = (base) => { try { return /^(localhost|127\.0\.0\.1)$/.test(new URL(base).hostname); } catch { return false; } };
/** Screens that create a job, import CVs, shortlist or send: with --live they run only when --write is also given. */
const WRITES = new Set(['criteria', 'upload', 'progress', 'candidate-added', 'send', 'sent']);

/** @param {Opts} o */
export async function run(o) {
  /** @type {Spec} */
  const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'screens.json'), 'utf8'));
  fs.mkdirSync(o.out, { recursive: true });
  if (!isLocal(o.base) && !o.live) { console.error('refusing a non-local base without --live'); process.exit(2); }
  if (o.reset) {
    const txt = execFileSync('node', [path.join(HERE, '../../scripts/demo-reset.mjs'), o.base], { encoding: 'utf8', timeout: 1200000 });
    o.job = /job URL:\s+(\S+)/.exec(txt)?.[1] ?? o.job;
    o.guest = /guest link:\s+(\S+)/.exec(txt)?.[1] ?? o.guest;
    o.password = /guest password:\s+(\S+)/.exec(txt)?.[1] ?? o.password;
  }
  const launch = async () => chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: spec.viewport, deviceScaleFactor: 1, locale: o.lang === 'vi' ? 'vi-VN' : 'en-US' });
  await ctx.addInitScript(CLS_INIT);
  let page = await ctx.newPage();
  const want = (/** @type {string} */ id) => o.screen.length === 0 || o.screen.includes(id);
  /** @type {Result[]} */ const results = [];
  const state = { newJob: '', pick: /** @type {string[]} */ ([]), seen: /** @type {Set<string> | undefined} */ (undefined), shot: false, demoJob: o.job ?? '' };
  const url = (/** @type {string} */ p) => (p.startsWith('http') ? p : o.base + p);
  const clientName = { si: 'Silico', cb: 'Carbon', nr: 'Northwind' }[/** @type {'si'} */ (o.user.split('_')[1] ?? 'si')] ?? 'Silico';
  const byRole = (/** @type {any} */ r, /** @type {RegExp} */ n) => page.getByRole(r, { name: n }).first();

  const seen = (/** @type {import('playwright').Locator} */ l, ms = 15000) => l.first().waitFor({ state: 'visible', timeout: ms });
  /** Each step ends on something only its own screen has. @type {Record<string, () => Promise<void>>} */
  const reach = {
    'sign-in': async () => {
      await ctx.clearCookies();
      await page.goto(url('/sign-in'));
      if (o.lang === 'vi') await page.getByRole('button', { name: 'VI', exact: true }).click();
      await seen(page.locator('.client-card'));
    },
    home: async () => {
      if (!(await page.locator('.client-card').count())) await reach['sign-in']?.();
      await page.locator('.client-card', { hasText: clientName }).first().click();
      await seen(page.locator('a[href="/jobs/new"]')); // the New job link, found by its address
    },
    'new-job': async () => {
      await page.locator('a[href="/jobs/new"]').first().click();
      await seen(page.locator('.nj-picks [role=radio]'));
      await seen(page.getByTestId('create-job'));
    },
    criteria: async () => {
      const pod = (await page.locator('select option').allTextContents()).find((t) => /Lion City|SG Logistics/.test(t));
      if (pod) await page.locator('select').first().selectOption({ label: pod });
      await page.locator('.nj-picks [role=radio]', { hasText: /DevOps Engineer, Platform/ }).first().click();
      await page.getByTestId('create-job').click();
      await seen(page.getByTestId('confirm-criteria'), 120000);
      state.newJob = page.url().replace(/\/(upload)?$/, '');
    },
    upload: async () => {
      const cvs = path.join(HERE, '../../fixtures/cvs/files/silico');
      state.pick = fs.readdirSync(cvs).filter((f) => f.endsWith('.pdf')).slice(0, 40).map((f) => path.join(cvs, f));
      await page.getByTestId('confirm-criteria').click();
      await page.waitForTimeout(2500);
      if (!/\/upload/.test(page.url())) await page.goto(state.newJob + '/upload');
      await page.locator('#cvfiles').setInputFiles(state.pick);
      await seen(page.locator('[data-testid=upload-submit]:not([disabled])'));
    },
    progress: async () => {
      const sc = spec.screens.find((x) => x.id === 'progress');
      await page.getByTestId('upload-submit').click();
      // the reading line is short-lived: poll from the click, note which tier-1 items showed above the fold, shoot the first good frame
      const w = await watchProgress(page, sc, spec, path.join(o.out, 'progress.png'));
      state.seen = w.seen;
      state.shot = w.shot;
    },
    job: async () => {
      if (!state.demoJob) {
        await page.goto(url('/jobs'));
        const href = await page.locator('a', { hasText: /DevOps Engineer \(16 years\)/ }).first().getAttribute('href', { timeout: 10000 });
        state.demoJob = url(href ?? '');
      }
      await page.goto(url(state.demoJob));
      await seen(page.locator('.cvrow-main'), 30000);
    },
    candidate: async () => {
      // the top person who is not on the shortlist yet: the panel then offers "Add to the shortlist"
      const idx = await page.evaluate(() => Math.max(0, [...document.querySelectorAll('.cv-sl')].findIndex((b) => !b.classList.contains('on'))));
      await page.locator('.cvrow-main').nth(idx).click();
      await seen(page.getByTestId('ql-close'));
      await seen(page.locator('[data-testid=ql-shortlist][aria-pressed=false]'));
    },
    'candidate-added': async () => {
      await page.getByTestId('ql-tab-summary').click().catch(() => {});
      await page.locator('[data-testid=ql-shortlist][aria-pressed=false]').click();
      await seen(page.locator('a[href^="mailto:"]'));
      await seen(page.getByTestId('copy'));
    },
    send: async () => {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      await page.getByTestId('send-open').click();
      await seen(page.locator('[role=dialog]'));
      await seen(page.getByTestId('send-confirm'));
    },
    sent: async () => {
      await page.getByTestId('send-confirm').click();
      await seen(page.getByTestId('sent-done'), 30000);
    },
    guest: async () => {
      if (!o.guest || !o.password) throw new Error('no --guest and --password (or --reset)');
      const g = await ctx.newPage();
      await g.goto(url(o.guest));
      await g.locator('input').first().fill(o.password);
      await g.getByTestId('guest-open').click();
      page = g;
      await assertNotError(g);
      await seen(g.getByTestId('guest-send'), 15000);
    },
  };

  const last = Math.max(...spec.screens.map((s, i) => (want(s.id) ? i : -1)));
  for (const [i, sc] of spec.screens.entries()) {
    if (i > last) break;
    /** @type {Result} */
    const r = { id: sc.id, status: 'ok', rows: [] };
    try {
      if (!isLocal(o.base) && !o.write && WRITES.has(sc.id)) throw new Error('writes on a non-local base: add --write');
      await page.evaluate(() => { /** @type {any} */ (window).__cls = 0; }).catch(() => {});
      const go = reach[sc.id];
      if (!go) throw new Error('no reach step for this screen id');
      await go();
      await assertNotError(page);
      if (want(sc.id)) {
        r.shot = path.join(o.out, `${sc.id}.png`);
        r.rows = await measure(spec, sc, page, r.shot, { ...o, ...(sc.id === 'progress' ? { seen: state.seen, shotDone: state.shot } : {}) });
      }
    } catch (e) {
      r.status = 'unreached';
      await page.screenshot({ path: path.join(o.out, `${sc.id}--unreached.png`) }).catch(() => {});
      r.error = String(/** @type {Error} */ (e).message).split('\n')[0];
    }
    if (want(sc.id)) results.push(r);
  }
  await browser.close();
  fs.writeFileSync(path.join(o.out, 'screen-check.json'), JSON.stringify({ base: o.base, job: o.job, guest: o.guest, password: o.password, when: new Date().toISOString(), results }, null, 2));
  return results;
}

/** @param {Result[]} results */
export function report(results) {
  let code = 0;
  console.log('screen      gate    result  detail');
  for (const r of results) {
    if (r.status === 'unreached') { for (const g of ['U1', 'U4', 'U6', 'U7', 'U11']) console.log(`${r.id.padEnd(11)} ${g.padEnd(7)} UNREACHED ${r.error}`); code = 2; continue; }
    for (const row of r.rows) {
      const v = row.pass === null ? 'n/a' : row.pass ? 'PASS' : 'FAIL';
      console.log(`${r.id.padEnd(11)} ${row.gate.padEnd(7)} ${v.padEnd(7)} ${row.text}`);
      if (row.pass === false && code === 0) code = 1;
    }
  }
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const o = parseArgs(process.argv.slice(2));
  if (!o.base) { console.error('usage: node screen-check.mjs --base <url> [--user u] [--screen id...] [--out dir] [--lang vi] [--job url] [--guest url --password pw] [--reset] [--live [--write]]'); process.exit(2); }
  const bad = langProblem(o.lang);
  if (bad) { console.error(bad); process.exit(2); }
  const results = await run(o);
  const code = report(results);
  console.log(`\nshots and screen-check.json in ${o.out}`);
  process.exit(code);
}
