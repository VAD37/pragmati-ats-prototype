// Export through the recruiter session. The guest and another tenant cannot retrieve the sheet.
import { BASE, Client, LEAD, freshCv, md5id, runOf, templateJob, test } from './lib.mjs';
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
  const download = await fetch(BASE + path, { headers: { Cookie: [...si.jar].map(([k, v]) => `${k}=${v}`).join('; ') } });
  check(download.headers.get('x-row-count') === '1', 'download receipt counts the exported candidate rows');
  const bytes = Buffer.from(await download.arrayBuffer());
  check(bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), 'CSV includes the UTF-8 byte-order mark for Excel');
  const sheet = bytes.subarray(3).toString('utf8');
  check(download.status === 200 && sheet.includes(cv.given), 'owner downloads the screened candidate');
  check(sheet.startsWith('Rank,Name,Title,Years,Fit,Why,Must-haves met,Checked by'), 'expected export headers');
  check(!sheet.includes(email) && !sheet.includes(phone), 'even a shortlisted row omits contact information');
  const cb = await Client.as(LEAD.carbon);
  check((await cb.call('GET', path)).status === 404, 'other tenant cannot see the export');
  const { g, r } = await reviewer(await sendOne(si, job));
  check(r.status === 204 && (await g.call('GET', path)).status === 401, 'signed-in guest cannot download the sheet');
});
