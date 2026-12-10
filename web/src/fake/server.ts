// Fake back end for VITE_FAKE_API=1. Same routes and shapes as .agents/docs/architecture/api.md.
// State lives in memory for the tab; the signed-in user is kept in sessionStorage.
import raw from './data.json';
import type { ApplicationRow, Band, Criterion, Job, Run, RunItem, Session } from '../api/types';
import { adminRoute, ageFilter } from './admin';
import { guestRoute, shareHome, shareRoute } from './share';
import { cvPage } from './pages';
import { installModules, modulesRoute } from './modules';

/* eslint-disable @typescript-eslint/no-explicit-any */
const D: any = structuredClone(raw);
D.notes = {}; // notes written in this tab: "kind:id" to the list
// The sample data was written at D.now. Move every time forward so "2 hours ago" stays true today.
const SHIFT = Date.now() - Date.parse(D.now);
(function shift(o: any) {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) o[k] = new Date(Date.parse(v) + SHIFT).toISOString();
    else if (v && typeof v === 'object') shift(v);
  }
})(D);

// Cases the fixtures do not hold yet: a CV with no name found, and a CV with a hidden instruction.
for (const r of D.runs.filter((x: any) => x.status === 'running' && x.kind === 'upload')) {
  const items = D.run_items[r.id];
  items.push({ no: items.length + 1, stage: 'read', outcome: 'failed', fail_code: 'no_name_found', message: 'No name found, so identity could not be hidden. Type the name to go on.', file_kind: 'pdf', bytes_size: 88000, pages: 2, cv: { id: null, file_name: 'CV_scan_final_v2.pdf', person_id: crypto.randomUUID() } });
  r.total += 1;
  r.failed += 1;
}
for (const rows of Object.values(D.applications) as any[]) {
  const r = rows.find((x: any) => x.band === 'low' && x.card.tags.length === 0);
  if (r) {
    r.card.instruction_flag = true;
    r.card.short_line = null;
    break;
  }
}
// The clients, from data.json: brand, job_ref, unit_kinds and each unit's kind words and parent come from make-fake.mjs.
installModules(D); // ui-m: the light-screen setting, the third client
const CLIENTS = Object.keys(D.units);
// Round 002 wave 4 (ui3): what the screens now read that data.json does not hold.
// The job description: the text the job was made from; for sample jobs, written from the job's criteria.
const describe = (j: any) =>
  `${j.title}, ${j.unit?.name || ''}.\n\nWhat you need:\n${j.criteria.filter((c: any) => c.must).map((c: any) => `- ${c.text}`).join('\n')}\n\nGood to have:\n${j.criteria.filter((c: any) => !c.must).map((c: any) => `- ${c.text}`).join('\n')}`;
for (const j of D.jobs) j.description = describe(j);
// Tags at scale (DONE 72): about 500 per client, so the tag search is tried at the size the owner asked about.
const TAG_WORDS = ['Go', 'Java', 'Python', 'SQL', 'Kafka', 'React', 'Kubernetes', 'AWS', 'Excel', 'KYC', 'AML', 'Credit risk', 'Cash handling', 'Customer service', 'Sales', 'Treasury', 'Audit', 'IFRS', 'English', 'Japanese', 'Korean', 'Leadership', 'Mentoring', 'Agile', 'Testing', 'Security', 'Data', 'Payments', 'Mobile', 'Linux', 'Networking', 'Compliance', 'Operations', 'Product', 'Design', 'Support', 'Night shift', 'Relocation', 'Referral', 'Interviewed'];
const TAG_SIDE = ['', ' senior', ' junior', ' lead', ' certified', ' 2024', ' 2025', ' 2026', ' follow up', ' shortlist', ' hold', ' recheck'];
for (const ck of Object.keys(D.tags)) {
  const have = new Set(D.tags[ck].map((x: any) => x.name.toLowerCase()));
  for (const w of TAG_WORDS) for (const s of TAG_SIDE) if (!have.has((w + s).toLowerCase())) D.tags[ck].push({ id: crypto.randomUUID(), name: w + s });
}
// Two people with the same name on one job's list (DONE 74): the fourth row takes the second row's name.
for (const ck of CLIENTS) {
  const job = D.jobs.find((j: any) => j._client === ck && (D.applications[j.id] || []).length >= 6);
  if (!job) continue;
  const rows = D.applications[job.id];
  const name = rows[1].card.name;
  const cvId = rows[3].card.cv_id;
  for (const r of Object.values<any>(D.applications).flat()) if (r.card.cv_id === cvId) r.card.name = name;
  for (const c of D.library) if (c.cv_id === cvId) c.name = name;
  if (D.quick[cvId]) D.quick[cvId].card.name = D.quick[cvId].person.name = name;
}
// GET /api/cvs/{id}/text: the read text by page and line, from what the sample holds for the CV.
function cvText(c: any) {
  const lines: string[] = [c.card.name, [c.card.title, c.card.years != null ? `${c.card.years} years` : ''].filter(Boolean).join(', ')];
  if (c.card.short_line) lines.push(c.card.short_line);
  for (const r of c.roles || []) lines.push(`${r.title}, ${r.employer_kind}, ${r.start} to ${r.end}`, ...(r.tags || []).map((x: string) => `- ${x}`));
  const quotes = new Map<string, string>();
  for (const f of c.facts || []) for (const q of f.quotes || []) if (!quotes.has(q.line_id)) quotes.set(q.line_id, q.text);
  type Page = { page: number; status: string; lines: { id: string; text: string }[] };
  const pages: Page[] = (c.pages || [{ page: 1, status: 'text' }]).map((p: any) => ({ page: p.page, status: p.status, lines: [] }));
  const first = pages.find((p: any) => p.status === 'text') || pages[0];
  lines.forEach((text, i) => first.lines.push({ id: `p${first.page}.h${i}`, text }));
  for (const [id, text] of quotes) {
    const pg = pages.find((p: any) => `p${p.page}` === id.split('.')[0] && p.status === 'text') || first;
    if (!pg.lines.some((l: any) => l.text === text)) pg.lines.push({ id, text });
  }
  return { pages };
}
type Reply = { status: number; body: unknown; retryAfter?: number };

