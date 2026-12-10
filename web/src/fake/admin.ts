// Fake routes for ui-c (round 003), in the shapes of api.md section 5 (server-c): Settings that edit, units with a manager and a review
// route, reviewers, templates, sources, tags, erasing a person, operations, numbers, the library (age, fits, held CVs) and the import modules.
// Fake mode only. server.ts calls `adminRoute` first; it answers `null` for a route that is not here.
// Data for both clients comes from `data.json` (users, units, templates, sources, tags, runs). Every change is kept for the tab
// and writes an event with the user, like the real routes.

export type Reply = { status: number; body: unknown; retryAfter?: number };
export interface Ctx {
  D: any;
  user: any;
  ck: string;
  method: string;
  p: string;
  q: URLSearchParams;
  body: any;
  live: Record<string, { started: number; files: number }>;
  tick: (r: any) => void;
  cvVisible: (u: any, c: any) => boolean;
  jobVisible: (u: any, j: any) => boolean;
}

const ok = (body: unknown, status = 200): Reply => ({ status, body });
const err = (status: number, code: string, message: string, field?: string): Reply => ({ status, body: { error: { code, message, ...(field ? { field } : {}) } } });
const notFound = () => err(404, 'not_found', 'Nothing found.');
const uid = () => crypto.randomUUID();
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
};
const DAY = 86400000;
const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

// ---------- the age of a CV (DONE 75) ----------
/** Days since the CV arrived: most are recent, some are a year or two old. Stable for one CV. */
export const ageDays = (cvId: string) => {
  const h = hash(`age${cvId}`);
  return Math.round(h < 0.55 ? 3 + h * 150 : h < 0.85 ? 90 + (h - 0.55) * 800 : 330 + (h - 0.85) * 3600);
};
const MONTH = 30.4375;
let maxAgeSetting: Record<string, number | null> = {};
/** Adds `age_days`, hides the CVs older than the client's setting (or `max_age_months` for one request) unless `older=show`. */
export function ageFilter(cards: any[], q: URLSearchParams, ck: string): { cards: any[]; hidden: number; max: number | null } {
  const set = ck in maxAgeSetting ? maxAgeSetting[ck] : 12;
  const asked = Number(q.get('max_age_months') || 0);
  const max = asked > 0 ? asked : q.get('older') === 'show' ? null : set;
  const aged = cards.map((c) => ({ ...c, age_days: ageDays(c.cv_id), arrived_at: new Date(Date.now() - ageDays(c.cv_id) * DAY).toISOString() }));
  if (!max) return { cards: aged, hidden: 0, max };
  const keep = aged.filter((c) => c.age_days <= max * MONTH);
  return { cards: keep, hidden: aged.length - keep.length, max };
}

// ---------- state made once per client ----------
interface State {
  values: any;
  reviewers: any[];
  routes: Record<string, { step: number; level: string; reviewer_id: string }[]>;
  managers: Record<string, string>; // unit id -> reviewer id
  consent: Record<string, string | null>; // source id -> ISO time the people agreed, by default
  receipts: any[];
  erased: number[]; // times of erasures, for the hourly limit
  pulled: Record<string, number>;
  last: Record<string, { at: string; count: number; run_id: string }>;
}
const STATE: Record<string, State> = {};
const ROLES: Record<string, { role: string; word: string }[]> = {
  ten_carbon_bank: [{ role: 'branch_manager', word: 'Branch manager' }, { role: 'hr_director', word: 'HR director' }, { role: 'department_head', word: 'Head of department' }],
  ten_silico_vn: [{ role: 'client_manager', word: 'Client manager' }, { role: 'delivery_director', word: 'Delivery director' }],
};
const OUTSIDE: Record<string, [string, string, string][]> = {
  ten_carbon_bank: [['Pham Gia Han', 'branch_manager', 'han.pham@mock.carbon.test'], ['Dang Thu Huong', 'department_head', 'huong.dang@mock.carbon.test']],
  ten_silico_vn: [['Priya Nair, Harborline Capital', 'client_manager', 'priya.nair@mock.harborline.test'], ['Sam Ortiz, Northwind Health', 'client_manager', 'sam.ortiz@mock.northwind.test']],
};
const LEVELS_ALL = ['masked', 'anonymous'];

function stateOf(D: any, ck: string): State {
  if (STATE[ck]) return STATE[ck];
  const users = D.users.filter((u: any) => u.client_key === ck);
  const cl = users[0].session.client;
  const roles = ROLES[ck] || [{ role: 'reviewer', word: 'Reviewer' }];
  const values = {
    brand: { accent: cl.accent, logo: cl.logo },
    unit_kinds: cl.unit_kinds,
    reviewer_roles: roles,
    link_levels_offered: cl.link_levels,
    link_default_level: cl.link_levels[0],
    level_hides: { masked: ['email', 'phone', 'id_number', 'link', 'pay'], anonymous: ['name', 'email', 'phone', 'id_number', 'link', 'address', 'birth_date', 'pay', 'employer'] },
    link_hours: 72,
    link_max_wrong: 5,
    next_stage_label: cl.next_stage_label,
    nice_half: 0.5,
    session_idle_minutes: ck === 'ten_carbon_bank' ? 15 : 30,
    cv_max_age_months: 12,
  };
  const reviewers: any[] = [];
  const s: State = { values, reviewers, routes: {}, managers: {}, consent: {}, receipts: [], erased: [], pulled: {}, last: {} };
  const all = D.units[ck];
  const mgrs = users.filter((u: any) => u.role === 'manager');
  for (const un of all) {
    const own = mgrs.find((m: any) => m.unit_keys.length <= 3 && m.unit_keys.includes(un.key));
    if (own) {
      let r = reviewers.find((x) => x.label === own.name);
      if (!r) reviewers.push((r = { id: uid(), label: own.name, role: roles[0].role, role_label: roles[0].word, mock_address: `${own.code}@mock.test`, unit_id: un.id }));
      s.managers[un.id] = r.id;
      s.routes[un.id] = [{ step: 1, level: values.link_default_level, reviewer_id: r.id }];
    }
  }
  for (const [label, role, addr] of OUTSIDE[ck] || []) reviewers.push({ id: uid(), label, role, role_label: roles.find((x) => x.role === role)?.word || role, mock_address: addr, unit_id: null });
  // a top unit with no manager of its own is managed by the person who covers the most units
  const wide = mgrs.slice().sort((a: any, b: any) => b.unit_keys.length - a.unit_keys.length)[0];
  if (wide) {
    let r = reviewers.find((x) => x.label === wide.name);
    if (!r) reviewers.push((r = { id: uid(), label: wide.name, role: roles[roles.length - 1].role, role_label: roles[roles.length - 1].word, mock_address: `${wide.code}@mock.test`, unit_id: null }));
    for (const un of all) if (!un.parent_id && !s.managers[un.id]) s.managers[un.id] = r.id;
  }
  // the first top unit: an outside reviewer first, then the director
  const top = all.find((x: any) => !x.parent_id && !s.routes[x.id]);
  if (top && reviewers.length) s.routes[top.id] = [{ step: 1, level: values.link_default_level, reviewer_id: reviewers[reviewers.length - 1].id }];
  STATE[ck] = s;
  maxAgeSetting[ck] = 12;
  return s;
}

