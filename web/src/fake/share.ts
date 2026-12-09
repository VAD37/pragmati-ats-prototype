// Fake routes for steps 12 to 16 (sharing a shortlist). Fake mode only. `server.ts` calls into this file at three places:
// `guestRoute` (no sign-in), `shareRoute` (signed in) and `shareHome` (two numbers on the home page).
// Same shapes and the same refusals as `.agents/docs/architecture/api.md`, slice B, with data for both clients.
import { guestPage, guestPages } from './pages';
type Reply = { status: number; body: unknown; retryAfter?: number };
const ok = (body: unknown, status = 200): Reply => ({ status, body });
const err = (status: number, code: string, message: string, extra: Record<string, unknown> = {}): Reply => ({ status, body: { error: { code, message, ...extra } } });
const notFound = () => err(404, 'not_found', 'Nothing found.');
const uid = () => crypto.randomUUID();
const HOUR = 3600_000;
// Test hook: sessionStorage `fakeHeld` set holds back the first shortlisted person, like the real server for a CV with no identity step yet.
const heldNow = (rows: any[], levels: string[]) =>
  sessionStorage.getItem('fakeHeld') && rows[0]
    ? [{ application_id: rows[0].id, name_label: rows[0].card?.name || 'Name not found', level: levels[0], levels, reason: 'identity_step_missing', reason_text: 'Identity has not been hidden for this CV yet.', kinds: [] }]
    : [];
const iso = (ms: number) => new Date(ms).toISOString();

type Answer = { value: 'yes' | 'hold' | 'no'; comment: string; at: string };
type Link = {
  id: string;
  code: string;
  password: string;
  ck: string;
  job_id: string;
  unit: any;
  reviewer: any;
  level: string;
  sent_at: string;
  ends_at: string;
  state: 'live' | 'locked' | 'taken_back';
  tries: number;
  first_opened_at: string | null;
  confirmed_at: string | null;
  people: string[]; // application ids on the link
  answers: Record<string, Answer>;
};
const S: { links: Link[]; mail: any[]; seeded: boolean; guest: string | null; hidden: Record<string, string[]>; wrongCodes: number[] } = { links: [], mail: [], seeded: false, guest: null, hidden: {}, wrongCodes: [] };

// ---------- who checks what: a reviewer per unit, from the unit's name (the client's own routes are Settings rows) ----------
const FIRST = ['Lan', 'Minh', 'Hanh', 'Duc', 'Thu', 'Quang', 'Mai', 'Phong', 'Linh', 'Tuan', 'Priya', 'Daniel', 'Aiko', 'Marta', 'Owen', 'Sara'];
const LAST = ['Nguyen', 'Tran', 'Le', 'Pham', 'Vo', 'Hoang', 'Raman', 'Brooks', 'Tanaka', 'Silva', 'Harris', 'Cohen'];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const reviewerOf = (unit: any, roleWord: string) => {
  const h = hash(unit.id);
  return { id: `rv-${unit.id}`, label: `${LAST[h % LAST.length]} ${FIRST[(h >>> 3) % FIRST.length]}`, role_label: roleWord, unit: { id: unit.id, name: unit.name } };
};
const ROLE_WORD: Record<string, string> = { ten_carbon_bank: 'Bank manager', ten_silico_vn: 'Client manager' };
function routeFor(user: any, unitId: string) {
  const units: any[] = user.session.units;
  const unit = units.find((x) => x.id === unitId);
  if (!unit) return null;
  const word = ROLE_WORD[user.client_key] || 'Manager';
  const level = user.session.client.link_levels?.[0] || 'anonymous';
  const steps = [{ step: 1, level, reviewer: reviewerOf(unit, word) }];
  const parent = units.find((x) => x.id === unit.parent_id);
  if (parent) steps.push({ step: 2, level, reviewer: reviewerOf(parent, word) });
  return steps;
}

