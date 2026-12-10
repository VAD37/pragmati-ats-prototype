// Steps 12 to 16: the shortlist, hiding identity, sending for review, links, the reviewer's page, "Needs you", confirm.
// The contract is `.agents/docs/architecture/api.md`, slice B (and its "Added in round 003" part). Where the contract
// is one line only, the shapes below are what the screens expect; `normalise*` reads a reply without trusting its shape,
// so a field the server names a little differently shows empty rather than breaking the page.
import { t } from '../i18n';
import { api, FAKE, HttpError, isBackground } from './client';
import { FieldError } from './calls';
import { reportStatus } from './signout';
import type { ApplicationRow, List, Named } from './types';

// ---------- shapes ----------
/** A link level: `anonymous`, `masked` or `original`. The words are the dictionary's; which are offered is the client's setting. */
export type Level = string;

export interface Reviewer {
  id: string;
  label: string;
  role_label?: string | null;
  unit?: Named | null;
}
/** A shortlisted person a reviewer cannot be shown yet, and why: `identity_step_missing` (identity was not hidden for the CV) or `identity_left` (something of a hidden kind remains: `kinds`). */
export interface HeldPerson {
  application_id: string;
  name: string;
  levels: Level[];
  reason: string;
  reason_text: string | null;
  kinds: string[];
}
/** `GET /api/jobs/{id}/recipients`: who checks this job's shortlist (the unit's review route), in order, each with a level and the link already sent. */
export interface RouteStep {
  step: number;
  level: Level;
  reviewer: Reviewer;
  link: { id: string; state: string; status: string; sent_at: string | null; ends_at: string | null } | null;
}
export interface Recipients {
  levels: Level[];
  default_level: Level | null;
  items: RouteStep[];
  held_people: HeldPerson[];
}
/** `POST /api/jobs/{id}/shortlist/hide-identity`: the views made. `held`: people with no view yet, who a reviewer will not see. */
export interface Hidden {
  level: Level;
  people: number;
  made: number;
  held: number;
  held_people: HeldPerson[];
  counts: Record<string, number>;
}
/** One person at a level, the way a reviewer sees them. */
export interface Preview {
  application_id: string;
  name: string | null;
  label: string;
  title: string | null;
  years: number | null;
  employer: string | null;
  place: string | null;
  short_line: string | null;
  quotes: string[];
  replaced: Record<string, number>;
}
export interface MadeLink {
  id: string;
  url: string;
  password: string;
  level: Level;
  ends_at: string;
  held_people: HeldPerson[];
}
export type LinkState = 'waiting' | 'answered' | 'ended' | 'taken_back' | 'locked';
export interface LinkRow {
  id: string;
  job: { id: string; title: string };
  reviewer: Reviewer;
  level: Level;
  state: LinkState;
  sent_at: string;
  opened_at: string | null;
  ends_at: string;
  taken_back_at: string | null;
  confirmed_at: string | null;
  decided: number;
  total: number;
  yes: number;
  hold: number;
  no: number;
}
export interface AnswerRow {
  confirmed?: boolean;
  application_id: string;
  name: string;
  title: string | null;
  years: number | null;
  value: 'yes' | 'hold' | 'no' | null;
  comment: string | null;
  at: string | null;
}
/** One link with each person's answer. `GET /api/links/{id}` (asked of server-b); until it answers, the list row stands in with the counts. */
export interface LinkDetail extends LinkRow {
  answers: AnswerRow[];
  detailed: boolean;
}
export interface Confirmed {
  accepted: number;
  held: number;
  declined: number;
  next_stage_label: string | null;
}
/** One thing that waits for the recruiter. `answer`: a reviewer answered and the recruiter has not yet confirmed. */
export interface Need {
  kind: string;
  key: string;
  link_id: string | null;
  job: { id: string; title: string } | null;
  reviewer: string | null;
  level: Level | null;
  decided: number;
  total: number;
  yes: number;
  hold: number;
  no: number;
  at: string | null;
  to: string;
}
/** `GET /api/shortlists`: one shortlist that waits, with who is on it, to whom it went and what is unanswered (DONE 91). */
export interface ShortlistRow {
  job: { id: string; title: string };
  people: { application_id: string; name: string; title: string | null; years?: number | null; answer: 'yes' | 'hold' | 'no' | null; by_link: Record<string, 'yes' | 'hold' | 'no' | null> }[];
  sent_to: LinkRow[];
  unanswered: number;
  /** When the newest person was put on the shortlist. */
  at: string | null;
}
export interface Mail {
  id: string;
  kind: string;
  to: string;
  body: string;
  at: string | null;
}