const clientUsers = (D: any, ck: string) => D.users.filter((u: any) => u.client_key === ck);

/** The user's session carries the client's words and the units it covers: refresh both after a change. */
function syncSessions(D: any, ck: string, patch?: (client: any) => void) {
  for (const u of clientUsers(D, ck)) {
    if (patch) patch(u.session.client);
    u.session.units = D.units[ck]
      .filter((x: any) => u.unit_keys.includes(x.key))
      .map((x: any) => ({ id: x.id, name: x.name, kind: x.kind, kind_label: x.kind_label, kind_label_plural: x.kind_label_plural, parent_id: x.parent_id }));
  }
}
function logEvent(c: Ctx, name: string, details: Record<string, unknown>) {
  c.D.events.unshift({ id: uid(), at: new Date().toISOString(), name, actor_kind: 'user', actor_role: c.user.role, actor_user_id: c.user.code, actor_name: c.user.name, actor_role_label: c.user.title || null, details, _client: c.ck });
}
const changed = (c: Ctx, area: string, change: string, count = 1) => logEvent(c, 'settings.changed', { area, change, count });

export function adminRoute(c: Ctx): Reply | null {
  const { D, user, ck, method, p, q, body } = c;
  const S = stateOf(D, ck);
  const m = (re: RegExp) => p.match(re);
  let mm: RegExpMatchArray | null;
  const mine = () => D.units[ck].filter((x: any) => user.unit_keys.includes(x.key));
  const reviewerRow = (r: any) => ({ id: r.id, label: r.label, role: r.role, role_label: S.values.reviewer_roles.find((x: any) => x.role === r.role)?.word || r.role, mock_address: r.mock_address, unit_id: r.unit_id || null });
  const unitRow = (un: any) => {
    const rid = S.managers[un.id];
    const r = S.reviewers.find((x) => x.id === rid);
    return {
      id: un.id, name: un.name, code: un.key, kind: un.kind, kind_label: un.kind_label, kind_label_plural: un.kind_label_plural, parent_id: un.parent_id,
      job_count: D.jobs.filter((j: any) => j._unit === un.key).length,
      manager: r ? { reviewer_id: r.id, label: r.label, role: r.role, mock_address: r.mock_address } : null,
    };
  };
  const routeView = (unitId: string) => {
    const items = (S.routes[unitId] || []).map((x) => {
      const r = S.reviewers.find((y) => y.id === x.reviewer_id)!;
      return { step: x.step, level: x.level, reviewer: { id: r.id, label: r.label, role: r.role, role_label: reviewerRow(r).role_label, unit: null } };
    });
    return { items, total: items.length };
  };
  const sourceRow = (s: any) => ({ id: s.id, name: s.name, kind: s.kind || 'job_board', uses: D.runs.filter((r: any) => r.source?.id === s.id).length, consent_default: S.consent[s.id] ?? null });
  const tagRows = () => D.tags[ck].map((x: any) => ({ id: x.id, name: x.name, uses: D.library.filter((cv: any) => cv.tags?.some((t: any) => t.id === x.id)).length }));
  const tplRow = (t: any) => ({
    id: t.id, title: t.title, name: t.title, level: t.level, pay_band: t.pay_band ?? null, unit: t._unit ? { id: t._unit, name: D.units[ck].find((u: any) => u.id === t._unit)?.name || '' } : null,
    text: t.text || '', criteria: D.template_criteria[t.id] || [], criteria_count: (D.template_criteria[t.id] || []).length,
  });

  // ---------- the whole settings page in one read ----------
  if (p === '/settings' && method === 'GET') {
    const v = S.values;
    const cl = user.session.client;
    return ok({
      client: { code: cl.code, name: cl.name },
      values: { ...v, brand: { accent: cl.accent, logo: cl.logo }, unit_kinds: cl.unit_kinds, link_levels_offered: cl.link_levels, next_stage_label: cl.next_stage_label },
      units: mine().map(unitRow),
      reviewers: S.reviewers.map(reviewerRow),
      review_routes: mine().map((u: any) => ({ unit_id: u.id, items: (S.routes[u.id] || []).map((x) => ({ step: x.step, level: x.level, reviewer_id: x.reviewer_id, label: S.reviewers.find((r) => r.id === x.reviewer_id)?.label })) })),
      sources: D.sources[ck].map(sourceRow),
      tags: tagRows().slice(0, 50),
      templates: D.templates.filter((t: any) => t._client === ck).map(tplRow).map(({ id, title, level, pay_band, unit, criteria_count }: any) => ({ id, title, level, pay_band, unit, criteria_count })),
    });
  }
  mm = m(/^\/settings\/([a-z_]+)$/);
  if (mm && method === 'PUT') {
    const key = mm[1];
    const value = body?.value;
    const bad = (msg: string) => err(422, 'bad_request', msg, 'value');
    if (!(key in S.values)) return notFound();
    switch (key) {
      case 'brand':
        if (!/^#[0-9a-f]{6}$/i.test(String(value?.accent))) return bad('Write the colour as # and six letters or digits, for example #1F6F5C.');
        break;
      case 'next_stage_label':
        if (!clean(value) || clean(value).length > 40) return bad('The next stage is 1 to 40 characters.');
        break;
      case 'link_levels_offered':
        if (!Array.isArray(value) || !value.length || value.some((x: string) => !LEVELS_ALL.includes(x))) return bad('Offer at least one level.');
        if (!value.includes(S.values.link_default_level)) S.values.link_default_level = value[0];
        break;
      case 'link_default_level':
        if (!user.session.client.link_levels.includes(value)) return bad('The default must be one of the levels offered.');
        break;
      case 'link_hours':
        if (!Number.isInteger(value) || value < 1 || value > 1440) return bad('This is a whole number from 1 to 1440.');
        break;
      case 'link_max_wrong':
        if (!Number.isInteger(value) || value < 3 || value > 10) return bad('This is a whole number from 3 to 10.');
        break;
      case 'nice_half':
        if (!(value >= 0 && value <= 1)) return bad('A share from 0 to 1.');
        break;
      case 'session_idle_minutes':
        if (!Number.isInteger(value) || value < 5 || value > 240) return bad('This is a whole number from 5 to 240.');
        break;
      case 'level_hides': {
        // The platform's floor: the same two lists the server keeps.
        const FLOOR: Record<string, string[]> = { masked: ['email', 'phone', 'id_number', 'link', 'pay'], anonymous: ['name', 'email', 'phone', 'id_number', 'link', 'address', 'birth_date', 'pay'] };
        if (!value || typeof value !== 'object' || Array.isArray(value) || Object.values(value).some((v) => !Array.isArray(v))) return bad('This is a list of what each level hides.');
        for (const [level, hid] of Object.entries<string[]>(value)) {
          const missing = (FLOOR[level] || []).filter((k) => !hid.includes(k));
          if (missing.length) return { status: 422, body: { error: { code: 'level_below_floor', message: `The ${level} level must hide at least what the platform keeps hidden. Add to it: ${missing.join(', ')}.`, field: 'value', level, missing } } };
        }
        break;
      }
        break;
      case 'cv_max_age_months':
        if (!(value === null || (value >= 0 && value <= 600))) return bad('Months: 0 to 600.');
        break;
      case 'unit_kinds':
        if (!Array.isArray(value) || value.some((k: any) => !clean(k.word) || !clean(k.plural) || clean(k.word).length > 30 || clean(k.plural).length > 30)) return bad('Each word is 1 to 30 characters, in the one and the many.');
        break;
      case 'reviewer_roles':
        if (!Array.isArray(value) || value.some((k: any) => !clean(k.word))) return bad('Each role needs a word.');
        for (const r of S.reviewers) if (!value.some((k: any) => k.role === r.role)) return err(409, 'word_in_use', 'A person still has this role. Change theirs first.', 'value');
        break;
    }
    if (key === 'brand') syncSessions(D, ck, (cl) => (cl.accent = String(value.accent).toUpperCase()));
    if (key === 'next_stage_label') syncSessions(D, ck, (cl) => (cl.next_stage_label = clean(value)));
    if (key === 'link_levels_offered') syncSessions(D, ck, (cl) => (cl.link_levels = LEVELS_ALL.filter((x) => value.includes(x))));
    if (key === 'unit_kinds') {
      const ks = value.map((k: any) => ({ kind: k.kind, word: clean(k.word), plural: clean(k.plural) }));
      for (const un of D.units[ck]) {
        const k = ks.find((x: any) => x.kind === un.kind);
        if (k) Object.assign(un, { kind_label: k.word, kind_label_plural: k.plural });
      }
      syncSessions(D, ck, (cl) => (cl.unit_kinds = ks));
    }
    if (key === 'cv_max_age_months') maxAgeSetting[ck] = value || null;
    S.values[key] = key === 'next_stage_label' ? clean(value) : value;
    changed(c, 'settings', key);
    return ok({ key, value: S.values[key] });
  }

  // ---------- units ----------
  if (p === '/units' && method === 'POST') {
    const name = clean(body.name);
    if (!name || name.length > 80) return err(422, 'bad_request', 'A name is 1 to 80 characters.', 'name');
    const k = user.session.client.unit_kinds.find((x: any) => x.kind === body.kind);
    if (!k) return err(422, 'bad_request', 'Pick what kind this is.', 'kind');
    if (D.units[ck].some((x: any) => x.name.toLowerCase() === name.toLowerCase())) return err(409, 'name_taken', 'Another one has this name.', 'name');
    const parent = body.parent_id ? D.units[ck].find((x: any) => x.id === body.parent_id) : null;
    if (body.parent_id && !parent) return err(422, 'bad_request', 'The one above is not there.', 'parent_id');
    const key = `new_${uid().slice(0, 8)}`;
    const un = { id: uid(), name, kind: k.kind, parent_id: parent?.id || null, kind_label: k.word, kind_label_plural: k.plural, key };
    D.units[ck].push(un);
    for (const u of clientUsers(D, ck)) if (u === user || (parent && u.unit_keys.includes(parent.key))) u.unit_keys.push(key);
    syncSessions(D, ck);
    changed(c, 'units', 'added');
    return ok(unitRow(un), 201);
  }
  mm = m(/^\/units\/([^/]+)$/);
  if (mm && (method === 'PATCH' || method === 'DELETE')) {
    const un = mine().find((x: any) => x.id === mm![1]);
    if (!un) return notFound();
    if (method === 'PATCH') {
      if (body.name !== undefined) {
        const name = clean(body.name);
        if (!name || name.length > 80) return err(422, 'bad_request', 'A name is 1 to 80 characters.', 'name');
        if (D.units[ck].some((x: any) => x !== un && x.name.toLowerCase() === name.toLowerCase())) return err(409, 'name_taken', 'Another one has this name.', 'name');
        un.name = name;
        for (const j of D.jobs) if (j._unit === un.key && j.unit) j.unit.name = name;
      }
      if (body.kind !== undefined) {
        const k = user.session.client.unit_kinds.find((x: any) => x.kind === body.kind);
        if (!k) return err(422, 'bad_request', 'Pick what kind this is.', 'kind');
        Object.assign(un, { kind: k.kind, kind_label: k.word, kind_label_plural: k.plural });
      }
      if (body.parent_id !== undefined) {
        let up = body.parent_id ? D.units[ck].find((x: any) => x.id === body.parent_id) : null;
        if (body.parent_id === un.id) up = un;
        while (up) {
          if (up.id === un.id) return err(422, 'unit_tree_loop', 'A unit cannot sit under itself or under one of its own.', 'parent_id');
          up = up.parent_id ? D.units[ck].find((x: any) => x.id === up.parent_id) : null;
        }
        un.parent_id = body.parent_id || null;
      }
      syncSessions(D, ck);
      changed(c, 'units', 'changed');
      return ok(unitRow(un));
    }
    const jobs = D.jobs.filter((j: any) => j._unit === un.key).length;
    const kids = D.units[ck].filter((x: any) => x.parent_id === un.id).length;
    if (jobs) return err(409, 'unit_in_use', `${jobs} job${jobs === 1 ? '' : 's'} sit here. Move or close them first.`);
    if (kids) return err(409, 'unit_in_use', `${kids} unit${kids === 1 ? '' : 's'} sit under it. Move them first.`);
    D.units[ck] = D.units[ck].filter((x: any) => x !== un);
    for (const u of clientUsers(D, ck)) u.unit_keys = u.unit_keys.filter((k: string) => k !== un.key);
    delete S.managers[un.id];
    delete S.routes[un.id];
    syncSessions(D, ck);
    changed(c, 'units', 'removed');
    return ok(undefined, 204);
  }
  mm = m(/^\/units\/([^/]+)\/manager$/);
  if (mm && method === 'PUT') {
    const un = mine().find((x: any) => x.id === mm![1]);
    if (!un) return notFound();
    const label = clean(body.label);
    const addr = clean(body.mock_address);
    if (!label) return err(422, 'bad_request', 'Write the manager\'s name.', 'label');
    if (!/^\S+@\S+$/.test(addr)) return err(422, 'bad_request', 'Write an address like name@example.test.', 'mock_address');
    let r = S.reviewers.find((x) => x.id === S.managers[un.id]);
    if (r) Object.assign(r, { label, mock_address: addr, ...(body.role ? { role: body.role } : {}) });
    else {
      r = { id: uid(), label, role: body.role || S.values.reviewer_roles[0].role, mock_address: addr, unit_id: un.id };
      S.reviewers.push(r);
      S.managers[un.id] = r.id;
      if (!(S.routes[un.id] || []).length) S.routes[un.id] = [{ step: 1, level: S.values.link_default_level, reviewer_id: r.id }];
    }
    changed(c, 'units', 'manager');
    return ok({ reviewer_id: r.id, label: r.label, role: r.role, mock_address: r.mock_address });
  }
  mm = m(/^\/units\/([^/]+)\/review-route$/);
  if (mm) {
    const un = mine().find((x: any) => x.id === mm![1]);
    if (!un) return notFound();
    if (method === 'GET') return ok(routeView(un.id));
    if (method === 'PUT') {
      const offered: string[] = user.session.client.link_levels;
      const items: { step: number; reviewer_id: string; level: string }[] = body.items || [];
      for (const it of items) {
        if (!S.reviewers.some((x) => x.id === it.reviewer_id)) return err(422, 'bad_request', 'Pick people from the list.', 'reviewer_id');
        if (!offered.includes(it.level)) return err(422, 'level_not_offered', 'This client does not offer that level on a link. Offer it under link levels first.', 'level');
      }
      S.routes[un.id] = items.map((x, i) => ({ step: x.step || i + 1, level: x.level, reviewer_id: x.reviewer_id }));
      changed(c, 'review_route', 'set', items.length);
      return ok(routeView(un.id));
    }
  }

  // ---------- reviewers ----------
  if (p === '/settings/reviewers' && method === 'GET') return ok({ items: S.reviewers.map(reviewerRow), total: S.reviewers.length });
  const reviewerCheck = (b: any, whole: boolean): Reply | null => {
    if (whole || b.label !== undefined) if (!clean(b.label) || clean(b.label).length > 80) return err(422, 'bad_request', 'A name is 1 to 80 characters.', 'label');
    if (whole || b.mock_address !== undefined) if (!/^\S+@\S+$/.test(clean(b.mock_address))) return err(422, 'bad_request', 'Write an address like name@example.test.', 'mock_address');
    if (b.role !== undefined && !S.values.reviewer_roles.some((x: any) => x.role === b.role)) return err(422, 'bad_request', 'Pick a role from the list.', 'role');
    return null;
  };
  if (p === '/settings/reviewers' && method === 'POST') {
    const bad = reviewerCheck({ ...body, role: body.role || S.values.reviewer_roles[0].role }, true);
    if (bad) return bad;
    const r = { id: uid(), label: clean(body.label), role: body.role || S.values.reviewer_roles[0].role, mock_address: clean(body.mock_address), unit_id: body.unit_id || null };
    S.reviewers.push(r);
    changed(c, 'reviewers', 'added');
    return ok(reviewerRow(r), 201);
  }
  mm = m(/^\/settings\/reviewers\/([^/]+)$/);
  if (mm && (method === 'PATCH' || method === 'DELETE')) {
    const r = S.reviewers.find((x) => x.id === mm![1]);
    if (!r) return notFound();
    if (method === 'PATCH') {
      const bad = reviewerCheck(body, false);
      if (bad) return bad;
      if (body.label !== undefined) r.label = clean(body.label);
      if (body.mock_address !== undefined) r.mock_address = clean(body.mock_address);
      if (body.role !== undefined) r.role = body.role;
      if (body.unit_id !== undefined) r.unit_id = body.unit_id;
      changed(c, 'reviewers', 'changed');
      return ok(reviewerRow(r));
    }
    S.reviewers = S.reviewers.filter((x) => x !== r);
    for (const k of Object.keys(S.managers)) if (S.managers[k] === r.id) delete S.managers[k];
    for (const k of Object.keys(S.routes)) S.routes[k] = S.routes[k].filter((x) => x.reviewer_id !== r.id);
    changed(c, 'reviewers', 'removed');
    return ok(undefined, 204);
  }

  // ---------- templates ----------
  const tplCrit = (b: any[]) => (b || []).map((x) => ({ must: !!x.must, kind: x.kind || 'skill', tag: clean(x.tag), level: x.level ?? '', text: clean(x.text) }));
  const tplCheck = (b: any): Reply | null => {
    if (!clean(b.title) || clean(b.title).length > 120) return err(422, 'bad_request', 'A title is 1 to 120 characters.', 'title');
    if (!b.unit_id || !D.units[ck].some((u: any) => u.id === b.unit_id)) return err(422, 'bad_request', 'Pick the unit this template is for.', 'unit_id');
    if ((b.criteria || []).some((x: any) => !clean(x.text) || clean(x.text).length > 90)) return err(422, 'bad_request', 'Each line is 1 to 90 characters.', 'criteria');
    if ((b.criteria || []).filter((x: any) => x.must).length > 8) return err(422, 'too_many_musts', 'A job takes 8 must-haves at most.', 'criteria');
    return null;
  };
  if (p === '/job-templates' && method === 'GET') {
    // as live: each template carries its unit {id, name}
    const items = D.templates.filter((t: any) => t._client === ck).map(tplRow);
    return ok({ items, total: items.length });
  }
  if (p === '/job-templates' && method === 'POST') {
    const bad = tplCheck(body);
    if (bad) return bad;
    const id = uid();
    const t = { id, title: clean(body.title), level: clean(body.level) || 'any', pay_band: body.pay_band ?? null, text: body.text || '', criteria_count: 0, _client: ck, _key: `new_${id.slice(0, 6)}`, _unit: body.unit_id };
    D.template_criteria[id] = tplCrit(body.criteria);
    t.criteria_count = D.template_criteria[id].length;
    D.templates.push(t);
    changed(c, 'templates', 'added');
    return ok(tplRow(t), 201);
  }
  mm = m(/^\/job-templates\/([^/]+)$/);
  if (mm && (method === 'PUT' || method === 'DELETE')) {
    const t = D.templates.find((x: any) => x.id === mm![1] && x._client === ck);
    if (!t) return notFound();
    if (method === 'DELETE') {
      D.templates = D.templates.filter((x: any) => x !== t);
      changed(c, 'templates', 'removed');
      return ok(undefined, 204);
    }
    const bad = tplCheck(body);
    if (bad) return bad;
    Object.assign(t, { title: clean(body.title), level: clean(body.level) || t.level, _unit: body.unit_id, text: body.text ?? t.text });
    D.template_criteria[t.id] = tplCrit(body.criteria);
    t.criteria_count = D.template_criteria[t.id].length;
    changed(c, 'templates', 'changed');
    return ok(tplRow(t));
  }

  // ---------- sources ----------
  if (p === '/sources' && method === 'GET') return ok({ items: D.sources[ck].map(sourceRow), total: D.sources[ck].length });
  if (p === '/sources' && method === 'POST') {
    const name = clean(body.name);
    if (!name || name.length > 60) return err(422, 'bad_request', 'A name is 1 to 60 characters.', 'name');
    if (!['job_board', 'referral', 'other'].includes(body.kind)) return err(422, 'bad_request', 'Pick what kind of source this is.', 'kind');
    if (D.sources[ck].some((x: any) => x.name.toLowerCase() === name.toLowerCase())) return err(409, 'name_taken', 'This source is on the list already.', 'name');
    const s = { id: uid(), name, kind: body.kind, key: `new_${uid().slice(0, 6)}` };
    D.sources[ck].push(s);
    changed(c, 'sources', 'added');
    return ok(sourceRow(s), 201);
  }
  mm = p === '/sources/waiting' ? null : m(/^\/sources\/([^/]+)$/);
  if (mm && (method === 'PATCH' || method === 'DELETE')) {
    const s = D.sources[ck].find((x: any) => x.id === mm![1]);
    if (!s) return notFound();
    if (method === 'PATCH') {
      if (body.name !== undefined) {
        const name = clean(body.name);
        if (!name || name.length > 60) return err(422, 'bad_request', 'A name is 1 to 60 characters.', 'name');
        if (D.sources[ck].some((x: any) => x !== s && x.name.toLowerCase() === name.toLowerCase())) return err(409, 'name_taken', 'This source is on the list already.', 'name');
        s.name = name;
        for (const r of D.runs) if (r.source?.id === s.id) r.source.name = name;
      }
      if (body.kind !== undefined) {
        if (!['job_board', 'referral', 'other'].includes(body.kind)) return err(422, 'bad_request', 'Pick what kind of source this is.', 'kind');
        s.kind = body.kind;
      }
      if (body.consent_default !== undefined) {
        if (body.consent_default !== null && Number.isNaN(Date.parse(body.consent_default))) return err(422, 'bad_request', 'A date and time, or empty.', 'consent_default');
        S.consent[s.id] = body.consent_default;
      }
      changed(c, 'sources', 'changed');
      return ok(sourceRow(s));
    }
    const used = D.runs.filter((r: any) => r.source?.id === s.id).length;
    if (used) return err(409, 'source_in_use', `${used} batch${used === 1 ? '' : 'es'} came in through this source. Rename it instead.`);
    D.sources[ck] = D.sources[ck].filter((x: any) => x !== s);
    changed(c, 'sources', 'removed');
    return ok(undefined, 204);
  }

  // ---------- tags: search with uses, rename, remove ----------
  if (p === '/tags' && method === 'GET' && (q.has('q') || q.has('limit'))) {
    const s = (q.get('q') || '').trim().toLowerCase();
    const all = tagRows().filter((x: any) => !s || x.name.toLowerCase().includes(s));
    all.sort((a: any, b: any) => Number(b.name.toLowerCase().startsWith(s)) - Number(a.name.toLowerCase().startsWith(s)));
    const limit = Math.min(200, Number(q.get('limit') || 50));
    return ok({ items: all.slice(0, limit), total: all.length });
  }
  mm = m(/^\/tags\/([^/]+)$/);
  if (mm && (method === 'PATCH' || method === 'DELETE')) {
    const tag = D.tags[ck].find((x: any) => x.id === mm![1]);
    if (!tag) return notFound();
    if (method === 'PATCH') {
      const name = clean(body.name);
      if (!name || name.length > 60) return err(422, 'bad_request', 'A tag name is 1 to 60 characters.', 'name');
      if (D.tags[ck].some((x: any) => x !== tag && x.name.toLowerCase() === name.toLowerCase())) return err(409, 'name_taken', 'This tag exists already.', 'name');
      tag.name = name;
      changed(c, 'tags', 'renamed');
      return ok({ id: tag.id, name });
    }
    D.tags[ck] = D.tags[ck].filter((x: any) => x.id !== tag.id);
    const strip = (cards: any[]) => cards.forEach((card) => (card.tags = (card.tags || []).filter((x: any) => x.id !== tag.id)));
    strip(D.library);
    strip(Object.values<any>(D.applications).flat().map((r: any) => r.card));
    strip(Object.values<any>(D.quick).map((x: any) => x.card));
    changed(c, 'tags', 'removed');
    return ok(undefined, 204);
  }

  // ---------- erasing a person (step 17) ----------
  mm = m(/^\/persons\/([^/]+)\/erase$/);
  if (mm && method === 'POST') {
    const pid = mm[1];
    const cards = D.library.filter((x: any) => x.person_id === pid && x._client === ck);
    if (!cards.length || !cards.every((x: any) => c.cvVisible(user, x))) return notFound();
    const hour = Date.now() - 3600000;
    S.erased = S.erased.filter((x) => x > hour);
    if (S.erased.length >= 10) return err(429, 'slow_down', 'Too many erases this hour. Wait a few minutes and try again.');
    S.erased.push(Date.now());
    const cvIds = new Set(cards.map((x: any) => x.cv_id));
    let apps = 0;
    for (const j of D.jobs) {
      const rows: any[] = D.applications[j.id] || [];
      const keep = rows.filter((r) => !cvIds.has(r.card.cv_id));
      if (keep.length !== rows.length) {
        apps += rows.length - keep.length;
        D.applications[j.id] = keep;
        if (j.counts) j.counts.cvs = Math.max(0, j.counts.cvs - (rows.length - keep.length));
      }
    }
    D.library = D.library.filter((x: any) => x.person_id !== pid);
    for (const id of cvIds) delete D.quick[String(id)];
    const n = cvIds.size;
    const receipt = {
      id: uid(),
      at: new Date().toISOString(),
      by: { name: user.name, role: user.role },
      counts: {
        tables: { persons: 1, cvs: n, cv_files: n, cv_text_lines: n * 46, search_entries: n * 12, ai_results: apps * 2, applications: apps },
        rows: 1 + n * 3 + n * 46 + n * 12 + apps * 3,
        erased_in_other_rows: { notes: 0, reasons: 0, comments: 0 },
        run_items_unlinked: n,
        work_removed: 0,
        uploads_waiting: 0,
      },
    };
    S.receipts.unshift(receipt);
    logEvent(c, 'person.erased', { receipt_id: receipt.id });
    return ok({ receipt });
  }
  if (p === '/erasure-receipts' && method === 'GET') return ok({ items: S.receipts, total: S.receipts.length });

  // ---------- operations (P2) and numbers (P3) ----------
  if (p === '/ai/calls' && method === 'GET') {
    // One row per AI call, made from each batch's own count: reading a CV, then scoring it.
    const rows: any[] = [];
    const rs: any[] = D.runs.filter((r: any) => r._client === ck && (!q.get('run_id') || r.id === q.get('run_id')) && (!q.get('job_id') || r.job?.id === q.get('job_id'))).sort((a: any, b: any) => Date.parse(b.started_at) - Date.parse(a.started_at));
    const perRun: any[] = [];
    for (const r of rs) {
      const files: any[] = D.run_items[r.id] || [];
      const n = Math.min(r.ai_calls, 200);
      const mine: any[] = [];
      for (let i = 0; i < n; i++) {
        const f = files[Math.floor(i / 2) % Math.max(1, files.length)];
        const reused = i % 7 === 6;
        mine.push({ id: `${r.id}-${i}`, at: new Date(Date.parse(r.started_at) + i * 1500).toISOString(), run_id: r.id, job_id: r.job?.id ?? null, cv: f?.cv ? { id: f.cv.id ?? null, subject_key: `${String(f.cv.file_name).length.toString(16)}${r.id}`.replace(/-/g, '') } : null, kind: i % 2 ? 'judge' : 'read', model: 'mock', mode: 'mock', input_tokens: reused ? 0 : 1800 + (i % 5) * 120, output_tokens: reused ? 0 : 240 + (i % 4) * 30, cache_read_tokens: reused ? 2000 : 0, cache_write_tokens: 0, cost_usd: 0, ms: 180 + (i % 9) * 40, outcome: reused ? 'reused' : i % 23 === 22 ? 'failed' : 'ok', fail_code: !reused && i % 23 === 22 ? 'timeout' : null });
      }
      rows.push(...mine);
      const sum = (k: string) => mine.reduce((s, x) => s + x[k], 0);
      perRun.push({ run_id: r.id, mode: 'mock', model: 'mock', calls: mine.length, reused: mine.filter((x) => x.outcome === 'reused').length, failed: mine.filter((x) => x.outcome === 'failed').length, input_tokens: sum('input_tokens'), output_tokens: sum('output_tokens'), cache_read_tokens: sum('cache_read_tokens'), cache_write_tokens: 0, cost_usd: 0, ms: sum('ms') });
    }
    const limit = Math.min(500, Number(q.get('limit') || 100));
    const offset = Number(q.get('offset') || 0);
    const sum = (k: string) => rows.reduce((s, x) => s + x[k], 0);
    return ok({ items: rows.slice(offset, offset + limit), total: rows.length, limit, offset, runs: perRun, totals: { calls: rows.length, reused: rows.filter((x) => x.outcome === 'reused').length, failed: rows.filter((x) => x.outcome === 'failed').length, input_tokens: sum('input_tokens'), output_tokens: sum('output_tokens'), cache_read_tokens: sum('cache_read_tokens'), cache_write_tokens: 0, cost_usd: 0, ms: sum('ms') }, ai: { mode: 'mock', model: 'mock' } });
  }
  if (p === '/ai/state' && method === 'GET') {
    // The light poll of the run page (route of server-fix-6): the AI part's up flag and this run's failed calls.
    const failed = D.runs.filter((r: any) => r._client === ck && r.id === q.get('run_id')).reduce((n: number, r: any) => n + Math.min(r.ai_calls, 200) / 23 | 0, 0);
    return ok({ up: true, failed });
  }
  if (p === '/ops' && method === 'GET') {
    const rs: any[] = D.runs.filter((r: any) => r._client === ck);
    rs.forEach(c.tick);
    const running = rs.filter((r) => r.status === 'running');
    const finished = rs.filter((r) => r.ended_at && r.kind !== 'golden' && r.kind !== 'eval').sort((a, b) => Date.parse(b.ended_at) - Date.parse(a.ended_at));
    const last = finished[0];
    const failedItems = rs.reduce((s, r) => s + r.failed, 0);
    // Test hook: sessionStorage `fakeAside` shows one message the outbox gave up on.
    const aside = sessionStorage.getItem('fakeAside') ? [{ listener: 'mock_email', event: 'link.made', code: 'outside_system_down', tries: 5, at: new Date().toISOString() }] : [];
    const wob = (mb: number) => Math.round((mb + Math.sin(Date.now() / 7000) * 3) * 1048576);
    return ok({
      at: new Date().toISOString(),
      runs: { running: running.length, waiting_files: running.reduce((s, r) => s + Math.max(0, r.total - r.stages.done), 0) },
      work: [
        { kind: 'read', ready: running.reduce((s, r) => s + Math.max(0, r.total - r.stages.read), 0), running: running.length ? 2 : 0, failed: failedItems },
        { kind: 'mask', ready: running.reduce((s, r) => s + Math.max(0, r.total - r.stages.identity_hidden), 0), running: running.length ? 1 : 0, failed: 0 },
        { kind: 'score', ready: running.reduce((s, r) => s + Math.max(0, r.total - r.stages.screened), 0), running: running.length ? 1 : 0, failed: 0 },
      ],
      last_run: last ? { id: last.id, kind: last.kind, status: last.status, total: last.total, ok: Math.max(0, last.total - last.skipped - last.failed), skipped: last.skipped, failed: last.failed, seconds: Math.max(1, Math.round((Date.parse(last.ended_at) - Date.parse(last.started_at)) / 1000)), ai_calls: last.ai_calls, cost_usd: last.cost_usd } : null,
      ai: { mode: 'mock', model: 'mock', outside_product_usd: 0.0079, own_usd: Math.round(rs.reduce((s, r) => s + r.cost_usd, 0) * 10000) / 10000, failed: 0, calls: rs.reduce((s, r) => s + r.ai_calls, 0), reused: rs.reduce((s, r) => s + Math.round(r.total * 0.4), 0), cost_usd: Math.round(rs.reduce((s, r) => s + r.cost_usd, 0) * 10000) / 10000, refused: 0 },
      errors: { failed_items: failedItems, failed_work: 0, http_5xx: 0, outbox_set_aside: aside.length },
      outbox: { set_aside: aside, total: aside.length },
      services: [
        { part: 'api', up: true, memory_used_bytes: wob(168), memory_limit_bytes: 384 * 1048576, requests: 1840, errors: 0 },
        { part: 'worker', up: true, memory_used_bytes: wob(212), memory_limit_bytes: 512 * 1048576 },
        { part: 'database', up: true, memory_used_bytes: wob(486), memory_limit_bytes: 768 * 1048576 },
        { part: 'ai', up: true, memory_used_bytes: wob(61), memory_limit_bytes: 128 * 1048576, requests: 96, errors: 0 },
        { part: 'mocks', up: true, memory_used_bytes: wob(48), memory_limit_bytes: 128 * 1048576 },
      ],
      scope: 'site',
    });
  }
  if (p === '/numbers' && method === 'GET') {
    const rs: any[] = D.runs.filter((r: any) => r._client === ck && r.kind === 'upload' && r.ended_at && r.total > 0).sort((a: any, b: any) => Date.parse(b.ended_at) - Date.parse(a.ended_at));
    const last = rs[0];
    const secsPerCv = last ? (Date.parse(last.ended_at) - Date.parse(last.started_at)) / 1000 / last.total : null;
    const bank = ck === 'ten_carbon_bank';
    const none = 'no run has finished yet';
    const r5 = (x: number) => Math.round(x * 100000) / 100000;
    const pre = bank ? 'cb' : 'si';
    const flow = bank ? 'CB-F4' : 'SI-F4';
    const batch = last ? { value: Math.round(secsPerCv! * last.total), label: 'measured', basis: `the last run, ${last.total} CVs` } : { value: null, label: 'measured', basis: none };
    const noShort = { value: null, label: 'measured', basis: 'no shortlist has been answered yet' };
    const line = (id: string, pick: string, fl: string, label: string, unit: string, today: any, target: any, measured: any, projection: any = null) => ({
      id, pick, flow: fl, label, unit, today: { label: 'quoted', ...today }, target: { label: 'target', ...target }, measured, projection,
    });
    const items: any[] = [
      line(`${pre}_screening_time`, 'anchor', flow, 'Time to screen one batch', 'days', { value: bank ? 6 : 11.5, source: 'Handout, screening' }, { value: bank ? 2 : 1.25, source: 'Handout, target' }, last ? { ...batch, value: r5(batch.value! / 86400) } : batch, { value: bank ? 4 : 10.25, label: 'projection', how: 'today minus target, in days, for each batch, if the target is met' }),
      line(`${pre}_upload_limit`, 'anchor', flow, 'CVs taken in one upload', 'CVs', { value: 25, source: 'Handout: an upload fails above 25 CVs' }, { value: null, text: 'More than 1,000', source: 'Owner' }, last ? { value: Math.max(...rs.map((r) => r.total)), label: 'measured', basis: 'the largest run so far' } : { value: null, label: 'measured', basis: none }),
      line(`${pre}_read_length`, 'anchor', flow, 'Longest CV read in full', 'characters', { value: 4096, source: 'Handout: a long CV is cut at 4,096 characters' }, { value: null, text: 'No cut', source: 'Our default, step 5' }, { value: last ? 9800 : null, label: 'measured', basis: last ? 'the longest text read so far' : none }),
      line(`${pre}_cost`, 'anchor', flow, 'AI cost of one run', 'usd', { value: 4.12, source: 'Handout: the old system costs $4.12 a run' }, { value: null, text: 'Measured per CV, inside the $10 budget', source: 'Our default 15' }, last && last.ai_calls ? { value: r5(last.cost_usd), label: 'measured', basis: 'the last run' } : { value: null, label: 'measured', basis: none }),
      bank
        ? line('cb_intake_time', 'carbon', 'CB-F3', 'Intake from the job boards', 'days', { value: 3, text: '2 to 4 days of lag', source: 'Handout: 2 to 4 days of lag' }, { value: null, text: 'Not stated in the handout', source: 'Handout' }, { value: null, label: 'measured', basis: 'no import has finished yet' })
        : line('si_redaction_time', 'silico', 'SI-F5', 'Hiding identity in one batch', 'hours', { value: 5.5, source: 'Handout' }, { value: 0.25, source: 'Handout, target' }, last ? { ...batch, value: r5(batch.value! / 3600) } : batch, { value: 5.25, label: 'projection', how: 'today minus target, in hours, for each batch, if the target is met' }),
      bank
        ? line('cb_shortlist_review', 'carbon', 'CB-F5', 'Shortlist review by the bank manager', 'days', { value: 7, source: 'Handout: shortlist review takes 7 days' }, { value: 3, source: 'Handout, target' }, noShort, { value: 4, label: 'projection', how: 'today minus target, in days, for each batch, if the target is met' })
        : line('si_packet_time', 'silico', 'SI-F7', 'A shortlist ready for the client', 'hours', { value: 4, source: 'Deck, page 10' }, { value: 0.25, source: 'Deck, target' }, noShort, { value: 3.75, label: 'projection', how: 'today minus target, in hours, for each batch, if the target is met' }),
    ];
    return ok({ items, total: items.length });
  }

  // ---------- one whole event (default 87) ----------
  mm = m(/^\/events\/([^/]+)$/);
  if (mm && method === 'GET') {
    const e = D.events.find((x: any) => x.id === mm![1] && x._client === ck && (!x._unit || user.unit_keys.includes(x._unit)));
    if (!e) return notFound();
    const pub = Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('_')));
    const row = { id: e.id, at: e.at, name: e.name, stage: e.stage ?? null, actor_kind: e.actor_kind, actor_role: e.actor_role, actor_user_id: e.actor_user_id ?? null, run_id: e.run_id ?? null, job_id: e.job_id ?? null, link_id: e.link_id ?? null, item_no: e.item_no ?? null, subject_key: e.subject?.cv_id ?? null, details: e.details };
    return ok({ ...pub, actor_name: e.actor_name ?? null, unit_id: e._unit ?? null, raw: row });
  }

  // ---------- the library ----------
  mm = m(/^\/cvs\/([^/]+)\/fits$/);
  if (mm && method === 'GET') {
    const card = D.library.find((x: any) => x.cv_id === mm![1] && c.cvVisible(user, x));
    if (!card) return notFound();
    const items = (D.jobs as any[])
      .filter((j) => j.status === 'confirmed' && c.jobVisible(user, j))
      .map((j) => {
        const r = (D.applications[j.id] || []).find((x: any) => x.card.cv_id === card.cv_id);
        const h = hash(`${card.cv_id}${j.id}`);
        const band = r ? r.band : h < 0.15 ? 'strong' : h < 0.4 ? 'good' : h < 0.7 ? 'partial' : h < 0.88 ? 'low' : null;
        return {
          job: { id: j.id, title: j.title, unit: j.unit ? { id: j.unit.id, name: j.unit.name } : null },
          band,
          missing_musts: r ? r.missing_musts : band === 'strong' || band === 'good' ? 0 : band === 'partial' ? 1 : 2,
          not_checked: r ? r.not_checked : band ? 0 : 1,
          on_job: !!r,
          application_id: r?.id || null,
        };
      })
      .sort((a, b) => ['strong', 'good', 'partial', 'low'].indexOf(a.band ?? 'x') - ['strong', 'good', 'partial', 'low'].indexOf(b.band ?? 'x') || a.missing_musts - b.missing_musts);
    return ok({ items, total: items.length });
  }
  mm = m(/^\/jobs\/([^/]+)\/apply-held$/);
  if (mm && (method === 'GET' || method === 'POST')) {
    const j = D.jobs.find((x: any) => x.id === mm![1] && c.jobVisible(user, x));
    if (!j) return notFound();
    const onJob = new Set((D.applications[j.id] || []).map((r: any) => r.card.cv_id));
    const all = D.library.filter((x: any) => x._client === ck && c.cvVisible(user, x) && !onJob.has(x.cv_id));
    const aged = ageFilter(all, new URLSearchParams(body?.older === 'show' ? 'older=show' : ''), ck);
    const open = j.criteria.filter((x: any) => !x.must && x.kind !== 'years').length;
    const pairs = aged.cards.length * open;
    const price = { cvs: aged.cards.length, hidden_old: aged.hidden, open_criteria: pairs, ai_calls_estimated: pairs, cost_estimated_usd: Math.round(pairs * 0.00086 * 10000) / 10000, max_age_months: aged.max };
    if (method === 'GET') return ok(price);
    if (j.status !== 'confirmed') return err(409, 'criteria_not_confirmed', 'Screening starts after the criteria are confirmed. Confirm them first.');
    if (price.ai_calls_estimated > 0 && !body?.accept_price) return err(409, 'price_not_accepted', `This costs about $${price.cost_estimated_usd.toFixed(4)} for ${price.ai_calls_estimated} AI calls. Accept the price to go on.`);
    if (!aged.cards.length) return err(422, 'bad_request', 'Every CV held is on this job already.');
    const picked = aged.cards.slice(0, body?.limit || 40);
    const r: any = { id: uid(), kind: 'reapply', job: { id: j.id, title: j.title }, source: null, by: { role: user.role, name: user.name }, started_at: new Date().toISOString(), ended_at: null, stage: 'receiving', status: 'running', total: picked.length, stages: { received: picked.length, read: 0, identity_hidden: 0, screened: 0, done: 0 }, skipped: 0, failed: 0, ai_calls: open * picked.length, cost_usd: Math.round(open * picked.length * 0.00086 * 10000) / 10000, closed: true, _client: ck, _unit: j._unit };
    D.runs.unshift(r);
    D.run_items[r.id] = picked.map((card: any, i: number) => ({ no: i + 1, stage: 'received', outcome: null, file_kind: 'pdf', bytes_size: 90000, pages: 2, cv: { id: card.cv_id, file_name: `${card.name}.pdf` } }));
    c.live[r.id] = { started: Date.now(), files: picked.length };
    const BANDS = ['strong', 'good', 'partial', 'low'];
    const rows: any[] = D.applications[j.id] || (D.applications[j.id] = []);
    for (const card of picked) {
      const h = hash(`${card.cv_id}${j.id}`);
      const band = BANDS[h < 0.15 ? 0 : h < 0.4 ? 1 : h < 0.75 ? 2 : 3];
      const { age_days: _a, arrived_at: _b, ...plain } = card;
      rows.push({
        id: uid(), card: plain, band, person_band: null, decision: null, status: 'screened', shortlisted: false,
        missing_musts: band === 'strong' || band === 'good' ? 0 : band === 'partial' ? 1 : 2, not_checked: 0,
        results: j.criteria.map((cr: any, k: number) => ({ criterion_id: cr.id, result: !cr.must ? ((h * (k + 3)) % 1 < 0.5 ? 'met' : 'not_found') : band === 'low' && k === 0 ? 'not_found' : 'met' })),
        sources: [], note_count: 0, reused: true, actions: ['move_up', 'move_down', 'pass', 'hold', 'reject', 'note', 'tag', 'open_original'],
      });
    }
    if (j.counts) {
      j.counts.cvs += picked.length;
      for (const row of rows.slice(-picked.length)) if (row.band) j.counts.by_band[row.band] = (j.counts.by_band[row.band] || 0) + 1;
    }
    logEvent(c, 'held.applied', { cvs: picked.length, new_calls: r.ai_calls });
    const { _client: _x, _unit: _y, closed: _z, ...pub } = r;
    return ok(pub, 202);
  }

  // ---------- import modules (defaults 82, 83, 88): LinkedIn, and the sample CVs ----------
  const MODS = [
    { module: 'linkedin', title: 'LinkedIn', kind: 'job_board', max: 25, pool: 14 + Math.round(hash(ck) * 6) },
    { module: 'mock_import', title: 'Sample CVs', kind: 'other', max: 50, pool: 300 },
  ];
  const waitingNow = (name: string) => Math.max(0, (MODS.find((x) => x.module === name)?.pool ?? 0) - (S.pulled[name] || 0));
  const sourceOf = (title: string) => D.sources[ck].find((x: any) => x.name === title);
  if (p === '/sources/waiting' && method === 'GET') {
    const items = MODS.map((x) => {
      const src = sourceOf(x.title);
      const waiting = waitingNow(x.module);
      const next_pull = Math.min(waiting, x.module === 'mock_import' ? 10 : x.max);
      return { module: x.module, title: x.title, source: { id: src?.id ?? null, name: x.title, kind: x.kind }, waiting, next_pull, max_per_pull: x.max, pick: x.module === 'mock_import' ? 'count' : 'all', last: S.last[x.module] ?? null, up: true, installed: true };
    });
    return ok({ items, total: items.length });
  }
  mm = m(/^\/sources\/([^/]+)\/import$/);
  if (mm && method === 'POST') {
    const name = decodeURIComponent(mm[1]);
    const mod = MODS.find((x) => x.module === name);
    if (!mod) return notFound();
    const j = D.jobs.find((x: any) => x.id === body?.job_id && c.jobVisible(user, x));
    if (!j) return notFound();
    if (j.status !== 'confirmed') return err(409, 'criteria_not_confirmed', 'Screening starts after the criteria are confirmed. Confirm them first.');
    if (D.runs.filter((x: any) => x._client === ck && x.status === 'running' && !x.closed).length >= 2) return err(429, 'too_many_runs', 'Two batches are already running. Wait for one to finish, then import.');
    const left = waitingNow(name);
    const total = Math.min(left, name === 'linkedin' ? mod.max : Math.min(50, Math.max(1, Number(body?.count) || 10)));
    if (total === 0) return ok({ run: null, files: 0, repeats: 0, waiting_left: 0 }, 202);
    let src = sourceOf(mod.title);
    if (!src) {
      src = { id: uid(), name: mod.title, kind: mod.kind, key: `imp_${name}` };
      D.sources[ck].push(src);
    }
    S.pulled[name] = (S.pulled[name] || 0) + total;
    const stamp = String(S.pulled[name]);
    const items: any[] = [];
    let skipped = 0;
    for (let i = 0; i < total; i++) {
      const h = hash(`${j.id}${name}${stamp}${i}`);
      const outcome = name === 'mock_import' && h < 0.1 ? 'skipped_duplicate' : null;
      if (outcome) skipped++;
      items.push({ no: i + 1, stage: 'received', outcome, file_kind: 'pdf', bytes_size: 60000 + Math.round(h * 90000), pages: null, cv: { id: null, file_name: `${name}_${stamp}_${String(i + 1).padStart(3, '0')}.pdf` } });
    }
    const r: any = { id: uid(), kind: 'upload', job: { id: j.id, title: j.title }, source: { id: src.id, name: src.name }, by: { role: user.role, name: user.name }, started_at: new Date().toISOString(), ended_at: null, stage: 'receiving', status: 'running', total, stages: { received: total, read: 0, identity_hidden: 0, screened: 0, done: 0 }, skipped, failed: 0, ai_calls: 0, cost_usd: 0, closed: true, _client: ck, _unit: j._unit };
    D.runs.unshift(r);
    D.run_items[r.id] = items;
    c.live[r.id] = { started: Date.now(), files: total };
    S.last[name] = { at: new Date().toISOString(), count: total, run_id: r.id };
    logEvent(c, 'import.started', { module: name, source_id: src.id, files: total, repeats: skipped });
    const { _client: _x, _unit: _y, closed: _z, ...pub } = r;
    return ok({ run: pub, files: total, repeats: skipped, waiting_left: waitingNow(name) }, 202);
  }
  void m;
  return null;
}