const ok = (body: unknown, status = 200): Reply => ({ status, body });
const err = (status: number, code: string, message: string, field?: string): Reply => ({ status, body: { error: { code, message, ...(field ? { field } : {}) } } });
const notFound = () => err(404, 'not_found', 'Nothing found.');
const strip = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_'))) as T;
const page = <T,>(all: T[], q: URLSearchParams) => {
  const limit = Math.min(200, Number(q.get('limit') || 50));
  const offset = Number(q.get('offset') || 0);
  return { items: all.slice(offset, offset + limit), total: all.length };
};
const uid = () => crypto.randomUUID();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function me(): any | null {
  const code = sessionStorage.getItem('fakeUser');
  return code ? D.users.find((u: any) => u.code === code) || null : null;
}
const jobVisible = (u: any, j: any) => j._client === u.client_key && u.unit_keys.includes(j._unit);
const cvVisible = (u: any, c: any) =>
  c._client === u.client_key && (!u.pay_bands || !c._payband || u.pay_bands.includes(c._payband)) && (!c._fence || u.unit_keys.includes(c._fence));
const runVisible = (u: any, r: any) => r._client === u.client_key && (!r._unit || u.unit_keys.includes(r._unit));

// Runs started in this tab move through the stages as time passes.
const live: Record<string, { started: number; files: number }> = {};
// The client's upload sizes in megabytes, the way the real session sends them. One place in the fake.
const LIMITS = { file_mb: 10, request_mb: 95, zip_mb: 95 };
// The fake AI is always the mock: ready-made replies, so the screens show "Mock".
export const FAKE_AI = { mode: 'mock', model: 'mock' };
const LINKS = { hours_min: 1, hours_max: 1440, days_min: 1, days_max: 60 };
const withLimits = (s: Session): Session => ({ ...s, client: { ...s.client, upload_limits: LIMITS, link_limits: LINKS } });
// Test hook: sessionStorage `fakeBusy` set makes uploads and closes answer 503 busy, like the real server after two lost deadlocks.
const busy = () => (sessionStorage.getItem('fakeBusy') ? err(503, 'busy', 'The server is busy with other files of this batch. Try again in a moment.') : null);
function tick(r: any) {
  const l = live[r.id];
  if (!l || r.status !== 'running') return;
  const secs = (Date.now() - l.started) / 1000;
  const n = r.total;
  const at = (lag: number) => Math.max(0, Math.min(n, Math.floor((secs - lag) * 2)));
  r.stages = { received: n, read: at(1), identity_hidden: at(2), screened: at(4), done: at(5) };
  const s = r.stages;
  r.stage = s.done >= n ? 'done' : s.screened < s.identity_hidden ? 'screened' : s.identity_hidden < s.read ? 'identity_hidden' : s.read < n ? 'read' : 'screened';
  if (r.closed && s.done >= n) {
    r.status = 'done';
    r.ended_at = new Date().toISOString();
  }
}

const BANDS: Band[] = ['strong', 'good', 'partial', 'low'];
const bandRank = (b: Band | null) => (b ? BANDS.indexOf(b) : 9);

/** Test hook (gate 3, B3.2): with sessionStorage `fakeBreak` set to a route prefix such as "/api/home", that route's reply has every top-level field renamed. */
export async function handle(method: string, url: string, body?: any, rawBody?: { data: Blob; headers: Record<string, string> }): Promise<Reply> {
  const r = await route(method, url, body, rawBody);
  const brk = sessionStorage.getItem('fakeBreak');
  if (brk && url.startsWith(brk) && r.status < 400 && r.body && typeof r.body === 'object' && !Array.isArray(r.body))
    r.body = Object.fromEntries(Object.entries(r.body).map(([k, v]) => [`${k}_renamed`, v]));
  return r;
}

