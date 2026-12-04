// P4: the presenter uploads the whole variant set in one go (Silico 1,000, Carbon Bank 300): accepted at once, the run finishes, the site stays usable meanwhile.
import fs from 'node:fs';
import path from 'node:path';
import type { Ctx, Json } from './lib.ts';
import { Skip, ok, eq, fail, storyJob, waitText, sleep, ROOT } from './lib.ts';
import { makeZip } from './data.ts';
import type { CvFile } from './data.ts';
import { openUpload } from './s02.ts';
import { num } from './ui.ts';

type VRow = { id: string; file: string; role: string; bad_kind: string | null; duplicate_of: string | null; expect: string; sha256?: string };
type Run = { id: string; total: number; skipped: number; failed: number; status: string; stages: Record<string, number>; started_at: string; done_at?: string | null; seconds?: number; ai_calls?: number; cost_usd?: number };

export async function stepP4(c: Ctx): Promise<string> {
  const { page } = c;
  if (c.client.code === 'northwind') throw new Skip('the volume set is made for the two pilot clients');
  if (!/^https?:\/\/(localhost|127\.)/.test(c.base)) throw new Skip('the volume set is never uploaded to the live site');
  const set = c.client.fixture === 'bank' ? 'bank' : 'silico';
  const dir = path.join(ROOT, 'fixtures', 'cvs', 'variants', set);
  if (!fs.existsSync(path.join(dir, 'manifest.json'))) fail(`the variant set is not on this machine: run "node fixtures/cvs/generate.mjs --only-variants --variants 1000" (fixtures/cvs/variants/${set})`);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const files: CvFile[] = m.files.map((r: Json) => ({ id: r.id, file: r.file, abs: path.join(dir, r.file), role: r.role }));
  const j = await storyJob(c);
  const before = (await c.api('GET', `/api/runs?job_id=${j.id}&kind=upload&limit=100`)).total;
  const zip = makeZip(`p4-${set}.zip`, files);
  const mb = Math.round(fs.statSync(zip).size / 1e6);

  await openUpload(c);
  await page.locator('input[type=file]').setInputFiles(zip);
  await page.getByRole('button', { name: /^Upload 1 file$/ }).click();
  const acc = await waitText(page, /\d+ files? accepted/, 180000, 'the set accepted');
  const accept = num(/accepted in (\d+) ms/.exec(acc)?.[1]);
  ok('the whole set is accepted in one request, at once', accept <= 5000, `${accept} ms for ${mb} MB`);
  const t0 = Date.now();

  // the site stays usable while the run goes: another page opens within 2 seconds, again and again
  const probe = await c.bctx.newPage();
  const times: number[] = [];
  let run: Run | undefined;
  for (let i = 0; i < 1800; i++) {
    const runs = (await c.api('GET', `/api/runs?job_id=${j.id}&kind=upload&limit=1`));
    run = runs.items[0];
    const going = !!run && runs.total > before && run.status === 'running';
    if (runs.total > before && !going && run?.status !== 'running' && run?.total) break;
    const s = Date.now();
    await probe.goto(c.base + '/jobs', { waitUntil: 'domcontentloaded' });
    await probe.getByRole('row').nth(1).waitFor({ timeout: 20000 });
    times.push(Date.now() - s);
    await sleep(2000);
  }
  await probe.close();
  const secs = Math.round((Date.now() - t0) / 1000);
  ok('the run ended', !!run && run.status !== 'running', run);
  const run2 = (await c.api('GET', `/api/runs/${run!.id}`));
  eq('files in the run', run2.total, m.count);
  const worst = Math.max(0, ...times);
  ok('a page opened within 2 seconds each time during the run', times.length >= 1 && worst <= 2000, { times, worst });

  // what came out: counts against what the set holds
  const items = ((await c.api('GET', `/api/runs/${run2.id}/items?limit=1&outcome=failed`)));
  const read = run2.total - run2.skipped - run2.failed;
  ok('60% or more of the CVs were read', read >= 0.6 * run2.total, { read, total: run2.total });
  ok('every byte copy is skipped (others the product already held may be skipped too)', run2.skipped >= (m.expect.skipped_duplicate ?? 0), [run2.skipped, m.expect.skipped_duplicate ?? 0]);
  ok('the planted bad files fail and nothing else does', run2.failed >= 1 && run2.failed <= (m.expect.failed ?? 0), [run2.failed, m.expect.failed ?? 0]);
  eq('failed files listed by the run', items.total, run2.failed);
  await page.goto(`${c.base}/runs/${run2.id}`);
  await waitText(page, /Failed|failed/, 20000, 'run page');
  await page.getByRole('button', { name: /^Problems/ }).click().catch(() => undefined);
  const bad = m.files.filter((r: Json) => r.bad_kind);
  let text = '';
  for (let i = 0; i < 40; i++) {
    text = await page.locator('body').innerText();
    if (bad.filter((r: Json) => text.includes(r.file)).length >= run2.failed) break;
    await sleep(1000);
  }
  const named = bad.filter((r: Json) => text.includes(r.file)).length;
  ok('every failed CV is listed by name on the run page', named >= run2.failed, `${named} of ${bad.length} named`);
  const finished = ((await c.api('GET', `/api/events?name=run.finished&run_id=${run2.id}&limit=1`)).items)[0];
  ok('the stored run holds count, time, cost and failures', !!finished && ['total', 'seconds', 'cost_usd', 'failed'].every(k => k in finished.details), finished?.details);
  return `${m.count} variants in one ${mb} MB ZIP accepted in ${accept} ms; run ended in ${secs} s: read ${read}, skipped ${run2.skipped}, failed ${run2.failed} (all ${items.total} listed); ${times.length} page opens during the run, slowest ${worst} ms; stored run: ${finished?.details.seconds} s, $${finished?.details.cost_usd}`;
}
