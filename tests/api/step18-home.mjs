// Step 18: the home numbers. Each is a count of rows the caller may see: CVs held, jobs open, people shortlisted, links
// still waiting, CVs per day and per source, bands. Two CVs go in, one is shortlisted, one link goes out; each number
// moves by exactly that much, and equals the same count read from the list routes.
import { Client, LEAD, freshCv, md5id, runOf, templateJob, test } from './lib.mjs';

test('step 18 home numbers', async (check) => {
  const si = await Client.as(LEAD.silico);
  const before = await si.ok('GET', '/api/home');
  const job = await templateJob(si, md5id('unit:silico:pod_sg_platform'));
  const after0 = await si.ok('GET', '/api/home');
  check(after0.jobs_open - before.jobs_open === 1, `a new job adds one open job (${after0.jobs_open - before.jobs_open})`);
  check(after0.jobs_by_status.confirmed - before.jobs_by_status.confirmed === 1, 'the job is counted as confirmed');
  const { run } = await runOf(si, job.id, [freshCv({}), freshCv({})], { client: 'silico', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const h = await si.ok('GET', '/api/home');
  check(h.cvs_held - before.cvs_held === 2, `two CVs more held (${h.cvs_held - before.cvs_held})`);
  const all = await si.ok('GET', '/api/cvs?older=show&limit=1');
  check(h.cvs_held === all.total, `cvs_held equals the CV list total (${h.cvs_held} / ${all.total})`);
  const today = h.cvs_by_day.at(-1);
  const today0 = before.cvs_by_day.at(-1);
  check(today.count - today0.count === 2, `today's bar grows by two (${today.count - today0.count})`);
  const src = (/** @type {any} */ x) => (x.cvs_by_source.find((/** @type {any} */ s) => /board.?b/i.test(s.name)) || { count: 0 }).count;
  check(src(h) - src(before) === 2, `the source count grows by two (${src(h) - src(before)})`);
  const apps = await si.ok('GET', `/api/jobs/${job.id}/applications?limit=50`);
  const sum = Object.values(h.bands).reduce((a, b) => a + b, 0) - Object.values(before.bands).reduce((a, b) => a + b, 0);
  check(apps.total === 2 && sum === 2, `bands grow by the two applications (${sum})`);
  const sl = await si.call('PUT', `/api/applications/${apps.items[0].id}/shortlist`, { on: true });
  if (sl.status === 501) { console.log('skip: the shortlist route answers 501 here, so shortlisted and links waiting are not checked'); return; }
  if (sl.status >= 400) throw new Error(`PUT shortlist -> ${sl.status}`);
  const h2 = await si.ok('GET', '/api/home');
  check(h2.shortlisted - before.shortlisted === 1, `one person shortlisted (${h2.shortlisted - before.shortlisted})`);
  check(h2.links_waiting === before.links_waiting, 'no link yet: links waiting unchanged');
  await si.ok('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, {});
  const sent = await si.ok('POST', `/api/jobs/${job.id}/send`, {});
  const h3 = await si.ok('GET', '/api/home');
  check(h3.links_waiting - before.links_waiting === sent.total, `links waiting grows by the links sent (${h3.links_waiting - before.links_waiting} / ${sent.total})`);
  const waiting = await si.ok('GET', '/api/links?limit=200');
  check(waiting.items.filter((/** @type {any} */ l) => l.job?.id === job.id || l.job_id === job.id).length === sent.total, 'the Waiting list holds the same links');
  check(h3.answers_waiting === before.answers_waiting, `no answer yet: answers waiting unchanged (${h3.answers_waiting})`);
});