// ---------- the guest ----------
export interface GuestClient {
  name: string;
  accent?: string | null;
  logo?: string | null;
}
export interface GuestCard {
  token: string;
  /** The person's name when the link's level shows it (masked); the server sends null at the anonymous level. */
  label: string | null;
  title: string | null;
  years: number | null;
  employer: string | null;
  place: string | null;
  answer: { value: 'yes' | 'hold' | 'no'; comment: string | null } | null;
}
export interface GuestList {
  client: GuestClient | null;
  job_title: string;
  level: Level;
  reviewer_label: string | null;
  ends_at: string | null;
  people: GuestCard[];
}
export interface GuestResult {
  /** `years` for the years must-have; its text holds the number the job asks for ("16 or more years in DevOps"). */
  kind: string;
  text: string;
  must: boolean;
  result: 'met' | 'partly' | 'not_found' | 'not_checked';
  quote: string | null;
}
/** What a link shows of one person: at the masked level the CV text with details hidden, at the anonymous level a short CV. */
export type GuestBody = { kind: 'text'; pages: { page: number; lines: string[] }[] } | { kind: 'short'; roles: string[] } | null;
/** Round 004: one page of the CV with identity hidden. `pending` is being made, `withheld` cannot be shown safely. */
export interface GuestPage {
  page: number;
  state: 'ready' | 'pending' | 'withheld';
}
export interface GuestPerson extends GuestCard {
  results: GuestResult[];
  body: GuestBody;
  pages: GuestPage[];
}

// ---------- reading a reply without trusting it ----------
type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v)) : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const items = (v: unknown): unknown[] => arr(bag(v).items);
const strs = (v: unknown): string[] => arr(v).map((x) => (typeof x === 'string' ? x : str(bag(x).text) || '')).filter(Boolean);
const counts = (v: unknown): Record<string, number> => Object.fromEntries(Object.entries(bag(v)).map(([k, n]) => [k, num(n)]).filter(([, n]) => typeof n === 'number' && n > 0));

const heldPeople = (v: unknown): HeldPerson[] =>
  arr(v).map((h) => {
    const b = bag(h);
    const lv = arr(b.levels).map((x) => str(x) || '').filter(Boolean);
    return {
      application_id: str(b.application_id) || '',
      name: str(b.name_label) || str(b.name) || '',
      levels: lv.length ? lv : [str(b.level) || ''].filter(Boolean),
      reason: str(b.reason) || '',
      reason_text: str(b.reason_text),
      kinds: arr(b.kinds).map((x) => str(x) || '').filter(Boolean),
    };
  });
const reviewer = (v: unknown): Reviewer => {
  const b = bag(v);
  const unit = bag(b.unit);
  return { id: str(b.id) || '', label: str(b.label) || str(b.name) || '', role_label: str(b.role_label) || str(b.role), unit: str(unit.id) ? { id: str(unit.id)!, name: str(unit.name) || '' } : null };
};
const routeStep = (v: unknown): RouteStep => {
  const b = bag(v);
  const l = bag(b.link);
  return {
    step: num(b.step),
    level: str(b.level) || '',
    reviewer: reviewer(b.reviewer),
    link: str(l.id) ? { id: str(l.id)!, state: str(l.state) || '', status: str(l.status) || '', sent_at: str(l.sent_at), ends_at: str(l.ends_at) } : null,
  };
};
const results = (v: unknown) =>
  arr(v).map((r) => {
    const x = bag(r);
    const q = bag(x.quote);
    const res = str(x.result);
    const result: GuestResult['result'] = res === 'met' || res === 'partly' || res === 'not_found' ? res : 'not_checked';
    return { kind: str(x.kind) || '', text: str(x.text) || '', must: x.must === true, result, quote: str(q.text) };
  });
