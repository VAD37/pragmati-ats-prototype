// Screenshots of every screen at 1366 by 768, in fake mode. Needs `npm run dev:fake` running.
// Uses the Playwright already installed in tests/ux. Output: .agents/local/ui/<name>.png
// node scripts/shots.mjs [only-this-name]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const require = createRequire(join(root, 'tests', 'ux', 'package.json'));
const { chromium } = require('playwright');
const out = join(root, '.agents', 'local', 'ui');
mkdirSync(out, { recursive: true });
const D = JSON.parse(readFileSync(join(here, '..', 'src', 'fake', 'data.json'), 'utf8'));
const job = (start) => D.jobs.find((j) => j.title.startsWith(start)).id;
const run = (title, i = 0) => D.runs.filter((r) => r.job && r.job.title.startsWith(title) && r.kind === 'upload')[i].id;
const BASE = 'http://localhost:5173';
const only = process.argv[2];

const KHANH = 'cb-recruiter-khanh';
const BAO = 'cb-branchmgr-bao';
const MY = 'si-recruiter-eu';
const HUY = 'si-recruiter-us';

const shots = [
  { name: '01-sign-in', user: null, path: '/sign-in' },
  { name: '02-home-bank', user: KHANH, path: '/' },
  { name: '03-jobs-bank', user: KHANH, path: '/jobs' },
  { name: '04-new-job-template', user: KHANH, path: '/jobs/new', act: async (p) => { await p.selectOption('select', { index: 1 }); await p.getByRole('radio').first().check(); } },
  { name: '05-new-job-text-silico', user: MY, path: '/jobs/new', act: async (p) => { await p.getByRole('button', { name: 'Pasted text' }).click(); await p.getByRole('button', { name: /Make the job/ }).click(); } },
  { name: '06-criteria-to-confirm', user: KHANH, path: () => `/jobs/${job('Giám đốc')}` },
  { name: '07-criteria-drafting', user: KHANH, path: () => `/jobs/${job('Chuyên viên AML')}` },
  { name: '08-screened-list', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}` },
  { name: '09-quick-look', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}`, act: async (p) => { await p.locator('.cvrow-main').first().click(); await p.waitForSelector('.ql-details'); } },
  { name: '10-actions-menu', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}`, act: async (p) => { await p.locator('.cvrow').nth(2).click({ button: 'right', position: { x: 300, y: 30 } }); await p.waitForSelector('.menu'); } },
  { name: '11-reject-dialog', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}`, act: async (p) => { await p.locator('.cvrow').nth(6).click({ button: 'right', position: { x: 300, y: 30 } }); await p.getByRole('menuitem', { name: 'Reject' }).click(); await p.fill('textarea', 'No cash handling'); await p.getByRole('button', { name: 'Reject', exact: true }).click(); await p.waitForTimeout(200); } },
  { name: '12-move-up-done', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}`, act: async (p) => { await p.locator('.cvrow').nth(5).click({ button: 'right', position: { x: 300, y: 30 } }); await p.getByRole('menuitem', { name: /Move up/ }).click(); await p.fill('textarea', 'Led KYC checks for the whole branch, page 1'); await p.getByRole('button', { name: 'Move up', exact: true }).click(); await p.waitForTimeout(400); } },
  { name: '13-filtered', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}`, act: async (p) => { await p.getByRole('button', { name: /Low fit/ }).click(); await p.selectOption('select[aria-label="Source"]', { index: 1 }); await p.waitForTimeout(300); } },
  { name: '14-upload', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}/upload` },
  { name: '15-upload-done', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}/upload`, act: async (p) => {
      await p.selectOption('select', { index: 2 });
      await p.setInputFiles('#cvfiles', [{ name: 'batch-referrals.zip', mimeType: 'application/zip', buffer: Buffer.alloc(2048) }, { name: 'CV Tran Minh.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(4096) }]);
      await p.getByRole('button', { name: /Upload 2 files/ }).click();
      await p.waitForSelector('text=accepted');
    } },
  { name: '16-job-run-in-progress', user: KHANH, path: () => `/jobs/${job('Payment Operations')}` },
  { name: '17-runs', user: KHANH, path: '/runs' },
  { name: '18-run-with-failures', user: KHANH, path: () => `/runs/${run('Giao dịch viên', 0)}` },
  { name: '19-cv-library', user: KHANH, path: '/cvs', act: async (p) => { await p.locator('.cvcard').first().click(); await p.waitForSelector('.facts-list'); } },
  { name: '20-refused-search-bank', user: BAO, path: '/cvs', act: async (p) => { await p.fill('input[type=search]', 'Treasury'); await p.waitForTimeout(700); } },
  { name: '21-refused-search-silico', user: MY, path: '/cvs', act: async (p) => { await p.fill('input[type=search]', 'Rachel Whitfield'); await p.waitForTimeout(700); } },
  { name: '22-cost', user: KHANH, path: '/cost' },
  { name: '23-ai-check', user: KHANH, path: '/ai-check' },
  { name: '24-activity', user: KHANH, path: '/activity' },
  { name: '25-home-silico', user: MY, path: '/' },
  { name: '26-screened-silico-long-cv', user: MY, path: () => `/jobs/${job('Solution Architect')}`, act: async (p) => { await p.locator('.cvrow-main').first().click(); await p.waitForSelector('.ql-details'); } },
  { name: '27-error-not-found', user: KHANH, path: '/jobs/00000000-0000-4000-a000-000000000000' },
  { name: '28-empty-jobs', user: KHANH, path: '/jobs', act: async (p) => { await p.getByRole('button', { name: 'Closed' }).click(); await p.fill('input[type=search]', 'zzz'); await p.waitForTimeout(300); } },
  { name: '29-loading', user: KHANH, path: '/runs', early: true },
  { name: '30-cost-admin', user: 'cb-admin-hoang', path: '/cost' },
  { name: '31-run-running', user: KHANH, path: () => `/runs/${run('Payment Operations', 0)}`, act: async (p) => { await p.getByRole('button', { name: /Problems/ }).click(); await p.waitForTimeout(300); } },
  { name: '32-keyboard-menu', user: KHANH, path: () => `/jobs/${job('Giao dịch viên')}`, act: async (p) => { await p.locator('.cvrow-main').nth(2).focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Shift+F10'); await p.waitForSelector('.menu'); } },
];

const browser = await chromium.launch();
const report = [];
for (const s of shots) {
  if (only && !s.name.includes(only)) continue;
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  if (s.user) await ctx.addInitScript((u) => sessionStorage.setItem('fakeUser', u), s.user);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const path = typeof s.path === 'function' ? s.path() : s.path;
  await p.goto(BASE + path, { waitUntil: s.early ? 'commit' : 'networkidle' });
  if (s.early) await p.waitForSelector('[aria-busy=true]', { timeout: 5000 }).catch(() => {});
  else await p.waitForTimeout(350);
  try {
    if (s.act) await s.act(p);
  } catch (e) {
    errors.push('act: ' + e.message.split('\n')[0]);
  }
  if (!s.early) await p.waitForTimeout(250);
  const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight }));
  await p.screenshot({ path: join(out, `${s.name}.png`) });
  report.push(`${s.name}: ${m.sw > 1366 ? 'SIDEWAYS SCROLL ' + m.sw : 'ok'} height ${m.sh}${errors.length ? ' ERRORS ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