// ---------- the shortlist ----------
const rowsOf = (D: any, jobId: string): any[] => D.applications[jobId] || [];
const critOf = (D: any, jobId: string) => new Map<string, any>((D.jobs.find((j: any) => j.id === jobId)?.criteria || []).map((c: any) => [c.id, c]));
const shortlisted = (D: any, jobId: string) => rowsOf(D, jobId).filter((r) => r.shortlisted);
const strip = (o: any) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));
const jobOf = (D: any, user: any, id: string) => D.jobs.find((j: any) => j.id === id && j._client === user.client_key && user.unit_keys.includes(j._unit));
const syncCount = (D: any, jobId: string) => {
  const j = D.jobs.find((x: any) => x.id === jobId);
  if (j) j.counts.shortlisted = shortlisted(D, jobId).length;
};
const KINDS: Record<string, string[]> = { anonymous: ['name', 'email', 'phone', 'id_number', 'link', 'employer'], masked: ['email', 'phone', 'id_number', 'link', 'pay'] };
const kindsFor = (level: string) => KINDS[level] || KINDS.anonymous;
const perPerson = (appId: string, level: string) => Object.fromEntries(kindsFor(level).map((k, i) => [k, 1 + ((hash(appId + k) >> i) % 3)]));

function view(D: any, jobId: string, row: any, level: string, n: number) {
  const c = row.card;
  const crit = critOf(D, jobId);
  const masked = level === 'masked';
  return {
    application_id: row.id,
    label: masked ? c.name : null,
    card: { title: c.title ?? null, years: c.years ?? null, ...(masked ? { employer: c.employer ?? 'A commercial bank', place: c.place ?? null } : {}) },
    results: (row.results || []).map((r: any, i: number) => ({ position: i + 1, must: !!crit.get(r.criterion_id)?.must, kind: crit.get(r.criterion_id)?.kind || 'skill', text: crit.get(r.criterion_id)?.text || `Criterion ${i + 1}`, result: r.result, quote: r.quote ? { line_id: r.quote.line_id, page: r.quote.page, text: r.quote.text } : null })),
    counts: perPerson(row.id, level),
    n,
  };
}
const token = (link: Link, appId: string) => `${link.id.slice(0, 4)}${appId.replace(/-/g, '').slice(0, 12)}`;

// ---------- links ----------
const stateOf = (l: Link): string => {
  if (l.state === 'taken_back') return 'taken_back';
  if (l.state === 'locked') return 'locked';
  if (Date.parse(l.ends_at) < Date.now()) return 'ended';
  return Object.keys(l.answers).length >= l.people.length && l.people.length > 0 ? 'answered' : 'waiting';
};
const row = (D: any, l: Link) => {
  const job = D.jobs.find((j: any) => j.id === l.job_id);
  const st = stateOf(l);
  const a = Object.values(l.answers);
  const state = st === 'taken_back' || st === 'locked' || st === 'ended' ? st : 'live';
  const status = st === 'taken_back' || st === 'locked' || st === 'ended' ? st : l.confirmed_at ? 'confirmed' : st === 'answered' ? 'answered' : l.first_opened_at ? 'opened' : 'sent';
  return {
    id: l.id,
    job: { id: l.job_id, title: job?.title || '' },
    level: l.level,
    state,
    status,
    sent_at: l.sent_at,
    opened_at: l.first_opened_at,
    ends_at: l.ends_at,
    taken_back_at: l.state === 'taken_back' ? l.sent_at : null,
    confirmed_at: l.confirmed_at,
    wrong_tries: l.tries,
    reviewer: l.reviewer,
    people: l.people.length,
    answered: a.length,
    waiting: l.confirmed_at ? 0 : a.length,
    answers: { yes: a.filter((x) => x.value === 'yes').length, hold: a.filter((x) => x.value === 'hold').length, no: a.filter((x) => x.value === 'no').length },
  };
};
const visibleLinks = (D: any, user: any) => S.links.filter((l) => l.ck === user.client_key && user.unit_keys.includes(D.jobs.find((j: any) => j.id === l.job_id)?._unit));
const event = (D: any, user: any, link: Link, name: string, details: Record<string, unknown> = {}, guestActor = false) => {
  const job = D.jobs.find((j: any) => j.id === link.job_id);
  D.events.unshift({ id: uid(), at: iso(Date.now()), name, actor_kind: guestActor ? 'guest' : 'user', actor_role: guestActor ? 'reviewer' : user?.role || 'recruiter', job_id: link.job_id, link_id: link.id, details, _client: link.ck, _unit: job?._unit });
};

