// shots.mjs: sign in once, then screenshot routes or scripted states at several window widths, per world, into one folder.
// Usage: node shots.mjs --base <url> [state-or-route ...] [--widths 390,768,1024,1366,1920] [--worlds a,b] [--theme dark]
//        [--lang vi] [--user u_si_recruiter] [--job /jobs/<id>] [--full] [--out <dir>]
// States: `node shots.mjs --list`; anything starting with "/" is a plain route.
// Files: <out>/<world>-<theme>-<lang>/<state>@<width>.png, plus report.json with horizontal overflow and the smallest text per shot.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HEIGHT = /** @type {Record<number, number>} */ ({ 390: 844, 768: 1024, 1024: 768, 1366: 768, 1920: 1080 });
const DEFAULT_STATES = ['sign-in', 'home', 'jobs', 'job', 'candidate', 'cv', 'send', 'settings'];

/** @param {string[]} argv */
function parse(argv) {
  const o = { base: process.env.UX_BASE ?? 'http://127.0.0.1:5210', states: /** @type {string[]} */ ([]), widths: [390, 768, 1024, 1366, 1920], worlds: /** @type {string[]} */ ([]), theme: 'light', lang: 'en', user: 'u_si_recruiter', job: '', full: false, list: false, out: path.join(HERE, '../../.agents/local/shots') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '';
    const v = () => argv[++i] ?? '';
    if (a === '--base') o.base = v().replace(/\/$/, '');
    else if (a === '--widths') o.widths = v().split(',').map(Number).filter(Boolean);
    else if (a === '--worlds') o.worlds = v().split(',').filter(Boolean);
    else if (a === '--theme') o.theme = v();
    else if (a === '--lang') o.lang = v();
    else if (a === '--user') o.user = v();
    else if (a === '--job') o.job = v();
    else if (a === '--full') o.full = true;
    else if (a === '--list') o.list = true;
    else if (a === '--out') o.out = path.resolve(v());
    else o.states.push(a);
  }
  if (!o.states.length) o.states = DEFAULT_STATES;
  return o;
}

const o = parse(process.argv.slice(2));
/** What each named state shows (the --list output). */
const ABOUT = /** @type {Record<string, string>} */ ({
  'sign-in': 'sign-in page, signed out',
  home: 'Home after sign-in',
  jobs: '/jobs, the jobs table',
  cvs: '/cvs, the CV library',
  shortlists: '/shortlists',
  links: '/links (manager pages; a recruiter may see an empty page)',
  settings: '/settings',
  'new-job': '/jobs/new, the new job form',
  job: 'the demo job (first "DevOps Engineer" on /jobs, or --job <path>): the ranked list',
  candidate: 'job, then the first row opened (candidate drawer, Summary tab)',
  cv: 'candidate, then the "Read the CV" tab (CV page preview)',
  send: 'job, then the send dialog from the shortlist bar',
  upload: 'the demo job\'s upload page',
  account: 'Home with the account menu open (theme, language, look)',
});
if (o.list) {
  for (const [k, v] of Object.entries(ABOUT)) console.log(`${k.padEnd(11)} ${v}`);
  console.log(`${'/<route>'.padEnd(11)} any app route, shown after sign-in`);
  console.log(`default: ${DEFAULT_STATES.join(' ')}`);
  process.exit(0);
}
const clientName = { si: 'Silico', cb: 'Carbon', nr: 'Northwind' }[o.user.split('_')[1] ?? 'si'] ?? 'Silico';
const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, locale: o.lang === 'vi' ? 'vi-VN' : 'en-US', reducedMotion: 'reduce' });
const page = await ctx.newPage();
const url = (/** @type {string} */ p) => (p.startsWith('http') ? p : o.base + p);
const seen = (/** @type {import('playwright').Locator} */ l, ms = 15000) => l.first().waitFor({ state: 'visible', timeout: ms });

/** Browser settings live in localStorage: world, theme, lang. */
async function prefs(/** @type {string} */ world) {
  await page.goto(url('/sign-in'));
  await page.evaluate(([w, th, lg]) => {
    if (w) localStorage.setItem('world', w);
    localStorage.setItem('theme', th ?? 'light');
    localStorage.setItem('lang', lg ?? 'en');
  }, [world, o.theme, o.lang]);
}

async function signIn() {
  await page.goto(url('/sign-in'));
  await seen(page.locator('[data-testid=client-card]'));
  await page.locator('[data-testid=client-card]', { hasText: clientName }).first().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15000 });
}

