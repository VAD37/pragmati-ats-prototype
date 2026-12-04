// ui-m against a real server: node scripts/ui-m-live.mjs <base url>. Each client: sign in from its card, modules page, look attributes,
// a job from a template in the fewest clicks, screenshots in .agents/local/ui-m/. Exit 1 on a failed check.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = createRequire(join(root, 'tests', 'ux', 'package.json'))('playwright');
const out = join(root, '.agents', 'local', 'ui-m');
mkdirSync(out, { recursive: true });
const BASE = process.argv[2] || 'http://localhost:5189';
let failed = 0;
const check = (/** @type {any} */ ok, /** @type {string} */ msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) failed++; };
const browser = await chromium.launch();
const probe = () => {
  const r = document.documentElement;
  const running = document.getAnimations().filter((a) => a.playState === 'running').length;
  let transitions = 0;
  for (const el of document.querySelectorAll('body *')) if (getComputedStyle(el).transitionDuration.split(',').some((d) => parseFloat(d) > 0)) transitions++;
  return { motion: r.dataset.motion, density: r.dataset.density, running, transitions, wide: r.scrollWidth > innerWidth + 1 };
};
const probeCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const sp = await probeCtx.newPage();
await sp.goto(BASE + '/sign-in', { waitUntil: 'networkidle' });
const names = await sp.locator('.client-card .go').allInnerTexts();
check(names.length === 3, `sign-in shows ${names.length} cards: ${names.join(' | ')}`);
await probeCtx.close();
for (let i = 0; i < names.length; i++) {
  for (const [theme, lang] of [['light', 'en'], ['dark', 'vi']]) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.addInitScript((/** @type {[string, string]} */ [th, l]) => { localStorage.setItem('theme', th); localStorage.setItem('lang', l); }, [theme, lang]);
    const p = await ctx.newPage();
    const errs = /** @type {string[]} */ ([]);
    p.on('pageerror', (/** @type {Error} */ e) => errs.push(e.message));
    await p.goto(BASE + '/sign-in', { waitUntil: 'networkidle' });
    await p.locator('.client-card .go').nth(i).click();
    await p.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
    const who = `client ${i + 1} ${theme} ${lang}`;
    await p.goto(BASE + '/modules', { waitUntil: 'networkidle' });
    await p.waitForTimeout(400);
    const cards = await p.locator('.modcard').count();
    const empty = await p.locator('.state').count();
    const a = await p.evaluate(probe);
    console.log(`${who}: modules ${cards}, none-line ${empty}, look ${a.motion}/${a.density}, animations ${a.running}, transitions ${a.transitions}, sideways ${a.wide}`);
    check(cards > 0 || empty > 0, `${who}: the modules page shows cards or the core-alone line`);
    check(!a.wide, `${who}: no sideways scroll on modules`);
    if (a.motion === 'off') check(a.running === 0 && a.transitions === 0, `${who}: motion off means 0 animations and 0 transitions`);
    await p.screenshot({ path: join(out, `live-${i + 1}-${theme}-${lang}-modules.png`) });
    await p.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
    await p.screenshot({ path: join(out, `live-${i + 1}-${theme}-${lang}-jobs.png`) });
    if (lang === 'en') {
      await p.goto(BASE + '/jobs/new', { waitUntil: 'networkidle' });
      await p.screenshot({ path: join(out, `live-${i + 1}-${theme}-${lang}-new-job.png`) });
    }
    if (lang === 'en') {
      // a job from a template: New job, (position or unit if the client needs one), the card's own button
      await p.goto(BASE + '/jobs/new', { waitUntil: 'networkidle' });
      const refSel = p.locator('select#nj-ref');
      const unitSel = p.locator('#nj-unit');
      let clicks = 1;
      if (await refSel.count()) { await refSel.selectOption({ index: 1 }); clicks += 2; }
      if (await unitSel.count() && !(await unitSel.inputValue())) { await unitSel.selectOption({ index: 2 }); clicks += 2; }
      if (!(await p.locator('.tpl-make').count())) {
        console.log(`${who}: no template saved for this client, so the form starts from pasted text`);
        check((await p.locator('textarea').count()) > 0, `${who}: pasted text is the start when there is no template`);
        await ctx.close();
        continue;
      }
      await p.locator('.tpl-make').first().click();
      clicks++;
      await p.waitForTimeout(1500);
      const dlg = await p.getByRole('dialog').count();
      if (dlg) {
        console.log(`${who}: a question came: ${(await p.getByRole('dialog').innerText()).replace(/\s+/g, ' ').slice(0, 120)}`);
        await p.getByRole('button', { name: 'Continue anyway' }).click();
        clicks++;
        await p.waitForTimeout(1500);
      }
      const made = /\/jobs\/[0-9a-f-]{36}$/.test(new URL(p.url()).pathname);
      console.log(`${who}: job from a template in ${clicks} clicks (counting the page change as 1 for the New job link)`);
      check(made, `${who}: the job was made`);
    }
    check(errs.length === 0, `${who}: no page errors ${errs.slice(0, 1).join('')}`);
    await ctx.close();
  }
}
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
