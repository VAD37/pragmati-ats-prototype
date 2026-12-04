// Steps 12 to 16 on the plain client (no module at all): the core runs the whole sharing story alone. A shortlist of 5,
// hide identity, send to the people the unit names, the reviewer answers, the recruiter confirms. With no module there
// is no notice in the message box (the `mail` listener belongs to the module `mock_notify`) and no pod restriction; the
// "Recent" feed is core and is there.
import { Client, sleep, test } from './lib.mjs';
import { SHORT, jobWithCvs, freshShortlist, sendOne, reviewer, allEvents, eventsOf } from './lib/share.mjs';

test('step 16 on the plain client: the core alone', async (check) => {
  const c = await Client.as('u_nw_recruiter');
  check((await c.ok('GET', '/api/modules')).total === 0, 'the plain client has no module');
  const job = await jobWithCvs(c);
  const { level } = await freshShortlist(c, job);
  const rec = await c.ok('GET', `/api/jobs/${job.id}/recipients`);
  check(rec.items.length >= 1 && rec.shortlisted === SHORT, `the unit names ${rec.items.length} reviewers, ${rec.shortlisted} on the shortlist`);
  const box0 = (await c.ok('GET', '/mock/messages')).total;
  const link = await sendOne(c, job);
  check(link.level === level && link.people === SHORT && link.password.length === 12, `a link at ${link.level} with a password, ${link.people} people`);
  check((await c.ok('GET', '/mock/messages')).total - box0 === 2, 'two messages: the link and the password');
  const { g, r } = await reviewer(link);
  check(r.status === 204, `the reviewer opens it (${r.status})`);
  const page = await g.ok('GET', '/api/guest/shortlist');
  const answers = ['yes', 'yes', 'yes', 'hold', 'no'];
  for (const [i, p] of page.items.entries()) await g.ok('POST', `/api/guest/people/${p.token}/answer`, { value: answers[i], comment: `Answer ${i} with a plain reason` });
  const restricted0 = (await allEvents(c, 'name=person.restricted')).length;
  const done = await c.ok('POST', `/api/links/${link.id}/confirm`);
  check(done.accepted === 3 && done.held === 1 && done.declined === 1 && done.next_stage_label, `confirm: accepted ${done.accepted}, held ${done.held}, declined ${done.declined}, next stage "${done.next_stage_label}"`);
  check((await eventsOf(c, job.id, 'review.confirmed')).length >= 1, 'one review.confirmed event');
  check((await allEvents(c, 'name=person.restricted')).length === restricted0, 'no module: nobody is kept to a pod');
  await sleep(9000);   // the listeners would have run by now
  const feed = await c.ok('GET', '/api/notifications?limit=50');
  // "Recent" is core (gate 1, item 7): the plain client sees what happened; only the module's notices are missing
  const kinds = new Set(feed.items.map((/** @type {any} */ i) => i.kind));
  check(feed.total >= 1 && kinds.has('run_done') && kinds.has('confirmed'), `no module: the core feed still lists what happened (${feed.total}: ${[...kinds].join(', ')})`);
  const box = (await c.ok('GET', '/mock/messages')).items;
  check(!box.some((/** @type {any} */ m) => m.kind === 'notice'), 'no module: no notice in the message box');
});