async function route(method: string, url: string, body?: any, rawBody?: { data: Blob; headers: Record<string, string> }): Promise<Reply> {
  await wait(method === 'GET' ? 90 : 160);
  const u = new URL(url, 'http://x');
  const p = u.pathname.replace(/^\/api/, '');
  const q = u.searchParams;
  const m = (re: RegExp) => p.match(re);

  if (p === '/health') return ok({ ok: true, commit: 'fake' });
  if (p === '/session/users' && method === 'GET') {
    const items = D.users.filter((x: any) => x.primary).map((x: any) => ({
      code: x.code,
      name: x.name,
      role: x.role,
      title: x.title,
      client: { code: x.session.client.code, name: x.session.client.name, accent: x.session.client.accent, logo: x.session.client.logo },
      primary: true,
    }));
    return ok({ items, total: items.length });
  }
  if (p === '/session' && method === 'POST') {
    const x = D.users.find((y: any) => y.code === body?.user_code);
    if (!x) return err(422, 'bad_request', 'Pick a user from the list.');
    sessionStorage.setItem('fakeUser', x.code);
    return ok(withLimits(x.session));
  }
  const guestReply = guestRoute(D, method, p, body); // steps 14 and 15: no sign-in
  if (guestReply) return guestReply;
  const user = me();
  if (!user) return err(401, 'not_signed_in', 'Your session ended. Sign in again to continue.');
  if (p === '/session' && method === 'GET') return ok(withLimits(user.session));
  if (p === '/session' && method === 'DELETE') {
    sessionStorage.removeItem('fakeUser');
    return ok(undefined, 204);
  }
  const ck = user.client_key;
  const modReply = modulesRoute(D, user, method, p, body); // ui-m: modules, the HCM question
  if (modReply) return modReply;
  const adm = adminRoute({ D, user, ck, method, p, q, body, live, tick, cvVisible, jobVisible }); // ui-c: settings, people, erase, ops, library
  if (adm) return adm;
  const shareReply = shareRoute(D, user, method, p, q, body); // steps 12, 13 and 16
  if (shareReply) return shareReply;

  if (p === '/units') return ok({ items: user.session.units, total: user.session.units.length });
  if (p === '/sources') return ok({ items: D.sources[ck].map(strip), total: D.sources[ck].length });
  if (p === '/tags' && method === 'POST') {
    const name = String(body?.name || '').trim();
    if (!name || name.length > 60) return err(422, 'bad_request', 'A tag name is 1 to 60 characters.', 'name');
    const have = D.tags[ck].find((x: any) => x.name.toLowerCase() === name.toLowerCase());
    if (have) return ok(have);
    const tag = { id: uid(), name };
    D.tags[ck].push(tag);
    return ok(tag, 201);
  }
  if (p === '/tags') return ok({ items: D.tags[ck], total: D.tags[ck].length });
  if (p === '/hr-positions' || p === '/job-refs') {
    const items = ck === 'ten_carbon_bank' ? D.hr_positions.filter((h: any) => user.session.units.some((x: any) => x.id === h.unit_id)) : [];
    return ok({ items, total: items.length });
  }
  if (p === '/job-templates') {
    const items = D.templates.filter((t: any) => t._client === ck).map((t: any) => ({ ...strip(t), criteria: D.template_criteria[t.id] || [] }));
    return ok({ items, total: items.length });
  }

  // ---------- jobs ----------
  if (p === '/jobs' && method === 'GET') {
    let js = D.jobs.filter((j: any) => jobVisible(user, j));
    const st = q.get('status');
    if (st) js = js.filter((j: any) => j.status === st);
    const s = (q.get('q') || '').toLowerCase();
    if (s) js = js.filter((j: any) => j.title.toLowerCase().includes(s));
    if (s && !js.length) logBlocked(user, 'job');
    js.sort((a: any, b: any) => Date.parse(b._created) - Date.parse(a._created));
    return ok(page(js.map((j: any) => ({ ...strip(j), criteria: [] })), q));
  }
  if (p === '/jobs' && method === 'POST') {
    // The client's module (app/modules): a client whose job_ref is required fills one with every job.
    const ref = body.external_ref;
    if (user.session.client.job_ref?.required && !ref) return err(422, 'bad_request', 'Pick the budgeted position this job fills.', 'external_ref');
    if (body.title && String(body.title).length > 80) return err(422, 'bad_request', 'Title is over 80 characters. Shorten it.', 'title');
    const unit = user.session.units.find((x: any) => x.id === body.unit_id);
    if (!unit) {
      const w = (user.session.client.unit_kinds || []).map((k: any) => k.word);
      return err(422, 'bad_request', `Pick the ${w.length > 1 ? `${w.slice(0, -1).join(', ')} or ${w[w.length - 1]}` : w[0] || 'unit'} this job belongs to.`, 'unit_id');
    }
    const unitKey = user.unit_keys[user.session.units.indexOf(unit)];
    const tplCrit = body.template_id ? D.template_criteria[body.template_id] : null;
    const tpl = body.template_id ? D.templates.find((t: any) => t.id === body.template_id) : null;
    const job: any = {
      id: uid(),
      title: body.title || tpl?.title || guessTitle(body.text) || 'New job',
      unit: { id: unit.id, name: unit.name },
      external_ref: ref || null,
      level: body.level || tpl?.level || '',
      place: body.place || '',
      pay_band: body.pay_band || null,
      made_from: body.made_from,
      status: 'draft',
      criteria_state: tplCrit ? 'drafted' : body.made_from === 'file' ? 'none' : 'drafting',
      nice_half: 0.5,
      confirmed: null,
      criteria: tplCrit ? tplCrit.map((c: any, i: number) => critFrom(c, i, 'person')) : [],
      counts: { cvs: 0, shortlisted: 0, by_band: { strong: 0, good: 0, partial: 0, low: 0, none: 0 }, by_source: [] },
      tags: [],
      note_count: 0,
      description: body.text || (tpl ? `${tpl.title}` : ''),
      _client: ck,
      _unit: unitKey,
      _created: new Date().toISOString(),
    };
    if (body.made_from === 'text') draftLater(job, body.text);
    D.jobs.push(job);
    return ok(strip(job), 201);
  }
  let mm = m(/^\/jobs\/([^/]+)\/file$/);
  if (mm && method === 'PUT') {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) return notFound();
    j.criteria_state = 'drafting';
    const name = decodeURIComponent(rawBody?.headers['X-File-Name'] || '');
    if (j.title === 'New job' && name) j.title = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');
    draftLater(j, name);
    return ok(undefined, 202);
  }
  mm = m(/^\/jobs\/([^/]+)\/tags$/);
  if (mm && method === 'PUT') {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) return notFound();
    const tags = (body.tag_ids || []).map((id: string) => D.tags[ck].find((x: any) => x.id === id)).filter(Boolean);
    j.tags = tags;
    return ok({ items: tags, total: tags.length });
  }
  if (p === '/notes' && method === 'GET') {
    const key = `${q.get('target_kind')}:${q.get('target_id')}`;
    const items = (D.notes[key] || []).slice().reverse();
    return ok({ items, total: items.length });
  }
  if (p === '/notes' && method === 'POST') {
    const text = String(body?.body || '').trim();
    if (!text || text.length > 4000) return err(422, 'bad_request', 'The note is empty or over 4,000 characters.', 'body');
    const kind = String(body?.target_kind);
    if (!['cv', 'job', 'person', 'application'].includes(kind)) return err(422, 'bad_request', 'Target kind is not one of person, cv, job or application.');
    if (kind === 'cv' && user.unit_keys.length > 1 && !user.session.units.some((x: any) => x.id === body.unit_id)) return err(422, 'bad_request', 'Pick the unit this note is for.', 'unit_id');
    const key = `${kind}:${body.target_id}`;
    const id = uid();
    (D.notes[key] ||= []).push({ id, body: text, by_role: user.role, by_name: user.name, at: new Date().toISOString() });
    if (kind === 'job') {
      const j = D.jobs.find((x: any) => x.id === body.target_id);
      if (j) j.note_count = (j.note_count || 0) + 1;
    }
    return ok({ id }, 201);
  }
  mm = m(/^\/persons\/([^/]+)\/split$/);
  if (mm && method === 'POST') {
    const cvs = Object.values<any>(D.quick).filter((c: any) => c.person?.id === mm![1]);
    if (!cvs.length) return notFound();
    if (cvs.length < 2) return err(422, 'bad_request', 'This person has one CV, so there is nothing to split.');
    const target = cvs.find((c: any) => c.card.cv_id === body?.cv_id) || cvs[0];
    const fresh = uid();
    target.person = { ...target.person, id: fresh, cv_count: 1, sources: target.person.sources.slice(0, 1) };
    target.card.person_id = fresh;
    for (const c of cvs) if (c !== target) c.person = { ...c.person, cv_count: cvs.length - 1 };
    return ok({ person_ids: [mm[1], fresh] });
  }
  mm = m(/^\/jobs\/([^/]+)$/);
  if (mm) {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) {
      logBlocked(user, 'job');
      return notFound();
    }
    if (method === 'PATCH') {
      if (j.status !== 'draft') return err(409, 'job_locked', 'This job is confirmed, so its criteria are fixed. Make a new job to change them.', Object.keys(body || {})[0]);
      if ('title' in body && (!String(body.title || '').trim() || String(body.title).length > 80)) return err(422, 'bad_request', 'Title is missing or over 80 characters. Fix it and try again.', 'title');
      if ('description' in body && String(body.description || '').length > 20000) return err(422, 'text_too_long', 'The job text is over 20,000 characters. Shorten it and try again.', 'description');
      Object.assign(j, body);
    }
    return ok(strip(j));
  }
  mm = m(/^\/jobs\/([^/]+)\/criteria$/);
  if (mm && method === 'PUT') {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) return notFound();
    if (j.status !== 'draft') return err(409, 'job_locked', 'This job is confirmed, so its criteria are fixed. Make a new job to change them.');
    j.criteria = (body.criteria as Criterion[]).map((c, i) => ({ ...c, id: c.id || uid(), position: i + 1 }));
    if (j.criteria_state !== 'drafted') j.criteria_state = 'drafted';
    return ok(strip(j));
  }
  mm = m(/^\/jobs\/([^/]+)\/confirm$/);
  if (mm && method === 'POST') {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) return notFound();
    if (j.criteria.filter((c: Criterion) => c.must).length > 8) return err(422, 'too_many_musts', 'A job can have 8 must-haves at most. Move one to nice-to-have.');
    if (!j.criteria.length) return err(422, 'bad_request', 'Criteria are missing. Add at least one and try again.');
    j.status = 'confirmed';
    j.confirmed = { role: user.role, name: user.name, at: new Date().toISOString() };
    D.applications[j.id] = D.applications[j.id] || [];
    return ok(strip(j));
  }
  mm = m(/^\/jobs\/([^/]+)\/rescreen$/);
  if (mm && method === 'POST') {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) return notFound();
    const n = j.counts.cvs;
    const r = { id: uid(), kind: 'rescreen', job: { id: j.id, title: j.title }, source: null, by: { role: user.role, name: user.name }, started_at: new Date().toISOString(), ended_at: new Date().toISOString(), stage: 'done', status: 'done', total: n, stages: { received: n, read: n, identity_hidden: n, screened: n, done: n }, skipped: 0, failed: 0, ai_calls: 0, cost_usd: 0, _client: ck, _unit: j._unit };
    D.runs.unshift(r);
    return ok(strip(r), 202);
  }

  // ---------- runs ----------
  if (p === '/runs' && method === 'POST') {
    const j = D.jobs.find((x: any) => x.id === body.job_id && jobVisible(user, x));
    if (!j) return notFound();
    if (j.status !== 'confirmed') return err(409, 'criteria_not_confirmed', 'Screening starts after the criteria are confirmed. Confirm them first.');
    const open = D.runs.filter((r: any) => r._client === ck && r.status === 'running' && r.kind === 'upload' && !r.closed).length;
    if (open >= 2) return err(429, 'too_many_runs', 'Two batches are already running. Wait for one to finish, then upload.');
    const src = body.source_id ? D.sources[ck].find((s: any) => s.id === body.source_id) : (D.sources[ck].find((s: any) => s.name === 'Uploaded by hand') || (D.sources[ck].push({ id: uid(), name: 'Uploaded by hand', kind: 'other' }), D.sources[ck][D.sources[ck].length - 1])); // ui-c: no source picked is "Uploaded by hand"
    const r: any = { id: uid(), kind: 'upload', job: { id: j.id, title: j.title }, source: src ? { id: src.id, name: src.name } : null, by: { role: user.role, name: user.name }, started_at: new Date().toISOString(), ended_at: null, stage: 'receiving', status: 'running', total: 0, consent_at: body.consent_at || null, consent_basis: body.consent_at ? 'stated' : 'not_stated', stages: { received: 0, read: 0, identity_hidden: 0, screened: 0, done: 0 }, skipped: 0, failed: 0, ai_calls: 0, cost_usd: 0, _client: ck, _unit: j._unit };
    D.runs.unshift(r);
    D.run_items[r.id] = [];
    return ok(strip(r), 201);
  }
  mm = m(/^\/runs\/([^/]+)\/files$/);
  if (mm && method === 'PUT') {
    const r = D.runs.find((x: any) => x.id === mm![1] && runVisible(user, x));
    if (!r) return notFound();
    if (r.closed) return err(409, 'run_closed', 'This batch is closed. Start a new batch to add more files.');
    const name = decodeURIComponent(rawBody?.headers['X-File-Name'] || 'file');
    const size = rawBody?.data.size || 0;
    const bz = busy();
    if (bz) return bz;
    if (size > LIMITS.request_mb * 1024 * 1024) return err(413, 'file_too_large', `A file is over ${LIMITS.file_mb} MB. Save a smaller copy and upload it again.`, 'file');
    const isZip = /\.zip$/i.test(name);
    const count = isZip ? 24 : 1;
    for (let i = 0; i < count; i++) {
      const no = D.run_items[r.id].length + 1;
      const bad = size === 0 && !isZip;
      D.run_items[r.id].push({ no, stage: bad ? 'received' : 'received', outcome: bad ? 'refused' : null, fail_code: bad ? 'empty_file' : undefined, message: bad ? 'The file is empty. Ask for the CV again.' : undefined, file_kind: isZip ? 'pdf' : /\.docx?$/i.test(name) ? 'word' : 'pdf', bytes_size: isZip ? Math.round(size / count) : size, pages: null, cv: { id: null, file_name: isZip ? `${name.replace(/\.zip$/i, '')} ${i + 1}.pdf` : name } });
      if (bad) r.failed++;
    }
    r.total = D.run_items[r.id].length;
    r.stage = 'received';
    live[r.id] = live[r.id] || { started: Date.now(), files: 0 };
    live[r.id].files += count;
    return ok({ upload_id: uid(), accept_ms: 40 + Math.round(Math.random() * 60) }, 202);
  }
  mm = m(/^\/runs\/([^/]+)\/stop$/);
  if (mm && method === 'POST') {
    const r = D.runs.find((x: any) => x.id === mm![1] && runVisible(user, x));
    if (!r) return notFound();
    tick(r);
    r.status = 'stopped';
    r.closed = true;
    r.ended_at = new Date().toISOString();
    delete live[r.id];
    for (const it of D.run_items[r.id] || []) if (!it.outcome) Object.assign(it, { outcome: 'failed', fail_code: 'run_stopped', message: 'The run was stopped before this file was read.' });
    r.failed = (D.run_items[r.id] || []).filter((it: any) => it.outcome === 'failed' || it.outcome === 'refused').length;
    return ok(strip(r));
  }
  mm = m(/^\/persons\/([^/]+)\/name$/);
  if (mm && method === 'PUT') {
    for (const items of Object.values(D.run_items) as any[]) {
      const it = items.find((x: any) => x.cv?.person_id === mm![1]);
      if (it) Object.assign(it, { outcome: null, fail_code: undefined, message: undefined, stage: 'read' });
    }
    return ok(undefined, 202);
  }
  mm = m(/^\/runs\/([^/]+)\/close$/);
  if (mm && method === 'POST') {
    const r = D.runs.find((x: any) => x.id === mm![1] && runVisible(user, x));
    if (!r) return notFound();
    const bz = busy();
    if (bz) return bz;
    r.closed = true;
    tick(r);
    return ok(strip(r));
  }
  if (p === '/runs' && method === 'GET') {
    let rs = D.runs.filter((r: any) => runVisible(user, r));
    for (const k of ['job_id', 'kind', 'status']) {
      const v = q.get(k);
      if (v) rs = rs.filter((r: any) => (k === 'job_id' ? r.job?.id === v : r[k] === v));
    }
    rs.forEach(tick);
    return ok(page(rs.map((x: any) => ({ ...strip(x), ai: FAKE_AI })), q));
  }
  mm = m(/^\/runs\/([^/]+)$/);
  if (mm) {
    const r = D.runs.find((x: any) => x.id === mm![1] && runVisible(user, x));
    if (!r) return notFound();
    tick(r);
    return ok({ ...strip(r), ai: FAKE_AI });
  }
  mm = m(/^\/runs\/([^/]+)\/items\/(\d+)\/triage$/);
  if (mm && method === 'POST') {
    const r = D.runs.find((x: Run) => x.id === mm![1] && runVisible(user, x));
    const item: RunItem | undefined = r && D.run_items[r.id]?.find((x: RunItem) => x.no === Number(mm![2]));
    if (!item) return notFound();
    if (item.outcome !== 'failed' && item.outcome !== 'refused') return err(409, 'item_not_failed', 'Only a file that could not be read can be marked here.');
    if (body?.action !== 'report' && body?.action !== 'ignore') return err(422, 'bad_request', 'Choose a file action.');
    const flag = body.action === 'report' ? 'reported' : 'ignored';
    if (!item[flag]) {
      item[flag] = true;
      if (flag === 'ignored') r.needs_file_review = Math.max(0, (r.needs_file_review ?? r.failed) - 1);
      D.events.unshift({ id: uid(), at: new Date().toISOString(), name: `run.file_${flag}`, item_no: item.no,
        actor_kind: 'user', actor_role: user.role, actor_name: user.name, job_id: r.job?.id, run_id: r.id,
        details: { reason: item.fail_code }, _client: ck, _unit: r._unit });
    }
    return ok(null, 204);
  }
  mm = m(/^\/runs\/([^/]+)\/items$/);
  if (mm) {
    const r = D.runs.find((x: any) => x.id === mm![1] && runVisible(user, x));
    if (!r) return notFound();
    tick(r);
    let items: RunItem[] = D.run_items[r.id] || [];
    if (live[r.id]) {
      const order = ['received', 'read', 'identity_hidden', 'screened', 'done'] as const;
      items = items.map((it, i) => {
        if (it.outcome === 'refused' || it.outcome === 'failed') return it;
        const s = r.stages;
        const stage = i < s.done ? 'done' : i < s.screened ? 'screened' : i < s.identity_hidden ? 'identity_hidden' : i < s.read ? 'read' : 'received';
        return { ...it, stage, outcome: stage === 'done' ? 'ok' : null, pages: stage === 'received' ? null : 2 };
      });
      void order;
    }
    const o = q.get('outcome');
    if (o === 'problem') items = items.filter((it) => it.outcome && it.outcome !== 'ok');
    else if (o === 'unread') items = items.filter((it) => it.outcome === 'failed' || it.outcome === 'refused');
    else if (o) items = items.filter((it) => it.outcome === o);
    return ok(page(items, q));
  }

  // ---------- screened list ----------
  mm = m(/^\/jobs\/([^/]+)\/applications$/);
  if (mm) {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) return notFound();
    let rows: ApplicationRow[] = (D.applications[j.id] || []).filter((r: ApplicationRow) => {
      const c = D.quick[r.card.cv_id];
      return !c || cvVisible(user, c);
    });
    rows = rows.map((r) => ({ ...r, screened_by: r.screened_by ?? 'ai' }));
    const bands = { strong: 0, good: 0, partial: 0, low: 0 };
    const by_screened = { ai: 0, rules_only: 0, needs_person: 0 };
    for (const r of rows) {
      const band = r.person_band || r.band;
      if (band) bands[band]++;
      if (r.screened_by) by_screened[r.screened_by]++;
    }
    if (q.has('screened_by')) rows = rows.filter((r) => r.screened_by === q.get('screened_by'));
    const band = q.get('band');
    if (band) rows = rows.filter((r) => (r.person_band || r.band) === band);
    const dec = q.get('decision');
    if (dec === 'none') rows = rows.filter((r) => !r.decision);
    else if (dec) rows = rows.filter((r) => r.decision === dec);
    const src = q.get('source_id');
    if (src) {
      const name = D.sources[ck].find((s: any) => s.id === src)?.name;
      rows = rows.filter((r) => r.sources.includes(name));
    }
    const tag = q.get('tag');
    if (tag) rows = rows.filter((r) => r.card.tags.some((t) => t.id === tag));
    const s = (q.get('q') || '').toLowerCase();
    if (s) rows = rows.filter((r) => [r.card.name, r.card.title, r.card.short_line].join(' ').toLowerCase().includes(s));
    const sort = q.get('sort') || 'missing_first';
    rows = [...rows].sort((a: any, b: any) =>
      sort === 'best_first'
        ? bandRank(a.person_band || a.band) - bandRank(b.person_band || b.band) || a.missing_musts - b.missing_musts || a._order - b._order
        : b.missing_musts - a.missing_musts || bandRank(a.band) - bandRank(b.band) || a._order - b._order,
    );
    if (q.get('track') === 'filter') D.events.unshift({ id: uid(), at: new Date().toISOString(), name: 'list.filtered', actor_kind: 'user', actor_role: user.role, job_id: j.id, details: { keys: [...q.keys()].filter((k) => !['track', 'limit', 'offset'].includes(k)), shown: rows.length, ai_calls_added: 0 }, _client: ck, _unit: j._unit });
    const pg = page(rows.map((r: any) => strip(r)), q);
    return ok({ ...pg, bands, by_screened, ai: { calls_added: 0, cost_added_usd: 0 }, order: sort });
  }
  mm = m(/^\/applications\/([^/]+)\/decisions$/);
  if (mm && method === 'POST') {
    let row: any = null;
    let job: any = null;
    for (const j of D.jobs) {
      const r = (D.applications[j.id] || []).find((x: any) => x.id === mm![1]);
      if (r && jobVisible(user, j)) {
        row = r;
        job = j;
      }
    }
    if (!row) return notFound();
    if (!body.reason || body.reason.trim().length < 20) return err(422, 'reason_too_short', 'The reason needs 20 characters or more. Add a few words.');
    const old = body.field === 'band' ? row.person_band || row.band : row.decision;
    if (body.field === 'band') row.person_band = body.value;
    else row.decision = body.value;
    row._reasons = [...(row._reasons || []), { field: body.field, value: body.value, reason: body.reason, by: user.name, at: new Date().toISOString() }];
    D.events.unshift({ id: uid(), at: new Date().toISOString(), name: 'application.decided', actor_kind: 'user', actor_role: user.role, job_id: job.id, subject: { cv_id: row.card.cv_id, name: row.card.name }, details: { field: body.field, old, new: body.value, reason_chars: body.reason.trim().length }, _client: ck, _unit: job._unit });
    const q2 = D.quick[row.card.cv_id];
    if (q2) for (const o of q2.on_jobs) if (o.application_id === row.id && body.field === 'decision') o.status = body.value === 'reject' ? 'rejected' : body.value;
    return ok(strip(row), 201);
  }
  mm = m(/^\/applications\/([^/]+)$/);
  if (mm) {
    for (const j of D.jobs) {
      const r = (D.applications[j.id] || []).find((x: any) => x.id === mm![1]);
      if (r && jobVisible(user, j)) return ok(strip(r));
    }
    return notFound();
  }

  // ---------- CVs ----------
  if (p === '/cvs') {
    let cs = D.library.filter((c: any) => c._client === ck);
    const s = (q.get('q') || '').trim().toLowerCase();
    const tag = q.get('tag');
    const jobId = q.get('job_id');
    const match = (c: any) =>
      (!s || [c.name, c.title, c.short_line].join(' ').toLowerCase().includes(s) || (s.includes('exec') && c._payband === 'cb_band_executive') || (s.includes('treasury') && c._payband === 'cb_band_executive')) &&
      (!tag || c.tags.some((t: any) => t.id === tag)) &&
      (!jobId || c._jobs.includes(jobId));
    const all = cs.filter(match);
    cs = all.filter((c: any) => cvVisible(user, c));
    if (all.length > cs.length && s) logBlocked(user, 'cv');
    const aged = ageFilter(cs, q, ck); // ui-c: age, and the old CVs hidden by the client's setting
    return ok({ ...page(aged.cards.map(strip), q), hidden_old: aged.hidden, max_age_months: aged.max });
  }
  mm = m(/^\/cvs\/([^/]+)\/tags$/);
  if (mm && method === 'PUT') {
    const c = D.quick[mm[1]];
    if (!c || !cvVisible(user, c)) return notFound();
    // As live (api.md): tags on a CV are kept for one unit, named by unit_id.
    if (!user.session.units.some((x: any) => x.id === body.unit_id)) return err(422, 'bad_request', 'Pick the unit these tags are for.', 'unit_id');
    const tags = (body.tag_ids || []).map((id: string) => D.tags[ck].find((x: any) => x.id === id)).filter(Boolean);
    for (const card of [c.card, ...D.library.filter((x: any) => x.cv_id === mm![1]), ...Object.values<any>(D.applications).flat().filter((r: any) => r.card.cv_id === mm![1]).map((r: any) => r.card)]) card.tags = tags;
    return ok({ items: tags, total: tags.length });
  }
  mm = m(/^\/cvs\/([^/]+)\/pages\/(\d+)$/);
  if (mm && method === 'GET') {
    const c = D.quick[mm[1]];
    if (!c || !cvVisible(user, c)) return notFound();
    return cvPage(c, Number(mm[2]), q.get('view') || 'original');
  }
  mm = m(/^\/cvs\/([^/]+)\/text$/);
  if (mm) {
    const c = D.quick[mm[1]];
    if (!c || !cvVisible(user, c)) return notFound();
    return ok(cvText(c));
  }
  mm = m(/^\/cvs\/([^/]+)$/);
  if (mm) {
    const c = D.quick[mm[1]];
    if (!c || !cvVisible(user, c)) return notFound();
    // As live: each source says where its consent time came from.
    return ok(strip({ ...c, page_view: c.file?.kind === 'pdf', person: { ...c.person, sources: c.person.sources.map((s: any, i: number) => ({ ...s, consent_basis: s.consent_at ? (i ? 'source_default' : 'stated') : 'not_stated' })) } }));
  }

  // ---------- numbers ----------
  if (p === '/cost' && method === 'GET') return ok({ ...D.cost[ck], own_usd: D.cost[ck].own_usd ?? D.cost[ck].spent_usd });
  if (p === '/budget' && method === 'PUT') {
    if (body.limit_usd > D.cost[ck].hard_cap_usd) return err(422, 'budget_capped', 'That limit is above the AI budget. Enter a lower amount.');
    D.cost[ck].limit_usd = body.limit_usd;
    return ok(D.cost[ck]);
  }
  if (p === '/ai-check/rounds' && method === 'POST') return ok({ queued: true, round: D.ai_check.rounds.length + 1, pairs: D.ai_check.golden?.pairs ?? 0 }, 202);
  if (p === '/ai-check') return ok({ ...D.ai_check, rounds: D.ai_check.rounds.map((r: any) => ({ ...r, mode: 'mock', model: 'mock', prompt_version: 'judge-v1' })) });
  if (p === '/events') {
    let es = D.events.filter((e: any) => e._client === ck && (!e._unit || user.unit_keys.includes(e._unit)));
    for (const k of ['run_id', 'job_id', 'name', 'stage']) {
      const v = q.get(k);
      if (v) es = es.filter((e: any) => e[k] === v);
    }
    const title = (id: string) => D.jobs.find((j: any) => j.id === id)?.title || null;
    return ok(page(es.map((e: any) => ({ ...strip(e), job_title: e.job_id ? title(e.job_id) : null })), q));
  }
  if (p === '/home') {
    const js = D.jobs.filter((j: any) => jobVisible(user, j));
    const rs = D.runs.filter((r: any) => runVisible(user, r));
    rs.forEach(tick);
    const cvs = D.library.filter((c: any) => cvVisible(user, c));
    const bands = { strong: 0, good: 0, partial: 0, low: 0 };
    for (const j of js) for (const r of D.applications[j.id] || []) if (r.band) bands[r.band as Band]++;
    const days: { day: string; count: number }[] = [];
    const now = Date.parse(D.now);
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
      const count = rs.filter((r: any) => r.kind === 'upload' && r.started_at.slice(0, 10) === d).reduce((s: number, r: any) => s + r.total, 0);
      days.push({ day: d, count });
    }
    return ok({ cvs_held: cvs.length, jobs_open: js.filter((j: any) => j.status !== 'closed').length, runs_running: rs.filter((r: any) => r.status === 'running').length, ...shareHome(D, user), cvs_by_day: days, bands });
  }
  return notFound();
}

