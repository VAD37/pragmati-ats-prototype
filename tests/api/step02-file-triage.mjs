// A recruiter can handle a refusal before closing the batch. Retrying a decision records it only once.
import { Client, LEAD, freshCv, md5id, runEvents, sleep, templateJob, test } from './lib.mjs';

test('step 2 file triage', async (check) => {
  const recruiter = await Client.as('u_si_recruiter_us');
  const job = await templateJob(recruiter, md5id('unit:silico:pod_us_core'));
  const run = await recruiter.ok('POST', '/api/runs', { job_id: job.id });
  const base = `/api/runs/${run.id}`;
  await recruiter.ok('PUT', base + '/files', undefined, {
    name: 'sample-image.pdf', bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]),
  });
  const unreadPath = base + '/items?outcome=unread';
  let unread = await recruiter.ok('GET', unreadPath);
  for (let i = 0; !unread.total && i < 80; i++) {
    await sleep(250);
    unread = await recruiter.ok('GET', unreadPath);
  }
  const item = unread.items[0];
  check(unread.total === 1 && item.fail_code === 'wrong_type' && item.original_stored === false, 'one refusal has a reason and no stored original');
  const mark = base + `/items/${item.no}/triage`;
  for (const user of ['u_si_recruiter_eu', LEAD.carbon]) {
    const other = await Client.as(user);
    check((await other.call('POST', mark, { action: 'ignore' })).status === 404, 'outside the job scope returns 404');
  }
  check((await new Client().call('POST', mark, { action: 'report' })).status === 401, 'a signed-out user cannot report a file');
  for (const action of ['report', 'ignore']) {
    const results = await Promise.all([1, 2].map(() => recruiter.call('POST', mark, { action })));
    check(results.every(r => r.status === 204), 'concurrent decisions complete');
  }
  const sibling = freshCv({});
  await recruiter.ok('PUT', base + '/files', undefined, { name: sibling.name, bytes: sibling.bytes });
  let final = await recruiter.ok('POST', base + '/close');
  for (let i = 0; final.status === 'running' && i < 120; i++) {
    await sleep(1000);
    final = await recruiter.ok('GET', base);
  }
  check(final.status === 'done' && final.ready === 1 && final.failed === 1 && final.total === 2, 'the second CV finishes in the same batch');
  check(final.needs_file_review === 0, 'the ignored item clears from the home action count');
  const [saved] = (await recruiter.ok('GET', unreadPath)).items;
  check(saved.ignored && saved.reported && saved.outcome === 'refused' && saved.fail_code === 'wrong_type', 'both decisions survive reload alongside the original outcome');
  for (const event of ['run.file_ignored', 'run.file_reported']) {
    const log = await runEvents(recruiter, run.id, event);
    check(log.length === 1 && log[0].item_no === item.no && log[0].actor_name && log[0].details.reason === 'wrong_type', 'one identified actor and file number per decision');
  }
  const ready = (await recruiter.ok('GET', base + '/items?outcome=ok')).items[0];
  check((await recruiter.call('POST', base + `/items/${ready.no}/triage`, { action: 'ignore' })).status === 409, 'a ready sibling cannot be ignored as unreadable');
});
