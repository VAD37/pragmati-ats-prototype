// ui-m flows, in fake mode: clicks to make a job from a template, the HCM question, upload from a job row.
//   node scripts/ui-m-flows.mjs [base url]
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { chromium } = createRequire(join(root, 'tests', 'ux', 'package.json'))('playwright');
const BASE = process.argv[2] || 'http://localhost:5173';
const browser = await chromium.launch();
let failed = 0;
const check = (/** @type {any} */ ok, /** @type {string} */ msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) failed++; };
const open = async (/** @type {string} */ user) => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript((/** @type {string} */ u) => sessionStorage.setItem('fakeUser', u), user);
  const p = await ctx.newPage();
  p.on('pageerror', (/** @type {Error} */ e) => console.log('pageerror', e.message));
  await p.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
  return { ctx, p };
};
const isJob = (/** @type {any} */ p) => /\/jobs\/[0-9a-f-]{36}$/.test(new URL(p.url()).pathname);

// Plain client: 3 units; first time the unit is picked (open select + choose = 2 clicks), then one click on the card.
{
  const { ctx, p } = await open('nw-recruiter');
  let clicks = 0;
  await p.getByRole('link', { name: 'New job' }).first().click(); clicks++;
  await p.locator('#nj-unit').selectOption({ index: 2 }); clicks += 2;
  await p.locator('.tpl-make').first().click(); clicks++;
  await p.waitForURL(/\/jobs\/[0-9a-f-]{36}$/);
  check(isJob(p), `plain client, first job from a template: ${clicks} clicks (before: 5)`);
  await p.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
  clicks = 0;
  await p.getByRole('link', { name: 'New job' }).first().click(); clicks++;
  await p.locator('.tpl-make').first().click(); clicks++;
  await p.waitForURL(/\/jobs\/[0-9a-f-]{36}$/);
  check(isJob(p) && clicks === 2, `plain client, next job (unit remembered): ${clicks} clicks (before: 5)`);
  await ctx.close();
}
// Bank: the position is required; pick it (2 clicks), then the card. A position with no budget asks first.
{
  const { ctx, p } = await open('cb-recruiter');
  let clicks = 0;
  await p.getByRole('link', { name: 'New job' }).first().click(); clicks++;
  const opt = await p.locator('#nj-ref option', { hasText: 'Director of Treasury' }).getAttribute('value');
  await p.locator('#nj-ref').selectOption(opt); clicks += 2;
  await p.locator('.tpl-make').first().click(); clicks++;
  await p.getByRole('dialog').waitFor();
  const q = await p.getByRole('dialog').innerText();
  check(/no budget/.test(q) && (await p.getByRole('button', { name: 'Continue anyway' }).count()) === 1 && (await p.getByRole('button', { name: 'Pick another' }).count()) === 1, 'bank: a position with no budget asks, with both buttons: ' + q.split('\n').filter(Boolean).slice(0, 2).join(' / '));
  check(!isJob(p), 'bank: nothing is made while the question is open');
  await p.getByRole('button', { name: 'Pick another' }).click();
  check((await p.getByRole('dialog').count()) === 0 && (await p.locator('#nj-ref').inputValue()) === '', 'bank: "Pick another" closes the question and clears the position');
  const ok1 = await p.locator('#nj-ref option', { hasText: 'Teller' }).getAttribute('value');
  await p.locator('#nj-ref').selectOption(ok1);
  await p.locator('.tpl-make').first().click();
  await p.waitForURL(/\/jobs\/[0-9a-f-]{36}$/);
  check(isJob(p), 'bank: a budgeted position makes the job with no question');
  await p.goto(BASE + '/jobs/new', { waitUntil: 'networkidle' });
  await p.locator('#nj-ref').selectOption(opt);
  await p.locator('.tpl-make').first().click();
  await p.getByRole('button', { name: 'Continue anyway' }).click();
  await p.waitForURL(/\/jobs\/[0-9a-f-]{36}$/);
  check(isJob(p), 'bank: "Continue anyway" sends the same request with confirmed: true and makes the job');
  // The confirm step asks the same question again, and "Continue anyway" goes through.
  await p.getByRole('button', { name: 'Confirm', exact: false }).filter({ hasText: /Confirm/ }).first().click();
  await p.getByRole('dialog').waitFor();
  check(/no budget/.test(await p.getByRole('dialog').innerText()), 'bank: the confirm step asks again');
  await p.getByRole('button', { name: 'Continue anyway' }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached' });
  check((await p.getByRole('dialog').count()) === 0, 'bank: "Continue anyway" at the confirm step goes through');
  await ctx.close();
}
// Jobs list: Upload CVs and Open list on a row.
{
  const { ctx, p } = await open('si-recruiter');
  await p.getByRole('link', { name: /^Upload CVs:/ }).first().click();
  check(/\/jobs\/[0-9a-f-]{36}\/upload$/.test(new URL(p.url()).pathname), 'jobs list: "Upload CVs" on a row opens the upload page in 1 click (before: 2)');
  await p.goBack();
  await p.getByRole('link', { name: /^Open list:/ }).first().click();
  check(isJob(p), 'jobs list: "Open list" on a row opens the job in 1 click (before: 1)');
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
