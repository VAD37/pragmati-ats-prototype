// Import modules (defaults 82, 83, 88): LinkedIn and Sample CVs, both clients. A click pulls CVs into one run through
// the upload path with the source on the run; what was pulled stops waiting; a repeat is reported as a duplicate;
// an upload with no source is "Uploaded by hand" with a consent time of its own. Counts are exact.
import { Client, LEAD, freshCv, md5id, sleep, templateJob, test } from './lib.mjs';

/** @param {Client} c @param {string} runId */
async function finished(c, runId) {
  let run = await c.ok('GET', `/api/runs/${runId}`);
  for (let i = 0; i < 200 && run.status === 'running'; i++) { await sleep(1500); run = await c.ok('GET', `/api/runs/${runId}`); }
  return run;
}

test('step 19 import modules', async (check) => {
  for (const [who, unit] of /** @type {[string, string][]} */ ([['silico', md5id('unit:silico:pod_sg_platform')]])) {
    const c = await Client.as(LEAD[/** @type {'silico'} */ (who)]);
    const job = await templateJob(c, unit);
    const w0 = await c.ok('GET', '/api/sources/waiting');
    const names = w0.items.map((/** @type {any} */ i) => i.module).sort().join(',');
    check(names === 'linkedin,mock_import', `${who}: two import modules (${names})`);
    const sample0 = w0.items.find((/** @type {any} */ i) => i.module === 'mock_import');
    const li0 = w0.items.find((/** @type {any} */ i) => i.module === 'linkedin');
    if (!sample0.installed) { // a server with no sample files says so plainly and imports nothing
      const none = await c.call('POST', '/api/sources/mock_import/import', { job_id: job.id, count: 1 });
      check(sample0.waiting === null && li0.waiting === null && none.status === 409 && none.body.error.code === 'source_not_installed', `${who}: no sample files installed: nothing waits, import refused (${none.status})`);
      continue;
    }
    check(sample0.up && sample0.installed && sample0.waiting > 100, `${who}: sample CVs wait (${sample0.waiting})`);
    check(li0.waiting >= 120 && li0.max_per_pull >= li0.waiting, `${who}: LinkedIn has 120 or more waiting and no cap below them (${li0.waiting}, most per click ${li0.max_per_pull})`);

    // LinkedIn: one click takes every CV waiting
    const li = await c.ok('POST', '/api/sources/linkedin/import', { job_id: job.id });
    check(li.files > 100 && li.files === li0.waiting && li.repeats === 0, `${who}: LinkedIn took all ${li0.waiting} waiting, no repeats (${li.files}, ${li.repeats})`);
    const liRun = await finished(c, li.run.id);
    check(liRun.status === 'done' && liRun.total === li.files && liRun.source.name === 'LinkedIn', `${who}: the run ends, ${liRun.total} CVs, source ${liRun.source?.name}`);
    check(liRun.skipped === 0 && liRun.failed === 0, `${who}: nothing skipped or failed (${liRun.skipped}, ${liRun.failed})`);
    const ev = (await c.ok('GET', `/api/events?run_id=${li.run.id}&name=import.started&limit=5`));
    check(ev.total === 1 && ev.items[0].details.module === 'linkedin' && ev.items[0].details.files === li.files && ev.items[0].actor_name, `${who}: one import.started event with the user (${ev.total})`);
    const w1 = await c.ok('GET', '/api/sources/waiting');
    const li1 = w1.items.find((/** @type {any} */ i) => i.module === 'linkedin');
    check(li1.last?.run_id === li.run.id && li1.last.count === li.files && li1.source.id === liRun.source.id, `${who}: LinkedIn remembers its last pull`);
    const s1 = w1.items.find((/** @type {any} */ i) => i.module === 'mock_import');
    check(sample0.waiting - s1.waiting === li.files, `${who}: what LinkedIn pulled no longer waits for the sample module either (${sample0.waiting} -> ${s1.waiting})`);

    // Sample CVs: N prepared files, repeats are duplicates, safe to click again and again
    const a = await c.ok('POST', '/api/sources/mock_import/import', { job_id: job.id, count: 20 });
    check(a.files === 20 && a.repeats <= 20, `${who}: 20 sample CVs in one click (${a.files}, ${a.repeats} repeats)`);
    const aRun = await finished(c, a.run.id);
    check(aRun.status === 'done' && aRun.total === 20 && aRun.source.name === 'Sample CVs', `${who}: the sample run ends with 20 CVs`);
    let repeats = a.repeats, skipped = 0, files = 20, fresh = 20 - a.repeats;
    for (let i = 0; i < 3; i++) {
      const b = await c.ok('POST', '/api/sources/mock_import/import', { job_id: job.id, count: 50 });
      files += b.files; repeats += b.repeats; fresh += b.files - b.repeats;
      const bRun = await finished(c, b.run.id);
      skipped += bRun.skipped;
      check(bRun.status === 'done' && bRun.skipped === b.repeats && bRun.total === b.files, `${who}: click ${i + 1}: ${b.files} files, ${b.repeats} repeats, reported skipped ${bRun.skipped}`);
    }
    check(files >= 150 && files <= 170 && repeats >= 1 && repeats <= 50, `${who}: about 1 in 10 is a repeat (${repeats} of ${files})`);
    const w2 = await c.ok('GET', '/api/sources/waiting');
    const s2 = w2.items.find((/** @type {any} */ i) => i.module === 'mock_import');
    check(sample0.waiting - s2.waiting === fresh + li.files, `${who}: waiting fell by exactly what was new (${sample0.waiting} -> ${s2.waiting})`);
    check((await c.call('POST', '/api/sources/nothing/import', { job_id: job.id })).status === 404, `${who}: a module that is not there: 404`);
    check((await c.call('POST', '/api/sources/mock_import/import', { job_id: job.id, count: 51 })).status === 422, `${who}: count over the most: 422`);
    check((await c.call('POST', '/api/sources/mock_import/import', { count: 1 })).status === 422, `${who}: no job: 422`);

    // upload with no source
    const run = await c.ok('POST', '/api/runs', { job_id: job.id, kind: 'upload' });
    check(run.source?.name === 'Uploaded by hand' && run.consent_at === null && run.consent_basis === 'not_stated', `${who}: no source is "Uploaded by hand" and no consent time is made up (${run.source?.name}, ${run.consent_at}, ${run.consent_basis})`);
    // a default a user set in Settings is the only default applied, and it is stored as such
    try {
      await c.ok('PATCH', `/api/sources/${run.source.id}`, { consent_default: '2026-01-15T09:00:00Z' });
      const withDefault = await c.ok('POST', '/api/runs', { job_id: job.id, kind: 'upload' });
      check(withDefault.consent_at?.startsWith('2026-01-15') && withDefault.consent_basis === 'source_default', `${who}: a source default is used and marked source_default (${withDefault.consent_basis})`);
      await c.ok('POST', `/api/runs/${withDefault.id}/close`);
      const stated = await c.ok('POST', '/api/runs', { job_id: job.id, kind: 'upload', consent_at: '2026-02-01T09:00:00Z' });
      check(stated.consent_basis === 'stated' && stated.consent_at.startsWith('2026-02-01'), `${who}: a stated time is marked stated`);
      await c.ok('POST', `/api/runs/${stated.id}/close`);
    } finally {
      await c.ok('PATCH', `/api/sources/${run.source.id}`, { consent_default: null });
    }
    await c.ok('PUT', `/api/runs/${run.id}/files`, undefined, (({ name, bytes }) => ({ name, bytes }))(freshCv({})));
    await c.ok('POST', `/api/runs/${run.id}/close`);
    const hand = await finished(c, run.id);
    check(hand.status === 'done' && hand.total === 1, `${who}: the hand upload ends with one CV`);
  }

  // the bank has the same two modules and its own pool; a pull for it is its own
  const cb = await Client.as(LEAD.carbon);
  const wb = await cb.ok('GET', '/api/sources/waiting');
  check(wb.items.map((/** @type {any} */ i) => i.module).sort().join(',') === 'linkedin,mock_import' && wb.items.every((/** @type {any} */ i) => i.installed), 'the bank: the same two modules');
});