const preview = (v: unknown): Preview => {
  const b = bag(v);
  const c = bag(b.card);
  const pick = (k: string) => str(b[k]) ?? str(c[k]);
  const label = str(b.label);
  return {
    application_id: str(b.application_id) || str(b.id) || '',
    name: label,
    label: label || '',
    title: pick('title'),
    years: numOrNull(b.years) ?? numOrNull(c.years),
    employer: pick('employer'),
    place: pick('place'),
    short_line: pick('short_line'),
    quotes: results(b.results).filter((r) => r.quote).slice(0, 3).map((r) => r.quote!),
    replaced: counts(b.counts),
  };
};
const reviewerOf = (v: unknown): Reviewer => {
  const r = reviewer(v);
  return r.label ? r : { ...r, label: str(v) || '' };
};
const stateOf = (b: Bag, ends: string, decided: number, total: number): LinkState => {
  const status = str(b.status);
  const s = str(b.state);
  if (s === 'taken_back' || status === 'taken_back') return 'taken_back';
  if (s === 'locked' || status === 'locked') return 'locked';
  if (s === 'ended' || status === 'ended') return 'ended';
  if (s === 'answered' || s === 'waiting') return s;
  if (ends && Date.parse(ends) < Date.now()) return 'ended';
  if (status === 'answered' || status === 'confirmed') return 'answered';
  return total > 0 && decided >= total ? 'answered' : 'waiting';
};
const linkRow = (v: unknown): LinkRow => {
  const b = bag(v);
  const job = bag(b.job);
  const a = bag(b.answers);
  const ends = str(b.ends_at) || '';
  const yes = num(a.yes);
  const hold = num(a.hold);
  const no = num(a.no);
  const decided = b.answered != null ? num(b.answered) : b.decided != null ? num(b.decided) : yes + hold + no;
  const total = b.people != null ? num(b.people) : num(b.total);
  return {
    id: str(b.id) || '',
    job: { id: str(job.id) || str(b.job_id) || '', title: str(job.title) || str(b.job_title) || '' },
    reviewer: reviewerOf(b.reviewer),
    level: str(b.level) || '',
    state: stateOf(b, ends, decided, total),
    sent_at: str(b.sent_at) || '',
    opened_at: str(b.opened_at) || str(b.first_opened_at),
    ends_at: ends,
    taken_back_at: str(b.taken_back_at),
    confirmed_at: str(b.confirmed_at) || (str(b.status) === 'confirmed' ? str(b.sent_at) : null),
    decided,
    total,
    yes,
    hold,
    no,
  };
};
const value = (v: unknown): 'yes' | 'hold' | 'no' | null => (v === 'yes' || v === 'hold' || v === 'no' ? v : null);
const answerRow = (v: unknown): AnswerRow => {
  const b = bag(v);
  const c = bag(b.card);
  return {
    application_id: str(b.application_id) || str(b.id) || '',
    name: str(b.name) || str(c.name) || str(b.label) || '',
    title: str(b.title) ?? str(c.title),
    years: numOrNull(b.years) ?? numOrNull(c.years),
    value: value(b.value),
    comment: str(b.comment),
    confirmed: typeof b.confirmed === 'boolean' ? b.confirmed : undefined,
    at: str(b.at),
  };
};
const shortlistRow = (v: unknown): ShortlistRow => {
  const b = bag(v);
  const job = bag(b.job);
  const people = arr(b.people).map((p) => {
    const x = bag(p);
    const c = bag(x.card);
    // The server gives `answers: [{link_id, value}]`, one per link sent; the one-line `answer` is the first given.
    const by_link: Record<string, 'yes' | 'hold' | 'no' | null> = {};
    for (const a of arr(x.answers)) by_link[str(bag(a).link_id) || ''] = value(bag(a).value);
    const given = Object.values(by_link).find((v) => v);
    return { application_id: str(x.application_id) || str(x.id) || '', name: str(x.name) || str(c.name) || '', title: str(x.title) ?? str(c.title), years: numOrNull(x.years) ?? numOrNull(c.years), answer: value(x.answer) ?? value(x.value) ?? given ?? null, by_link };
  });
  const sent = arr(b.sent_to ?? b.links).map(linkRow);
  return { job: { id: str(job.id) || str(b.job_id) || '', title: str(job.title) || str(b.job_title) || '' }, people, sent_to: sent, unanswered: b.unanswered != null ? num(b.unanswered) : b.waiting != null ? num(b.waiting) : people.filter((p) => !p.answer).length, at: str(b.at) };
};
const need = (v: unknown): Need => {
  const b = bag(v);
  const job = bag(b.job);
  const a = bag(b.answers);
  const link = str(b.link_id);
  const jobId = str(job.id) || str(b.job_id);
  return {
    kind: str(b.kind) || 'answer',
    key: `${str(b.kind) || 'answer'}:${link || jobId || str(b.at) || ''}`,
    link_id: link,
    job: jobId ? { id: jobId, title: str(job.title) || str(b.job_title) || '' } : null,
    reviewer: str(bag(b.reviewer).label) || str(b.reviewer),
    level: str(b.level),
    decided: num(b.answered) || num(b.decided),
    total: num(b.people) || num(b.total),
    yes: num(a.yes) || num(b.yes),
    hold: num(a.hold) || num(b.hold),
    no: num(a.no) || num(b.no),
    at: str(b.at),
    to: link ? `/links/${link}` : jobId ? `/jobs/${jobId}` : '/links',
  };
};
const guestClient = (v: unknown): GuestClient | null => {
  const b = bag(v);
  return str(b.name) ? { name: str(b.name)!, accent: str(b.accent), logo: str(b.logo) } : null;
};
const guestCard = (v: unknown): GuestCard => {
  const b = bag(v);
  const c = bag(b.card);
  const a = bag(b.answer);
  const val = value(b.answer) ?? value(a.value);
  return {
    token: str(b.token) || '',
    label: str(b.label),
    title: str(c.title) ?? str(b.title),
    years: numOrNull(c.years) ?? numOrNull(b.years),
    employer: str(c.employer) ?? str(b.employer),
    place: str(c.place) ?? str(b.place),
    answer: val ? { value: val, comment: str(b.comment) ?? str(a.comment) } : null,
  };
};
const guestBody = (v: unknown): GuestBody => {
  const b = bag(v);
  if (b.kind === 'text') return { kind: 'text', pages: arr(b.pages).map((p) => ({ page: num(bag(p).page), lines: arr(bag(p).lines).map((l) => str(bag(l).text) || '').filter(Boolean) })) };
  if (b.kind === 'short')
    return {
      kind: 'short',
      roles: arr(b.roles).map((r) => {
        const x = bag(r);
        return [str(x.title) || t('g.noRole'), str(x.employer_kind), [str(x.start), str(x.end)].filter(Boolean).join(' to ')].filter(Boolean).join(', ');
      }),
    };
  return null;
};

