// Step 2: CVs accepted at once (250 ms or less at the server), a run per batch with its stages, source and consent
// time on every CV, pages read plus pages flagged equal pages in the file.
// And the ZIP limits (gate 3 fix now 2): a ZIP too large once opened, or with too many files, is refused at upload
// with a plain text; a ZIP inside the limits is opened one file at a time.
import { Client, LEAD, makeZip, md5id, manifest, read, runOf, sleep, templateJob, test } from './lib.mjs';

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

  // ZIP limits. 21 files of 10 MB of zeros: 210 MB once opened (limit 200 MB), about 200 KB to send.
  let z = await si.ok('POST', '/api/runs', { job_id: job.id, source_id: md5id('source:silico:board_a'), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  const zeros = Buffer.alloc(10 * 1024 * 1024);
  const big = makeZip(Array.from({ length: 21 }, (_, i) => ({ name: `cv-${i}.txt`, bytes: zeros })));
  const tooBig = await si.call('PUT', `/api/runs/${z.id}/files`, undefined, { name: 'big.zip', bytes: big });
  check(tooBig.status === 413 && tooBig.body.error.code === 'zip_too_large_unpacked' && tooBig.body.error.field === 'file',
    `a ZIP of 210 MB once opened (${Math.round(big.length / 1024)} KB sent) is refused at upload (${tooBig.status} ${tooBig.body?.error?.code})`);
  check(/too large once opened/i.test(tooBig.body?.error?.message || ''), `with a plain text ("${tooBig.body?.error?.message}")`);
  const many = makeZip(Array.from({ length: 1501 }, (_, i) => ({ name: `cv-${i}.txt`, bytes: Buffer.from('x') })));
  const tooMany = await si.call('PUT', `/api/runs/${z.id}/files`, undefined, { name: 'many.zip', bytes: many });
  check(tooMany.status === 413 && tooMany.body.error.code === 'zip_too_many_files', `a ZIP of 1,501 files is refused at upload (${tooMany.status} ${tooMany.body?.error?.code})`);
  const refusedEvents = (await si.ok('GET', `/api/events?run_id=${z.id}&name=upload.refused`)).items;
  check(refusedEvents.length === 2 && refusedEvents.every((e) => e.actor_kind === 'user' && e.actor_name) && refusedEvents.some((e) => e.details.reason === 'zip_too_large_unpacked') && refusedEvents.some((e) => e.details.reason === 'zip_too_many_files'),
    `two upload.refused events on the run, each with the user and the reason (${refusedEvents.length})`);
  // A ZIP inside the limits: two CVs and one file of 2 MB of zeros (over 100 to 1: not opened).
  const two = manifest().filter((f) => f.client === 'silico' && f.source.id === 'board_a' && !(f.flags || []).includes('bad_file')).slice(4, 6);
  const okZip = makeZip([...two.map((f) => ({ name: `folder/${f.file.split('/').pop()}`, bytes: read(`fixtures/cvs/${f.file}`) })), { name: 'bomb.txt', bytes: Buffer.alloc(2 * 1024 * 1024) }]);
  await si.ok('PUT', `/api/runs/${z.id}/files`, undefined, { name: 'two.zip', bytes: okZip });
  z = await si.ok('POST', `/api/runs/${z.id}/close`);
  for (let t = Date.now(); z.status === 'running' && Date.now() - t < 120_000;) { await sleep(1500); z = await si.ok('GET', `/api/runs/${z.id}`); }
  const zItems = (await si.ok('GET', `/api/runs/${z.id}/items`)).items;
  const kept = zItems.filter((x) => x.outcome === 'ok' || x.outcome === 'skipped_duplicate' || x.outcome === 'already_held');
  const notOpened = zItems.filter((x) => x.outcome === 'refused');
  check(z.status === 'done' && zItems.length === 3 && kept.length === 2, `the ZIP inside the limits gives 3 items, 2 CVs taken (${z.status}; ${zItems.length} items, ${kept.length} taken)`);
  check(notOpened.length === 1 && notOpened[0].fail_code === 'zip_ratio' && notOpened[0].message, `the packed file of zeros is not opened: zip_ratio, with a text ("${notOpened[0]?.message}")`);
});
