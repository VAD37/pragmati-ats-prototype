// Fake back end for VITE_FAKE_API=1. Same routes and shapes as .agents/docs/architecture/api.md.
// State lives in memory for the tab; the signed-in user is kept in sessionStorage.
import raw from './data.json';
import type { ApplicationRow, Band, Criterion, Job, Run, RunItem, Session } from '../api/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
const D: any = structuredClone(raw);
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
// Round 002, owner feedback: what the back end now sends and data.json does not hold yet.
// The brand is the client's `brand` settings row (db/seed/030_settings.sql); the unit kinds are tables.md's.
const BRAND: Record<string, { accent: string; logo: string; hr_system: boolean }> = {
  ten_carbon_bank: { accent: '#1F6F5C', logo: 'carbon_bank', hr_system: true },
  ten_silico_vn: { accent: '#3B5BDB', logo: 'silico', hr_system: false },
};
// The client's own word for each unit kind, as the back end is asked to send it (unit.kind_label, kind_label_plural).
const KIND_LABEL: Record<string, [string, string]> = { branch: ['branch', 'branches'], head_office: ['department', 'departments'], pod: ['client pod', 'client pods'] };
const unitKind = (ck: string, name: string) => (ck === 'ten_silico_vn' ? 'pod' : /Branch|Transaction Office/.test(name) ? 'branch' : 'head_office');
for (const x of D.users) {
  Object.assign(x.session.client, BRAND[x.client_key]);
  for (const un of x.session.units) {
    un.kind = unitKind(x.client_key, un.name);
    [un.kind_label, un.kind_label_plural] = KIND_LABEL[un.kind];
  }
}
// One demo lead per client (users.json, type demo_lead): every unit, every pay band, every action.
for (const ck of Object.keys(BRAND)) {
  const base = D.users.filter((x: any) => x.client_key === ck && x.role === 'admin').sort((a: any, b: any) => b.unit_keys.length - a.unit_keys.length)[0];
  if (!base) continue;
  const name = `${base.session.client.name} demo lead`;
  const lead = structuredClone(base);
  Object.assign(lead, { code: `${ck}-demo-lead`, name, title: 'Demo lead: sees everything, may do everything', primary: true });
  lead.session.user = { ...lead.session.user, code: lead.code, name, title: lead.title };
  D.users.unshift(lead);
}
function canLine(x: any): string {
  const all = D.users.filter((y: any) => y.client_key === x.client_key).reduce((m: number, y: any) => Math.max(m, y.unit_keys.length), 0);
  const us = x.session.units;
  const kinds = [...new Set(us.map((un: any) => un.kind_label))] as string[];
  // DONE 68: the line says what data the person sees, not which buttons they get.
  const sees = us.length >= all ? `Sees every ${kinds.join(' and ')}` : `Sees only ${us.map((un: any) => un.name).join(', ')}`;
  const maxBand = D.users.filter((y: any) => y.client_key === x.client_key && y.pay_bands).reduce((m: number, y: any) => Math.max(m, y.pay_bands.length), 0);
  if (!x.pay_bands) return `${sees}.`;
  return x.pay_bands.length >= maxBand ? `${sees}, and people in every pay band.` : `${sees}; cannot see people above the ${x.session.pay_top} pay band.`;
}
type Reply = { status: number; body: unknown };

const ok = (body: unknown, status = 200): Reply => ({ status, body });
const err = (status: number, code: string, message: string): Reply => ({ status, body: { error: { code, message } } });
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

