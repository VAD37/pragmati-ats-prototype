// Precondition 1: the mock path as a pilot user sees it. Read-only. Usage: node evals/pilot/live-mock.mjs <base>
import { Client, LEAD } from '../../tests/api/lib.mjs';
for (const [k, u] of Object.entries(LEAD)) {
  const c = await Client.as(u);
  const runs = (await c.ok('GET', '/api/runs?limit=100')).items;
  const done = runs.filter((/** @type {any} */ r) => r.status === 'done' && r.kind === 'upload' && r.total >= 10).sort((/** @type {any} */ a, /** @type {any} */ b) => b.total - a.total)[0];
  const apps = await c.ok('GET', `/api/jobs/${done.job.id}/applications?limit=500`);
  let nonNf = 0, withQ = 0, bad = 0;
  for (const a of apps.items) for (const r of a.results) { if (r.result !== 'not_found' && r.result !== 'not_checked') { nonNf++; if (r.quote && r.quote.text) withQ++; } }
  const failedAll = runs.reduce((/** @type {any} */ n, /** @type {any} */ r) => n + (r.failed || 0), 0);
  console.log(JSON.stringify({ client: k, user: (await c.ok('GET', '/api/session')).user.name, run: done.id.slice(0, 8), job: done.job.title, kind: done.kind, status: done.status,
    total: done.total, screened: done.stages.screened, failed: done.failed, skipped: done.skipped, ai_calls: done.ai_calls, cost: done.cost_usd,
    bands: apps.bands, apps: apps.items.length, results_met_or_partly: nonNf, with_quote: withQ, failed_all_runs: failedAll, runs_total: runs.length }));
}
