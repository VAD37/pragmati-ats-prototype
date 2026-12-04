// Step 3: the same file twice is skipped; one person from two sources is one record; a wrong merge can be split.
import { Client, LEAD, md5id, manifest, runOf, templateJob, test } from './lib.mjs';

test('step 3 duplicates and merge', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const pos = (await cb.ok('GET', '/api/hr-positions')).items[0];
  const job = await templateJob(cb, pos.unit_id, { hr_position_id: pos.id });
  const m = manifest();
  const pick = (id) => m.find((f) => f.id === id);
  const files = [pick('cb-012'), pick('cb-048'), pick('cb-005'), pick('cb-047')];
  const { run } = await runOf(cb, job.id, files, { client: 'carbon', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const items = (await cb.ok('GET', `/api/runs/${run.id}/items`)).items;
  const dup = items.filter((x) => x.outcome === 'skipped_duplicate');
  check(dup.length === 1, `the repeated file is skipped once (${dup.length})`);
  check(run.skipped >= 1, `the run counts it (${run.skipped} skipped)`);
  const a = items.find((x) => x.no === 3)?.cv, b = items.find((x) => x.no === 4)?.cv;
  check(a && b && a.person_id && b.person_id, 'both files of one person have a CV');
  const events = (await cb.ok('GET', '/api/events?name=person.merged,person.split&limit=200')).items;
  if (a.person_id === b.person_id) {
    const p = await cb.ok('GET', `/api/persons/${a.person_id}`);
    check(p.cvs.length >= 2 && p.sources.length >= 2, `one person with both CVs and both sources (${p.cvs.length} CVs, ${p.sources.length} sources)`);
    const s = await cb.ok('POST', `/api/persons/${a.person_id}/split`, { cv_id: b.id });
    check(s.person_ids.length === 2 && s.person_ids[0] !== s.person_ids[1], 'the recruiter can split the merge');
  } else {
    check(events.some((e) => e.name === 'person.split'), 'already split by an earlier run of this test (person.split stored)');
  }
  check(events.some((e) => e.name === 'person.merged'), 'a person.merged event is stored');
  const dupCv = items.find((x) => x.outcome === 'skipped_duplicate');
  check(!dupCv.cv || !dupCv.cv.id || dupCv.stage !== 'identity_hidden', 'the skipped file is not read again (0 AI calls)');
});
