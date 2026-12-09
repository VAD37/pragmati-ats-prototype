// Step 65: the telemetry of the AI agents (owner: "there is telemetry to check AI agents run"). A run names the user who
// started it; every AI call of the client is one row (kind, model, mode, tokens, cost, time, outcome, never a prompt or
// CV text) with totals; the operations page splits this client's spend from the outside-product spend and names the
// mode and model.
import { Client, LEAD, freshCv, md5id, runEvents, runOf, templateJob, test } from './lib.mjs';

test('step 65 AI telemetry', async (check) => {
  const si = await Client.as(LEAD.silico);
  const me = (await si.ok('GET', '/api/session')).user;
  const job = await templateJob(si, md5id('unit:silico:pod_us_core'));
  const files = [freshCv(), freshCv(), freshCv(), freshCv()]; // new CVs: no stored reply covers them, so each is read
  const { run } = await runOf(si, job.id, files, { client: 'silico', source: 'board_a' });
  check(run.status === 'done', `the run ends (${run.status})`);

  // 1. The user who started the run is in the log.
  const started = await runEvents(si, run.id, 'run.started');
  check(started.length === 1 && started[0].actor_kind === 'user' && started[0].actor_name === me.name && started[0].details.kind === 'upload',
    `one run.started naming the user (${started.length}, ${started[0]?.actor_kind}, ${started[0]?.actor_name})`);
  const received = await runEvents(si, run.id, 'run.received');
  check(received.length === files.length && received.every((/** @type {any} */ e) => e.actor_kind === 'system'), `run.received stays one per file, by the system (${received.length})`);

  // 2. One row per AI call, with the totals of the run.
  const list = await si.ok('GET', `/api/ai/calls?run_id=${run.id}&limit=500`);
  const items = list.items;
  const kinds = (/** @type {string} */ k) => items.filter((/** @type {any} */ x) => x.kind === k).length;
  check(list.total === items.length && items.length === run.ai_calls, `every call is a row: ${items.length} rows, the run page says ${run.ai_calls}`);
  check(kinds('read') === files.length, `one read per CV (${kinds('read')} of ${files.length})`);
  check(items.every((/** @type {any} */ x) => ['read', 'judge', 'draft'].includes(x.kind)), 'each row has a kind: read, judge or draft');
  check(items.filter((/** @type {any} */ x) => x.kind === 'read').every((/** @type {any} */ x) => x.cv && x.cv.subject_key && x.subject_key === x.cv.subject_key), 'a read row names its CV by subject_key');
  check(items.every((/** @type {any} */ x) => x.run_id === run.id && x.job_id === job.id), 'every row names the run and the job');
  const keys = ['id', 'at', 'run_id', 'job_id', 'cv', 'subject_key', 'kind', 'model', 'mode', 'input_tokens', 'output_tokens', 'cache_read_tokens', 'cache_write_tokens', 'cost_usd', 'ms', 'outcome', 'fail_code'];
  check(items.every((/** @type {any} */ x) => Object.keys(x).sort().join() === [...keys].sort().join()), 'a row carries these fields and no others (no prompt, no reply, no CV text)');
  check(items.every((/** @type {any} */ x) => ['ok', 'reused', 'refused', 'retried', 'failed'].includes(x.outcome) && (x.mode === 'mock' || x.mode === 'real') && Number.isInteger(x.input_tokens) && typeof x.cost_usd === 'number'),
    'outcome, mode, tokens and cost have their types');
  const sum = (/** @type {string} */ k) => items.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x[k], 0);
  const t = list.runs.find((/** @type {any} */ r) => r.run_id === run.id);
  check(list.runs.length === 1 && t && t.calls === items.length && t.input_tokens === sum('input_tokens') && t.output_tokens === sum('output_tokens') && t.ms === sum('ms'),
    `the run's totals equal its rows (${t?.calls} calls, ${t?.input_tokens} in, ${t?.output_tokens} out)`);
  check(t && Math.abs(t.cost_usd - run.cost_usd) < 1e-9 && Math.abs(sum('cost_usd') - run.cost_usd) < 1e-9, `the run's cost equals the run page ($${run.cost_usd})`);
  check(t && t.mode === run.ai.mode && t.model === run.ai.model && ['mock', 'real'].includes(run.ai.mode), `the run says what answered it: ${run.ai.mode}, ${run.ai.model}`);
  const page = await si.ok('GET', `/api/ai/calls?run_id=${run.id}&limit=2&offset=1`);
  check(page.items.length === 2 && page.total === items.length && page.items[0].id === items[1].id, 'limit and offset page the list; total stays the count');
  const byJob = await si.ok('GET', `/api/ai/calls?job_id=${job.id}&limit=500`);
  check(byJob.total === items.length, `by job: the same ${byJob.total} calls`);

  // 3. Another client sees none of it.
  const cb = await Client.as(LEAD.carbon);
  const other = await cb.ok('GET', `/api/ai/calls?run_id=${run.id}`);
  check(other.total === 0 && other.items.length === 0 && other.runs.length === 0, 'another client reads no call of this run');
  check((await cb.call('GET', '/api/ai/calls?run_id=not-an-id')).status === 404, 'a run id that is not an id is a 404, like every route');

  // 4. Operations: own spend, the outside spend apart, the mode and the model.
  const all = await si.ok('GET', '/api/ai/calls?limit=1');
  const ops = await si.ok('GET', '/api/ops');
  const cost = await si.ok('GET', '/api/cost');
  check(Math.abs(ops.ai.cost_usd - all.totals.cost_usd) < 1e-9, `ops.ai.cost_usd is this client's own spend ($${ops.ai.cost_usd}, the calls list says $${all.totals.cost_usd})`);
  check(Math.abs(ops.ai.outside_product_usd - cost.outside_product_usd) < 1e-9, `the outside-product spend is its own field ($${ops.ai.outside_product_usd}, the cost page says $${cost.outside_product_usd})`);
  check(Math.abs(ops.ai.own_usd - cost.own_usd) < 1e-9 && ops.ai.own_usd === ops.ai.cost_usd, `Operations and the cost page give the same own spend under the same name ($${ops.ai.own_usd}, $${cost.own_usd})`);
  check(ops.ai.mode === run.ai.mode && ops.ai.model === run.ai.model, `ops says the AI mode and model (${ops.ai.mode}, ${ops.ai.model})`);
  check(ops.ai.calls + ops.ai.failed + ops.ai.refused === all.totals.calls, `ops calls ${ops.ai.calls} + failed ${ops.ai.failed} + refused ${ops.ai.refused} are the ${all.totals.calls} calls made in the list`);
  const cbOps = await cb.ok('GET', '/api/ops');
  check(cbOps.ai.outside_product_usd === ops.ai.outside_product_usd, 'the outside spend is the same site number for both clients');

  // 4b. Row 52: the run page's poll is a light route: the AI part's up flag and this run's failed calls, no scrape of 4 parts.
  const state = await si.ok('GET', `/api/ai/state?run_id=${run.id}`);
  check(state.up === true && state.failed === list.totals.failed && Object.keys(state).sort().join() === 'control,failed,mode,up', `GET /api/ai/state: the AI is up and the run's failed calls are the totals' (${JSON.stringify(state)})`);
  const t0 = Date.now();
  await Promise.all(Array.from({ length: 30 }, () => si.ok('GET', `/api/ai/state?run_id=${run.id}`)));
  check(Date.now() - t0 < 3000, `30 polls at once answer in under 3 s (${Date.now() - t0} ms)`);

  // 5. A repeat run names its user too.
  const again = await si.ok('POST', `/api/jobs/${job.id}/rescreen`);
  const rid = again.run_id || again.id;
  const st = await runEvents(si, rid, 'run.started');
  check(st.length === 1 && st[0].actor_name === me.name && st[0].details.kind === 'rescreen', `a repeat run: run.started by the user (${st.length}, ${st[0]?.details?.kind})`);
});
