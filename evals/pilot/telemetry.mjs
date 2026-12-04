// Telemetry proof after a pilot: what the product's routes show against what the stack's ledger holds.
// Usage: node evals/pilot/telemetry.mjs <base> <pilot json>   (env PILOT_PSQL as in pilot.ts). Read only, plus one repeat run.
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { Client, LEAD, sleep } from '../../tests/api/lib.mjs';

/** @type {any} */ const pilot = JSON.parse(readFileSync(process.argv[3] ?? '', 'utf8'));
/** @param {string} q */
const psql = (q) => execSync(process.env.PILOT_PSQL ?? '', { input: q + ';', encoding: 'utf8' }).trim();
/** @type {any} */ const out = { at: new Date().toISOString(), per_client: {} };
/** @type {any} */ const WHO = { bank: LEAD.carbon, silico: LEAD.silico };
const near = (/** @type {any} */ a, /** @type {any} */ b) => Math.abs(a - b) < 1e-6;

for (const side of ['bank', 'silico']) {
  const c = await Client.as(WHO[side]);
  const me = (await c.ok('GET', '/api/session')).user;
  const mine = pilot.runs.filter((/** @type {any} */ r) => r.side === side);
  /** @type {any} */ const o = { user: me.name, runs: [] };
  // 1. runs page (GET /api/runs) against the ledger rows of that run
  const runs = (await c.ok('GET', '/api/runs?limit=100')).items;
  for (const r of mine) {
    const page = runs.find((/** @type {any} */ x) => x.id === r.run_id);
    const led = JSON.parse(psql(`select json_build_object('calls', count(*) filter (where status='ok'), 'usd', coalesce(sum(cost_usd) filter (where status='ok'),0)::float, 'in', coalesce(sum(input_tokens),0), 'out', coalesce(sum(output_tokens),0)) from keep.ai_usage where run_id='${r.run_id}'`));
    o.runs.push({ run: r.run_id.slice(0, 8), job: r.job, page_ai_calls: page.ai_calls, page_cost: page.cost_usd, ledger_calls: led.calls, ledger_usd: led.usd, same: page.ai_calls === led.calls && near(page.cost_usd, led.usd) });
  }
  // 2. AI cost page (GET /api/cost): the site's spent against the whole ledger, and this client's runs
  const cost = await c.ok('GET', '/api/cost');
  const all = JSON.parse(psql(`select json_build_object('all_usd', coalesce(sum(cost_usd),0)::float, 'product_usd', coalesce(sum(cost_usd) filter (where origin='product'),0)::float, 'ledger_usd', coalesce(sum(cost_usd) filter (where origin='evals_ledger'),0)::float, 'rows', count(*)) from keep.ai_usage where status in ('ok','failed')`));
  const clientRuns = JSON.parse(psql(`select coalesce(json_agg(json_build_object('run', r.id::text, 'usd', (select coalesce(sum(cost_usd),0)::float from keep.ai_usage u where u.run_id=r.id and u.status in ('ok','failed')))), '[]') from runs r where r.client_id = (select client_id from users where code='${WHO[side]}' limit 1)`).split('\n').pop() || '[]');
  const sumRuns = cost.runs.reduce((/** @type {any} */ n, /** @type {any} */ r) => n + r.cost_usd, 0);
  o.cost_page = { spent_usd: cost.spent_usd, limit_usd: cost.limit_usd, hard_cap_usd: cost.hard_cap_usd, outside_product_usd: cost.outside_product_usd, held_usd: cost.held_usd, runs_listed: cost.runs.length, runs_sum_usd: Number(sumRuns.toFixed(6)), other_runs: cost.other_runs, per_cv_usd: cost.per_cv_usd,
    ledger_all_usd: all.all_usd, ledger_product_usd: all.product_usd, ledger_evals_usd: all.ledger_usd, equal: near(cost.spent_usd, all.all_usd) };
  // 3. AI check page
  const chk = await c.ok('GET', '/api/ai-check');
  o.ai_check = { pass_line_pct: chk.pass_line_pct, golden: chk.golden, rounds: chk.rounds.length };
  // 4. activity log for the run, with the acting user
  /** @type {Record<string, number>} */ const ev = {};
  for (const r of mine) {
    const es = [...(await c.ok('GET', `/api/events?run_id=${r.run_id}&limit=200`)).items, ...(await c.ok('GET', `/api/events?job_id=${r.job_id}&limit=200`)).items.filter((/** @type {any} */ e) => !e.run_id)];
    for (const e of es) { const k = `${e.name}|${e.actor_kind}|${e.actor_name ?? '-'}`; ev[k] = (ev[k] || 0) + 1; }
  }
  o.events = ev;
  // 5. operations page
  const ops = await c.ok('GET', '/api/ops');
  const calls = JSON.parse(psql(`select json_build_object('ok', count(*) filter (where status='ok' and origin='product'), 'reused', count(*) filter (where status='reused'), 'refused', count(*) filter (where status='refused'), 'usd', coalesce(sum(cost_usd) filter (where origin='product'),0)::float) from keep.ai_usage u where (u.client_id = (select client_id from users where code='${WHO[side]}' limit 1) or u.client_id is null)`));
  o.ops = { ai: ops.ai, errors: ops.errors, last_run: ops.last_run, ledger_client: calls, services: ops.services.map((/** @type {any} */ s) => `${s.part}:${s.up}`).join(' ') };
  out.per_client[side] = o;
}

// Repeat: the same jobs screened again. Stored replies are reused: 0 calls, $0.
out.repeat = [];
for (const side of ['bank', 'silico']) {
  const c = await Client.as(WHO[side]);
  for (const r of pilot.runs.filter((/** @type {any} */ x) => x.side === side)) {
    let run = await c.ok('POST', `/api/jobs/${r.job_id}/rescreen`);
    const t = Date.now();
    while (run.status === 'running' && Date.now() - t < 120000) { await sleep(1000); run = await c.ok('GET', `/api/runs/${run.id}`); }
    out.repeat.push({ side, job: r.job, kind: run.kind, status: run.status, total: run.total, ai_calls: run.ai_calls, cost_usd: run.cost_usd });
  }
}
writeFileSync(new URL('../runs/pilot-telemetry-' + pilot.label + '.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
