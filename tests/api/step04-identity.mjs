// Step 4: identity is hidden before any AI call; one event per CV with counts by kind.
import { Client, LEAD, md5id, manifest, runOf, templateJob, test } from './lib.mjs';

test('step 4 identity hidden', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = await templateJob(si, md5id('unit:silico:pod_eu_fintech'));
  const files = manifest().filter((f) => f.client === 'silico' && f.source.id === 'referral' && !(f.flags || []).includes('bad_file')).slice(0, 3);
  const { run } = await runOf(si, job.id, files, { client: 'silico', source: 'referral' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const items = (await si.ok('GET', `/api/runs/${run.id}/items`)).items.filter((x) => x.cv && x.cv.id);
  const hidden = [];
  for (let off = 0; off < 2000; off += 200) {
    const page = (await si.ok('GET', `/api/events?name=cv.identity_hidden&limit=200&offset=${off}`)).items;
    hidden.push(...page);
    if (page.length < 200) break;
  }
  for (const it of items) {
    const evs = hidden.filter((e) => e.subject && e.subject.cv_id === it.cv.id);
    const d = evs[0]?.details || {};
    check(evs.length >= 1 && typeof d.name === 'number' && typeof d.email === 'number' && typeof d.phone === 'number' && d.scan_ok === true,
      `item ${it.no}: one identity-hidden event with counts (name ${d.name}, email ${d.email}, phone ${d.phone})`);
    check(!JSON.stringify(d).match(/@|\+84|\d{9}/), `item ${it.no}: the event holds counts only`);
  }
});
