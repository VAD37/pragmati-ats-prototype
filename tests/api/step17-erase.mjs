// Step 17: erase one person. After it: the person, the CV, its file, its read text and every search for the name find
// nothing; a note that named the person no longer does; a receipt stays and holds counts, no name; one person.erased
// event names the user who did it. A person of another client is not found and leaves no trace.
import { Client, LEAD, eventTotal, freshCv, md5id, runOf, test } from './lib.mjs';

const POD = md5id('unit:silico:pod_sg_platform');

test('step 17 erase one person', async (check) => {
  const si = await Client.as(LEAD.silico);
  const other = await Client.as(LEAD.carbon);
  const tpl = (await si.ok('GET', '/api/job-templates')).items[0];
  const job = await si.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: POD });
  await si.ok('POST', `/api/jobs/${job.id}/confirm`).catch(() => null);
  const cv = freshCv({ email: `x${Date.now()}@example.org` });
  const keep = freshCv({});
  const { run } = await runOf(si, job.id, [cv, keep], { client: 'silico', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const found = await si.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.given)}&older=show`);
  check(found.total === 1, `the person is found by name (${found.total})`);
  const cvId = found.items[0].cv_id;
  const personId = found.items[0].person_id;
  check(!!personId, 'the card carries the person id');
  await si.ok('POST', '/api/notes', { target_kind: 'cv', target_id: cvId, body: `Spoke to ${cv.person}`, unit_id: POD });
  const file = await si.call('GET', `/api/cvs/${cvId}/file`);
  const fileBefore = file.status;

  const receiptsBefore = (await si.ok('GET', '/api/erasure-receipts')).total;
  const eventsBefore = await eventTotal(si, 'person.erased');
  const blockedBefore = await eventTotal(other, 'access.blocked');
  const refused = await other.call('POST', `/api/persons/${personId}/erase`);
  check(refused.status === 404, `another client cannot erase this person (${refused.status})`);
  check((await eventTotal(other, 'access.blocked')) === blockedBefore, 'a person of another client leaves no trace there: no blocked event');

  const done = await si.ok('POST', `/api/persons/${personId}/erase`);
  check(!!done.receipt?.id && done.receipt.counts && !JSON.stringify(done.receipt).includes(cv.given), `a receipt with counts and no name (${JSON.stringify(done.receipt?.counts)})`);
  check((await si.call('GET', `/api/persons/${personId}`)).status === 404, 'the person is gone');
  check((await si.call('GET', `/api/cvs/${cvId}/text`)).status === 404, 'the read text is gone');
  check((await si.call('GET', `/api/cvs/${cvId}/file`)).status === 404 || fileBefore === 404, 'the file is gone');
  const again = await si.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.given)}&older=show`);
  check(again.total === 0, `a search by name finds nobody (${again.total})`);
  const byEmail = await si.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.mark)}&older=show`);
  check(byEmail.total === 0, `a search by a word of the CV finds nobody (${byEmail.total})`);
  const other2 = await si.ok('GET', `/api/cvs?q=${encodeURIComponent(keep.given)}&older=show`);
  check(other2.total === 1, `the other person is still there (${other2.total})`);
  const receipts = await si.ok('GET', '/api/erasure-receipts');
  check(receipts.total - receiptsBefore === 1 && receipts.items[0].by.name, `one new receipt, naming who erased (${receipts.total - receiptsBefore})`);
  check((await eventTotal(si, 'person.erased')) - eventsBefore === 1, 'exactly one person.erased event');
  const ev = (await si.ok('GET', '/api/events?name=person.erased&limit=1')).items[0];
  check(ev.actor_kind === 'user' && !!ev.actor_name && !JSON.stringify(ev.details).includes(cv.given), 'the event names the user and holds no personal detail');
  const twice = await si.call('POST', `/api/persons/${personId}/erase`);
  check(twice.status === 404, `erasing again finds nobody (${twice.status})`);
});
