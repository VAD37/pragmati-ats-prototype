// Step 3: the same file twice is skipped; one person from two sources is one record; a wrong merge can be split.
// Every file is made by this test, so nothing an earlier run left can make a check pass. Counts are exact.
import { Client, LEAD, digits, freshCv, letters, md5id, runEvents, eventTotal, runOf, templateJob, test } from './lib.mjs';

test('step 3 duplicates and merge', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const pos = (await cb.ok('GET', '/api/job-refs')).items[0];
  const job = await templateJob(cb, pos.unit_id, { external_ref: pos.id });
  const mark = letters(10);
  const email = `hoa.${mark}@example.com`;
  const phone = `+84 9${digits(2)} ${digits(3)} ${digits(3)}`;
  const first = freshCv({ family: 'Lê Thị', mark, email, phone });
  // the same person from another board: another file, the same email
  const second = freshCv({ family: 'Lê Thị', given: first.given, mark: letters(10), email, role: 'Chief accountant' });

  // Run 1, source board_a: one new person.
  const r1 = await runOf(cb, job.id, [first], { client: 'carbon', source: 'board_a' });
  const i1 = (await cb.ok('GET', `/api/runs/${r1.run.id}/items`)).items;
  check(r1.run.status === 'done' && i1.length === 1 && i1[0].outcome === 'ok', `run 1: the first file is screened (${r1.run.status}; ${i1[0]?.outcome})`);
  const merged1 = await runEvents(cb, r1.run.id, 'person.merged');
  check(merged1.length === 0, `run 1: a new person, no merge (${merged1.length} person.merged)`);
  const personId = i1[0].cv.person_id;

  // Run 2, source board_b: the other file of the same person, then the first file again.
  const r2 = await runOf(cb, job.id, [second, first], { client: 'carbon', source: 'board_b' });
  const i2 = (await cb.ok('GET', `/api/runs/${r2.run.id}/items`)).items;
  const dup = i2.filter((/** @type {any} */ x) => x.outcome === 'skipped_duplicate');
  const taken = i2.filter((/** @type {any} */ x) => x.outcome === 'ok');
  check(r2.run.status === 'done' && i2.length === 2, `run 2 ends with 2 items (${r2.run.status}; ${i2.length})`);
  check(dup.length === 1 && taken.length === 1, `run 2: the repeated file is skipped once, the new file is taken once (${dup.length}, ${taken.length})`);
  check(r2.run.skipped === 1, `the run counts exactly 1 skipped (${r2.run.skipped})`);
  const unread = await cb.ok('GET', `/api/runs/${r2.run.id}/items?outcome=unread`);
  check(r2.run.ready === 1 && unread.total === 0, 'one file ready and one already held, zero unreadable files');
  const skippedEvents = await runEvents(cb, r2.run.id, 'cv.duplicate_skipped');
  check(skippedEvents.length === 1 && skippedEvents[0].details.reason === 'same_file', `one cv.duplicate_skipped event, same_file (${skippedEvents.length})`);
  const merged2 = await runEvents(cb, r2.run.id, 'person.merged');
  check(merged2.length === 1 && merged2[0].details.matched_on === 'email' && merged2[0].details.sources === 2,
    `one person.merged event on this run: matched on email, 2 sources (${merged2.length}; ${merged2[0]?.details.matched_on}, ${merged2[0]?.details.sources})`);
  check(taken[0].cv.person_id === personId, 'the new file belongs to the person of run 1');
  const p = await cb.ok('GET', `/api/persons/${personId}`);
  check(p.cvs.length === 2 && p.sources.length === 2, `one person with exactly 2 CVs and 2 sources (${p.cvs.length} CVs, ${p.sources.length} sources)`);

  // AI calls made for the duplicate: 0. The run's calls are the read of the one new file plus its judge calls.
  const scored = await runEvents(cb, r2.run.id, 'cv.scored');
  check(scored.length === 1 && scored[0].subject?.cv_id === taken[0].cv.id, `one cv.scored event on run 2, for the new file (${scored.length})`);
  const expected = 1 + (scored[0]?.details.judge_calls ?? 0);
  check(r2.run.ai_calls === expected, `run 2 made ${r2.run.ai_calls} AI calls: 1 read and ${expected - 1} judge for the new file, 0 for the duplicate`);

  // Split the merge: one event, with the user; each person keeps one CV; a second split has nothing to split.
  const splits0 = await eventTotal(cb, 'person.split');
  const s = await cb.ok('POST', `/api/persons/${personId}/split`, { cv_id: taken[0].cv.id });
  check(s.person_ids.length === 2 && s.person_ids[0] === personId && s.person_ids[1] !== personId, 'the recruiter splits the merge: a new person');
  const [a, b] = [await cb.ok('GET', `/api/persons/${s.person_ids[0]}`), await cb.ok('GET', `/api/persons/${s.person_ids[1]}`)];
  check(a.cvs.length === 1 && b.cvs.length === 1 && a.cvs[0].cv_id !== b.cvs[0].cv_id, `after the split each person has 1 CV (${a.cvs.length}, ${b.cvs.length})`);
  const splits = await cb.ok('GET', '/api/events?name=person.split&limit=1');
  check(splits.total === splits0 + 1, `exactly one person.split event (${splits.total - splits0})`);
  check(splits.items[0].actor_kind === 'user' && splits.items[0].actor_user_id === md5id(`user:${LEAD.carbon}`) && !!splits.items[0].actor_name,
    `the event names the user who split (${splits.items[0].actor_name})`);
  const again = await cb.call('POST', `/api/persons/${personId}/split`, {});
  check(again.status === 422 && (await eventTotal(cb, 'person.split')) === splits0 + 1, `a person with one CV cannot be split, and no event is written (${again.status})`);
});