function seed(D: any) {
  if (S.seeded) return;
  S.seeded = true;
  for (const [ci, ck] of Object.keys(D.units).entries()) {
    const user = D.users.find((u: any) => u.client_key === ck && u.primary);
    if (!user) continue;
    const job = D.jobs.find((j: any) => j._client === ck && j.status === 'confirmed' && rowsOf(D, j.id).length >= 6 && user.unit_keys.includes(j._unit));
    if (!job) continue;
    const rows = rowsOf(D, job.id);
    rows.slice(0, 5).forEach((r) => (r.shortlisted = true));
    syncCount(D, job.id);
    S.hidden[job.id] = rows.slice(0, 5).map((r) => r.id);
    const unit = user.session.units.find((u: any) => u.name === job.unit.name) || user.session.units[0];
    const steps = routeFor(user, unit.id) || [];
    const level = user.session.client.link_levels?.[0] || 'anonymous';
    const people = rows.slice(0, 5).map((r) => r.id);
    const mk = (tag: string, code: string, ageH: number, patch: Partial<Link>, who = 0): Link => ({
      id: uid(), code: code + ci, password: `live-pass-${1000 + ci}`, ck, job_id: job.id, unit, reviewer: steps[Math.min(who, steps.length - 1)]?.reviewer, level,
      sent_at: iso(Date.now() - ageH * HOUR), ends_at: iso(Date.now() - ageH * HOUR + 72 * HOUR), state: 'live', tries: 0, first_opened_at: null, confirmed_at: null, people, answers: {}, ...patch,
    });
    const say = (v: Answer['value'], c: string, i: number): Answer => ({ value: v, comment: c, at: iso(Date.now() - (20 - i) * HOUR) });
    const answered = mk('answered', 'ANSW4P8XD', 22, { first_opened_at: iso(Date.now() - 21 * HOUR) });
    answered.answers = Object.fromEntries(people.map((id, i) => [id, [say('yes', 'Strong on the basics. I would meet this person.', i), say('yes', 'Good fit for the team.', i), say('hold', 'Wait for the next round, then compare.', i), say('yes', '', i), say('no', 'Too junior for this role.', i)][i]]));
    S.links.push(
      mk('waiting', 'LIVE7K2MQ', 3, { first_opened_at: iso(Date.now() - 2 * HOUR) }),
      answered,
      mk('ended', 'ENDD6R2WT', 80, { first_opened_at: iso(Date.now() - 79 * HOUR) }, 1),
      mk('taken', 'BACK9H3NV', 30, { state: 'taken_back' }, 1),
      mk('locked', 'LOCK2C5YJ', 10, { state: 'locked', tries: 5 }),
    );
  }
}

