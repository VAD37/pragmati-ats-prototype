// Step 12: add 5 people to the job's shortlist, hide identity with one click. The job shows its shortlist count. The
// original stays stored. No AI call. One event per CV. A scan finds none of the hidden details left.
import { test } from './lib.mjs';
import { SIDES, SHORT, own, jobWithCvs, freshShortlist, eventsOf } from './lib/share.mjs';

test('step 12 shortlist and hide identity', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const job = await jobWithCvs(c);
    const { rows, level } = await freshShortlist(c, job);
    // contact details: shown to the owning client's recruiter, to nobody else
    // some CVs state no email or phone: take the first of the five that does
    let ci = 0;
    let ql = await c.ok('GET', `/api/cvs/${rows[0].card.cv_id}`);
    for (; ci < rows.length - 1 && !(ql.person.email && ql.person.phone); ci++) ql = await c.ok('GET', `/api/cvs/${rows[ci + 1].card.cv_id}`);
    const person = await c.ok('GET', `/api/persons/${rows[ci].card.person_id}`);
    check(/@/.test(ql.person.email || '') && /\d{6,}/.test((ql.person.phone || '').replace(/\D/g, '')), `${side}: the owner's recruiter gets email and phone (${ql.person.email}, ${ql.person.phone})`);
    check(ql.person.id === rows[ci].card.person_id && person.id === ql.person.id, `${side}: the contact belongs to the same person`);
    const notYet = (await c.ok('GET', `/api/jobs/${job.id}/applications?limit=200`)).items.find((/** @type {any} */ x) => !x.shortlisted && !rows.some((/** @type {any} */ r) => r.card.person_id === x.card.person_id));
    const early = await c.ok('GET', `/api/cvs/${notYet.card.cv_id}`);
    check(early.person.email === null && early.person.phone === null, `${side}: before it is on a shortlist the CV shows no email or phone (${early.person.email}, ${early.person.phone})`);
    const other = await own(SIDES.find((x) => x !== side) || side);
    const peek = await other.call('GET', `/api/cvs/${rows[ci].card.cv_id}`);
    check(peek.status === 404 && !JSON.stringify(peek.body).includes(ql.person.email), `${side}: another client's recruiter gets no contact details (${peek.status})`);
    const j = await c.ok('GET', `/api/jobs/${job.id}`);
    check(j.counts.shortlisted === SHORT, `${side}: the job shows ${j.counts.shortlisted} on its shortlist (want ${SHORT})`);
    const offered = (await c.ok('GET', '/api/session')).client.link_levels;
    const before = (await eventsOf(c, job.id, 'share.view_made')).length;
    const cost0 = (await c.ok('GET', '/api/cost')).spent_usd;
    const hide = await c.ok('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, {});
    check(hide.made === SHORT && hide.held === 0 && hide.ai_calls === 0 && hide.levels.length === offered.length, `${side}: hide identity made ${hide.made} views, held ${hide.held}, ${hide.ai_calls} AI calls, at ${hide.levels.map((/** @type {any} */ l) => l.level)}`);
    check((await c.ok('GET', '/api/cost')).spent_usd === cost0, `${side}: the AI spend did not move`);
    const after = (await eventsOf(c, job.id, 'share.view_made')).length;
    check(after - before === SHORT * offered.length, `${side}: one event per CV and level: ${after - before} (want ${SHORT * offered.length})`);
    const ev = (await eventsOf(c, job.id, 'share.view_made'))[0];
    check(ev.actor_name && ev.details.level && 'phone' in ev.details, `${side}: the event names the user and holds counts by kind`);

    // what a reviewer would see at the level: the 5, none of the hidden details left
    const view = await c.ok('GET', `/api/jobs/${job.id}/shortlist?level=${level}`);
    check(view.items.length === SHORT && view.missing === 0 && view.total === SHORT, `${side}: the preview at ${level} lists ${view.items.length}`);
    let leaks = 0;
    const hidden = new Set(Object.keys(hide.levels.find((/** @type {any} */ l) => l.level === level).counts));   // the kinds this level hides
    for (const r of rows) {
      const text = await c.ok('GET', `/api/cvs/${r.card.cv_id}/text`);
      const original = text.pages.flatMap((/** @type {any} */ p) => p.lines.map((/** @type {any} */ l) => l.text)).join('\n');
      const shared = JSON.stringify(await c.ok('GET', `/api/applications/${r.id}/shared-view?level=${level}`));
      const emails = original.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || [];
      const phones = (original.match(/\+?\d[\d .()-]{8,16}\d/g) || []).map((/** @type {any} */ x) => x.replace(/\D/g, '')).filter((/** @type {any} */ x) => x.length >= 9);
      const digits = shared.replace(/\D/g, '');
      for (const e of hidden.has('email') ? emails : []) if (shared.toLowerCase().includes(e.toLowerCase())) leaks++;
      for (const p of hidden.has('phone') ? phones : []) if (digits.includes(p)) leaks++;
      if (hidden.has('name')) {
        const person = await c.ok('GET', `/api/persons/${r.card.person_id}`);
        for (const w of person.name.split(/\s+/).filter((/** @type {any} */ x) => x.length >= 3)) if (shared.includes(w)) leaks++;
      }
    }
    check(leaks === 0, `${side}: a scan of what the reviewer sees at ${level} finds ${leaks} planted details (want 0)`);
    // the original stays stored and unchanged
    const orig = await c.ok('GET', `/api/cvs/${rows[0].card.cv_id}/text`);
    check(orig.pages.flatMap((/** @type {any} */ p) => p.lines).length > 0, `${side}: the original text is still stored`);
    // taking one person off: the count falls and the preview follows
    await c.ok('PUT', `/api/applications/${rows[0].id}/shortlist`, { on: false });
    const view2 = await c.ok('GET', `/api/jobs/${job.id}/shortlist?level=${level}`);
    check(view2.items.length === SHORT - 1, `${side}: taking one off leaves ${view2.items.length}`);
    // a level the client does not offer, and original
    const bad = await c.call('GET', `/api/jobs/${job.id}/shortlist?level=original`);
    check(bad.status === 403 && bad.body.error.code === 'level_not_offered', `${side}: original is refused (${bad.status})`);
    const notOffered = SIDES.length && offered.length === 1 ? 'masked' : null;
    if (notOffered) {
      const b2 = await c.call('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, { level: notOffered });
      check(b2.status === 403 && b2.body.error.code === 'level_not_offered', `${side}: a level this client does not offer is refused (${b2.status})`);
    }
    await c.ok('PUT', `/api/applications/${rows[0].id}/shortlist`, { on: true });
  }
});
