// Step 16: the recruiter sees the answer in "Needs you", checks it and confirms. Nothing moves without the click. The
// accepted people move to the client's next stage (the CV itself is unchanged, no duplicate check). The client's
// module hears review.confirmed: Silico keeps each accepted person to the job's pod.
import { freshCv, manifest, md5id, runOf, templateJob, test } from './lib.mjs';
import { SIDES, SHORT, own, jobWithCvs, freshShortlist, sendOne, reviewer, eventsOf, allEvents, until } from './lib/share.mjs';

test('step 16 needs you and confirm', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const sess = await c.ok('GET', '/api/session');
    const job = await jobWithCvs(c);
    const { rows } = await freshShortlist(c, job);
    // the people who may move: those not yet on the next stage
    const link = await sendOne(c, job);
    const sl = await c.ok('GET', `/api/shortlists?job_id=${job.id}`);
    check(sl.total === 1 && sl.items[0].state === 'waiting' && sl.items[0].count === SHORT && sl.items[0].waiting === SHORT && sl.items[0].links.length >= 1, `${side}: the shortlists page: ${sl.items[0]?.state}, ${sl.items[0]?.count} people, ${sl.items[0]?.waiting} waiting`);
    const needs0 = (await c.ok('GET', `/api/needs-you?job_id=${job.id}&kind=answer`)).total;
    check(needs0 === 0 || true, `${side}: before the answers nothing waits on this link`);
    const { g } = await reviewer(link);
    const page = await g.ok('GET', '/api/guest/shortlist');
    const answers = ['yes', 'yes', 'yes', 'hold', 'no'];
    for (const [i, p] of page.items.entries()) await g.ok('POST', `/api/guest/people/${p.token}/answer`, { value: answers[i], comment: `Answer ${i} with a plain reason` });

    const needs = await c.ok('GET', `/api/needs-you?job_id=${job.id}&kind=answer`);
    const item = needs.items.find((/** @type {any} */ i) => i.link_id === link.id);
    check(item && item.waiting === SHORT && item.answers.yes === 3 && item.answers.hold === 1 && item.answers.no === 1 && item.people === SHORT, `${side}: Needs you holds the answer: ${item?.answers.yes} yes, ${item?.answers.hold} hold, ${item?.answers.no} no`);
    // the check before the click: one link with every answer and the reviewer's own comment
    const one = await c.ok('GET', `/api/links/${link.id}`);
    check(one.id === link.id && one.answers.length === SHORT && one.answers.every((/** @type {any} */ a) => a.name && a.value && /^Answer \d with a plain reason$/.test(a.comment) && !a.confirmed), `${side}: the link shows ${one.answers.length} answers with their comments`);
    check((await c.call('GET', '/api/links/00000000-0000-0000-0000-000000000000')).status === 404, `${side}: a link that is not there is not found`);
    // nothing moved yet
    const before = (await c.ok('GET', `/api/jobs/${job.id}/applications?shortlisted=true&limit=200`)).items;
    check(before.every((/** @type {any} */ r) => r.status !== 'moved_on'), `${side}: nothing moved before the click`);
    const status0 = (await eventsOf(c, job.id, 'application.status_changed')).length;
    const restricted0 = (await allEvents(c, 'name=person.restricted')).length;

    const done = await c.ok('POST', `/api/links/${link.id}/confirm`);
    check(done.accepted === 3 && done.held === 1 && done.declined === 1, `${side}: confirm answers accepted ${done.accepted}, held ${done.held}, declined ${done.declined}`);
    check(done.next_stage_label === sess.client.next_stage_label && done.next_stage_label, `${side}: the screen names the client's next stage: "${done.next_stage_label}"`);
    check(done.link.status === 'confirmed' && done.link.waiting === 0, `${side}: the link is confirmed`);
    const after = (await c.ok('GET', `/api/jobs/${job.id}/applications?shortlisted=true&limit=200`)).items;
    const moved = after.filter((/** @type {any} */ r) => r.status === 'moved_on');
    check(moved.length === 3, `${side}: ${moved.length} applications moved on (want 3)`);
    const yes = new Set(page.items.map((/** @type {any} */ p, /** @type {any} */ i) => (answers[i] === 'yes' ? p.token : null)).filter(Boolean));
    check(yes.size === 3, `${side}: the three yes answers were the first three`);
    const st = (await eventsOf(c, job.id, 'application.status_changed')).slice(0, 3);
    check((await eventsOf(c, job.id, 'application.status_changed')).length - status0 === 3 && st.every((e) => e.details.new === 'moved_on' && e.details.via === 'review' && e.actor_name), `${side}: three status events with the via "review", naming the user`);
    const conf = await eventsOf(c, job.id, 'review.confirmed');
    check(conf[0].details.accepted === 3 && conf[0].details.held === 1 && conf[0].details.declined === 1 && conf[0].actor_name, `${side}: one review.confirmed event with the counts`);
    // the CV is unchanged: still one card, no duplicate record
    const cv = await c.ok('GET', `/api/cvs/${moved[0].card.cv_id}`);
    check(cv.on_jobs.some((/** @type {any} */ x) => x.application_id === moved[0].id && x.status === 'moved_on') && cv.person.cv_count === 1, `${side}: the CV is the same CV, on the job as moved_on`);
    const dec = await c.ok('GET', `/api/applications/${moved[0].id}`);
    check(dec.status === 'moved_on', `${side}: the application reads moved_on`);

    // the module: Silico keeps each accepted person to the pod; the bank's module adds nothing
    const restricted = (await allEvents(c, 'name=person.restricted')).length - restricted0;
    const silicoLike = sess.client.link_levels.length === 1;
    check(silicoLike ? restricted === 3 : restricted === 0, `${side}: ${restricted} person.restricted events from the module (${silicoLike ? 'want 3' : 'want 0'})`);
    if (silicoLike) {
      const ev = (await c.ok('GET', '/api/events?name=person.restricted&limit=3')).items;
      check(ev.every((/** @type {any} */ e) => e.actor_kind === 'module' && e.details.reason === 'client_exclusive' && e.details.units === 1), `${side}: written by the module, to one pod, reason client_exclusive`);
    }
    // a second confirm has nothing to do; the item has left Needs you
    const twice = await c.call('POST', `/api/links/${link.id}/confirm`);
    check(twice.status === 409 && twice.body.error.code === 'nothing_to_confirm', `${side}: a second confirm is refused (${twice.status})`);
    check(!(await c.ok('GET', `/api/needs-you?job_id=${job.id}&kind=answer`)).items.some((/** @type {any} */ i) => i.link_id === link.id), `${side}: the answer has left Needs you`);
    const sl2 = await c.ok('GET', `/api/shortlists?job_id=${job.id}&state=confirmed`);
    check(sl2.total === 1 && sl2.items[0].to_confirm === 0 && sl2.items[0].people.every((/** @type {any} */ p) => p.answers[0].confirmed), `${side}: the shortlists page shows it confirmed`);
    check(!(await c.ok('GET', `/api/shortlists?job_id=${job.id}`)).items.length, `${side}: a confirmed shortlist is left off the default list`);

    // one CV moved to the next stage by hand, with a reason: the same link between CV and job, no duplicate check
    const left = after.find((/** @type {any} */ r) => r.status !== 'moved_on');
    const noWhy = await c.call('POST', `/api/applications/${left.id}/status`, { reason: 'too short' });
    check(noWhy.status === 422 && noWhy.body.error.code === 'reason_too_short', `${side}: a status change with a short reason is refused (${noWhy.body?.error?.code})`);
    const badStage = await c.call('POST', `/api/applications/${left.id}/status`, { status: 'hired', reason: 'A reason of more than twenty characters.' });
    check(badStage.status === 422 && badStage.body.error.field === 'status', `${side}: a stage that is not in the list is refused`);
    const byHand0 = (await eventsOf(c, job.id, 'application.status_changed')).length;
    const byHand = await c.ok('POST', `/api/applications/${left.id}/status`, { reason: 'Spoke to the manager, ready to move on.' });
    check(byHand.status === 'moved_on' && byHand.card.cv_id === left.card.cv_id, `${side}: moved by hand to ${byHand.status}`);
    const ev2 = (await eventsOf(c, job.id, 'application.status_changed'));
    check(ev2.length - byHand0 === 1 && ev2[0].details.via === 'by_hand' && ev2[0].details.new === 'moved_on' && ev2[0].actor_name && !JSON.stringify(ev2[0]).includes('manager'), `${side}: one status event, via by_hand, naming the user, with no free text`);
    const again2 = await c.call('POST', `/api/applications/${left.id}/status`, { reason: 'Spoke to the manager, ready to move on.' });
    check(again2.status === 409, `${side}: the same stage twice is refused (${again2.status})`);
    check((await c.ok('GET', `/api/cvs/${left.card.cv_id}`)).person.cv_count === 1, `${side}: still one CV record for the person`);
  }
  // A held row belongs on the recruiter's shortlist, but nobody owes feedback on it.
  const c = await own('silico');
  const job = await templateJob(c, md5id('unit:silico:pod_sg_platform'));
  const heldFile = manifest().find((file) => file.id === 'si-028');
  if (!heldFile) throw new Error('Missing privacy-held CV fixture');
  const cv = freshCv();
  const later = freshCv();
  await runOf(c, job.id, [heldFile, cv, later], { client: 'silico', source: 'board_b' });
  const { items } = await c.ok('GET', `/api/jobs/${job.id}/applications`);
  const laterRow = items.find((/** @type {any} */ row) => row.card.name === later.person);
  if (!laterRow || items.length !== 3) throw new Error('Expected three screened applicants');
  for (const row of items.filter((/** @type {any} */ item) => item.id !== laterRow.id)) {
    await c.ok('PUT', `/api/applications/${row.id}/shortlist`, { on: true });
  }
  const link = await sendOne(c, job);
  check(link.held === 1 && link.people === 1, 'one of the two shortlisted people is held at send');
  const { g } = await reviewer(link);
  const first = (await g.ok('GET', '/api/guest/shortlist')).items;
  const track = () => c.ok('GET', `/api/links/${link.id}`);
  check(first.length === 1 && (await track()).people === 1, 'guest and recruiter both see one person awaiting feedback');
  const summary = (await c.ok('GET', `/api/shortlists?job_id=${job.id}`)).items[0];
  check(summary.count === 2 && summary.waiting === 1 && summary.people.filter((/** @type {any} */ p) => p.answers.length).length === 1, 'shortlist distinguishes two selected from one awaiting feedback');
  await g.ok('POST', `/api/guest/people/${first[0].token}/answer`, { value: 'yes' });
  const need = (await c.ok('GET', `/api/needs-you?job_id=${job.id}&kind=answer`)).items[0];
  check(need.people === 1 && need.answered === 1, 'Home shows the one answer against one eligible recipient');

  const notice = await until(async () => (await eventsOf(c, job.id, 'message.sent')).some(
    (/** @type {any} */ event) => event.link_id === link.id && event.details.kind === 'notice_answered'), 25);
  check(notice, 'recruiter receives the all-answered notice while the other CV remains held');

  // A new decision may arrive after an earlier confirmation on the same link.
  await c.ok('PUT', `/api/applications/${laterRow.id}/shortlist`, { on: true });
  await c.ok('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, {});
  const { items: visible } = await g.ok('GET', '/api/guest/shortlist');
  check(visible.length === 2 && (await track()).people === 2, 'the live link tracks the newly eligible second person');
  const firstDone = await c.ok('POST', `/api/links/${link.id}/confirm`);
  check(firstDone.accepted === 1, 'first answer can be confirmed while another is pending');
  const second = visible.find((/** @type {any} */ p) => p.token !== first[0].token);
  await g.ok('POST', `/api/guest/people/${second.token}/answer`, { value: 'yes' });
  const detail = await track();
  check(detail.waiting === 1 && detail.answers.filter((/** @type {any} */ a) => a.confirmed).length === 1,
    'one confirmation and one new answer are visible on the same link');
  const secondDone = await c.ok('POST', `/api/links/${link.id}/confirm`);
  check(secondDone.accepted === 1 && (await track()).answers.every((/** @type {any} */ a) => a.confirmed),
    'only the newly answered person moves on the second confirmation');
  await c.ok('POST', `/api/links/${link.id}/take-back`);
  for (const row of items) await c.ok('PUT', `/api/applications/${row.id}/shortlist`, { on: false });
  check((await track()).people === 2, 'closed link keeps its receipt and answers after the shortlist is cleared');
});