const guestPages = (v: unknown): GuestPage[] =>
  arr(v).flatMap((p) => {
    const b = bag(p);
    const state = b.state === 'ready' || b.state === 'pending' || b.state === 'withheld' ? b.state : null;
    return state && typeof b.page === 'number' ? [{ page: b.page, state }] : [];
  });

// ---------- sending ----------
async function send(method: string, path: string, body: unknown, guest: boolean) {
  if (FAKE) {
    const fake = await import('../fake/server');
    return fake.handle(method, path, body);
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-Requested-With'] = 'app';
  if (isBackground()) headers['X-Background'] = '1';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' });
  } catch {
    throw new FieldError(0, 'offline', 'The server is not answering. Check your connection and try again.');
  }
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  const ra = Number(res.headers.get('Retry-After'));
  return { status: res.status, body: json, retryAfter: Number.isFinite(ra) && ra > 0 ? ra : undefined };
}
async function call(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, guest = false): Promise<unknown> {
  const r = await send(method, path, body, guest);
  if (r.status >= 400) {
    // A guest has no staff session: a 401 on a guest route is the guest page's own business, never a sign-out.
    if (!guest) reportStatus(r.status, path);
    const e = bag(bag(r.body).error);
    throw new GuestError(r.status, str(e.code) || 'server_error', str(e.message) || 'Something went wrong on the server. Try again shortly.', str(e.field) || undefined, str(e.reason) || undefined, r.retryAfter);
  }
  return r.body;
}
/** An error that keeps the server's `field`, and its `reason` when it names why a link was refused (locked, ended, taken_back, wrong_password). */
export class GuestError extends FieldError {
  reason?: string;
  constructor(status: number, code: string, message: string, field?: string, reason?: string, retryAfter?: number) {
    super(status, code, message, field, retryAfter);
    this.reason = reason;
  }
}
export { HttpError };

const enc = encodeURIComponent;

