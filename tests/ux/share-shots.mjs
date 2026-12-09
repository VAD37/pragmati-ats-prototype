// share-shots.mjs: the sharing screens (Owner 3) at several widths, per world. Each state is set up once, then shot at every width.
// Usage: node share-shots.mjs --base <url> --job /jobs/<id> [state ...] [--widths 390,768,1024,1366,1920] [--worlds ink,ochre,seal]
//        [--theme dark] [--lang vi] [--out <dir>] [--full]
// States, in this order when none is named: bar menu send sent shortlists links link guest-pw guest-wrong guest guest-pick guest-sent guest-done guest-ended
// `sent` sends the job's shortlist once (a new link). The guest states use the link that `sent` made in this run, so name `sent` before them.
// Use your own job: `guest-done` answers every person and `guest-ended` takes the link back. The password is never printed or written.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HEIGHT = /** @type {Record<number, number>} */ ({ 390: 844, 768: 1024, 1024: 768, 1366: 768, 1920: 1080 });
const ALL = ['bar', 'menu', 'send', 'sent', 'shortlists', 'links', 'link', 'guest-pw', 'guest-wrong', 'guest', 'guest-pick', 'guest-sent', 'guest-done', 'guest-ended'];

const o = { base: 'http://127.0.0.1:5223', job: '', states: /** @type {string[]} */ ([]), widths: [390, 768, 1024, 1366, 1920], worlds: /** @type {string[]} */ ([]), theme: 'light', lang: 'en', out: path.join(HERE, '../../.agents/local/share-shots'), full: false };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i] ?? '';
  const v = () => process.argv[++i] ?? '';
  if (a === '--base') o.base = v().replace(/\/$/, '');
  else if (a === '--job') o.job = v();
  else if (a === '--widths') o.widths = v().split(',').map(Number).filter(Boolean);
  else if (a === '--worlds') o.worlds = v().split(',').filter(Boolean);
  else if (a === '--theme') o.theme = v();
  else if (a === '--lang') o.lang = v();
  else if (a === '--out') o.out = path.resolve(v());
  else if (a === '--full') o.full = true;
  else o.states.push(a);
}
if (!o.job) { console.error('--job /jobs/<id> is required (use a job of your own)'); process.exit(2); }
if (!o.states.length) o.states = ALL;
const url = (/** @type {string} */ p) => (p.startsWith('http') ? p : o.base + p);

const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
/** @param {string} world */
async function context(world) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: o.lang === 'vi' ? 'vi-VN' : 'en-US', reducedMotion: 'reduce' });
  await ctx.addInitScript(([w, th, lg]) => {
    if (w) localStorage.setItem('world', w);
    localStorage.setItem('theme', th ?? 'light');
    localStorage.setItem('lang', lg ?? 'en');
  }, [world, o.theme, o.lang]);
  return ctx;
}
const seen = (/** @type {import('playwright').Locator} */ l, ms = 15000) => l.first().waitFor({ state: 'visible', timeout: ms });

/** Overflow, the smallest text, and anything cut off at the right edge. */
const measure = (/** @type {import('playwright').Page} */ p) => p.evaluate(() => {
  let min = 99;
  const cut = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!(el instanceof HTMLElement)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    if (own) min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
    if (own && r.right > window.innerWidth + 1 && !el.closest('.tablewrap')) cut.push(el.tagName.toLowerCase() + '.' + el.className);
  }
  return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, minFont: min, cut: cut.slice(0, 4) };
});

