// Step 14: a reviewer with no account opens the short link, types the password, and records yes, hold or no for each
// person, with a comment. The shortlist shows at the link's level, with no sign-in. Nothing above that level can be
// reached. An original CV is refused. A second answer on the same person is refused. The comment is stored on a row
// tied to the person, never in the event.
import { BASE, Client, test, cvText } from './lib.mjs';
import { SIDES, SHORT, own, jobWithContact, freshShortlist, withContact, sendOne, reviewer, eventsOf, until } from './lib/share.mjs';

test('step 14 the reviewer answers', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const job = await jobWithContact(c);
    const { rows } = await freshShortlist(c, job, SHORT, await withContact(c));
    const link = await sendOne(c, job);
    const box0 = (await c.ok('GET', '/mock/messages')).items.filter((/** @type {any} */ m) => m.kind === 'notice').length;
    const notif0 = (await c.ok('GET', '/api/notifications?limit=200')).items.filter((/** @type {any} */ i) => i.kind === 'answer').length;
    const opened0 = (await eventsOf(c, job.id, 'link.opened')).length;

    const bad = await reviewer(link, 'not-the-password');
    check(bad.r.status === 403 && bad.r.body.error.code === 'link_refused', `${side}: a wrong password is refused (${bad.r.status})`);
    const { g, r } = await reviewer(link);
    check(r.status === 204, `${side}: the right password opens it (${r.status})`);
    check((await eventsOf(c, job.id, 'link.opened')).length - opened0 === 1, `${side}: one link.opened event`);
    const page = await g.ok('GET', '/api/guest/shortlist');
    check(page.items.length === SHORT && page.level === link.level && page.job.title === job.title, `${side}: the page lists ${page.items.length} people at level ${page.level} for "${page.job.title}"`);
    check(page.client.name && page.reviewer.label && page.ends_at, `${side}: it carries the client, the reviewer and when it ends`);
    const anon = page.level === 'anonymous';
    // the masking counts ("counts": {"email": 1}) are numbers; a contact field would be a string or null
    // a phone-like run of digits in any string value; skipped: ISO dates/timestamps, UUIDs and 16-hex tokens, and month/year dates like 05/2021 and year ranges like 2020 - 2024 (a bare 4-digit group is NOT skipped: a landline like 028 2012 3456 must still match)
    const strings = (/** @type {any} */ v, /** @type {string[]} */ out = []) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) strings(x, out); return out; };
    const phoneLike = (/** @type {any} */ body) => strings(body).some((x) => !/^\d{4}-\d\d-\d\d([T ][\d:.+Z-]*)?$/.test(x) && !/^[0-9a-f-]{16,36}$/i.test(x) && /\+?\d[\d\s.-]{7,}/.test(x.replace(/\b\d{1,2}\/(19|20)\d\d\b/g, '').replace(/\b(19|20)\d\d\s*[-–]\s*(19|20)\d\d\b/g, '')));
    const noContact = (/** @type {any} */ body) => { const t = JSON.stringify(body); return !/"(email|phone)"\s*:\s*(?![\d])/.test(t) && !t.includes('@') && !phoneLike(body); };
    const fold = (/** @type {string} */ x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    // the contact rule holds at EVERY level: no key, no @, no phone pattern, none of the stored values
    check(noContact(page), `${side}: the guest shortlist (${page.level}) has no email or phone key, no @, no phone pattern`);
    check(page.items.every((/** @type {any} */ i) => (i.label === null) === anon), `${side}: names ${anon ? 'hidden' : 'shown'} on the cards`);

    // the floor that keeps the link's level hiding email and phone (and the name at anonymous): a setting that drops one is refused
    const st = await c.ok('GET', '/api/settings');
    const hides = (st.values?.level_hides ?? st.level_hides)[page.level];
    try {
      for (const kind of anon ? ['email', 'phone', 'name'] : ['email', 'phone']) {
        const r = await c.call('PUT', '/api/settings/level_hides', { value: { ...(st.values?.level_hides ?? st.level_hides), [page.level]: hides.filter((/** @type {string} */ k) => k !== kind) } });
        check(r.status === 422 && r.body?.error?.code === 'level_below_floor' && r.body.error.missing?.includes(kind), `${side}: the ${page.level} level cannot stop hiding ${kind} (${r.status} ${r.body?.error?.code})`);
      }
    } finally {
      await c.ok('PUT', '/api/settings/level_hides', { value: st.values?.level_hides ?? st.level_hides });
    }

    // no sign-in, no other route
    const jobs = await g.call('GET', '/api/jobs');
    check(jobs.status === 401, `${side}: a guest cannot read the recruiter's jobs (${jobs.status})`);
    const cv = await g.call('GET', `/api/cvs/${rows[0].card.cv_id}`);
    check(cv.status === 401, `${side}: nor a CV (${cv.status})`);
    check((await new Client().call('GET', '/api/guest/shortlist')).status === 403, `${side}: the shortlist without a guest session is refused`);

    // one person at the level: nothing above it
    const one = await g.ok('GET', `/api/guest/people/${page.items[0].token}`);
    const shown = JSON.stringify(one);
    check(anon ? one.body.kind === 'short' && !('pages' in one.body) : one.body.kind === 'text', `${side}: the body is the ${one.body.kind} version`);
    let named = 0;
    let leaked = 0;
    let checkedEmail = 0;
    let checkedPhone = 0;
    let checkedRuns = 0;
    const bodies = [];
    for (const [i, row] of rows.entries()) {
      const body = await g.ok('GET', `/api/guest/people/${page.items[i].token}`);
      bodies.push(body);
      const p = JSON.stringify(body);
      const real = (await c.ok('GET', `/api/cvs/${row.card.cv_id}`)).person;
      const person = await c.ok('GET', `/api/persons/${row.card.person_id}`);
      const digits = p.replace(/\D/g, '') + JSON.stringify(page.items[i]).replace(/\D/g, '');
      const all = p + JSON.stringify(page.items[i]);
      if (real.email) { checkedEmail++; if (all.toLowerCase().includes(real.email.toLowerCase())) leaked++; }
      const pd = (real.phone || '').replace(/\D/g, '');
      if (pd.length >= 9) { checkedPhone++; if (digits.includes(pd.slice(-9))) leaked++; }
      // every phone-like run in the CV's own text (the stored person keeps only the first): last 9 digits, none in any guest body
      for (const run of (await cvText(c, row.card.cv_id)).text.match(/\+?\d[\d .()-]{8,16}\d/g) || []) {
        const d = run.replace(/\D/g, '');
        if (d.length < 9 || /^(\D*(\d{1,2}\/)?(19|20)\d\d\D*)+$/.test(run)) continue;   // too short, or only years and dates
        checkedRuns++;
        if (digits.includes(d.slice(-9))) leaked++;
      }
      if (anon) {
        named += person.name.split(/\s+/).filter((/** @type {any} */ w) => w.length >= 3).filter((/** @type {any} */ w) => new RegExp(`(^|[^a-z])${fold(w)}([^a-z]|$)`).test(fold(all))).length;
        if (page.items[i].label !== null) named++;
      }
    }
    // page images (/pages/N PNGs) cannot be scanned as text, and no API shows the text they are drawn from (the server
    // redacts the original PDF in place). What can be asserted: a page is either a real PNG or withheld with no bytes.
    const states = bodies.flatMap((/** @type {any} */ b) => b.pages.map((/** @type {any} */ x) => x.state));
    let pngBad = 0;
    for (const [i, b] of bodies.entries()) for (const x of b.pages) {
      if (x.state !== 'ready' && x.state !== 'withheld') continue;
      const pr = await fetch(`${BASE}/api/guest/people/${page.items[i].token}/pages/${x.page}`, { headers: { 'X-Requested-With': 'app', Cookie: [...g.jar].map(([k, v]) => `${k}=${v}`).join('; ') } });
      const bytes = Buffer.from(await pr.arrayBuffer());
      if (x.state === 'ready' ? !(pr.status === 200 && bytes.subarray(1, 4).toString() === 'PNG') : !(pr.status === 403 && !bytes.subarray(1, 4).equals(Buffer.from('PNG')))) pngBad++;
    }
    check(pngBad === 0, `${side}: ${pngBad} guest page images are not a PNG when ready, or sent when withheld (states ${[...new Set(states)]})`);
    check(bodies.every(noContact), `${side}: no guest person body (${page.level}) has an email or phone key, an @, or a phone pattern`);
    // the checks above must have had something to find: a stored email and phone per client, and the CV's own phone runs
    check(checkedEmail > 0 && checkedPhone > 0 && checkedRuns > 0, `${side}: checked ${checkedEmail} stored emails, ${checkedPhone} stored phones, ${checkedRuns} phone runs from the CV text (want each above 0)`);
    check(leaked === 0, `${side}: ${leaked} stored emails or phones found in the ${page.level} guest bodies (want 0)`);
    check(named === 0, `${side}: ${named} name parts found in the ${page.items.length} anonymous versions (want 0)`);
    const orig = await g.call('GET', `/api/guest/people/${page.items[0].token}/original`);
    check(orig.status === 403 && orig.body.error.code === 'level_not_offered', `${side}: the original CV is refused (${orig.status} ${orig.body?.error?.code})`);
    const ghost = await g.call('GET', '/api/guest/people/0123456789abcdef');
    check(ghost.status === 404, `${side}: a token that matches nobody is not found (${ghost.status})`);

    // the shortlist changes under the link: the token stays the same for the same person
    await c.ok('PUT', `/api/applications/${rows[4].id}/shortlist`, { on: false });
    const less = await g.ok('GET', '/api/guest/shortlist');
    check(less.items.length === SHORT - 1 && !less.items.some((/** @type {any} */ i) => i.token === page.items[4].token), `${side}: a person taken off the shortlist leaves the page`);
    const gone = await g.call('GET', `/api/guest/people/${page.items[4].token}`);
    check(gone.status === 404, `${side}: and their token finds nobody (${gone.status})`);
    await c.ok('PUT', `/api/applications/${rows[4].id}/shortlist`, { on: true });
    const back = await g.ok('GET', '/api/guest/shortlist');
    check(back.items.length === SHORT && back.items.some((/** @type {any} */ i) => i.token === page.items[4].token), `${side}: put back, the same token is theirs again`);

    // answers
    const answers = ['yes', 'yes', 'yes', 'hold', 'no'];
    const comments = ['Strong fit for the role, worth a call this week', 'Good, and available soon', 'Same here, I would meet them', 'Need one more profile first', 'Not the right level for this team'];
    const ev0 = (await eventsOf(c, job.id, 'review.answered')).length;
    for (const [i, p] of page.items.entries()) {
      const a = await g.ok('POST', `/api/guest/people/${p.token}/answer`, { value: answers[i], comment: comments[i] });
      if (a.answer !== answers[i]) check(false, `${side}: answer ${i}`);
    }
    const done = await g.ok('GET', '/api/guest/shortlist');
    check(done.answered === SHORT && done.items.map((/** @type {any} */ i) => i.answer).join() === answers.join(), `${side}: the page shows ${done.answered} answered: ${done.items.map((/** @type {any} */ i) => i.answer)}`);
    const twice = await g.call('POST', `/api/guest/people/${page.items[0].token}/answer`, { value: 'no', comment: 'changed my mind' });
    check(twice.status === 409 && twice.body.error.code === 'already_answered', `${side}: a second answer is refused (${twice.status})`);
    const first = await g.ok('GET', `/api/guest/people/${page.items[0].token}`);
    check(first.answer === 'yes' && first.comment === comments[0], `${side}: the first answer and its comment stand`);
    const badv = await g.call('POST', `/api/guest/people/${page.items[0].token}/answer`, { value: 'maybe' });
    check(badv.status === 422, `${side}: a value other than yes, hold, no is refused`);
    const evs = (await eventsOf(c, job.id, 'review.answered')).slice(0, SHORT);
    check((await eventsOf(c, job.id, 'review.answered')).length - ev0 === SHORT, `${side}: one review.answered event per person`);
    check(evs.every((e) => e.actor_kind === 'guest' && e.actor_role && typeof e.details.comment_chars === 'number' && !('comment' in e.details) && !JSON.stringify(e).includes('Strong fit')), `${side}: the events name the reviewer's role and hold the comment's length only`);

    // the recruiter sees it come in: the list, the feed, the notice in the message box
    const row = (await c.ok('GET', `/api/links?job_id=${job.id}`)).items.find((/** @type {any} */ x) => x.id === link.id);
    check(row.answered === SHORT && row.status === 'answered' && row.answers.yes === 3 && row.answers.hold === 1 && row.answers.no === 1, `${side}: waiting shows ${row.status}, yes ${row.answers.yes} hold ${row.answers.hold} no ${row.answers.no}`);
    const feed = await until(async () => {
      const n = (await c.ok('GET', '/api/notifications?limit=200')).items.filter((/** @type {any} */ i) => i.kind === 'answer').length;
      return n - notif0 === SHORT ? n : null;
    }, 25);
    check(feed, `${side}: the feed holds one "answer" item per answer`);
    const notices = await until(async () => {
      const n = (await c.ok('GET', '/mock/messages')).items.filter((/** @type {any} */ m) => m.kind === 'notice');
      return n.length - box0 === 2 ? n : null;
    }, 25);
    check(notices, `${side}: two notices in the sender's message box: opened, and all answered`);
    if (notices) check(!JSON.stringify(notices).includes(link.password) && !JSON.stringify(notices).includes(link.code), `${side}: no password or code in a notice`);
  }
});
