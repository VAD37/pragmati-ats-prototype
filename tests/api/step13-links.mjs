// Step 13: pick who checks the shortlist (filled in from the unit's review route), send it. A short link and a random
// password, shown once, go out in two separate mock messages. "Waiting" shows per reviewer: sent, opened, decided and
// when the link ends. The password is in no list, event or later answer.
import { test } from './lib.mjs';
import { SIDES, SHORT, own, jobWithNamedCvs, hasName, freshShortlist, eventsOf, reviewer } from './lib/share.mjs';

test('step 13 send for review', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const job = await jobWithNamedCvs(c);
    const { level } = await freshShortlist(c, job, SHORT, async (r) => hasName(r));
    const rec = await c.ok('GET', `/api/jobs/${job.id}/recipients`);
    const route = await c.ok('GET', `/api/units/${job.unit.id}/review-route`);
    check(rec.items.length === 1 && rec.items.length === route.total && rec.items[0].reviewer.id === route.items[0].reviewer.id,
      `${side}: the recipients come from the unit's review route: ${rec.items.map((/** @type {any} */ i) => i.reviewer.label)}`);
    check(rec.items[0].level === level && rec.shortlisted === SHORT, `${side}: the level comes from the route (${rec.items[0].level}), ${rec.shortlisted} on the list`);

    const box0 = (await c.ok('GET', '/mock/messages')).total;
    const links0 = (await c.ok('GET', `/api/links?job_id=${job.id}`)).total;
    const made0 = (await eventsOf(c, job.id, 'link.made')).length;
    const sent0 = (await eventsOf(c, job.id, 'message.sent')).length;
    const sent = await c.ok('POST', `/api/jobs/${job.id}/send`, { recipients: [{ reviewer_id: rec.items[0].reviewer.id }] });
    const link = { ...sent.items[0], code: sent.items[0].url.split('#')[1] };
    check(sent.total === 1 && link.password.length === 12 && link.code.length === 10, `${side}: one link, code of ${link.code.length} characters, password of ${link.password.length}`);
    check(/\/r\/#/.test(link.url) && !/\?/.test(link.url), `${side}: the code rides after # (${link.url.replace(link.code, '<code>')})`);
    check(link.level === level && link.people === SHORT, `${side}: level ${link.level}, ${link.people} people`);
    const hours = (Date.parse(link.ends_at) - Date.parse(link.sent_at)) / 3600000;
    check(Math.abs(hours - 72) < 0.01, `${side}: ends in ${hours.toFixed(2)} hours (default 72)`);

    // two separate mock messages in the sender's own box
    const box = await c.ok('GET', '/mock/messages');
    const fresh = box.items.slice(0, box.total - box0);
    check(box.total - box0 === 2, `${side}: ${box.total - box0} messages in the box (want 2)`);
    const msgLink = fresh.find((/** @type {any} */ m) => m.kind === 'link');
    const msgPw = fresh.find((/** @type {any} */ m) => m.kind === 'password');
    check(msgLink && msgLink.body.includes(link.url) && !msgLink.body.includes(link.password), `${side}: the link message holds the link and not the password`);
    check(msgPw && msgPw.body.includes(link.password) && !msgPw.body.includes(link.code), `${side}: the password message holds the password and not the code`);
    check(msgLink.to === msgPw.to && msgLink.to.includes('@'), `${side}: both go to the reviewer's address ${msgLink.to}`);

    // the "Waiting" list
    const list = await c.ok('GET', `/api/links?job_id=${job.id}`);
    const row = list.items.find((/** @type {any} */ x) => x.id === link.id);
    check(list.total - links0 === 1 && row.status === 'sent' && row.people === SHORT && row.answered === 0 && row.ends_at && row.sent_at, `${side}: waiting shows the link: ${row?.status}, ${row?.answered} of ${row?.people}, ends ${row?.ends_at}`);
    check(row.reviewer.id === rec.items[0].reviewer.id && row.level === level, `${side}: it names the reviewer and the level`);
    // nothing secret in any answer or event
    const everything = JSON.stringify([list, await c.ok('GET', `/api/events?job_id=${job.id}&limit=200`), await c.ok('GET', `/api/jobs/${job.id}/recipients`), await c.ok('GET', '/api/notifications')]);
    check(!everything.includes(link.password) && !everything.includes(link.code), `${side}: the password and the code are in no list or event`);
    check((await eventsOf(c, job.id, 'link.made')).length - made0 === 1 && (await eventsOf(c, job.id, 'message.sent')).length - sent0 === 2, `${side}: one link.made and two message.sent events`);
    const ev = (await eventsOf(c, job.id, 'link.made'))[0];
    check(ev.details.level === level && ev.details.ends_at && ev.details.people === SHORT && ev.actor_name, `${side}: link.made holds the level, the end and the people, and names the user`);
    // the same people again in the route: "already sent" with no explicit people
    const again = await c.call('POST', `/api/jobs/${job.id}/send`, {});
    check(again.status === 409 && again.body.error.code === 'already_sent', `${side}: a second send to the same people is refused (${again.body?.error?.code})`);

    // the link works: opened shows in the list
    const { r } = await reviewer(link);
    check(r.status === 204, `${side}: the reviewer opens it (${r.status})`);
    const list2 = await c.ok('GET', `/api/links?job_id=${job.id}`);
    check(list2.items.find((/** @type {any} */ x) => x.id === link.id).status === 'opened', `${side}: waiting now says opened`);
    // the guest's role titles carry no town or employer of the people on the list (anonymous level, GATES S2)
    if (level === 'anonymous') {
      const fold = (/** @type {string} */ x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
      const rows = (await c.ok('GET', `/api/jobs/${job.id}/applications?shortlisted=true&limit=200`)).items;
      const secrets = rows.flatMap((/** @type {any} */ x) => [x.card?.place, x.card?.employer]).filter((/** @type {any} */ x) => x && x.length > 2).map(fold);
      const { g } = await reviewer(link);
      const page = await g.ok('GET', '/api/guest/shortlist');
      const titles = page.items.map((/** @type {any} */ i) => i.card?.title);
      for (const i of page.items) {
        const body = await g.ok('GET', `/api/guest/people/${i.token}`);
        titles.push(body.card?.title, ...(body.body?.roles || []).map((/** @type {any} */ x) => x.title));
      }
      const bad = titles.filter((/** @type {any} */ t) => t && secrets.some((/** @type {string} */ sc) => fold(t).includes(sc)));
      check(secrets.length > 0 && bad.length === 0, `${side}: no guest title holds the CV's town or employer (${secrets.length} names checked, ${titles.length} titles, ${bad.length} hits: ${bad.join(' | ')})`);
    }
    // the sender's own choice of the end: 7 days
    const second = await c.ok('POST', `/api/jobs/${job.id}/links`, { reviewer_id: rec.items[0].reviewer.id, expires_in_days: 7 });
    check(Math.abs((Date.parse(second.ends_at) - Date.parse(second.sent_at)) / 3600000 - 168) < 0.01, `${side}: expires_in_days 7 ends in 168 hours`);
    for (const bad of [0, 61, 2.5, 'x']) {
      const b = await c.call('POST', `/api/jobs/${job.id}/links`, { reviewer_id: rec.items[0].reviewer.id, expires_in_days: bad });
      check(b.status === 422 && b.body.error.field === 'expires_in_days', `${side}: expires_in_days ${bad} is refused`);
    }
    // an empty shortlist cannot be sent
    for (const r of (await c.ok('GET', `/api/jobs/${job.id}/applications?shortlisted=true&limit=200`)).items) await c.ok('PUT', `/api/applications/${r.id}/shortlist`, { on: false });
    const empty = await c.call('POST', `/api/jobs/${job.id}/links`, { reviewer_id: rec.items[0].reviewer.id });
    check(empty.status === 422 && empty.body.error.code === 'nothing_to_send', `${side}: an empty shortlist is not sent (${empty.body?.error?.code})`);
  }
});
