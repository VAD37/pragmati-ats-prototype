// P1, P2, P3 and the recent list: the activity log by run and by stage, the operations page from the running
// services, the numbers panel with its labels, the recently viewed list, and the reset that is not a route.
import { Client, LEAD, freshCv, md5id, runOf, templateJob, test } from './lib.mjs';

test('step 18 ops, numbers, activity, recent', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = await templateJob(si, md5id('unit:silico:pod_sg_platform'));
  const { run } = await runOf(si, job.id, [freshCv({}), freshCv({}), freshCv({})], { client: 'silico', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);

  // P1 by run
  const byRun = await si.ok('GET', `/api/activity?by=run&job_id=${job.id}`);
  const mine = byRun.items.find((/** @type {any} */ r) => r.run.id === run.id);
  check(!!mine && mine.events > 0, `the run is in the log by run (${mine?.events} events)`);
  const evs = await si.ok('GET', `/api/events?run_id=${run.id}&limit=1`);
  check(mine.events === evs.total, `its event count equals the events route (${mine.events} / ${evs.total})`);
  const stages = Object.values(mine.stages).reduce((a, b) => a + b, 0);
  const scored = await si.ok('GET', `/api/events?run_id=${run.id}&name=cv.scored&limit=1`);
  check(stages === mine.events && mine.stages.screened === 4 && scored.total === 3, `the stages add up to the events; screened holds three cv.scored and one stage change (${mine.stages.screened}, ${scored.total})`);
  // P1 by stage
  const byStage = await si.ok('GET', '/api/activity?by=stage');
  check(byStage.items.length > 0 && byStage.items.every((/** @type {any} */ s) => s.events > 0 && s.runs >= 0), `by stage: ${byStage.items.map((/** @type {any} */ s) => s.stage).join(',')}`);
  check((await si.call('GET', '/api/activity?by=nothing')).status === 422, 'a bad grouping is refused');
  const one = await si.ok('GET', `/api/events/${evs.items[0].id}`);
  check(one.id === evs.items[0].id && typeof one.text === 'string' && one.raw && one.raw.name === evs.items[0].name, 'one event opens whole: text and raw');
  check((await si.call('GET', '/api/events/999999999')).status === 404, 'an event that is not there: 404');

  // P2
  const ops = await si.ok('GET', '/api/ops');
  const up = Object.fromEntries(ops.services.map((/** @type {any} */ s) => [s.part, s.up]));
  check(up.api && up.jobs && up.ai && up.mocks, `every part answers (${JSON.stringify(up)})`);
  check(ops.services.find((/** @type {any} */ s) => s.part === 'api').memory_used_bytes > 1e6, 'api memory is a real reading');
  check(ops.last_run && ops.last_run.total >= 1 && ops.ai.calls > 0, `last run and AI use are real (${ops.last_run?.total} CVs, ${ops.ai.calls} calls)`);
  check(ops.scope.includes('whole site'), 'the scope of the service numbers is stated');
  // P3
  const nums = await si.ok('GET', '/api/numbers');
  check(nums.items.length === 6, `six lines for this client (${nums.items.length})`);
  check(nums.items.every((/** @type {any} */ n) => n.today.label === 'quoted' && n.target.label === 'target' && n.measured.label === 'measured'), 'every figure is labelled');
  const t = nums.items.find((/** @type {any} */ n) => n.id === 'si_screening_time');
  check(t.measured.value !== null && t.projection.label === 'projection' && t.projection.value === 10.25, `screening time is measured and its saving is a projection (${t.measured.value}, ${t.projection?.value})`);
  // Row 34: the measured screening time is a recount of the run's own events, first run.received to run.finished.
  const rEv = (await si.ok('GET', `/api/events?run_id=${run.id}&limit=500`)).items;
  const recvAt = Math.min(...rEv.filter((/** @type {any} */ e) => e.name === 'run.received').map((/** @type {any} */ e) => Date.parse(e.at)));
  const finAt = Math.max(...rEv.filter((/** @type {any} */ e) => e.name === 'run.finished').map((/** @type {any} */ e) => Date.parse(e.at)));
  const recount = (finAt - recvAt) / 1000 / 3600;
  check(Number.isFinite(recount) && Math.abs(t.measured.value - recount) <= Math.max(2 / 3600, recount * 0.001) + 0.00006, `screening time (${t.measured.value} h) equals a recount from the run's events (${recount.toFixed(5)} h)`);
  check(!nums.items.some((/** @type {any} */ n) => n.measured.value !== null && n.measured.basis === ''), 'a measured figure says what it is from');
  const cb = await Client.as(LEAD.carbon);
  const cbn = await cb.ok('GET', '/api/numbers');
  check(cbn.items.length === 6 && cbn.items[0].id === 'cb_screening_time', `the bank has its own lines (${cbn.items.length})`);

  // recent
  const cvId = (await si.ok('GET', `/api/jobs/${job.id}/applications?limit=1`)).items[0].card.cv_id;
  const r0 = (await si.ok('GET', '/api/recent')).total;
  check((await si.call('POST', '/api/recent', { kind: 'cv', id: cvId })).status === 204, 'a CV opened is noted');
  await si.ok('POST', '/api/recent', { kind: 'job', id: job.id });
  await si.ok('POST', '/api/recent', { kind: 'cv', id: cvId });
  const r1 = await si.ok('GET', '/api/recent');
  check(r1.total - r0 === 2 && r1.items[0].kind === 'cv' && r1.items[0].id === cvId && r1.items[1].id === job.id, `two entries, the latest first, none twice (${r1.total - r0})`);
  check((await si.call('POST', '/api/recent', { kind: 'thing', id: cvId })).status === 422, 'a bad kind is refused');
  check((await cb.call('POST', '/api/recent', { kind: 'cv', id: cvId })).status === 404, 'a CV of another client is not found');

  // P5: the reset is a command on the node, not a route
  check((await si.call('POST', '/api/reset')).status === 404 && (await si.call('GET', '/api/reset')).status === 404, 'the reset is not a route');
});
