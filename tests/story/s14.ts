// Step 14: the reviewer, with no account, opens the link in a fresh browser, types the password and answers for each person.
import path from 'node:path';
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep, OUT } from './lib.ts';
import { fold } from './data.ts';
import { knownPeople, linkLevelOf } from './s12.ts';
import { evCount } from './s13.ts';
import type { Sent } from './s13.ts';

const ANSWERS = ['Yes', 'Hold', 'No', 'Yes', 'Hold'] as const;
/** What the guest page calls each answer (the recruiter side says Hold; the reviewer sees Maybe). */
const SHOWN: Record<string, string> = { Yes: 'Yes', Hold: 'Maybe', No: 'No' };

/** The link the reviewer gets, on this stack's address. */
export const linkUrl = (c: Ctx, url: string): string => { const u = new URL(url); return c.base + u.pathname + u.hash; };

export async function step14(c: Ctx): Promise<string> {
  const sent = (c.state.sent) ?? fail('no link from step 13 in this run: run steps 12 and 13 first');
  const s = sent[0];
  const j = await storyJob(c);
  const level = linkLevelOf(c);
  const known = knownPeople(c);
  const apps = (await c.api('GET', `/api/jobs/${j.id}/applications?shortlisted=true&limit=20`)).items;
  const names = apps.map((a: Json) => a.card.name);

  // a fresh browser context: no cookie, no session
  const gctx = await c.browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'en-US' });
  const g = await gctx.newPage();
  try {
    await g.goto(linkUrl(c, s.url));
    await g.getByLabel('Password', { exact: true }).waitFor();
    const before = await g.locator('body').innerText();
    ok('nobody is named before the password is typed', !names.some((n: Json) => before.includes(n)));
    ok('the page asks for the password', /Open the shortlist/.test(before));
    await g.getByLabel('Password', { exact: true }).fill(s.password);
    await g.getByRole('button', { name: 'Open the shortlist', exact: true }).click();
    if (await g.getByText(/Too many tries/).first().waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      await sleep(6500);
      await g.getByRole('button', { name: 'Open the shortlist', exact: true }).click();
    }
    const first = await waitText(g, /0\/5 answered/, 20000, 'the shortlist after the password');
    ok('the page names the level', new RegExp(`You see: ${level === 'masked' ? 'Masked' : 'Anonymous'}`).test(first), first.slice(0, 300));
    const people = g.locator('li.g-person');
    eq('people on the reviewer page', await people.count(), 5);

    // what the reviewer can read: the level hides what the level hides, no more is reachable
    const all = (await g.locator('body').innerText()).replace(/\s+/g, ' ');
    const digits = all.replace(/\D/g, '');
    const left: string[] = [];
    for (const n of names) {
      const mf = known.get(fold(n));
      for (const p of mf?.planted ?? []) {
        const hide = level === 'masked' ? ['phone', 'id_number', 'pay'] : ['name', 'name_ascii', 'email', 'phone', 'id_number', 'profile_link', 'employer'];
        if (!hide.includes(p.kind)) continue;
        const hit = ['phone', 'id_number', 'pay'].includes(p.kind) ? (() => { const d = p.value.replace(/\D/g, '').replace(/^84/, '').replace(/^0/, ''); return d.length >= 8 && digits.includes(d); })() : fold(all).includes(fold(p.value));
        if (hit) left.push(`${n}:${p.kind}`);
      }
      const named = fold(all).includes(fold(n));
      if (level === 'masked') ok(`${n} is named at the masked level`, named); else ok(`${n} is not named at the anonymous level`, !named);
    }
    eq('hidden details left on the reviewer page', left.length, 0);

    // quotes: open the first person; each quote is a line of that person's CV, shown at the level
    const tokens = (await gctx.request.get(c.base + '/api/guest/shortlist', { headers: { 'X-Requested-With': 'app' } }).then(r => r.json()));
    eq('people from the guest API', tokens.items.length, 5);
    const tok0 = (tokens.items[0]).token;
    const one = await gctx.request.get(c.base + `/api/guest/people/${tok0}`, { headers: { 'X-Requested-With': 'app' } }).then(r => r.json());
    const quotes = one.results.map((r: Json) => r.quote?.text).filter(Boolean);
    ok('the first person has quotes', quotes.length > 0, quotes.length);
    await people.first().getByRole('button', { name: /Show more/ }).click();
    await people.first().locator('.ev-item').first().waitFor();
    const sq = (x: string): string => fold(x).replace(/\s+/g, ' ').trim();
    const card = sq(await people.first().innerText());
    const missing = quotes.filter((q: Json) => !card.includes(sq(q).slice(0, 40)));
    ok('every quote of the first person is on the page', missing.length === 0, missing.slice(0, 2));

    // asking for the original CV through the link is refused
    const orig = await gctx.request.get(c.base + `/api/guest/people/${tok0}/original`, { headers: { 'X-Requested-With': 'app' } });
    eq('original CV through the link: status', orig.status(), 403);

    // answers, with a comment each
    for (let i = 0; i < 5; i++) {
      const p = people.nth(i);
      await p.getByRole('radio', { name: new RegExp(`^${SHOWN[ANSWERS[i] ?? 'Yes']}`) }).click();
      await p.getByLabel('Comment').fill(`Story comment ${i + 1} from the reviewer`);
      await p.getByRole('button', { name: 'Send answer' }).click();
      await p.getByText(`Your answer: ${SHOWN[ANSWERS[i] ?? 'Yes']}`).waitFor({ timeout: 15000 });
    }
    const done = await waitText(g, /All answered\./, 15000, 'the thank-you line');
    ok('the page says 5 of 5 answered', /5\/5 answered/.test(done));
    await g.screenshot({ path: path.join(OUT, c.runId, `${c.client.code}-14-guest.png`) });

    // a second answer on the same person is refused; the first stands
    const again = await gctx.request.post(c.base + `/api/guest/people/${tok0}/answer`, { headers: { 'X-Requested-With': 'app' }, data: { value: 'no', comment: 'changed my mind' } });
    eq('second answer on the same person: status', again.status(), 409);
    const stillFirst = await gctx.request.get(c.base + `/api/guest/people/${tok0}`, { headers: { 'X-Requested-With': 'app' } }).then(r => r.json());
    eq('the first answer stands', stillFirst.answer, ANSWERS[0].toLowerCase());
  } finally { await gctx.close(); }

  // the stored side, read by the recruiter
  await sleep(500);
  const evs = (await c.api('GET', `/api/events?name=review.answered&job_id=${j.id}&limit=10`)).items;
  eq('opened events', (await evCount(c, 'link.opened', j.id)) - (c.state.openedBefore ?? 0), 1);
  const answered = evs.filter((e: Json) => e.name === 'review.answered').slice(0, 5);
  eq('decision events, one per person', (await evCount(c, 'review.answered', j.id)) - (c.state.answeredBefore ?? 0), 5);
  ok('each event names the reviewer role', answered.every((e: Json) => !!e.actor_role && e.actor_kind === 'guest'), answered[0]);
  ok('each event is on the link', answered.every((e: Json) => !!e.link_id));
  ok('no comment text in any event', !JSON.stringify((await c.api('GET', `/api/events?job_id=${j.id}&limit=200`)).items).includes('Story comment'));
  const link = (await c.api('GET', `/api/links/${(await c.api('GET', `/api/links?job_id=${j.id}`)).items[0].id}`));
  eq('link status', link.status, 'answered');
  eq('comments stored on the person row', link.answers.filter((a: Json) => /^Story comment \d from the reviewer$/.test(a.comment ?? '')).length, 5);
  c.state.answers = link.answers;
  return `fresh browser, no session: password page names nobody; ${level} view of 5 people, 0 hidden details left, quotes shown; 5 answers (${ANSWERS.join(', ')}) with comments; second answer refused 409; original refused 403; 1 opened event, 5 decision events, comments only on the person rows`;
}