/** @type {any[]} */ const report = [];
for (const world of o.worlds.length ? o.worlds : ['']) {
  const dir = path.join(o.out, `${world || 'default'}-${o.theme}-${o.lang}`);
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await context(world);
  const page = await ctx.newPage();
  await page.goto(url('/sign-in'));
  await seen(page.locator('[data-testid=client-card]'));
  await page.locator('[data-testid=client-card]', { hasText: 'Silico' }).first().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'), { timeout: 15000 });
  let guestUrl = '';
  let pw = '';
  let linkId = '';
  /** @type {import('playwright').Page | null} */ let g = null;
  const guestPage = async () => {
    if (!guestUrl) throw new Error('no link from `sent` in this run');
    if (!g) g = await (await context(world)).newPage();
    return g;
  };
  const openGuest = async () => {
    const gp = await guestPage();
    await gp.goto('about:blank');
    await gp.goto(url(guestUrl));
    await seen(gp.getByTestId('guest-open'));
    await gp.locator('input[type=password], input#g-pw').first().fill(pw);
    await gp.getByTestId('guest-open').click();
    await seen(gp.getByTestId('guest-send'), 20000);
    await seen(gp.locator('.g-person ul.ev'), 20000); // each card fetches its evidence after the page opens; a shot taken before it lands shows the card folded
    return gp;
  };
  const jobPage = async () => {
    await page.goto(url(o.job));
    await seen(page.locator('.sharebar'), 30000);
    await page.waitForTimeout(800);
  };
  /** @type {Record<string, () => Promise<import('playwright').Page>>} */
  const STATES = {
    bar: async () => (await jobPage(), page),
    menu: async () => {
      await jobPage();
      await page.locator('.sharebar [aria-haspopup=menu], .sharebar .sb-more').first().click();
      await page.waitForTimeout(300);
      return page;
    },
    send: async () => {
      await jobPage();
      await page.getByTestId('send-open').click();
      await seen(page.getByTestId('send-confirm'));
      await page.waitForTimeout(1200);
      return page;
    },
    sent: async () => {
      await jobPage();
      await page.getByTestId('send-open').click();
      await seen(page.locator('[data-testid=send-confirm]:not([disabled])'));
      await page.getByTestId('send-confirm').click();
      await seen(page.getByTestId('sent-done'), 30000);
      const link = page.locator('[data-testid=sent-link], .secret-v').first();
      const secret = page.locator('[data-testid=sent-password], .secret-v.mono').first();
      const raw = ((await link.textContent()) ?? '').trim();
      const u = new URL(raw);
      guestUrl = o.base + u.pathname + u.hash; // the link names the stack's own address; open it on this dev server
      pw = ((await secret.textContent()) ?? '').trim();
      const links = await page.evaluate(async (job) => (await (await fetch(`/api/links?job_id=${job.split('/').pop()}`)).json()).items, o.job);
      linkId = [...links].sort((/** @type {any} */ a, /** @type {any} */ b) => String(b.sent_at).localeCompare(String(a.sent_at)))[0]?.id ?? '';
      return page;
    },
    shortlists: async () => (await page.goto(url('/shortlists')), await seen(page.locator('.main h1')), await page.waitForTimeout(800), page),
    links: async () => (await page.goto(url('/links')), await seen(page.locator('.main h1')), await page.waitForTimeout(800), page),
    link: async () => {
      if (!linkId) {
        const links = await page.evaluate(async (job) => (await (await fetch(`/api/links?job_id=${job.split('/').pop()}`)).json()).items, o.job);
        linkId = links[0]?.id ?? '';
      }
      await page.goto(url(`/links/${linkId}`));
      await seen(page.locator('.main h1'));
      await page.waitForTimeout(800);
      return page;
    },
    'guest-pw': async () => {
      const gp = await guestPage();
      await gp.goto('about:blank');
      await gp.goto(url(guestUrl));
      await seen(gp.getByTestId('guest-open'));
      return gp;
    },
    'guest-wrong': async () => {
      const gp = await guestPage();
      await gp.goto('about:blank');
      await gp.goto(url(guestUrl));
      await seen(gp.getByTestId('guest-open'));
      await gp.locator('input#g-pw').fill('not-the-password');
      await gp.getByTestId('guest-open').click();
      await seen(gp.locator('[role=alert]'));
      return gp;
    },
    guest: async () => {
      const gp = await openGuest();
      await gp.waitForTimeout(1500);
      return gp;
    },
    'guest-pick': async () => {
      const gp = g ?? (await openGuest());
      await gp.locator('[role=radio]').first().click();
      await gp.locator('textarea').first().fill('Strong on CI; ask about Kubernetes.');
      return gp;
    },
    'guest-sent': async () => {
      const gp = g ?? (await openGuest());
      if (!(await gp.locator('[role=radio][aria-checked=true]').count())) await gp.locator('[role=radio]').first().click();
      await gp.getByTestId('guest-send').first().click();
      await gp.waitForTimeout(1500);
      return gp;
    },
    'guest-done': async () => {
      const gp = g ?? (await openGuest());
      for (let i = 0; i < 20 && (await gp.getByTestId('guest-send').count()); i++) {
        await gp.locator('[role=radio]').first().click();
        await gp.getByTestId('guest-send').first().click();
        await gp.waitForTimeout(1200);
      }
      await gp.evaluate(() => window.scrollTo(0, 0));
      return gp;
    },
    'guest-ended': async () => {
      if (!linkId) throw new Error('no link id');
      await page.evaluate(async (id) => fetch(`/api/links/${id}/take-back`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-Requested-With': 'app' }, body: '{}' }), linkId);
      const gp = await guestPage();
      await gp.goto('about:blank'); // a new page entry: the same address with only the hash would keep the open list
      await gp.goto(url(guestUrl));
      await seen(gp.getByTestId('guest-open'));
      await gp.locator('input#g-pw').fill(pw);
      await gp.getByTestId('guest-open').click();
      await gp.waitForTimeout(1500);
      return gp;
    },
  };
  for (const st of o.states) {
    try {
      if (!STATES[st]) throw new Error(`unknown state ${st}`);
      await page.setViewportSize({ width: 1366, height: 768 });
      if (g) await /** @type {import('playwright').Page} */ (g).setViewportSize({ width: 1366, height: 768 });
      const p = await STATES[st]();
      for (const w of o.widths) {
        await p.setViewportSize({ width: w, height: HEIGHT[w] ?? 900 });
        await p.waitForTimeout(300);
        if (st === 'menu') { await p.locator('.sharebar .sb-more').click(); await p.waitForTimeout(250); } // a resize closes the menu
        const file = path.join(dir, `${st}@${w}.png`);
        await p.screenshot({ path: file, fullPage: o.full });
        const m = await measure(p);
        const flag = (m.scrollWidth > m.innerWidth ? ` OVERFLOW ${m.scrollWidth}>${m.innerWidth}` : '') + (m.cut.length ? ` CUT ${m.cut.join(' ')}` : '');
        console.log(`ok   ${path.relative(process.cwd(), file)} min-font ${m.minFont}px${flag}`);
        report.push({ world, state: st, width: w, file, ...m });
      }
    } catch (e) {
      console.log(`FAIL ${world || 'default'} ${st}: ${String(/** @type {Error} */ (e).message).split('\n')[0]}`);
      report.push({ world, state: st, error: String(e) });
    }
  }
  await ctx.close();
}
fs.mkdirSync(o.out, { recursive: true });
fs.writeFileSync(path.join(o.out, 'report.json'), JSON.stringify(report, null, 1));
await browser.close();
process.exit(report.some((r) => r.error) ? 1 : 0);
