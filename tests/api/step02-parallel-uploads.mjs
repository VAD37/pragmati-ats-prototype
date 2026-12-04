// Ten files sent to one run at the same moment (a browser sends many at once): every one is accepted, none answers
// a 500, and the run holds exactly ten when it ends.
import { Client, LEAD, freshCv, md5id, sleep, templateJob, test } from './lib.mjs';

test('step 2 parallel uploads', async (check) => {
  const c = await Client.as(LEAD.silico);
  const job = await templateJob(c, md5id('unit:silico:pod_sg_platform'));
  const run = await c.ok('POST', '/api/runs', { job_id: job.id, kind: 'upload' });
  const files = Array.from({ length: 10 }, () => freshCv({}));
  const answers = await Promise.all(files.map((f) => c.call('PUT', `/api/runs/${run.id}/files`, undefined, { name: f.name, bytes: f.bytes })));
  const codes = answers.map((a) => a.status);
  check(codes.every((s) => s === 202), `ten parallel uploads, all accepted (${codes.join(',')})`);
  await c.ok('POST', `/api/runs/${run.id}/close`);
  let r = await c.ok('GET', `/api/runs/${run.id}`);
  for (let i = 0; i < 120 && r.status === 'running'; i++) { await sleep(1500); r = await c.ok('GET', `/api/runs/${run.id}`); }
  check(r.status === 'done' && r.total === 10, `the run ends with 10 CVs (${r.status}, ${r.total})`);
  check(r.failed === 0 && r.skipped === 0, `none failed or skipped (${r.failed}, ${r.skipped})`);
});
