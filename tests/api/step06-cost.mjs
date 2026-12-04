// Step 6: the cost panel. Shown cost equals the stored usage; the old system's figure is labelled as quoted.
import { Client, LEAD, test } from './lib.mjs';

test('step 6 cost', async (check) => {
  const si = await Client.as(LEAD.silico);
  const cost = await si.ok('GET', '/api/cost');
  check(cost.limit_usd > 0 && cost.limit_usd <= cost.hard_cap_usd, `limit $${cost.limit_usd} within the cap $${cost.hard_cap_usd}`);
  check(cost.quoted_old_system.label === 'quoted' && cost.quoted_old_system.usd_per_run === 4.12, 'the old system figure is labelled quoted');
  let same = 0;
  for (const r of cost.runs.slice(0, 10)) {
    const run = await si.ok('GET', `/api/runs/${r.run_id}`);
    if (Math.abs(run.cost_usd - r.cost_usd) < 1e-9 && run.ai_calls === r.ai_calls) same++;
  }
  check(same === Math.min(10, cost.runs.length), `each run's cost and calls equal the run page (${same})`);
  check(cost.spent_usd >= 0 && cost.spent_usd <= cost.limit_usd + 1e-9, `spent $${cost.spent_usd.toFixed(4)} of $${cost.limit_usd}`);
  const cb = await Client.as(LEAD.carbon);
  const cbCost = await cb.ok('GET', '/api/cost');
  check(!cbCost.runs.some((r) => cost.runs.find((x) => x.run_id === r.run_id)), 'each client sees only its own runs');
});
