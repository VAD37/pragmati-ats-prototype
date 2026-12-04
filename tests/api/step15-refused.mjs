// Step 15: a wrong password 5 times locks the link. A link the recruiter took back is refused. A link ends at 72 hours
// (the database's own test holds the clock: db/tests/30_functions.sql). One refusal event each, a plain message.
import { test } from './lib.mjs';
import { SIDES, SHORT, own, jobWithCvs, freshShortlist, sendOne, reviewer, eventsOf } from './lib/share.mjs';

test('step 15 bad links', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const job = await jobWithCvs(c);
    await freshShortlist(c, job);

    // five wrong passwords lock it; then even the right one is refused
    const a = await sendOne(c, job);
    const refused0 = (await eventsOf(c, job.id, 'link.refused')).length;
    const wrong0 = (await eventsOf(c, job.id, 'link.wrong_password')).length;
    const msgs = new Set();
    for (let i = 1; i <= 5; i++) {
      const { r } = await reviewer(a, `wrong-password-${i}`);
      msgs.add(r.body?.error?.message);
      check(r.status === 403 && r.body.error.code === 'link_refused', `${side}: wrong password ${i} is refused (${r.status})`);
    }
    check(msgs.size === 2, `${side}: tries 1 to 4 say the link or password is wrong; the 5th says it is locked (${msgs.size} different messages)`);
    const right = await reviewer(a);
    check(right.r.body.error.reason === 'locked', `${side}: the refusal carries reason locked (${right.r.body.error.reason})`);
    check(right.r.status === 403 && /locked/.test(right.r.body.error.message), `${side}: the right password after 5 wrong ones is refused: "${right.r.body?.error?.message}"`);
    check((await eventsOf(c, job.id, 'link.wrong_password')).length - wrong0 === 5, `${side}: 5 link.wrong_password events`);
    const locks = (await eventsOf(c, job.id, 'link.refused')).slice(0, (await eventsOf(c, job.id, 'link.refused')).length - refused0).filter((e) => e.details.reason === 'locked');
    check(locks.length === 2, `${side}: ${locks.length} link.refused locked events (the 5th try and the right one after it)`);
    const list = (await c.ok('GET', `/api/links?job_id=${job.id}`)).items.find((/** @type {any} */ x) => x.id === a.id);
    check(list.state === 'locked' && list.status === 'locked' && list.wrong_tries === 5, `${side}: waiting shows the link locked after ${list.wrong_tries} tries`);

    // a wrong link code says the same as a wrong password
    const nope = await reviewer({ code: 'zzzzzzzzzz' }, 'whatever-pass');
    check(nope.r.body.error.reason === 'wrong', `${side}: an unknown link and a wrong password are both reason wrong (${nope.r.body.error.reason})`);
    check(nope.r.status === 403 && nope.r.body.error.message === [...msgs][0], `${side}: an unknown link says the same as a wrong password`);

    // taken back: the open session ends, the link is refused
    const b = await sendOne(c, job);
    const open = await reviewer(b);
    check(open.r.status === 204 && (await open.g.call('GET', '/api/guest/shortlist')).status === 200, `${side}: a second link opens`);
    const tb0 = (await eventsOf(c, job.id, 'link.refused')).length;
    const back = await c.ok('POST', `/api/links/${b.id}/take-back`);
    check(back.state === 'taken_back' && back.status === 'taken_back', `${side}: the recruiter takes it back`);
    const afterSession = await open.g.call('GET', '/api/guest/shortlist');
    check(['taken_back', 'session_ended'].includes(afterSession.body.error.reason), `${side}: the open page carries a reason (${afterSession.body.error.reason})`);
    check(afterSession.status === 403 && afterSession.body.error.code === 'link_refused', `${side}: the reviewer's open page is refused at once (${afterSession.status})`);
    const again = await reviewer(b);
    check(again.r.status === 403 && /took this link back/.test(again.r.body.error.message), `${side}: the link is refused: "${again.r.body?.error?.message}"`);
    const tb = (await eventsOf(c, job.id, 'link.refused')).slice(0, (await eventsOf(c, job.id, 'link.refused')).length - tb0).filter((e) => e.details.reason === 'taken_back');
    check(tb.length === 1, `${side}: one link.refused taken_back event`);
    check((await eventsOf(c, job.id, 'link.taken_back')).length >= 1, `${side}: a link.taken_back event`);
    const nobody = await open.g.call('GET', '/api/guest/people/0123456789abcdef');
    check(nobody.status === 403 && !JSON.stringify(nobody.body).includes('"card"'), `${side}: no row comes back after take back`);
    const missing = await c.call('POST', '/api/links/00000000-0000-0000-0000-000000000000/take-back');
    check(missing.status === 404, `${side}: taking back a link that is not there is not found`);
  }
});