function logBlocked(user: any, target_kind: string) {
  D.events.unshift({ id: uid(), at: new Date().toISOString(), name: 'access.blocked', actor_kind: 'user', actor_role: user.role, details: { reason: user.pay_bands ? 'pay_band' : 'person_scope', target_kind }, _client: user.client_key, _unit: user.unit_keys[0] });
}

function critFrom(c: any, i: number, by: 'ai' | 'person'): Criterion {
  return {
    id: uid(),
    position: i + 1,
    must: c.must,
    kind: c.kind,
    tag: c.tag,
    any_of: [],
    level: c.level == null ? '' : c.kind === 'language' ? ['', 'basic', 'working', 'fluent', 'native'][c.level] : String(c.level),
    text: c.text || c.text_en,
    drafted_by: by,
    edited: false,
  };
}

function guessTitle(text?: string) {
  if (!text) return '';
  const first = text.split(/\n/).map((s) => s.trim()).find(Boolean) || '';
  return first.slice(0, 80);
}

// Text and file drafts: the "AI" copies the nearest template after a few seconds.
function draftLater(job: Job & any, text?: string) {
  setTimeout(() => {
    const t = (text || job.title || '').toLowerCase();
    const tpls = D.templates.filter((x: any) => x._client === job._client);
    const pick =
      tpls.find((x: any) => x.title.toLowerCase().split(/[\s,()-]+/).filter((w: string) => w.length > 3).some((w: string) => t.includes(w))) || tpls[0];
    const crit = D.template_criteria[pick.id];
    if (/fail/.test(t)) {
      job.criteria_state = 'failed';
      return;
    }
    job.criteria = crit.map((c: any, i: number) => critFrom(c, i, 'ai'));
    job.criteria_state = 'drafted';
  }, 2500);
}

export type { Run };