export const share = {
  // step 12
  setShortlist: (applicationId: string, on: boolean): Promise<ApplicationRow> => api.setShortlist(applicationId, on),
  hideIdentity: async (jobId: string, level?: Level): Promise<Hidden> => {
    const b = bag(await call('POST', `/api/jobs/${jobId}/shortlist/hide-identity`, level ? { level } : {}));
    const mine = arr(b.levels).map(bag).find((l) => str(l.level) === level) ?? bag(arr(b.levels)[0]);
    return {
      level: str(mine.level) || level || str(b.default_level) || '',
      people: num(b.people),
      made: num(b.made),
      held: num(b.held),
      held_people: heldPeople(b.held_people),
      counts: counts(level ? mine.counts : b.counts),
    };
  },
  preview: async (jobId: string, level: Level): Promise<{ level: Level; people: Preview[]; missing: number }> => {
    const b = await call('GET', `/api/jobs/${jobId}/shortlist?level=${enc(level)}`);
    return { level: str(bag(b).level) || level, people: items(b).map(preview), missing: num(bag(b).missing) };
  },
  // step 13
  recipients: async (jobId: string): Promise<Recipients> => {
    const b = bag(await call('GET', `/api/jobs/${jobId}/recipients`));
    return { levels: arr(b.levels).map((l) => str(l) || '').filter(Boolean), default_level: str(b.default_level), items: items(b).map(routeStep), held_people: heldPeople(b.held_people) };
  },
  reviewers: async (unitId?: string): Promise<Reviewer[]> => items(await call('GET', `/api/reviewers${unitId ? `?unit_id=${enc(unitId)}` : ''}`)).map(reviewer),
  makeLink: async (jobId: string, reviewerId: string, level: Level, expiresInDays?: number): Promise<MadeLink> => {
    const b = bag(await call('POST', `/api/jobs/${jobId}/links`, { reviewer_id: reviewerId, level, ...(expiresInDays ? { expires_in_days: expiresInDays } : {}) }));
    return { id: str(b.id) || '', url: str(b.url) || '', password: str(b.password) || '', level: str(b.level) || level, ends_at: str(b.ends_at) || '', held_people: heldPeople(b.held_people) };
  },
  links: async (f: { job_id?: string } = {}): Promise<List<LinkRow>> => {
    const b = await call('GET', `/api/links${f.job_id ? `?job_id=${enc(f.job_id)}` : ''}`);
    const rows = items(b).map(linkRow);
    return { items: rows, total: num(bag(b).total) || rows.length };
  },
  /** One link with each person's answer. The route is not in api.md yet: when it is not there, the list row stands in, with the counts only. */
  link: async (id: string): Promise<LinkDetail> => {
    try {
      const b = bag(await call('GET', `/api/links/${id}`));
      return { ...linkRow(b), answers: arr(b.answers).map(answerRow), detailed: Array.isArray(b.answers) };
    } catch (e) {
      if (!(e instanceof HttpError) || (e.status !== 404 && e.status !== 405 && e.status !== 501)) throw e;
      const row = (await share.links()).items.find((l) => l.id === id);
      if (!row) throw e;
      // Each person's answer from the shortlists route (no comment there); counts only if that fails too.
      try {
        const sl = (await share.shortlists()).items.find((x) => x.job.id === row.job.id);
        const answers: AnswerRow[] = (sl?.people || []).map((p) => ({ application_id: p.application_id, name: p.name, title: p.title, years: p.years ?? null, value: p.by_link[id] ?? null, comment: null, at: null }));
        if (answers.length) return { ...row, answers, detailed: true };
      } catch {
        /* counts only */
      }
      return { ...row, answers: [], detailed: false };
    }
  },
  takeBack: (id: string) => call('POST', `/api/links/${id}/take-back`),
  shortlists: async (): Promise<List<ShortlistRow>> => {
    const b = await call('GET', '/api/shortlists');
    const rows = items(b).map(shortlistRow);
    return { items: rows, total: num(bag(b).total) || rows.length };
  },
  // step 16
  needsYou: async (): Promise<Need[]> => items(await call('GET', '/api/needs-you')).map(need),
  confirm: async (id: string): Promise<Confirmed> => {
    const b = bag(await call('POST', `/api/links/${id}/confirm`));
    return { accepted: num(b.accepted), held: num(b.held), declined: num(b.declined), next_stage_label: str(b.next_stage_label) };
  },
  messages: async (): Promise<Mail[]> => {
    const r = await send('GET', '/mock/messages', undefined, false).catch(() => null);
    if (!r || r.status >= 400) return [];
    return items(r.body).map((m) => {
      const b = bag(m);
      return { id: str(b.id) || String(Math.random()), kind: str(b.kind) || '', to: str(b.to) || '', body: str(b.body) || '', at: str(b.at) || str(b.sent_at) };
    });
  },
};

export const guest = {
  open: async (code: string, password: string): Promise<void> => {
    await call('POST', '/api/guest/open', { code, password }, true);
  },
  shortlist: async (): Promise<GuestList> => {
    const b = bag(await call('GET', '/api/guest/shortlist', undefined, true));
    return {
      client: guestClient(b.client),
      job_title: str(bag(b.job).title) || str(b.job_title) || '',
      level: str(b.level) || '',
      reviewer_label: str(bag(b.reviewer).label),
      ends_at: str(b.ends_at),
      people: items(b).map(guestCard),
    };
  },
  person: async (token: string): Promise<GuestPerson> => {
    const b = bag(await call('GET', `/api/guest/people/${enc(token)}`, undefined, true));
    return { ...guestCard({ ...b, token: str(b.token) || token }), results: results(b.results), body: guestBody(b.body), pages: guestPages(b.pages) };
  },
  answer: (token: string, v: 'yes' | 'hold' | 'no', comment: string) => call('POST', `/api/guest/people/${enc(token)}/answer`, { value: v, comment }, true),
};
