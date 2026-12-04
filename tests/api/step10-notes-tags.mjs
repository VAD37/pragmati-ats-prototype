// Step 10: notes and tags. A note on a CV, a tag set on a CV, an application and a job; every list filters by tag
// (CVs, the applications of a job, jobs); a second tag narrows to those carrying both; a tag name suggests by prefix
// with accents ignored; the CV list says how many notes each CV has. Counts are exact.
import { Client, LEAD, freshCv, letters, md5id, runOf, templateJob, test } from './lib.mjs';

test('step 10 notes and tags', async (check) => {
  const cb = await Client.as(LEAD.silico);
  const job = await templateJob(cb, md5id('unit:silico:pod_sg_platform'));
  const cv = freshCv({});
  const { run } = await runOf(cb, job.id, [cv], { client: 'silico', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const found = await cb.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.given)}&older=show`);
  check(found.total === 1, `one CV found by the given name (${found.total})`);
  const cvId = found.items[0].cv_id;
  const note = await cb.ok('POST', '/api/notes', { target_kind: 'cv', target_id: cvId, body: `Called ${cv.given}, free from Monday`, unit_id: md5id('unit:silico:pod_sg_platform') });
  check(!!note.id, 'a note is saved on the CV');
  const notes = await cb.ok('GET', `/api/notes?target_kind=cv&target_id=${cvId}`);
  check(notes.items.length === 1 && notes.items[0].by_name, `one note, with who wrote it (${notes.items.length})`);
  const after = await cb.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.given)}&older=show`);
  check(after.items[0].note_count === 1, `the CV list counts the note (${after.items[0].note_count})`);

  const a = await cb.ok('POST', '/api/tags', { name: `Alpha ${letters(8)}` });
  const b = await cb.ok('POST', '/api/tags', { name: `Beta ${letters(8)}` });
  await cb.ok('PUT', `/api/cvs/${cvId}/tags`, { tag_ids: [a.id, b.id], unit_id: md5id('unit:silico:pod_sg_platform') });
  const onlyA = await cb.ok('GET', `/api/cvs?tag=${a.id}&older=show`);
  check(onlyA.total === 1 && onlyA.items[0].cv_id === cvId, `filter by one tag: one CV (${onlyA.total})`);
  const both = await cb.ok('GET', `/api/cvs?tag=${a.id},${b.id}&older=show`);
  check(both.total === 1, `filter by two tags: the CV carrying both (${both.total})`);
  await cb.ok('PUT', `/api/cvs/${cvId}/tags`, { tag_ids: [a.id], unit_id: md5id('unit:silico:pod_sg_platform') });
  const none = await cb.ok('GET', `/api/cvs?tag=${a.id},${b.id}&older=show`);
  check(none.total === 0, `after one tag is removed, both-tags finds nobody (${none.total})`);
  const uses = (await cb.ok('GET', `/api/tags?q=${encodeURIComponent(a.name.slice(0, 7))}`)).items.find((/** @type {any} */ t) => t.id === a.id);
  check(uses && uses.uses === 1, `the tag list says the tag is used once (${uses?.uses})`);
  const word = letters(8);
  const acc = await cb.ok('POST', '/api/tags', { name: `Ưu tiên ${word}` });
  const accent = (await cb.ok('GET', `/api/tags?q=${encodeURIComponent('uu tien ' + word)}`)).items.map((/** @type {any} */ t) => t.id);
  check(accent.length === 1 && accent[0] === acc.id, `a name is found with accents ignored (${accent.length})`);

  const apps = await cb.ok('GET', `/api/jobs/${job.id}/applications?limit=50`);
  const app = apps.items.find((/** @type {any} */ r) => r.card.cv_id === cvId);
  await cb.ok('PUT', `/api/applications/${app.id}/tags`, { tag_ids: [b.id] });
  const byApp = await cb.ok('GET', `/api/jobs/${job.id}/applications?tag=${b.id}`);
  check(byApp.total === 1, `applications of the job filter by tag (${byApp.total})`);
  const noApp = await cb.ok('GET', `/api/jobs/${job.id}/applications?tag=${a.id}`);
  check(noApp.total === 0 || noApp.items.every((/** @type {any} */ r) => r.card.cv_id === cvId), `an application list for the CV tag counts the CV only (${noApp.total})`);
  await cb.ok('PUT', `/api/jobs/${job.id}/tags`, { tag_ids: [a.id] });
  const jobs = await cb.ok('GET', `/api/jobs?tag=${a.id}`);
  check(jobs.total === 1 && jobs.items[0].id === job.id, `jobs filter by tag (${jobs.total})`);
});
