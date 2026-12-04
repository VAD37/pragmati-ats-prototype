// The presenter walk: one client's screens in the order of the story, paced to be watched, filmed. 3 minutes at most.
// node tests/story/present.ts <base URL> [--client carbon|silico|northwind]   Video lands in .agents/local/stories/video-<client>/
import fs from 'node:fs';
import path from 'node:path';
import { CLIENTS, OUT, VIEW, loadPlaywright, sleep } from './lib.ts';
import { menu } from './ui.ts';

const args = process.argv.slice(2);
const base = (args.find(a => a.startsWith('http')) ?? '').replace(/\/$/, '');
const code = args.includes('--client') ? args[args.indexOf('--client') + 1] : 'carbon';
const client = CLIENTS.find(c => c.code === code);
if (!base || !client) { process.stderr.write('usage: node tests/story/present.ts <base URL> [--client carbon|silico|northwind]\n'); process.exit(2); }

const LIMIT_MS = 170000;
const dir = path.join(OUT, `video-${client.code}`);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const pw = await loadPlaywright();
const browser = await pw.chromium.launch({ headless: true });
const bctx = await browser.newContext({ viewport: VIEW, locale: 'en-US', recordVideo: { dir, size: VIEW } });
bctx.setDefaultTimeout(15000);
const page = await bctx.newPage();
const t0 = Date.now();
const left = (): number => LIMIT_MS - (Date.now() - t0);
/** One scene: run it if there is time, then hold the screen so a watcher can read it. */
async function scene(name: string, hold: number, run: () => Promise<void>): Promise<void> {
  if (left() < hold + 4000) return;
  try { await run(); } catch (e) { process.stdout.write(`scene "${name}" skipped: ${String(e).split('\n')[0]?.slice(0, 100)}\n`); }
  await sleep(Math.min(hold, Math.max(0, left() - 1500)));
}

await page.goto(base + '/sign-in');
await sleep(2500);
await scene('sign in', 2500, async () => {
  await page.getByRole('button', { name: client.card }).click();
  await page.getByRole('link', { name: 'Jobs', exact: true }).waitFor();
});
await scene('home', 8000, async () => { await menu(page, 'Home').click(); await page.getByRole('heading').first().waitFor(); });
await scene('jobs', 6000, async () => { await menu(page, 'Jobs').click(); await page.getByRole('row').nth(1).waitFor(); });
await scene('a job with its ranked list: bands, reasons, quoted lines', 22000, async () => {
  // the first job on the list may hold no CVs yet: the first one that lists people is the one shown
  const n = await page.getByRole('row').count();
  for (let i = 1; i < Math.min(n, 8); i++) {
    await page.getByRole('row').nth(i).getByRole('link').first().click();
    await page.waitForURL(/\/jobs\/[0-9a-f-]{36}/);
    if (await page.locator('ul.cvlist li').first().waitFor({ timeout: 5000 }).then(() => true, () => false)) break;
    await menu(page, 'Jobs').click();
    await page.getByRole('row').nth(1).waitFor();
  }
  await sleep(4000);
  await page.mouse.wheel(0, 380);
  await sleep(3000);
  await page.locator('ul.cvlist li').first().click();
});
await scene('runs', 8000, async () => { await menu(page, 'Runs').click(); await page.getByRole('row').nth(1).waitFor(); });
await scene('CVs library', 8000, async () => { await menu(page, 'CVs').click(); await page.locator('ul.cards').waitFor(); });
await scene('shortlists', 8000, async () => { await menu(page, 'Shortlists').click(); await sleep(800); });
await scene('links', 8000, async () => { await menu(page, 'Links').click(); await sleep(800); });
await scene('activity log', 10000, async () => { await menu(page, 'Activity log').click(); await sleep(800); });
await scene('AI cost', 9000, async () => { await menu(page, 'AI cost').click(); await sleep(800); });
await scene('AI check', 7000, async () => { await menu(page, 'AI check').click(); await sleep(800); });
await scene('operations', 9000, async () => { await menu(page, 'Operations').click(); await sleep(800); });
await scene('numbers', 12000, async () => { await page.getByRole('link', { name: 'Numbers', exact: true }).click(); await sleep(800); });
await scene('settings', 6000, async () => { await menu(page, 'Settings').click(); await sleep(800); });

const seconds = Math.round((Date.now() - t0) / 1000);
await bctx.close();
await browser.close();
const vids = fs.readdirSync(dir).filter(f => f.endsWith('.webm'));
if (vids[0]) fs.renameSync(path.join(dir, vids[0]), path.join(dir, `presenter-walk-${client.code}.webm`));
process.stdout.write(`recorded ${seconds} s: ${path.relative(path.resolve(OUT, '..', '..', '..'), path.join(dir, `presenter-walk-${client.code}.webm`)).replaceAll(path.sep, '/')}\n`);
