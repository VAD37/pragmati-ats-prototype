// The demo story, the way a user walks it, in a headless browser: one function per must step, each one done by the client's sign-in user.
//   node tests/story/run.ts <base URL> [--client carbon|silico|northwind] [--step N] [--reset "<command>"] [--video] [--headed]
// One line per step and client: PASS or FAIL, the reason, the screenshot. Exit 1 when a must step fails (2 on bad options).
// Results go to .agents/local/stories/results.json; read it for the per-step result.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CLIENTS, OUT, VIEW, loadPlaywright, makeApi, saveRow, sleep, Skip, ROOT, msgOf } from './lib.ts';
import type { Client, ClientCode, Ctx, Json, Row } from './lib.ts';
import { STEPS } from './steps.ts';

const argv = process.argv.slice(2);
let base = ''; let only: string[] = []; let step: string | null = null; let reset = ''; let video = false; let headed = false;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i] ?? '';
  if (a === '--client') { only.push((argv[++i] ?? '')); }
  else if (a === '--step') step = argv[++i] ?? null;
  else if (a === '--reset') reset = argv[++i] ?? '';
  else if (a === '--video') video = true;
  else if (a === '--headed') headed = true;
  else if (a.startsWith('--')) { process.stderr.write(`unknown option ${a}\n`); process.exit(2); }
  else base = a.replace(/\/$/, '');
}
if (!base) { process.stderr.write('usage: node tests/story/run.ts <base URL> [--client code] [--step N] [--reset "cmd"] [--video] [--headed]\n'); process.exit(2); }
if (only.some(c => !CLIENTS.some(k => k.code === c))) { process.stderr.write('client must be carbon, silico or northwind\n'); process.exit(2); }
// --step 5, --step 1,2,3 or --step 1-4 (story order)
const ids = STEPS.map(s => s.id);
const wanted = new Set<string>();
if (step) for (const part of step.toUpperCase().split(',')) {
  const [a, b] = part.split('-');
  const i = ids.indexOf(a ?? ''); const k = b ? ids.indexOf(b) : i;
  if (i < 0 || k < i) { process.stderr.write(`no step ${part}\n`); process.exit(2); }
  for (const id of ids.slice(i, k + 1)) wanted.add(id);
}
const picked = (id: string): boolean => !step || wanted.has(id);
const clients: Client[] = CLIENTS.filter(c => !only.length || only.includes(c.code));

if (reset) { const r = spawnSync(reset, { shell: true, cwd: ROOT, stdio: 'inherit' }); if (r.status !== 0) { process.stderr.write('reset failed\n'); process.exit(2); } }

const runId = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dir = path.join(OUT, runId);
fs.mkdirSync(dir, { recursive: true });
const pw = await loadPlaywright();
const rel = (p: string): string => path.relative(ROOT, p).replaceAll(path.sep, '/');
let failedMust = 0; let any = 0;
// What a step leaves for the next (the story job, the links sent, the answers) is kept per client and stack, so one step can be run alone after an earlier run.
const stateFile = (client: Client): string => path.join(OUT, `state-${client.code}-${base.replace(/[^a-z0-9]+/gi, '_')}.json`);
function loadState(client: Client): Record<string, Json> {
  if (!step || wanted.has('1')) return {};
  try { return JSON.parse(fs.readFileSync(stateFile(client), 'utf8')); } catch { return {}; }
}
function saveState(client: Client, state: Record<string, Json>): void { fs.writeFileSync(stateFile(client), JSON.stringify(state)); }

for (const client of clients) {
  const browser = await pw.chromium.launch({ headless: !headed }).catch(() => pw.chromium.launch({ headless: !headed, channel: 'chrome' })); // no downloaded browser here: use the installed Chrome
  const bctx = await browser.newContext({ viewport: VIEW, locale: 'en-US', ...(video ? { recordVideo: { dir: path.join(dir, `video-${client.code}`), size: VIEW } } : {}) });
  bctx.setDefaultTimeout(20000);
  const page = await bctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
  const ctx: Ctx = {
    base, client, page, bctx, browser, runId, state: loadState(client),
    api: makeApi(bctx, base),
    shot: async (label: string) => { const f = path.join(dir, `${client.code}-${label}.png`); await page.screenshot({ path: f }).catch(() => {}); return rel(f); },
    signIn: async () => {
      await page.goto(base + '/sign-in');
      await page.getByRole('button', { name: client.card }).click();
      await page.getByRole('link', { name: 'Jobs', exact: true }).waitFor();
    },
  };
  try { await ctx.signIn(); } catch (e) {
    for (const s of STEPS) if (picked(s.id)) { const shot = await ctx.shot(`${s.id}-signin`); report(client, s.id, 'FAIL', `sign-in: ${msgOf(e).split('\n')[0]}`, shot, 0); }
    await browser.close(); continue;
  }
  for (const s of STEPS) {
    if (!picked(s.id)) continue;
    if (s.clients && !s.clients.includes(client.code)) continue;
    const t0 = Date.now();
    let status: Row['status'] = 'PASS'; let reason = '';
    try { reason = await s.run(ctx); }
    catch (e) { if (e instanceof Skip) { status = 'SKIP'; reason = e.message; } else { status = 'FAIL'; reason = msgOf(e).split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 3).join(' | '); } }
    saveState(client, ctx.state);
    const shot = await ctx.shot(`${s.id}-${status === 'PASS' ? 'pass' : status.toLowerCase()}`);
    report(client, s.id, status, reason, shot, Date.now() - t0);
    if (status === 'FAIL' && s.must !== false) failedMust++;
    // a failed step may leave a dialog open on top of the menu: the next step starts signed in again with the client's own user, at the home page
    if (status === 'FAIL') await ctx.signIn().catch(() => undefined);
  }
  if (errors.length) process.stdout.write(`note ${client.code}: ${errors.length} page error(s), first: ${errors[0]}\n`);
  await bctx.close(); await browser.close();
  if (video) {
    const vd = path.join(dir, `video-${client.code}`);
    process.stdout.write(`video ${client.code}: ${rel(vd)}\n`);
  }
}
function report(client: Client, id: string, status: Row['status'], reason: string, shot: string, ms: number): void {
  any++;
  const row: Row = { client: client.code, step: id, status, reason: reason.slice(0, 300), shot, base, at: new Date().toISOString(), ms };
  saveRow(row);
  process.stdout.write(`${status} ${client.code.padEnd(9)} ${id.padEnd(3)} ${reason.replace(/\s+/g, ' ').slice(0, 260)} [${shot}]\n`);
}
await sleep(10);
process.stdout.write(`${failedMust ? 'FAIL' : 'DONE'}: ${any} lines, ${failedMust} must step(s) failing, base ${base}\n`);
process.exit(failedMust ? 1 : 0);