export async function handle(method: string, url: string, body?: any, rawBody?: { data: Blob; headers: Record<string, string> }): Promise<Reply> {
  await wait(method === 'GET' ? 90 : 160);
  const u = new URL(url, 'http://x');
  const p = u.pathname.replace(/^\/api/, '');
  const q = u.searchParams;
  const m = (re: RegExp) => p.match(re);

  if (p === '/health') return ok({ ok: true, commit: 'fake' });
  if (p === '/session/users' && method === 'GET') {
    const items = D.users.map((x: any) => ({
      code: x.code,
      name: x.name,
      role: x.role,
      title: x.title,
      client: { code: x.session.client.code, name: x.session.client.name, accent: x.session.client.accent, logo: x.session.client.logo },
      primary: !!x.primary,
      can: canLine(x),
    }));
    return ok({ items, total: items.length });
  }
  if (p === '/session' && method === 'POST') {
    const x = D.users.find((y: any) => y.code === body?.user_code);
    if (!x) return err(422, 'bad_request', 'Pick a user from the list.');
    sessionStorage.setItem('fakeUser', x.code);
    return ok(x.session as Session);
  }
  const user = me();
  if (!user) return err(401, 'not_signed_in', 'Your session ended. Sign in again to continue.');
  if (p === '/session' && method === 'GET') return ok(user.session);
  if (p === '/session' && method === 'DELETE') {
    sessionStorage.removeItem('fakeUser');
    return ok(undefined, 204);
  }
  const ck = user.client_key;

  if (p === '/units') return ok({ items: user.session.units, total: user.session.units.length });
  if (p === '/sources') return ok({ items: D.sources[ck].map(strip), total: D.sources[ck].length });
  if (p === '/tags') return ok({ items: D.tags[ck], total: D.tags[ck].length });
  if (p === '/hr-positions') {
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
    // The client's module (app/modules): a client with an HR system fills a budgeted position with every job.
    if (user.session.client.hr_system && !body.hr_position_id) return err(422, 'bad_request', 'Pick the budgeted position this job fills.');
    const unit = user.session.units.find((x: any) => x.id === body.unit_id);
    if (!unit) return err(422, 'bad_request', 'The unit is missing or in the wrong form. Fix it and try again.');
    const unitKey = user.unit_keys[user.session.units.indexOf(unit)];
    const tplCrit = body.template_id ? D.template_criteria[body.template_id] : null;
    const tpl = body.template_id ? D.templates.find((t: any) => t.id === body.template_id) : null;
    const job: any = {
      id: uid(),
      title: body.title || tpl?.title || guessTitle(body.text) || 'New job',
      unit: { id: unit.id, name: unit.name },
      hr_position_id: body.hr_position_id || null,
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
  mm = m(/^\/jobs\/([^/]+)$/);
  if (mm) {
    const j = D.jobs.find((x: any) => x.id === mm![1] && jobVisible(user, x));
    if (!j) {
      logBlocked(user, 'job');
      return notFound();
    }
    if (method === 'PATCH') {
      if (j.status !== 'draft') return err(409, 'job_locked', 'This job is confirmed, so its criteria are fixed. Make a new job to change them.');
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
    const src = D.sources[ck].find((s: any) => s.id === body.source_id);
    const r: any = { id: uid(), kind: 'upload', job: { id: j.id, title: j.title }, source: src ? { id: src.id, name: src.name } : null, by: { role: user.role, name: user.name }, started_at: new Date().toISOString(), ended_at: null, stage: 'receiving', status: 'running', total: 0, stages: { received: 0, read: 0, identity_hidden: 0, screened: 0, done: 0 }, skipped: 0, failed: 0, ai_calls: 0, cost_usd: 0, _client: ck, _unit: j._unit };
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
    if (size > 95 * 1024 * 1024) return err(413, 'file_too_large', 'This ZIP is over 95 MB. Split it and upload the parts into the same run.');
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
    return ok(page(rs.map(strip), q));
  }
  mm = m(/^\/runs\/([^/]+)$/);
  if (mm) {
    const r = D.runs.find((x: any) => x.id === mm![1] && runVisible(user, x));
    if (!r) return notFound();
    tick(r);
    return ok(strip(r));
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
    const bands = { strong: 0, good: 0, partial: 0, low: 0 };
    for (const r of rows) if (r.band) bands[r.band]++;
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
    return ok({ ...pg, bands, ai: { calls_added: 0, cost_added_usd: 0 }, order: sort });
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
    return ok(page(cs.map(strip), q));
  }
  mm = m(/^\/cvs\/([^/]+)$/);
  if (mm) {
    const c = D.quick[mm[1]];
    if (!c || !cvVisible(user, c)) return notFound();
    return ok(strip(c));
  }

  // ---------- numbers ----------
  if (p === '/cost' && method === 'GET') return ok(D.cost[ck]);
  if (p === '/budget' && method === 'PUT') {
    if (body.limit_usd > D.cost[ck].hard_cap_usd) return err(422, 'budget_capped', 'That limit is above the AI budget. Enter a lower amount.');
    D.cost[ck].limit_usd = body.limit_usd;
    return ok(D.cost[ck]);
  }
  if (p === '/ai-check') return ok(D.ai_check);
  if (p === '/events') {
    let es = D.events.filter((e: any) => e._client === ck && (!e._unit || user.unit_keys.includes(e._unit)));
    for (const k of ['run_id', 'job_id', 'name', 'stage']) {
      const v = q.get(k);
      if (v) es = es.filter((e: any) => e[k] === v);
    }
    return ok(page(es.map(strip), q));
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
    return ok({ cvs_held: cvs.length, jobs_open: js.filter((j: any) => j.status !== 'closed').length, runs_running: rs.filter((r: any) => r.status === 'running').length, links_waiting: null, answers_waiting: null, cvs_by_day: days, bands });
  }
  return notFound();
}

function logBlocked(user: any, target_kind: string) {
  D.events.unshift({ id: uid(), at: new Date().toISOString(), name: 'access.blocked', actor_kind: 'user', actor_role: user.role, details: { reason: user.client_key === 'ten_carbon_bank' ? 'pay_band' : 'fence', target_kind }, _client: user.client_key, _unit: user.unit_keys[0] });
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
