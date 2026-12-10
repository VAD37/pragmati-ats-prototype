// Export through the recruiter session. The guest and another tenant cannot retrieve the sheet.
import { Client, LEAD, freshCv, md5id, runOf, templateJob, test } from './lib.mjs';
import { reviewer, sendOne } from './lib/share.mjs';

test('ranked CSV export', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = await templateJob(si, md5id('unit:silico:pod_sg_platform'));
  const path = `/api/jobs/${job.id}/export.csv`;
  const before = await si.ok('GET', path);
  check(before.trim().split('\n').length === 1, 'empty job exports just the header');
  const phone = '09' + String(Date.now()).slice(-8);
  const email = `export-${phone}@example.test`;
  const cv = freshCv({ email, phone });
  await runOf(si, job.id, [cv], { client: 'silico', source: 'board_b' });
  const { items } = await si.ok('GET', `/api/jobs/${job.id}/applications`);
  await si.ok('PUT', `/api/applications/${items[0].id}/shortlist`, { on: true });
  await si.ok('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, {});
  const sheet = await si.call('GET', path);
  check(sheet.status === 200 && sheet.body.includes(cv.given), 'owner downloads the screened candidate');
  check(sheet.body.startsWith('Rank,Name,Title,Years,Fit,Why,Must-haves met,Checked by'), 'expected export headers');
  check(!sheet.body.includes(email) && !sheet.body.includes(phone), 'even a shortlisted row omits contact information');
  const cb = await Client.as(LEAD.carbon);
  check((await cb.call('GET', path)).status === 404, 'other tenant cannot see the export');
  const { g, r } = await reviewer(await sendOne(si, job));
  check(r.status === 204 && (await g.call('GET', path)).status === 401, 'signed-in guest cannot download the sheet');
});
