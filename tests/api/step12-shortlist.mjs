// Step 12: add 5 people to the job's shortlist, hide identity with one click. The job shows its shortlist count. The
// original stays stored. No AI call. One event per CV. A scan finds none of the hidden details left.
import { test, cvText } from './lib.mjs';
import { SIDES, SHORT, own, jobWithContact, freshShortlist, withContact, eventsOf } from './lib/share.mjs';

test('step 12 shortlist and hide identity', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const job = await jobWithContact(c);
    const { rows, level } = await freshShortlist(c, job, SHORT, await withContact(c));
    // contact details: shown to the owning client's recruiter for a shortlisted person, to nobody else.
    // EVERY shortlisted row: the email is there exactly when the CV's own text holds an @ (some CVs state none)
    let ci = -1;
    let ql = null;
    let wrong = 0;
    for (const [i, r] of rows.entries()) {
      const q = await c.ok('GET', `/api/cvs/${r.card.cv_id}`);
      const hasAt = /@/.test((await cvText(c, r.card.cv_id)).text);
      if ((q.person.email != null) !== hasAt) wrong++;
      if (ci < 0 && q.person.email && q.person.phone) { ci = i; ql = q; }
    }
    check(wrong === 0, `${side}: ${wrong} of ${rows.length} shortlisted rows show contact that does not match their CV text (want 0)`);
    check(ci >= 0 && ql, `${side}: at least one shortlisted row has both email and phone`);
    if (ci < 0 || !ql) continue;
    const person = await c.ok('GET', `/api/persons/${rows[ci].card.person_id}`);
    check(/@/.test(ql.person.email || '') && /\d{6,}/.test((ql.person.phone || '').replace(/\D/g, '')), `${side}: the owner's recruiter gets email and phone (${ql.person.email}, ${ql.person.phone})`);
    check(ql.person.id === rows[ci].card.person_id && person.id === ql.person.id, `${side}: the contact belongs to the same person`);
    // off the shortlist the contact goes, back on it returns
    await c.ok('PUT', `/api/applications/${rows[ci].id}/shortlist`, { on: false });
    const off = await c.ok('GET', `/api/cvs/${rows[ci].card.cv_id}`);
    check(off.person.email === null && off.person.phone === null, `${side}: taken off the shortlist, the CV shows no email or phone (${off.person.email}, ${off.person.phone})`);
    await c.ok('PUT', `/api/applications/${rows[ci].id}/shortlist`, { on: true });
    const on = await c.ok('GET', `/api/cvs/${rows[ci].card.cv_id}`);
    check(on.person.email === ql.person.email && on.person.phone === ql.person.phone, `${side}: put back, the same email and phone return (${on.person.email}, ${on.person.phone})`);
    // a CV that is on no shortlist anywhere: not on this job's, and not on another job's either
    const listed = new Map();
    const onAnyList = async (/** @type {any} */ cvId) => {
      for (const o of (await c.ok('GET', `/api/cvs/${cvId}`)).on_jobs) {
        if (!listed.has(o.job.id)) listed.set(o.job.id, (await c.ok('GET', `/api/jobs/${o.job.id}/applications?limit=200`)).items);
        if (listed.get(o.job.id).some((/** @type {any} */ x) => x.id === o.application_id && x.shortlisted)) return true;
      }
      return false;
    };
    let notYet = null;
    for (const x of (await c.ok('GET', `/api/jobs/${job.id}/applications?limit=200`)).items) {
      if (x.shortlisted || rows.some((/** @type {any} */ r) => r.card.person_id === x.card.person_id)) continue;
      if (!(await onAnyList(x.card.cv_id))) { notYet = x; break; }
    }
    check(notYet, `${side}: found a CV that is on no shortlist anywhere`);
    if (!notYet) continue;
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
