// Step 6: the cost panel: measured cost per CV and per run beside the quoted figure, spent against the budget; at the limit the AI is refused.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep, ApiError, allItems } from './lib.ts';
import { menu } from './ui.ts';
import { openUpload } from './s02.ts';
import { uniquePdf } from './pdf.ts';

const usd2 = (v: number): string => `$${v.toFixed(2)}`;

async function setLimitApi(c: Ctx, value: number): Promise<void> {
  for (let i = 0; i < 20; i++) {
    try { await c.api('PUT', '/api/budget', { limit_usd: value }); return; } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 429) throw e;
      await sleep(5000);
    }
  }
  fail('the limit could not be changed back (slow_down for 100 s)');
}

export async function step6(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  await menu(page, 'AI cost').click();
  const cost0 = await c.api('GET', '/api/cost');
  const txt = await waitText(page, /Per CV/, 15000, 'cost page');
  ok('spent is shown against the budget', txt.includes(usd2(cost0.spent_usd)) && txt.includes(`of ${usd2(cost0.limit_usd)}`), txt.slice(txt.indexOf('Spent'), txt.indexOf('Spent') + 80));
  ok('per CV and per run are shown, labelled Measured', /Per run[\s\S]*Measured/.test(txt) && /Per CV[\s\S]*Measured/.test(txt));
  ok('the old system figure is beside them, labelled Quoted', new RegExp(`\\$${cost0.quoted_old_system.usd_per_run.toFixed(2)} a run, quoted`).test(txt), cost0.quoted_old_system);
  // the shown cost equals the stored usage: every run's cost is the sum of its scoring events
  let runsChecked = 0;
  for (const r of cost0.runs.slice(0, 12)) {
    const ev = (await allItems(c, `/api/events?run_id=${r.run_id}`)).filter((e: Json) => e.name === 'cv.scored');
    const sum = ev.reduce((a: Json, e: Json) => a + Number(e.details.cost_usd ?? 0), 0);
    ok(`cost of run ${r.run_id.slice(0, 8)} equals its scoring events`, Math.abs(sum - r.cost_usd) < 1e-6, [sum, r.cost_usd]);
    runsChecked++;
  }

  // the product lets a client change its limit once a minute: let the last change age
  const lastChange = ((await c.api('GET', '/api/events?name=budget.changed&limit=1')).items)[0];
  if (lastChange) { const wait = 62000 - (Date.now() - Date.parse(lastChange.at)); if (wait > 0) await sleep(wait); }
  // at the limit the AI call is refused and the recruiter carries on by hand
  const limit0 = cost0.limit_usd;
  await page.getByLabel(/New limit, in dollars/).fill('0');
  await page.getByRole('button', { name: 'Set the limit' }).click();
  // the node's clock may differ from this machine's: when it says to wait a minute, wait and press again
  if (await page.getByText(/Wait a minute and try again/).first().waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    await sleep(65000);
    await page.getByRole('button', { name: 'Set the limit' }).click();
  }
  let refused = '';
  try {
    await waitText(page, /Limit set to \$0\.00/, 10000, 'limit set');
    await waitText(page, /The limit is reached/, 10000, 'limit reached note');
    await openUpload(c);
    await page.locator('input[type=file]').setInputFiles(uniquePdf());
    await page.getByRole('button', { name: /^Upload 1 file$/ }).click();
    await waitText(page, /1 file accepted/, 60000, 'upload at the limit');
    const t0 = Date.now(); const since = t0 - 90000; let ev: { details: { reason?: string } } | null = null;
    while (Date.now() - t0 < 60000 && !ev) {
      ev = ((await c.api('GET', '/api/events?name=ai.call_refused&limit=5')).items).find((e: Json) => Date.parse(e.at) > since) ?? null;
      if (!ev) await sleep(1000);
    }
    ok('the AI call was refused and stored in an event', !!ev && ev.details.reason === 'budget', ev?.details);
    await menu(page, 'Activity log').click();
    await waitText(page, /AI call refused: the budget limit is reached/, 15000, 'activity line');
    refused = 'refused: budget';
    await menu(page, 'Jobs').click();
    await page.getByRole('row').nth(1).waitFor();
  } finally {
    await sleep(1000);
    await setLimitApi(c, limit0);
  }
  const back = await c.api('GET', '/api/cost');
  eq('limit restored', back.limit_usd, limit0);
  return `spent ${usd2(cost0.spent_usd)} of ${usd2(cost0.limit_usd)} shown, old system ${usd2(cost0.quoted_old_system.usd_per_run)} a run quoted, ${runsChecked} runs equal their events, at limit $0: ${refused}, limit restored to ${usd2(limit0)}`;
}
