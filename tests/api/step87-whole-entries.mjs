// Logs are whole logs (default 87): an event carries every stored field, `GET /api/events/{id}` adds the sentence and the
// raw row, a run and a job carry `stored`. The CV file route answers only when cv_download is on (default 90).
import { Client, LEAD, freshCv, md5id, runOf, templateJob, test } from './lib.mjs';

test('step 87 whole entries', async (check) => {
  const c = await Client.as(LEAD.silico);
  const job = await templateJob(c, md5id('unit:silico:pod_sg_platform'));
  const { run } = await runOf(c, job.id, [freshCv({})], { client: 'silico' });
  const list = await c.ok('GET', `/api/events?run_id=${run.id}&limit=200`);
  const keys = ['id', 'at', 'name', 'stage', 'actor_kind', 'actor_role', 'actor_user_id', 'actor_name', 'run_id', 'job_id', 'link_id', 'item_no', 'subject_key', 'unit_id', 'details'];
  check(list.items.length > 0 && list.items.every((/** @type {any} */ e) => keys.every((k) => k in e)), `every event of the run carries all ${keys.length} stored fields (${list.items.length} events)`);
  const one = await c.ok('GET', `/api/events/${list.items[0].id}`);
  check(typeof one.text === 'string' && one.text.length > 0 && one.raw && one.raw.id === list.items[0].id, 'one event: the sentence and the raw row');
  check(['id', 'at', 'name', 'stage', 'actor_kind', 'actor_role', 'actor_user_id', 'run_id', 'job_id', 'link_id', 'item_no', 'subject_key', 'details'].every((k) => k in one.raw), 'the raw row holds the stored columns');
  const r = await c.ok('GET', `/api/runs/${run.id}`);
  check(r.stored && r.stored.id === run.id && r.stored.client_id && 'consent_at' in r.stored && 'source_id' in r.stored, 'a run carries everything stored (stored)');
  const j = await c.ok('GET', `/api/jobs/${job.id}`);
  check(j.stored && j.stored.id === job.id && j.stored.text && 'source_text' in j.stored.text, 'a job carries everything stored, with its text row (stored)');
  const act = await c.ok('GET', `/api/activity?by=run&job_id=${job.id}`);
  check(act.total === 1 && act.items[0].run.id === run.id && act.items[0].events === list.total, `activity by run: one run, ${act.items[0]?.events} events = ${list.total}`);
  const stage = await c.ok('GET', `/api/activity?by=stage&job_id=${job.id}`);
  check(stage.items.reduce((/** @type {number} */ a, /** @type {any} */ s) => a + s.events, 0) + stage.no_stage === (await c.ok('GET', `/api/events?job_id=${job.id}&limit=1`)).total, 'activity by stage: the stages and no-stage add up to the job\'s events');

  // the file route
  const cv = (await c.ok('GET', `/api/jobs/${job.id}/applications?limit=1`)).items[0].card.cv_id;
  const off = await c.call('GET', `/api/cvs/${cv}/file`);
  check(off.status === 403 && off.body.error.code === 'download_off', `no download while cv_download is off (${off.status})`);
  const before = (await c.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
  await c.ok('PUT', '/api/settings/cv_download', { value: true });
  const on = await c.call('GET', `/api/cvs/${cv}/file`);
  await c.ok('PUT', '/api/settings/cv_download', { value: false });
  check(on.status === 200, `served while it is on (${on.status})`);
  const after = await c.ok('GET', '/api/events?name=cv.original_opened&limit=5');
  check(after.total === before + 1 && after.items[0].actor_name, 'one cv.original_opened event naming the user');
  const bank = await Client.as(LEAD.carbon);
  check((await bank.ok('GET', '/api/settings')).values.cv_download === false, 'the bank has it off too');
});