let demoJob = o.job;
async function job() {
  if (!demoJob) {
    await page.goto(url('/jobs'));
    const a = page.locator('a[href^="/jobs/"]:not([href="/jobs/new"])', { hasText: /DevOps Engineer/ }).first();
    demoJob = (await a.getAttribute('href', { timeout: 15000 })) ?? '';
  }
  await page.goto(url(demoJob));
  await seen(page.locator('[data-testid=cv-row]'), 30000);
}
async function candidate() {
  await job();
  // by keyboard: the row opens the same way at every width, whatever overlaps it
  await page.locator('[data-testid=cv-row]').first().focus();
  await page.keyboard.press('Enter');
  await seen(page.getByTestId('ql-close'));
}

/** @type {Record<string, () => Promise<void>>} */
const STATES = {
  'sign-in': async () => {
    await ctx.clearCookies();
    await page.goto(url('/sign-in'));
    await seen(page.locator('[data-testid=client-card]'));
  },
  home: async () => { await page.goto(url('/')); await seen(page.locator('main h1, .main h1')); },
  jobs: async () => { await page.goto(url('/jobs')); await seen(page.locator('.main h1')); },
  cvs: async () => { await page.goto(url('/cvs')); await seen(page.locator('.main h1')); },
  shortlists: async () => { await page.goto(url('/shortlists')); await seen(page.locator('.main h1')); },
  links: async () => { await page.goto(url('/links')); await seen(page.locator('.main h1')); },
  settings: async () => { await page.goto(url('/settings')); await seen(page.locator('.main h1')); },
  'new-job': async () => { await page.goto(url('/jobs/new')); await seen(page.getByTestId('create-job')); },
  job,
  candidate,
  cv: async () => { await candidate(); await page.getByTestId('ql-tab-cv').click(); await page.waitForTimeout(1500); },
  send: async () => { await job(); await page.getByTestId('send-open').click(); await seen(page.locator('[role=dialog]')); },
  account: async () => { await page.goto(url('/')); await page.getByTestId('account').first().click(); await seen(page.locator('.account-pop')); },
  upload: async () => { await job(); await page.goto(url(demoJob + '/upload')); await seen(page.getByTestId('upload-submit')); },
};

/** Horizontal overflow and the smallest visible text, measured in the page. */
const measure = () => page.evaluate(() => {
  let min = 99;
  for (const el of document.querySelectorAll('body *')) {
    if (!(el instanceof HTMLElement) || !el.childNodes.length) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    const r = el.getBoundingClientRect();
    if (!own || r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
    min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
  }
  return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, minFont: min };
});

const worlds = o.worlds.length ? o.worlds : [''];
/** @type {any[]} */ const report = [];
for (const world of worlds) {
  await prefs(world);
  const dir = path.join(o.out, `${world || 'default'}-${o.theme}-${o.lang}`);
  fs.mkdirSync(dir, { recursive: true });
  let signedIn = false;
  for (const st of o.states) {
    for (const w of o.widths) {
      await page.setViewportSize({ width: w, height: HEIGHT[w] ?? 900 });
      const name = `${st.replace(/[^a-z0-9-]+/gi, '_').replace(/^_/, '')}@${w}`;
      try {
        if (st !== 'sign-in' && !signedIn) { await signIn(); signedIn = true; }
        if (st === 'sign-in') signedIn = false;
        if (st.startsWith('/')) { await page.goto(url(st)); await page.waitForLoadState('networkidle').catch(() => {}); }
        else if (STATES[st]) await STATES[st]();
        else throw new Error(`unknown state ${st}`);
        await page.waitForTimeout(350);
        const file = path.join(dir, `${name}.png`);
        await page.screenshot({ path: file, fullPage: o.full });
        const m = await measure();
        const flag = m.scrollWidth > m.innerWidth ? ` OVERFLOW ${m.scrollWidth}>${m.innerWidth}` : '';
        console.log(`ok   ${path.relative(process.cwd(), file)} min-font ${m.minFont}px${flag}`);
        report.push({ world, state: st, width: w, file, ...m });
      } catch (e) {
        console.log(`FAIL ${world || 'default'} ${name}: ${String(/** @type {Error} */ (e).message).split('\n')[0]}`);
        report.push({ world, state: st, width: w, error: String(e) });
      }
    }
  }
}
fs.writeFileSync(path.join(o.out, 'report.json'), JSON.stringify(report, null, 1));
await browser.close();
process.exit(report.some((r) => r.error) ? 1 : 0);