const needs = (D: any, user: any) => {
  const out: any[] = [];
  for (const l of visibleLinks(D, user)) {
    const st = stateOf(l);
    if (l.confirmed_at || st === 'taken_back') continue;
    const r = row(D, l);
    if (r.answered) out.push({ kind: 'answer', at: Object.values(l.answers).map((x) => x.at).sort().pop(), link_id: l.id, job: r.job, reviewer: { label: l.reviewer.label }, level: l.level, state: r.state, people: r.people, answered: r.answered, waiting: r.waiting, answers: r.answers });
  }
  for (const j of D.jobs) {
    if (j._client === user.client_key && user.unit_keys.includes(j._unit) && j.status === 'draft' && j.criteria_state === 'drafted') out.push({ kind: 'criteria', at: j._created || iso(Date.now()), job: { id: j.id, title: j.title } });
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
};

export function shareHome(D: any, user: any) {
  seed(D);
  return { links_waiting: visibleLinks(D, user).filter((l) => ['waiting', 'answered'].includes(stateOf(l)) && !l.confirmed_at).length, answers_waiting: needs(D, user).filter((n: any) => n.kind === 'answer').length };
}

// The words and codes of app/api/guest.py, the way the real server sends them (no `reason`: the page reads the words).
const REFUSED: Record<string, string> = {
  wrong: 'The link or the password is wrong. Check both and try again.',
  locked: 'This link is locked after too many wrong passwords. Ask the sender for a new one.',
  ended: 'This link has ended. Ask the sender for a new one.',
  taken_back: 'The sender took this link back. Ask them for a new one.',
};
const refused = (reason: string) => err(403, 'link_refused', REFUSED[reason] ?? REFUSED.wrong ?? '', { reason: REFUSED[reason] ? reason : 'wrong' });

// ---------- no sign-in ----------
export function guestRoute(D: any, method: string, p: string, body: any): Reply | null {
  if (p === '/mock/messages' && method === 'GET') return ok({ items: S.mail, total: S.mail.length });
  if (!p.startsWith('/guest/')) return null;
  seed(D);
  if (p === '/guest/open' && method === 'POST') {
    const l = S.links.find((x) => x.code === String(body?.code || '').trim());
    if (typeof body?.code !== 'string' || typeof body?.password !== 'string') return err(422, 'bad_request', 'The link code and the password are text.');
    // The real server counts unknown codes per address: 20 in 10 minutes, then 429 with Retry-After.
    S.wrongCodes = S.wrongCodes.filter((t) => Date.now() - t < 600_000);
    if (S.wrongCodes.length >= 20) return { ...err(429, 'slow_down', 'Too many wrong links from this address. Wait 10 minutes and try again.'), retryAfter: 600 };
    if (!l) {
      S.wrongCodes.push(Date.now());
      return refused('wrong');
    }
    const st = stateOf(l);
    if (st === 'taken_back') return refused('taken_back');
    if (st === 'locked') return refused('locked');
    if (st === 'ended') return refused('ended');
    if (body?.password !== l.password) {
      l.tries++;
      if (l.tries >= 5) {
        l.state = 'locked';
        return refused('locked');
      }
      return refused('wrong');
    }
    l.first_opened_at = l.first_opened_at || iso(Date.now());
    S.guest = l.id;
    event(D, null, l, 'link.opened', { level: l.level, first: true }, true);
    return ok(undefined, 204);
  }
  const l = S.links.find((x) => x.id === S.guest);
  if (!l) return err(403, 'link_refused', 'This page has ended. Open the link again with its password.', { reason: 'session_ended' });
  const st = stateOf(l);
  if (st === 'taken_back' || st === 'locked' || st === 'ended') return refused(st);
  const app = (id: string) => D.applications[l.job_id].find((r: any) => r.id === id);
  const live = () => l.people.map(app).filter((r: any) => r && r.shortlisted);
  const card = (r: any, i: number) => {
    const v = view(D, l.job_id, r, l.level, i + 1);
    const a = l.answers[r.id];
    return { token: token(l, r.id), label: v.label, card: v.card, counts: v.counts, answer: a ? a.value : null, comment: a?.comment || null, results: v.results };
  };
  if (p === '/guest/shortlist' && method === 'GET') {
    const user = D.users.find((u: any) => u.client_key === l.ck && u.primary);
    const c = user.session.client;
    const job = D.jobs.find((j: any) => j.id === l.job_id);
    const items = live().map(card).map(({ results, comment, ...x }: any) => x);
    return ok({ job: { title: job.title }, level: l.level, ends_at: l.ends_at, client: { name: c.name, accent: c.accent, logo: c.logo }, reviewer: { label: l.reviewer.label }, items, total: items.length, answered: items.filter((x: any) => x.answer).length });
  }
  const m = p.match(/^\/guest\/people\/([^/]+)(\/answer|\/original|\/pages\/\d+)?$/);
  if (m) {
    const rows = live();
    const i = rows.findIndex((r: any) => token(l, r.id) === decodeURIComponent(m[1]));
    if (i < 0) return notFound();
    const r = rows[i];
    const pg = m[2]?.match(/^\/pages\/(\d+)$/);
    if (pg) return guestPage(D.quick[r.card.cv_id], token(l, r.id), i, Number(pg[1]), l.level);
    if (m[2] === '/original') return err(403, 'level_not_offered', 'This link does not show the original CV.');
    if (m[2] === '/answer' && method === 'POST') {
      if (!['yes', 'hold', 'no'].includes(body?.value)) return err(422, 'bad_request', 'Pick yes, hold or no.', { field: 'value' });
      if (l.answers[r.id]) return err(409, 'already_answered', 'You already answered for this person. The first answer stands.');
      if (String(body?.comment || '').trim().length > 2000) return err(422, 'bad_request', 'The comment is over 2,000 characters. Shorten it.', { field: 'comment' });
      l.answers[r.id] = { value: body.value, comment: String(body.comment || '').trim(), at: iso(Date.now()) };
      event(D, null, l, 'review.answered', { value: body.value, comment_chars: String(body.comment || '').length }, true);
      return ok({ token: token(l, r.id), answer: body.value }, 201);
    }
    return ok({ ...card(r, i), body: guestBody(D, l, r), pages: guestPages(D.quick[r.card.cv_id], token(l, r.id), i) });
  }
  return notFound();
}
/** What a link shows of one person's CV: at the masked level the text, with the hidden kinds blanked; at the anonymous level a short CV. */
function guestBody(D: any, l: Link, r: any) {
  const q = D.quick[r.card.cv_id];
  if (l.level === 'masked') {
    const lines = (q?.roles || []).map((x: any, i: number) => ({ id: `m${i}`, text: `${x.title}, ${x.employer_kind}, ${x.start} to ${x.end}` }));
    return { kind: 'text', pages: [{ page: 1, lines: [{ id: 'm-name', text: r.card.name }, { id: 'm-id', text: 'ID number: [hidden]   Phone: [hidden]   Pay: [hidden]' }, ...lines] }] };
  }
  return { kind: 'short', roles: (q?.roles || []).map((x: any) => ({ title: x.title, employer_kind: x.employer_kind, start: x.start, end: x.end, tags: x.tags })) };
}

// ---------- signed in ----------
export function shareRoute(D: any, user: any, method: string, p: string, q: URLSearchParams, body: any): Reply | null {
  const ck = user.client_key;
  let m: RegExpMatchArray | null;
  if (!/^\/(applications\/[^/]+\/shortlist|jobs\/[^/]+\/(shortlist|links)|jobs\/[^/]+\/shortlist\/hide-identity|jobs\/[^/]+\/recipients|reviewers|links|links\/[^/]+|links\/[^/]+\/(take-back|confirm)|needs-you|shortlists)$/.test(p)) return null;
  seed(D);

  if ((m = p.match(/^\/applications\/([^/]+)\/shortlist$/)) && method === 'PUT') {
    for (const j of D.jobs) {
      const r = rowsOf(D, j.id).find((x) => x.id === m![1]);
      if (r && jobOf(D, user, j.id)) {
        r.shortlisted = !!body?.on;
        syncCount(D, j.id);
        D.events.unshift({ id: uid(), at: iso(Date.now()), name: 'shortlist.changed', actor_kind: 'user', actor_role: user.role, job_id: j.id, details: { on: r.shortlisted }, _client: ck, _unit: j._unit });
        return ok(strip(r));
      }
    }
    return notFound();
  }
  if ((m = p.match(/^\/jobs\/([^/]+)\/shortlist\/hide-identity$/)) && method === 'POST') {
    const j = jobOf(D, user, m[1]);
    if (!j) return notFound();
    const level = body?.level || user.session.client.link_levels?.[0] || 'anonymous';
    const rows = shortlisted(D, j.id);
    if (!rows.length) return err(422, 'nothing_to_send', 'The shortlist is empty. Add at least one person, then send it.');
    S.hidden[j.id] = rows.map((r) => r.id);
    const total: Record<string, number> = {};
    for (const r of rows) for (const [k, n] of Object.entries(perPerson(r.id, level))) total[k] = (total[k] || 0) + n;
    D.events.unshift({ id: uid(), at: iso(Date.now()), name: 'share.view_made', actor_kind: 'user', actor_role: user.role, job_id: j.id, details: { level, people: rows.length }, _client: ck, _unit: j._unit });
    const held = heldNow(rows, [level]);
    const levels = [{ level, made: rows.length - held.length, held: held.length, counts: total }];
    return ok({ job_id: j.id, default_level: level, levels, people: rows.length, made: rows.length - held.length, held: held.length, held_people: held, counts: total, ai_calls: 0 });
  }
  if ((m = p.match(/^\/jobs\/([^/]+)\/shortlist$/)) && method === 'GET') {
    const j = jobOf(D, user, m[1]);
    if (!j) return notFound();
    const level = q.get('level') || 'anonymous';
    if (level === 'original' || !(user.session.client.link_levels || []).includes(level)) return err(403, 'level_not_offered', 'This client does not offer that level for a shortlist.', { field: 'level' });
    const hidden = new Set(S.hidden[j.id] || []);
    const rows = shortlisted(D, j.id);
    const items = rows.filter((r) => hidden.has(r.id)).map((r, i) => view(D, j.id, r, level, i + 1)).map(({ n, ...x }) => x);
    return ok({ job: { id: j.id, title: j.title }, level, items, total: items.length, missing: rows.length - items.length });
  }
  if ((m = p.match(/^\/jobs\/([^/]+)\/recipients$/)) && method === 'GET') {
    const j = jobOf(D, user, m[1]);
    if (!j) return notFound();
    const unit = user.session.units.find((u: any) => u.id === j.unit.id);
    const steps = (unit && routeFor(user, unit.id)) || [];
    const mine = visibleLinks(D, user).filter((l) => l.job_id === j.id);
    const items = steps.map((s: any) => {
      const l = mine.find((x) => x.reviewer.id === s.reviewer.id && stateOf(x) !== 'taken_back');
      const r = l && row(D, l);
      return { ...s, link: r ? { id: r.id, state: r.state, status: r.status, sent_at: r.sent_at, ends_at: r.ends_at } : null };
    });
    return ok({ job: { id: j.id, title: j.title }, unit: j.unit, shortlisted: shortlisted(D, j.id).length, items, total: items.length, levels: user.session.client.link_levels || [], default_level: (user.session.client.link_levels || [])[0] || null, held_people: heldNow(shortlisted(D, j.id), [(user.session.client.link_levels || [])[0]].filter(Boolean)) });
  }
  if (p === '/reviewers' && method === 'GET') {
    const word = ROLE_WORD[ck] || 'Manager';
    const items = user.session.units.map((u: any) => reviewerOf(u, word));
    return ok({ items, total: items.length });
  }
  if ((m = p.match(/^\/jobs\/([^/]+)\/links$/)) && method === 'POST') {
    const j = jobOf(D, user, m[1]);
    if (!j) return notFound();
    const levels: string[] = user.session.client.link_levels || [];
    if (!levels.includes(body?.level)) return err(403, 'level_not_offered', 'This client does not offer that level for a link.', { field: 'level' });
    const unit = user.session.units.find((u: any) => `rv-${u.id}` === body?.reviewer_id);
    if (!unit) return err(422, 'bad_request', 'Pick who checks the shortlist.', { field: 'reviewer_id' });
    const days = body?.expires_in_days == null ? 3 : Number(body.expires_in_days);
    if (!Number.isInteger(days) || days < 1 || days > 60) return err(422, 'bad_request', 'Pick when the link ends: 1 to 60 days.', { field: 'expires_in_days' });
    const rows = shortlisted(D, j.id);
    if (!rows.length) return err(422, 'nothing_to_send', 'The shortlist is empty. Add at least one person, then send it.');
    S.hidden[j.id] = rows.map((r) => r.id); // like live: making a link makes the views first
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rnd = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => chars[b % chars.length]).join('');
    const pw = `${rnd(4)}-${rnd(4)}-${rnd(4)}`;
    const l: Link = { id: uid(), code: rnd(10), password: pw, ck, job_id: j.id, unit, reviewer: reviewerOf(unit, ROLE_WORD[ck] || 'Manager'), level: body.level, sent_at: iso(Date.now()), ends_at: iso(Date.now() + days * 24 * HOUR), state: 'live', tries: 0, first_opened_at: null, confirmed_at: null, people: rows.map((r) => r.id), answers: {} };
    S.links.unshift(l);
    const url = `${location.origin}/r/#${l.code}`;
    S.mail.unshift({ id: uid(), kind: 'password', to: l.reviewer.label, body: `Password for the shortlist "${j.title}": ${pw}`, at: iso(Date.now()) });
    S.mail.unshift({ id: uid(), kind: 'link', to: l.reviewer.label, body: `A shortlist is ready for your review: ${url}`, at: iso(Date.now()) });
    event(D, user, l, 'link.made', { level: l.level, people: l.people.length });
    return ok({ id: l.id, url, password: pw, level: l.level, ends_at: l.ends_at, sent_at: l.sent_at, people: l.people.length, held: heldNow(rows, [l.level]).length, held_people: heldNow(rows, [l.level]), reviewer: { id: l.reviewer.id, label: l.reviewer.label } }, 201);
  }
  if (p === '/links' && method === 'GET') {
    let ls = visibleLinks(D, user);
    const jid = q.get('job_id');
    if (jid) ls = ls.filter((l) => l.job_id === jid);
    const items = ls.map((l) => row(D, l));
    return ok({ items, total: items.length });
  }
  if ((m = p.match(/^\/links\/([^/]+)$/)) && method === 'GET') {
    const l = visibleLinks(D, user).find((x) => x.id === m![1]);
    if (!l) return notFound();
    const answers = l.people.map((id) => {
      const r = D.applications[l.job_id].find((x: any) => x.id === id);
      const a = l.answers[id];
      return { application_id: id, name: r.card.name, title: r.card.title, years: r.card.years, value: a?.value ?? null, comment: a?.comment || null, at: a?.at ?? null };
    });
    return ok({ ...row(D, l), answers, next_stage_label: user.session.client.next_stage_label });
  }
  if ((m = p.match(/^\/links\/([^/]+)\/take-back$/)) && method === 'POST') {
    const l = visibleLinks(D, user).find((x) => x.id === m![1]);
    if (!l) return notFound();
    if (l.state !== 'taken_back') {
      l.state = 'taken_back';
      event(D, user, l, 'link.taken_back');
    }
    return ok(row(D, l));
  }
  if (p === '/shortlists' && method === 'GET') {
    const out: any[] = [];
    for (const j of D.jobs) {
      if (j._client !== ck || !user.unit_keys.includes(j._unit)) continue;
      const rows = shortlisted(D, j.id);
      const ls = visibleLinks(D, user).filter((l) => l.job_id === j.id && stateOf(l) !== 'taken_back');
      if (!rows.length && !ls.length) continue;
      const people = rows.map((r) => {
        const a = ls.map((l) => l.answers[r.id]).filter(Boolean).sort((x, y) => Date.parse(y.at) - Date.parse(x.at))[0];
        return { application_id: r.id, name: r.card.name, title: r.card.title, answer: a ? a.value : null };
      });
      const waiting = ls.some((l) => stateOf(l) === 'waiting' || stateOf(l) === 'answered');
      out.push({ job: { id: j.id, title: j.title }, people, sent_to: ls.map((l) => row(D, l)), unanswered: waiting ? people.filter((x) => !x.answer).length : 0 });
    }
    return ok({ items: out, total: out.length });
  }
  if (p === '/needs-you' && method === 'GET') {
    const items = needs(D, user);
    return ok({ items, total: items.length });
  }
  if ((m = p.match(/^\/links\/([^/]+)\/confirm$/)) && method === 'POST') {
    const l = visibleLinks(D, user).find((x) => x.id === m![1]);
    if (!l) return notFound();
    const done = Object.entries(l.answers);
    if (!done.length) return err(409, 'nothing_to_confirm', 'No answer has come in yet. There is nothing to confirm.');
    if (l.confirmed_at) return err(409, 'already_confirmed', 'You already confirmed this answer.');
    const next = String(user.session.client.next_stage_label || 'next stage').toLowerCase().replace(/\s+/g, '_');
    for (const [id, a] of done) {
      if (a.value !== 'yes') continue;
      const r = D.applications[l.job_id].find((x: any) => x.id === id);
      if (r) r.status = next;
    }
    l.confirmed_at = iso(Date.now());
    const out = { accepted: done.filter(([, a]) => a.value === 'yes').length, held: done.filter(([, a]) => a.value === 'hold').length, declined: done.filter(([, a]) => a.value === 'no').length };
    event(D, user, l, 'review.confirmed', out);
    return ok({ ...out, link: row(D, l), next_stage_label: user.session.client.next_stage_label });
  }
  return null;
}
