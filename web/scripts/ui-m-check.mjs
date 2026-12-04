// ui-m checks, in fake mode (`npm run dev:fake`, or `npx vite --port N --strictPort --mode fake`).
//   node scripts/ui-m-check.mjs [base url, default http://localhost:5173]
// For each of the three clients, light and dark, English and Vietnamese, at 1366 by 768:
//   running animations, elements with a non-zero transition, sideways scroll, smallest text, the primary action in view,
//   and a screenshot in .agents/local/ui-m/. Then the sign-in page at 1366 and at 360 wide. Exit 1 when a check fails.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const { chromium } = createRequire(join(root, 'tests', 'ux', 'package.json'))('playwright');
const out = join(root, '.agents', 'local', 'ui-m');
mkdirSync(out, { recursive: true });
const BASE = process.argv[2] || 'http://localhost:5173';

// code of the user to sign in as, and what the client's screens must do (from the light-screen setting in the fake data)
const CLIENTS = [
  { name: 'bank', user: 'cb-recruiter', instant: true },
  { name: 'silico', user: 'si-recruiter', instant: false },
  { name: 'plain', user: 'nw-recruiter', instant: false },
];
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'jobs', path: '/jobs', primary: true },
  { name: 'new-job', path: '/jobs/new', primary: true },
  { name: 'modules', path: '/modules' },
  { name: 'cvs', path: '/cvs' },
];

const probe = () => {
  const running = document.getAnimations().filter((a) => a.playState === 'running').length;
  let transitions = 0;
  let smallest = 99;
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.transitionDuration.split(',').some((d) => parseFloat(d) > 0)) transitions++;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
    if (hasText && cs.display !== 'none' && cs.visibility !== 'hidden') smallest = Math.min(smallest, parseFloat(cs.fontSize));
  }
  const root = document.documentElement;
  return { running, transitions, smallest, wide: root.scrollWidth > innerWidth + 1, motion: root.dataset.motion, density: root.dataset.density };
};

let failed = 0;
const fail = (/** @type {string} */ m) => (failed++, console.log('  FAIL', m));
const browser = await chromium.launch();
const rows = [];
for (const c of CLIENTS) {
  for (const theme of ['light', 'dark']) {
    for (const lang of ['en', 'vi']) {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
      await ctx.addInitScript((/** @type {[string, string, string]} */ [u, th, l]) => {
        sessionStorage.setItem('fakeUser', u);
        localStorage.setItem('theme', th);
        localStorage.setItem('lang', l);
      }, [c.user, theme, lang]);
      const p = await ctx.newPage();
      /** @type {string[]} */
      const errors = [];
      p.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
      p.on('console', (/** @type {any} */ m) => m.type() === 'error' && errors.push(m.text()));
      for (const pg of PAGES) {
        await p.goto(BASE + pg.path, { waitUntil: 'networkidle' });
        await p.waitForTimeout(500);
        const r = await p.evaluate(probe);
        // The primary action: every visible primary button or link of the page must have one fully in view at the top of the page.
        const inView = pg.primary
          ? await p.evaluate(() => [...document.querySelectorAll('.btn.primary')].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.top >= 0 && b.bottom <= innerHeight; }))
          : null;
        const tag = `${c.name} ${theme} ${lang} ${pg.name}`;
        rows.push({ tag, ...r, inView });
        if (c.instant && (r.running !== 0 || r.transitions !== 0)) fail(`${tag}: running ${r.running}, transitions ${r.transitions}`);
        if (c.instant && (r.motion !== 'off' || r.density !== 'compact')) fail(`${tag}: root attributes ${r.motion}/${r.density}`);
        if (!c.instant && r.motion === 'off') fail(`${tag}: motion is off for a client that did not ask`);
        if (r.wide) fail(`${tag}: sideways scroll`);
        if (r.smallest < 14) fail(`${tag}: text at ${r.smallest}px`);
        if (c.instant && inView === false) fail(`${tag}: primary action not in view`);
        if (lang === 'en') await p.screenshot({ path: join(out, `${c.name}-${theme}-${pg.name}.png`) });
      }
      if (errors.length) fail(`${c.name} ${theme} ${lang}: console errors ${errors.slice(0, 2).join(' | ')}`);
      await ctx.close();
    }
  }
}
// Non-instant clients must still move: count elements with a transition on a page that has them.
console.log('tag'.padEnd(34), 'anim', 'trans', 'min px', 'view', 'attrs');
for (const r of rows.filter((x) => x.tag.includes(' light en '))) console.log(r.tag.padEnd(34), String(r.running).padStart(4), String(r.transitions).padStart(5), String(r.smallest).padStart(6), String(r.inView ?? '-').padStart(5), `${r.motion}/${r.density}`);
const silicoTrans = rows.filter((x) => x.tag.startsWith('silico') && x.tag.endsWith(' jobs'))[0]?.transitions ?? 0;
if (!(silicoTrans > 0)) fail('silico: no element has a transition, so the proof for the bank means nothing');

// Sign-in: three cards, no layout break, wide and narrow.
for (const [w, h] of [[1366, 768], [360, 740], [1024, 700]]) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((/** @type {string} */ th) => localStorage.setItem('theme', th), theme);
    const p = await ctx.newPage();
    await p.goto(BASE + '/sign-in', { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('.client-card')].map((e) => e.getBoundingClientRect());
      const root = document.documentElement;
      return { n: cards.length, wide: root.scrollWidth > innerWidth + 1, inside: cards.every((b) => b.left >= 0 && b.right <= innerWidth + 1), over: cards.some((a, i) => cards.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)), bottom: Math.max(...cards.map((b) => b.bottom)) };
    });
    console.log(`sign-in ${w}x${h} ${theme}: ${r.n} cards, sideways ${r.wide}, inside ${r.inside}, overlap ${r.over}, lowest edge ${Math.round(r.bottom)}`);
    if (r.n !== 3) fail(`sign-in ${w}: ${r.n} cards`);
    if (r.wide || !r.inside || r.over) fail(`sign-in ${w} ${theme}: layout break`);
    await p.screenshot({ path: join(out, `signin-${w}-${theme}.png`), fullPage: true });
    await ctx.close();
  }
}
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
