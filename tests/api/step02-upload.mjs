// Step 2: CVs accepted at once (250 ms or less at the server), a run per batch with its stages, source and consent
// time on every CV, pages read plus pages flagged equal pages in the file.
import { Client, LEAD, md5id, manifest, runOf, templateJob, test } from './lib.mjs';

test('step 2 upload and runs', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = await templateJob(si, md5id('unit:silico:pod_us_core'));
  const files = manifest().filter((f) => f.client === 'silico' && f.source.id === 'board_a' && !(f.flags || []).includes('bad_file')).slice(0, 4);
  const { run, accepts } = await runOf(si, job.id, files, { client: 'silico', source: 'board_a' });
  check(Math.max(...accepts) <= 250, `accept time at most 250 ms (slowest ${Math.max(...accepts)} ms)`);
  check(run.status === 'done', `the run ends (${run.status} at ${run.stage})`);
  check(run.total === files.length && run.stages.received === files.length, `one item per file (${run.total})`);
  check(run.source && run.source.name && run.consent_at, 'the run carries its source and consent time');
  const listed = (await si.ok('GET', `/api/runs?job_id=${job.id}`)).items;
  check(listed.some((r) => r.id === run.id), 'the run shows in the run inbox for its job');
  const items = (await si.ok('GET', `/api/runs/${run.id}/items`)).items;
  for (const it of items.filter((x) => x.cv && x.cv.id)) {
    const q = await si.ok('GET', `/api/cvs/${it.cv.id}`);
    check(q.person.sources.length > 0 && q.person.sources.every((s) => s.name && s.consent_at), `item ${it.no}: source and consent on the CV`);
    check(q.pages.length === q.pages_total, `item ${it.no}: pages read plus flagged = pages in the file (${q.pages.length}/${q.pages_total})`);
  }
  const j = await si.ok('GET', `/api/jobs/${job.id}`);
  check(j.counts.by_source.length > 0, 'the job shows a count per source');
});
