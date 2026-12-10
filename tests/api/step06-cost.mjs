// Step 6: the cost panel. Shown cost equals the stored usage; the old system's figure is labelled as quoted.
// And the limit (gate 3 fix now 4): a user changes the limit of their own client only; the change is an event
// with the user who made it; at a limit of 0 an AI call is refused and the CV says so in plain words.
import { Client, LEAD, md5id, runOf, sleep, templateJob, test } from './lib.mjs';

// The limit may change once a minute per client: wait the minute out instead of failing.
/** @param {Client} c @param {number} usd @returns {Promise<any>} */
async function setLimit(c, usd) {
  for (let i = 0; i < 16; i++) {
    const r = await c.call('PUT', '/api/budget', { limit_usd: usd });
    if (r.status !== 429) return r;
    await sleep(5000);
  }
  throw new Error('PUT /api/budget still answers slow_down after 80 s');
}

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

  // The limit is per client. The bank sets its own to 0; the other client's stays.
  const me = (await cb.ok('GET', '/api/session')).user;
  const siEvents0 = (await si.ok('GET', '/api/events?name=budget.changed&limit=1')).total;
  const cbEvents0 = (await cb.ok('GET', '/api/events?name=budget.changed&limit=1')).total;
  const over = await cb.call('PUT', '/api/budget', { limit_usd: cbCost.hard_cap_usd + 0.01 });
  check(over.status === 422 && over.body.error.code === 'budget_capped' && over.body.error.field === 'limit_usd',
    `a limit above the cap is refused beside its field (${over.status} ${over.body?.error?.code})`);
  const word = await cb.call('PUT', '/api/budget', { limit_usd: 'a lot' });
  check(word.status === 422 && word.body.error.field === 'limit_usd', `a limit that is not a number is refused (${word.status})`);
  const set = await setLimit(cb, 0);
  const changedAt = Date.now();
  try {
    check(set.status === 200 && set.body.limit_usd === 0, `the bank's limit is now $0 (${set.status}, $${set.body?.limit_usd})`);
    check(set.body.hard_cap_usd === cbCost.hard_cap_usd, `the cap did not move ($${set.body.hard_cap_usd})`);
    const guarded = await cb.ok('GET', '/api/ai/state');
    check(guarded.mode === 'budget_blocked' && guarded.control.screening === 'needs_person',
      'the hard limit is visible before a recruiter attempts a new screen');
    const siNow = await si.ok('GET', '/api/cost');
    check(siNow.limit_usd === cost.limit_usd, `the other client's limit did not move ($${siNow.limit_usd}, was $${cost.limit_usd})`);
    const cbEvents = await cb.ok('GET', '/api/events?name=budget.changed&limit=1');
    const ev = cbEvents.items[0];
    check(cbEvents.total === cbEvents0 + 1, `exactly one budget.changed event in the bank (${cbEvents.total - cbEvents0})`);
    check(ev && ev.actor_kind === 'user' && ev.actor_user_id === md5id(`user:${LEAD.carbon}`) && ev.actor_name === me.name,
      `the event names the user who changed it (${ev?.actor_name})`);
    check(ev && ev.details.new_usd === 0 && ev.details.old_usd === cbCost.limit_usd, `with the old and the new amount (${ev?.details.old_usd} -> ${ev?.details.new_usd})`);
    const siEvents = (await si.ok('GET', '/api/events?name=budget.changed&limit=1')).total;
    check(siEvents === siEvents0, `the other client reads no new budget.changed event (${siEvents - siEvents0})`);
    const again = await cb.call('PUT', '/api/budget', { limit_usd: 1 });
    check(again.status === 429 && again.body.error.code === 'slow_down', `a second change inside a minute is refused (${again.status})`);

    // At a limit of 0: a CV no stored AI reply covers is not screened, and says why. The other client still screens.
    const mark = Array.from({ length: 12 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
    /** @param {string} name */
    const cv = (name) => ({ name: `budget-${mark}.txt`, bytes: Buffer.from(`${name}\nSenior accountant\n\nExperience\nChief accountant at a trading firm, 2015 to 2024. Month-end close, tax filing, audit support.\nProject ${mark}: moved the ledger to a new system.\n\nEducation\nBachelor of Accounting, 2010\n`, 'utf8') });
    const pos = (await cb.ok('GET', '/api/job-refs')).items[0];
    const job = await templateJob(cb, pos.unit_id, { external_ref: pos.id });
    const { run } = await uploadOne(cb, job.id, 'carbon', cv('Nguyễn Thị Mai'));
    const items = (await cb.ok('GET', `/api/runs/${run.id}/items`)).items;
    check(run.status !== 'running' && items.length === 1 && items[0].outcome === 'failed' && items[0].fail_code === 'ai_budget_reached',
      `at $0 the CV ends as failed, ai_budget_reached (${run.status}; ${items[0]?.outcome} ${items[0]?.fail_code})`);
    check(/budget/i.test(items[0]?.message || '') && !/Traceback|Error:/.test(items[0]?.message || ''), `with a plain text ("${items[0]?.message}")`);
    const refused = (await cb.ok('GET', `/api/events?run_id=${run.id}&name=ai.call_refused`)).total;
    check(refused === 1, `one ai.call_refused event for the run (${refused})`);
    const siJob = await templateJob(si, md5id('unit:silico:pod_eu_fintech'));
    const other = await uploadOne(si, siJob.id, 'silico', cv('Trần Văn Bình'));
    const otherItems = (await si.ok('GET', `/api/runs/${other.run.id}/items`)).items;
    check(other.run.status === 'done' && otherItems.length === 1 && otherItems[0].outcome === 'ok',
      `the other client's CV is screened in the same minute (${other.run.status}; ${otherItems[0]?.outcome} ${otherItems[0]?.fail_code ?? ''})`);
  } finally {
    await sleep(Math.max(0, 61_000 - (Date.now() - changedAt)));
    const back = await setLimit(cb, cbCost.limit_usd);
    check(back.status === 200 && back.body.limit_usd === cbCost.limit_usd, `the bank's limit is set back to $${cbCost.limit_usd} (${back.status})`);
  }
});

/** @param {Client} c @param {string} jobId @param {string} client @param {{name: string, bytes: any}} file */
async function uploadOne(c, jobId, client, file) {
  let run = await c.ok('POST', '/api/runs', { job_id: jobId, source_id: md5id(`source:${client}:board_a`), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  await c.ok('PUT', `/api/runs/${run.id}/files`, undefined, file);
  run = await c.ok('POST', `/api/runs/${run.id}/close`);
  const t = Date.now();
  while (run.status === 'running' && Date.now() - t < 120_000) {
    await sleep(1500);
    run = await c.ok('GET', `/api/runs/${run.id}`);
  }
  return { run };
}
