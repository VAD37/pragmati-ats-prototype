// Step 17: erase writes [erased] over the person's name in other free text, by whole words (gate 3, next 1). A person
// "Trần Hữu Lan": the full name goes from a note on another CV and so does the word only she carries ("Lan"); "plan" stays
// "plan"; the family and middle name another person of the client also carries ("Trần Hữu" in "Trần Hữu <name>") stay, and
// that person's name stays whole (gate 3 r2, N2); the receipt holds no name word.
import { Client, LEAD, freshCv, md5id, runOf, test } from './lib.mjs';

const POD = md5id('unit:silico:pod_sg_platform');

test('step 17 erase by whole words', async (check) => {
  const si = await Client.as(LEAD.silico);
  const tpl = (await si.ok('GET', '/api/job-templates')).items[0];
  const job = await si.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: POD });
  await si.ok('POST', `/api/jobs/${job.id}/confirm`).catch(() => null);
  const cv = freshCv({ family: 'Trần Hữu', given: 'Lan' });
  const keep = freshCv({ family: 'Trần Hữu' });   // shares the family and middle name with the person erased
  const { run } = await runOf(si, job.id, [cv, keep], { client: 'silico', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const mine = await si.ok('GET', `/api/cvs?q=${encodeURIComponent(keep.given)}&older=show`);
  const personId = (await si.ok('GET', `/api/cvs?q=${encodeURIComponent('Trần Hữu Lan')}&older=show`)).items.find((i) => i.person_id)?.person_id;
  check(mine.total === 1 && !!personId, `both people are found (${mine.total}, ${personId ? 'person' : 'none'})`);
  const keepCv = mine.items[0].cv_id;
  const text = `Trần Hữu Lan was strong, the plan stays, ${keep.person} is the other one, ask Hai about Hữu and Trần. Call 0901 234 567. A plan is a plan.`;
  await si.ok('POST', '/api/notes', { target_kind: 'cv', target_id: keepCv, body: text, unit_id: POD });
  const done = await si.ok('POST', `/api/persons/${personId}/erase`);
  const note = (await si.ok('GET', `/api/notes?target_kind=cv&target_id=${keepCv}`)).items[0];
  check(note.body.startsWith('[erased] was strong, the plan stays'), `the full name is erased, "plan" stays: "${note.body}"`);
  check(!/Lan/.test(note.body) && note.body.includes(`${keep.person} is the other one, ask Hai about Hữu and Trần.`) && /plan is a plan/.test(note.body), `the erased person's own word is gone; the other person's name and the shared name words stay: "${note.body}"`);
  check(done.receipt?.counts?.erased_in_other_rows?.notes >= 1, `the receipt counts the notes changed (${JSON.stringify(done.receipt?.counts)})`);
  check(!/Lan|Trần|Hữu/.test(JSON.stringify(done.receipt)), 'no name word in the receipt');
});
