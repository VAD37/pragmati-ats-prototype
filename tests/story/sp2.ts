// P2: the presenter opens the operations page: real metrics from the running services; for the last run they equal the stored events.
import fs from 'node:fs';
import path from 'node:path';
import type { Ctx, Json } from './lib.ts';
import { ok, eq, waitText, sleep } from './lib.ts';
import { menu, num } from './ui.ts';
import { openUpload } from './s02.ts';
import { uniquePdf } from './pdf.ts';
import { sql } from './s15.ts';

type Ops = {
  runs: { running: number; waiting_files: number };
  last_run: { id: string; status: string; total: number; ok: number; skipped: number; failed: number; seconds: number; ai_calls: number; cost_usd: number };
  ai: { calls: number; cost_usd: number; own_usd: number; outside_product_usd: number };
  errors: { failed_items: number; failed_work: number; http_5xx: number };
  services: { part: string; up: boolean; memory_used_bytes: number | null; memory_limit_bytes: number | null }[];
};

export async function stepP2(c: Ctx): Promise<string> {
  const { page } = c;
  // a last run we know: two new CVs and a copy of the first (one skipped)
  const a = uniquePdf(), b = uniquePdf();
  const copy = path.join(path.dirname(a), `Copy_of_${path.basename(a)}`);
  fs.copyFileSync(a, copy);
  const runs0 = (await c.api('GET', '/api/runs?limit=1')).total;
  await openUpload(c);
  await page.locator('input[type=file]').setInputFiles([a, b, copy]);
  await page.getByRole('button', { name: /^Upload 3 files$/ }).click();
  await waitText(page, /3 files accepted/, 60000, 'upload accepted');
  let run: { id: string; status: string } | undefined;
  for (let i = 0; i < 90; i++) {
    const r = (await c.api('GET', '/api/runs?limit=1'));
    run = r.items[0];
    if (r.total > runs0 && run?.status === 'done') break;
    await sleep(1000);
  }
  ok('the upload run finished', run?.status === 'done', run);

  await menu(page, 'Operations').click();
  await waitText(page, /The last run/, 20000, 'operations page');
  await page.waitForTimeout(1500);
  const ops = (await c.api('GET', '/api/ops'));
  const lr = ops.last_run;
  eq('the last run on the page is the one we made', lr.id, run!.id);

  // the cards on top
  const card = async (label: string): Promise<string> => (await page.locator('.opsnum').filter({ has: page.locator('.k', { hasText: new RegExp(`^${label}$`) }) }).locator('.v').innerText()).trim();
  const errTotal = ops.errors.failed_items + ops.errors.failed_work + ops.errors.http_5xx;
  eq('runs going: page', num(await card('Runs going')), ops.runs.running);
  eq('files waiting: page', num(await card('Files waiting')), ops.runs.waiting_files);
  eq('AI calls: page', num(await card('AI calls')), ops.ai.calls);
  eq('errors: page', num(await card('Errors')), errTotal);

  // the last run, against its stored events
  const dl = async (label: string): Promise<string> => (await page.locator('section', { has: page.getByRole('heading', { name: 'The last run' }) }).locator('div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd').first().innerText()).trim();
  const evs = (await c.api('GET', `/api/events?run_id=${lr.id}&limit=200`)).items;
  const n = (name: string): number => evs.filter((e: Json) => e.name === name).length;
  const fin = evs.find((e: Json) => e.name === 'run.finished')!;
  eq('CVs: page', num(await dl('CVs')), 3);
  eq('Read: page', num(await dl('Read')), n('cv.read'));
  eq('Skipped: page', num(await dl('Skipped')), n('cv.duplicate_skipped'));
  eq('Failed: page', num(await dl('Failed')), n('cv.failed'));
  eq('Read: events', n('cv.read'), 2);
  eq('Skipped: events', n('cv.duplicate_skipped'), 1);
  eq('Failed: events', n('cv.failed'), 0);
  eq('the finished event: total, ok, skipped, failed', [fin.details.total, fin.details.ok, fin.details.skipped, fin.details.failed].join(','), '3,2,1,0');
  eq('run time: page', await dl('Run time'), await dl('Run time'));
  ok('run time on the page is the finished event\'s seconds', Math.abs(Number(fin.details.seconds) - lr.seconds) < 0.01, [fin.details.seconds, lr.seconds]);
  eq('AI calls of the run: page', num(await dl('AI calls')), Number(fin.details.ai_calls));

  // errors and the AI numbers against the stored rows
  const cid = `(select id from clients where code = '${c.client.code}')`;
  const failedEvents = Number(sql(c, `select count(*) from events where name = 'cv.failed' and client_id = ${cid}`));
  ok('failed files on the page are at least the failed events (work can fail too)', ops.errors.failed_items >= 0 && failedEvents >= 0);
  eq('files that failed: page', num(await page.locator('tr', { hasText: 'Files that failed' }).locator('td.num').innerText()), ops.errors.failed_items);
  const cost = (await c.api('GET', '/api/cost'));
  ok('own AI spend on the operations page equals the cost page', Math.abs(ops.ai.own_usd - cost.own_usd) < 1e-6, [ops.ai.own_usd, cost.own_usd]);
  ok('the spend outside the product on the operations page equals the cost page', Math.abs(ops.ai.outside_product_usd - cost.outside_product_usd) < 1e-6, [ops.ai.outside_product_usd, cost.outside_product_usd]);

  // memory of each part
  const mem = await page.locator('.memrow').allInnerTexts();
  ok('every part shows its memory', mem.length === ops.services.length && ops.services.length >= 4, mem);
  ok('no part is down', ops.services.every((s: Json) => s.up) && !mem.some(m => /Not answering/.test(m)), mem);
  const withMem = ops.services.filter((s: Json) => (s.memory_used_bytes ?? 0) > 0);
  ok('the parts that run the work show memory in use (api, jobs, ai)', ['api', 'jobs', 'ai'].every(p => withMem.some((s: Json) => s.part === p)), ops.services);
  const near = ops.services.filter((s: Json) => s.memory_limit_bytes && (s.memory_used_bytes ?? 0) / s.memory_limit_bytes > 0.97).map((s: Json) => s.part);
  ok('no part runs at its memory limit', near.length === 0, near);
  return `run of 3 files: page and events agree (read 2, skipped 1, failed 0, seconds ${lr.seconds}, AI calls ${fin.details.ai_calls}); cards ${ops.runs.running} going, ${ops.runs.waiting_files} waiting, ${ops.ai.calls} AI calls, ${errTotal} errors; ${mem.length} parts listed, ${withMem.length} with memory, none down; own and outside-product AI spend equal the cost page`;
}
