// Round 004 walk, fake mode: the recruiter's CV as pages and the reviewer's pages. Needs the fake dev server.
// node scripts/pages-walk.mjs [base URL]   Shots: .agents/local/pages/. Borrows Playwright from tests/ux/.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const { chromium } = createRequire(join(root, 'tests', 'ux', 'package.json'))('playwright');
const out = join(root, '.agents', 'local', 'pages');
mkdirSync(out, { recursive: true });
const BASE = process.argv[2] || 'http://localhost:5191';
/** @type {{ jobs: { id: string; title: string }[] }} */
const D = JSON.parse(readFileSync(join(here, '..', 'src', 'fake', 'data.json'), 'utf8'));
const job = D.jobs.find((/** @type {{ title: string }} */ j) => j.title.startsWith('Giao dịch viên'))?.id;
/** @type {string[]} */
const bad = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.addInitScript(() => sessionStorage.setItem('fakeUser', 'cb-recruiter-khanh'));
const p = await ctx.newPage();
p.on('console', (/** @type {{ type: () => string; text: () => string }} */ m) => m.type() === 'error' && bad.push(m.text()));
p.on('pageerror', (/** @type {Error} */ e) => bad.push(String(e)));

await p.goto(`${BASE}/jobs/${job}`, { waitUntil: 'networkidle' });
await p.locator('.cvrow-main').first().click();
await p.waitForSelector('.ql-details');
await p.getByRole('tab', { name: /Read|CV/i }).last().click();
await p.waitForSelector('.pg-img.is-ready img', { timeout: 10000 });
await p.waitForTimeout(300);
await p.screenshot({ path: join(out, 'recruiter-original.png') });
await p.getByRole('button', { name: 'Identity hidden' }).click();
await p.waitForSelector('.pg-img.is-ready img', { timeout: 10000 });
await p.waitForTimeout(300);
await p.screenshot({ path: join(out, 'recruiter-hidden.png') });
await p.getByRole('button', { name: 'Text as read' }).click();
await p.waitForSelector('.sheet .ln');
await p.screenshot({ path: join(out, 'recruiter-text.png') });
const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);

// busy: page 1 answers busy twice, then comes by itself
await p.evaluate(() => sessionStorage.setItem('fakePageBusy', '1'));
await p.reload({ waitUntil: 'networkidle' });
await p.locator('.cvrow-main').first().click();
await p.getByRole('tab', { name: /Read|CV/i }).last().click();
await p.waitForSelector('.pg-fail', { timeout: 10000 });
const busyLine = await p.locator('.pg-fail p').first().innerText();
await p.screenshot({ path: join(out, 'recruiter-busy.png') });
await p.waitForSelector('.pg-img.is-ready img', { timeout: 20000 });
// held: page 1 withheld in the identity-hidden view
await p.evaluate(() => (sessionStorage.removeItem('fakePageBusy'), sessionStorage.setItem('fakePageHeld', '1')));
await p.getByRole('button', { name: 'Identity hidden' }).click();
await p.waitForSelector('.pg-fail');
const heldButtons = await p.locator('.pg-fail button').count();
await p.screenshot({ path: join(out, 'recruiter-held.png') });
await p.evaluate(() => sessionStorage.removeItem('fakePageHeld'));

const g = await ctx.newPage();
g.on('console', (/** @type {{ type: () => string; text: () => string }} */ m) => m.type() === 'error' && bad.push(m.text()));
g.on('pageerror', (/** @type {Error} */ e) => bad.push(String(e)));
await g.goto(`${BASE}/r#LIVE7K2MQ0`, { waitUntil: 'networkidle' });
await g.fill('#g-pw', 'live-pass-1000');
await g.getByRole('button', { name: /open|see/i }).first().click();
await g.waitForSelector('.g-person');
const people = g.locator('.g-person');
await people.nth(0).getByRole('button', { name: /more/i }).click();
await g.waitForSelector('.g-pages .pg-img.is-ready img', { timeout: 10000 });
await g.locator('.g-pages').first().scrollIntoViewIfNeeded();
await g.waitForTimeout(300);
await g.screenshot({ path: join(out, 'guest-ready.png') });
await people.nth(4).getByRole('button', { name: /more/i }).click();
await g.waitForSelector('.pg-wait');
await g.waitForTimeout(300);
await g.locator('.g-person').nth(4).locator('.g-pages').scrollIntoViewIfNeeded();
await g.screenshot({ path: join(out, 'guest-pending.png') });
await g.waitForFunction(() => document.querySelectorAll('.g-person')[4]?.querySelectorAll('.pg-img.is-ready img')?.length, null, { timeout: 30000 });
await g.locator('.g-person').nth(4).locator('.g-pages').scrollIntoViewIfNeeded();
await g.screenshot({ path: join(out, 'guest-pending-then-ready.png') });
await people.nth(1).getByRole('button', { name: /more/i }).click();
await g.waitForSelector('.g-person:nth-child(2) .g-quotes h3');
const notPdf = await g.locator('.g-person').nth(1).locator('.g-pages').count();
await people.nth(2).getByRole('button', { name: /more/i }).click();
await g.waitForSelector('.pg-held');
await g.locator('.pg-held').first().scrollIntoViewIfNeeded();
await g.waitForTimeout(300);
await g.screenshot({ path: join(out, 'guest-withheld.png') });

// the anonymous level (second client): withheld wording, then a stuck page and the button
const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const a = await ctx2.newPage();
a.on('pageerror', (/** @type {Error} */ e) => bad.push(String(e)));
await a.goto(`${BASE}/r#LIVE7K2MQ1`, { waitUntil: 'networkidle' });
await a.fill('#g-pw', 'live-pass-1001');
await a.getByRole('button', { name: /open|see/i }).first().click();
await a.waitForSelector('.g-person');
const ap = a.locator('.g-person');
await ap.nth(2).getByRole('button', { name: /more/i }).click();
await a.waitForSelector('.pg-held');
const heldAnon = await a.locator('.pg-held').first().innerText();
await a.locator('.pg-held').first().scrollIntoViewIfNeeded();
await a.screenshot({ path: join(out, 'guest-withheld-anonymous.png') });
await a.evaluate(() => sessionStorage.setItem('fakePages', 'stuck'));
await ap.nth(0).getByRole('button', { name: /more/i }).click();
await a.waitForSelector('.pg-wait');
await a.waitForSelector('.pg-wait button', { timeout: 75000 });
await a.locator('.pg-wait button').first().scrollIntoViewIfNeeded();
await a.screenshot({ path: join(out, 'guest-check-again.png') });
await a.evaluate(() => sessionStorage.setItem('fakePages', 'ready'));
await a.locator('.pg-wait button').first().click();
await a.waitForSelector('.g-pages .pg-img.is-ready img', { timeout: 15000 });
console.log(JSON.stringify({ sideways: wide, notPdfSections: notPdf, busyLine, heldButtons, heldAnon, errors: bad }));
await browser.close();
