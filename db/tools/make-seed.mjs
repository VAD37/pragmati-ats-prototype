// Writes db/seed/*.sql from fixtures/seed/*.json (test data designer) and evals/spike/tags.json.
// Run from the repo root: node db/tools/make-seed.mjs
// Ids are md5 of a stable name, cast to uuid, so the seed can run twice and other parts can compute them:
//   client  md5('client:<code>')            code: carbon | silico | the third client's code
//   unit    md5('unit:<code>:<unit code>')
//   user    md5('user:<user code>')
//   job     md5('job:<code>:<fixture id>')
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const fx = (n) => read(`fixtures/seed/${n}.json`);

const SEED_VERSION = '002.2';
/** @type {Record<string, any>} */
const CLIENT_CODE = { ten_carbon_bank: 'carbon', ten_silico_vn: 'silico', bank: 'carbon', silico: 'silico' };

const q = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return `'${String(v).replace(/'/g, "''")}'`;
};
const id = (s) => `md5(${q(s)})::uuid`;
const cid = (code) => id(`client:${code}`);
const uid = (code, unit) => id(`unit:${code}:${unit}`);
const jsonb = (v) => `${q(JSON.stringify(v))}::jsonb`;
const arr = (a) => (a && a.length ? `ARRAY[${a.map(q).join(',')}]::text[]` : `'{}'::text[]`);

function upsert(table, cols, rows, conflict, keep = []) {
  if (!rows.length) return '';
  const upd = cols.filter((c) => !conflict.includes(c) && !keep.includes(c));
  return `INSERT INTO ${table} (${cols.join(', ')}) VALUES\n` +
    rows.map((r) => `  (${r.join(', ')})`).join(',\n') +
    `\nON CONFLICT (${conflict.join(', ')}) DO ` +
    (upd.length ? `UPDATE SET ${upd.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}` : 'NOTHING') + ';\n';
}
const head = (what) => `-- ${what}\n-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.\n-- Safe to run twice.\n\nSET client_min_messages = warning;\n\n`;

// ---------------------------------------------------------------- clients, units, pay bands
const clients = fx('clients').clients;
const pods = fx('pods');
const bands = fx('pay_bands');
/** @type {Record<string, any>} */
const MODULE = fx('modules').primary;   // the module that names a client in the events its handlers write (clients.module)

// Parents first, so a unit's parent row is there when the unit is saved.
const units = [
  ...pods.org_units.map((u) => ({ client: CLIENT_CODE[u.client], code: u.id, name: u.name, kind: u.kind, parent: u.parent ?? null, manager: u.manager })),
  ...pods.pods.map((u) => ({ client: CLIENT_CODE[u.client], code: u.id, name: `${u.name} (${u.end_client})`, kind: u.kind, parent: null, manager: u.manager })),
].sort((x, y) => (x.parent ? 1 : 0) - (y.parent ? 1 : 0));
/** @type {Record<string, any>} */
const bandRank = {};
bands.bands.forEach((b, i) => { bandRank[b.id] = i + 1; });
const unitRows = (list) => list.map((u) => [uid(u.client, u.code), cid(u.client), q(u.code), q(u.name), q(u.kind), u.parent ? uid(u.client, u.parent) : 'NULL']);

let s1 = head('Clients, their units (each with its kind and the unit it sits under), pay ranks.');
s1 += upsert('clients', ['id', 'code', 'name', 'module'],
  clients.map((c) => { const code = CLIENT_CODE[c.id]; return [cid(code), q(code), q(c.name), q(MODULE[code])]; }), ['id']);
s1 += upsert('units', ['id', 'client_id', 'code', 'name', 'kind', 'parent_id'], unitRows(units), ['id']);
s1 += upsert('pay_bands', ['id', 'client_id', 'code', 'name', 'rank'],
  bands.bands.map((b) => { const code = CLIENT_CODE[b.client]; return [id(`pay_band:${code}:${b.id}`), cid(code), q(b.id), q(b.name), bandRank[b.id]]; }), ['id']);

// ---------------------------------------------------------------- users, reviewers, review routes
const users = fx('users').users;
// users.role is a label only (no right hangs on it); the fixture's type gives it.
/** @type {Record<string, any>} */
const ROLE = { recruiter: 'recruiter', pod_recruiter: 'recruiter', delivery_lead: 'recruiter', hr_director: 'recruiter', branch_manager: 'manager', admin: 'admin' };
const TOP = Math.max(...Object.values(bandRank));
const topRank = (u) => { if (u.top_rank || u.type === 'admin') return TOP; const list = bands.who_sees[u.type]; return list ? Math.max(...list.map((b) => bandRank[b])) : null; };
const people = users;
// "all" gives the units that sit under no other unit; sign-in adds every unit below them.
const unitsOf = (u) => {
  const code = CLIENT_CODE[u.client];
  const list = u.org_units ?? u.pods;
  return list === 'all' ? units.filter((x) => x.client === code && !x.parent).map((x) => x.code) : list;
};
/** @type {Record<string, any>} */
const REVIEWER_ROLE = Object.fromEntries(Object.entries(pods.reviewer_roles).map(([c, l]) => [CLIENT_CODE[c], l[0].role]));
/** @type {Record<string, any>} */
const LINK_LEVEL = { carbon: 'masked', silico: 'anonymous' };
const rvCode = (u) => u.manager.id ?? `rv_${u.code}`;
const rid = (u) => id(`reviewer:${rvCode(u)}`);
const reviewerRows = (list, role) => list.map((u) => [rid(u), cid(u.client), uid(u.client, u.code), q(`${u.manager.name}, ${u.manager.title}`), q(u.manager.role ?? role(u)), q(u.manager.email)]);
// A unit's shortlists go to its own manager first, then to the manager of the unit above it.
const routeRows = (list, level) => list.flatMap((u) => {
  const up = u.parent ? list.find((x) => x.code === u.parent) : null;
  return [u, ...(up ? [up] : [])].map((m, i) => [id(`route:${u.client}:${u.code}:${i + 1}`), cid(u.client), uid(u.client, u.code), i + 1, rid(m), q(level(u))]);
});

let s2 = head('Users (one per client is on the sign-in page; the rest are for the access tests), their units, the named manager of every unit, and who checks each unit\'s shortlists.');
s2 += upsert('users', ['id', 'client_id', 'code', 'name', 'role', 'title', 'pay_top_rank'],
  people.map((u) => { const code = CLIENT_CODE[u.client]; return [id(`user:${u.id}`), cid(code), q(u.id), q(u.name), q(ROLE[u.type]), q(u.title), code === 'carbon' ? topRank(u) : 'NULL']; }), ['id']);
s2 += `DELETE FROM user_units WHERE user_id IN (${people.map((u) => id(`user:${u.id}`)).join(', ')});\n`;
s2 += upsert('user_units', ['user_id', 'unit_id', 'client_id'],
  people.flatMap((u) => { const code = CLIENT_CODE[u.client]; return unitsOf(u).map((x) => [id(`user:${u.id}`), uid(code, x), cid(code)]); }), ['user_id', 'unit_id']);
s2 += upsert('reviewers', ['id', 'client_id', 'unit_id', 'label', 'role', 'mock_address'], reviewerRows(units, (u) => REVIEWER_ROLE[u.client]), ['id']);
s2 += upsert('review_routes', ['id', 'client_id', 'unit_id', 'step', 'reviewer_id', 'level'], routeRows(units, (u) => LINK_LEVEL[u.client]), ['id']);

// ---------------------------------------------------------------- settings, sources, tags
const ALL_KINDS = ['name', 'email', 'phone', 'id_number', 'link', 'address', 'birth_date', 'pay', 'employer'];
/** @type {Record<string, any>} */
const SETTINGS = {
  carbon: {
    session_idle_minutes: 15,
    link_levels_offered: ['masked', 'anonymous'],
    link_default_level: 'masked',
    link_hours: 72,
    link_max_wrong: 5,
    level_hides: { masked: ['id_number', 'phone', 'pay'], anonymous: ALL_KINDS },
    next_stage_label: 'Ready for HR',
    brand: { accent: '#1F6F5C', logo: 'carbon_bank' },  // agent-set, round 002: the sign-in and shell colour
    job_ref: { label: 'Budgeted position', required: true },   // the job's id in the bank's HR system
    connectors: { job_refs: { base: 'mock', path: '/mock/hr/positions', label: 'The HR system' } },   // read by the client's module through core.outside
  },
  silico: {
    session_idle_minutes: 30,
    link_levels_offered: ['anonymous'],
    link_default_level: 'anonymous',
    link_hours: 72,
    link_max_wrong: 5,
    level_hides: { anonymous: ALL_KINDS },
    next_stage_label: 'Interview',
    brand: { accent: '#3B5BDB', logo: 'silico' },
  },
};
for (const c of clients) {
  const code = CLIENT_CODE[c.id];
  SETTINGS[code].unit_kinds = pods.unit_kinds[c.id];
  SETTINGS[code].reviewer_roles = pods.reviewer_roles[c.id];
  SETTINGS[code].sign_in_user = users.find((u) => u.client === c.id && u.sign_in).id;   // the one user on the sign-in page
}
/** @type {Record<string, any>} */
const COMMON = {
  nice_half: 0.5,
  tag_list_version: 1,
  upload_limits: { file_mb: 10, file_pages: 30, request_mb: 95, zip_mb: 95, zip_files: 1500, zip_file_mb: 10, zip_unpacked_mb: 1024, zip_ratio: 100, run_files: 1500, open_runs: 2, spool_mb: 2048, stored_bytes_max: 1610612736, job_text_chars_max: 20000, drafts_per_hour: 30, run_open_minutes: 30 },
  daily_ai_cap_usd: null,
};
let s3 = head('Settings per client, upload sources, recruiter tags.');
s3 += upsert('settings', ['id', 'client_id', 'key', 'value'],
  Object.entries(SETTINGS).flatMap(([code, s]) => Object.entries({ ...s, ...COMMON }).map(([k, v]) => [id(`setting:${code}:${k}`), cid(code), q(k), jsonb(v)])), ['client_id', 'key']);
/** @type {Record<string, any>} */
const SOURCE_KIND = { job_board: 'job_board', referral: 'referral' };
s3 += upsert('sources', ['id', 'client_id', 'name', 'kind'],
  fx('sources').sources.map((s) => { const code = CLIENT_CODE[s.client]; return [id(`source:${code}:${s.id}`), cid(code), q(s.label), q(SOURCE_KIND[s.kind] ?? 'other')]; }), ['id']);
s3 += upsert('tags', ['id', 'client_id', 'name'],
  fx('tags').tags.map((t) => { const code = CLIENT_CODE[t.client]; return [id(`tag:${code}:${t.id}`), cid(code), q(t.label)]; }), ['id']);

// ---------------------------------------------------------------- skill tags
// The spike list (82 tags) for both clients, plus every tag the seeded criteria use.
// Fixture tags that name a spike tag are mapped to it; the rest are added with '-' for '_'.
/** @type {Record<string, any>} */
const ALIAS = {
  go: 'golang', postgres: 'postgresql', rest_api: 'rest-api', ci_cd: 'ci-cd', credit_risk: 'credit-risk',
  stress_testing: 'stress-testing', core_banking: 'core-banking', kyc: 'aml-kyc', en: 'english',
  banking: 'commercial-banking', unit_testing: 'test-automation', team_leadership: 'team-lead', risk: 'credit-risk',
};
const normTag = (t) => ALIAS[t] ?? t.replace(/_/g, '-');
/** @type {Record<string, any>} */
const LANG_LEVEL = { 1: 'basic', 2: 'working', 3: 'fluent', 4: 'native' };
const spike = read('evals/spike/tags.json').tags;
/** @type {Record<string, any>} */
const skill = { carbon: new Map(), silico: new Map() };
for (const code of ['carbon', 'silico']) for (const [t, kind, names, implies] of spike) skill[code].set(t, { kind, names, implies });
const addTag = (code, c) => {
  const t = normTag(c.tag);
  if (!skill[code].has(t)) skill[code].set(t, { kind: c.kind === 'years' ? 'skill' : c.kind, names: [c.text.replace(/^\d+ or more years (in |as a |as |managing a )?/i, '').replace(/^./, (x) => x.toUpperCase())], implies: [] });
  return t;
};

// ---------------------------------------------------------------- jobs, job texts, criteria
const templates = fx('job_templates').templates;
const seedJobs = fx('jobs_seed').jobs;
const positions = fx('positions').positions;
/** @type {Record<string, any>} */
const TEMPLATE_UNIT = {
  tpl_cb_teller: 'ou_cb_retail_q1', tpl_cb_risk: 'ou_cb_risk', tpl_cb_ops: 'ou_cb_ops_pay', tpl_cb_branch_mgr: 'ou_cb_retail_td',
  tpl_si_backend_go: 'pod_us_core', tpl_si_frontend_react: 'pod_eu_fintech', tpl_si_devops: 'pod_sg_platform', tpl_si_data: 'pod_eu_fintech',
};
/** @type {Record<string, any>} */
const LEVEL = { 'junior to mid': 'junior', mid: 'mid', 'mid to senior': 'senior', senior: 'senior' };
/** @type {Record<string, any>} */
const posUnit = Object.fromEntries(positions.map((p) => [p.position_id, p.org_unit_id]));

// The fixture gives no criteria and no text for the seeded jobs; these are written here,
// short and plain, so the half-finished jobs look like real work.
/** @type {Record<string, any>} */
const SEED_JOB_EXTRA = {
  seed_cb_job_01: { unit: 'ou_cb_retail_q1', band: 'cb_band_staff', level: 'junior', from: 'tpl_cb_teller', made_from: 'template' },
  seed_cb_job_02: { unit: 'ou_cb_risk', band: 'cb_band_specialist', level: 'senior', made_from: 'text',
    text: 'Chuyên viên Mô hình hóa Rủi ro. Build and validate credit risk models (PD, LGD, EAD) for the retail book. 4+ years in model development at a bank. Python and SQL. IFRS 9 a plus.' },
  seed_cb_job_03: { unit: 'ou_cb_compliance', band: 'cb_band_specialist', level: 'mid', made_from: 'text', state: 'drafted',
    text: 'Nhân viên Kiểm soát Nội bộ. Test branch controls, follow up audit findings, report to the Compliance and AML Department. 2+ years in internal control or audit at a bank. Good Excel. English for reports.',
    criteria: [
      { kind: 'years', tag: 'internal-control', level: '2', must: true, text: '2 or more years in internal control or audit' },
      { kind: 'field', tag: 'commercial-banking', level: '', must: true, text: 'Banking sector experience' },
      { kind: 'skill', tag: 'aml-kyc', level: '', must: true, text: 'AML and KYC rules' },
      { kind: 'skill', tag: 'excel-vba', level: '', must: false, text: 'Excel' },
      { kind: 'skill', tag: 'operational-risk', level: '', must: false, text: 'Operational risk' },
      { kind: 'language', tag: 'english', level: 'working', must: false, text: 'English, working level' },
    ] },
  seed_si_job_01: { unit: 'pod_us_health', level: 'mid', made_from: 'text',
    text: 'Backend Engineer (Java), US Health Platform pod. Spring Boot services for claims data. 3+ years Java, PostgreSQL, REST APIs, Docker. Healthcare data a plus.',
    criteria: [
      { kind: 'years', tag: 'java', level: '3', must: true, text: '3 or more years of Java' },
      { kind: 'skill', tag: 'spring', level: '', must: true, text: 'Spring Boot' },
      { kind: 'skill', tag: 'postgresql', level: '', must: true, text: 'PostgreSQL' },
      { kind: 'skill', tag: 'rest-api', level: '', must: true, text: 'REST APIs' },
      { kind: 'language', tag: 'english', level: 'working', must: true, text: 'English, working level' },
      { kind: 'skill', tag: 'docker', level: '', must: false, text: 'Docker' },
      { kind: 'field', tag: 'healthcare', level: '', must: false, text: 'Healthcare data' },
    ] },
  seed_si_job_02: { unit: 'pod_eu_fintech', level: 'mid', made_from: 'text',
    text: 'Mobile Engineer (Flutter), EU Fintech pod. Stack list to follow from the client.' },
  seed_si_job_03: { unit: 'pod_sg_platform', level: 'senior', made_from: 'file', state: 'drafted',
    text: 'SRE, SG Logistics Platform pod. Run Kubernetes clusters on AWS, own on-call and incident review, build monitoring. 4+ years in SRE or DevOps. Terraform, Linux, CI/CD.',
    criteria: [
      { kind: 'years', tag: 'devops', level: '4', must: true, text: '4 or more years in SRE or DevOps' },
      { kind: 'skill', tag: 'kubernetes', level: '', must: true, text: 'Kubernetes' },
      { kind: 'skill', tag: 'aws', level: '', must: true, text: 'AWS' },
      { kind: 'skill', tag: 'terraform', level: '', must: true, text: 'Terraform' },
      { kind: 'skill', tag: 'linux', level: '', must: true, text: 'Linux administration' },
      { kind: 'language', tag: 'english', level: 'working', must: true, text: 'English, working level' },
      { kind: 'skill', tag: 'ci-cd', level: '', must: false, text: 'CI/CD' },
      { kind: 'skill', tag: 'prometheus', level: '', must: false, text: 'Monitoring' },
      { kind: 'field', tag: 'logistics', level: '', must: false, text: 'Logistics' },
    ] },
};
const madeBy = (code) => SETTINGS[code].sign_in_user;   // the client's one recruiter

const tplCriteria = (code, t) => t.criteria.map((c, i) => ({
  kind: c.kind, tag: addTag(code, c), must: c.must, text: c.text, position: i + 1,
  level: c.kind === 'years' ? String(c.level) : c.kind === 'language' ? LANG_LEVEL[c.level] ?? 'working' : '',
}));

const jobs = []; const texts = []; const crit = [];
const textOf = (title, cs) => [title, ...cs.map((c) => `${c.must ? 'Must' : 'Nice'}: ${c.text}`)].join('\n');

for (const t of templates) {
  const code = CLIENT_CODE[t.client];
  const unit = TEMPLATE_UNIT[t.id];
  const cs = tplCriteria(code, t);
  jobs.push({ key: t.id, code, unit, title: t.title, level: LEVEL[t.level] ?? t.level, band: t.pay_band, made_from: 'text', is_template: true, status: 'confirmed', confirmed: true, by: madeBy(code, unit), hr: null, template: null });
  texts.push({ key: t.id, code, text: textOf(t.title, cs), state: 'none' });
  cs.forEach((c) => crit.push({ key: t.id, code, ...c, drafted_by: 'person' }));
}
for (const j of seedJobs) {
  const code = CLIENT_CODE[j.client];
  const x = SEED_JOB_EXTRA[j.id];
  const unit = j.pod_id ?? (j.position_id && posUnit[j.position_id]) ?? x.unit;
  const status = j.state === 'closed' ? 'closed' : 'draft';
  let cs = [];
  if (x.from) cs = tplCriteria(code, templates.find((t) => t.id === x.from));
  else if (x.criteria) cs = x.criteria.map((c, i) => ({ ...c, tag: addTag(code, c), position: i + 1 }));
  jobs.push({ key: j.id, code, unit, title: j.title, level: x.level, band: x.band ?? null, made_from: x.made_from, is_template: false, status,
    confirmed: status === 'closed', by: madeBy(code, unit), hr: j.position_id, template: x.from ?? null, created: j.created_on });
  texts.push({ key: j.id, code, text: x.text ?? textOf(j.title, cs), state: x.state ?? 'none' });
  const ai = x.state === 'drafted';
  cs.forEach((c) => crit.push({ key: j.id, code, ...c, drafted_by: ai ? 'ai' : 'person', ai_draft: ai ? { must: c.must, kind: c.kind, tag: c.tag, level: c.level, text: c.text } : null }));
}

const jid = (code, key) => id(`job:${code}:${key}`);
let s4 = head('Skill tag lists per client (version 1): the spike list plus the tags the seeded criteria use.');
s4 += upsert('skill_tags', ['client_id', 'list_version', 'tag_id', 'kind', 'names', 'implies'],
  ['carbon', 'silico'].flatMap((code) => [...skill[code]].map(([t, v]) => [cid(code), 1, q(t), q(v.kind), arr(v.names), arr(v.implies)])),
  ['client_id', 'list_version', 'tag_id']);

const sha = (expr) => `encode(sha256(convert_to(lower(regexp_replace(${expr}, '\\s+', ' ', 'g')), 'UTF8')), 'hex')`;
let s5 = head('Job templates and jobs already in the system at the start, with their text and criteria.');
s5 += upsert('jobs', ['id', 'client_id', 'unit_id', 'external_ref', 'title', 'level', 'place', 'pay_band', 'made_from', 'template_id', 'is_template', 'status', 'nice_half', 'confirmed_by', 'confirmed_role', 'confirmed_at', 'made_by', 'created_at'],
  jobs.map((j) => [jid(j.code, j.key), cid(j.code), uid(j.code, j.unit), q(j.hr), q(j.title), q(j.level), q('Ho Chi Minh City'), q(j.band), q(j.made_from),
    j.template ? jid(j.code, j.template) : 'NULL', q(j.is_template), q(j.status), '0.5',
    j.confirmed ? id(`user:${j.by}`) : 'NULL', j.confirmed ? q('recruiter') : 'NULL', j.confirmed ? `${q(j.created ?? '2026-09-01')}::timestamptz + interval '2 days'` : 'NULL',
    id(`user:${j.by}`), `${q(j.created ?? '2026-09-01')}::timestamptz`]), ['id']);
s5 += upsert('job_texts', ['job_id', 'client_id', 'source_text', 'source_text_hash', 'criteria_state'],
  texts.map((t) => [jid(t.code, t.key), cid(t.code), q(t.text), sha(q(t.text)), q(t.state)]), ['job_id']);
s5 += `DELETE FROM criteria WHERE job_id IN (${jobs.map((j) => jid(j.code, j.key)).join(', ')})\n  AND id NOT IN (${crit.map((c) => id(`criterion:${c.code}:${c.key}:${c.position}`)).join(', ')});\n`;
s5 += upsert('criteria', ['id', 'client_id', 'job_id', 'position', 'must', 'kind', 'tag', 'level', 'text', 'drafted_by', 'edited', 'ai_draft'],
  crit.map((c) => [id(`criterion:${c.code}:${c.key}:${c.position}`), cid(c.code), jid(c.code, c.key), c.position, q(c.must), q(c.kind), q(c.tag), q(c.level), q(c.text), q(c.drafted_by), 'false', c.ai_draft ? jsonb(c.ai_draft) : 'NULL']), ['id']);

// ---------------------------------------------------------------- HR positions for the mock
/** @type {Record<string, any>} */
const GRADE_BAND = { G3: 'cb_band_staff', G5: 'cb_band_specialist', G6: 'cb_band_specialist', G8: 'cb_band_manager', E2: 'cb_band_executive' };
let s6 = head("The bank module's own rows: its budgeted positions, as the HR system mock serves them (module_data, module carbon_bank).");
s6 += upsert('module_data', ['id', 'module', 'client_id', 'key', 'version', 'data'],
  positions.map((p) => { const code = CLIENT_CODE[p.client]; return [id(`hr_position:${p.position_id}`), q(MODULE[code]), cid(code), q(`hr_position:${p.position_id}`), 1,
    jsonb({ id: p.position_id, title: p.title, unit_code: p.org_unit_id, pay_band: GRADE_BAND[p.grade] ?? null, grade: p.grade, budget_ledger_id: p.budget_ledger_id, confidentiality_tier: p.confidentiality_tier, headcount_budget: p.headcount_budget, headcount_filled: p.headcount_filled, status: p.status, opened_on: p.opened_on })]; }),
  ['module', 'client_id', 'key']);

// ---------------------------------------------------------------- a third client: rows and settings only
const tc = fx('third_client');
const T = tc.client.code;
const tUnits = tc.units.map((u) => ({ client: T, code: u.id, name: u.name, kind: u.kind, parent: u.parent ?? null, manager: u.manager }))
  .sort((x, y) => (x.parent ? 1 : 0) - (y.parent ? 1 : 0));
let s7 = head(`A third client (${tc.client.name}): rows and settings only. No module, no core code, no schema change. Not on the sign-in page.`);
s7 += upsert('clients', ['id', 'code', 'name', 'module'], [[cid(T), q(T), q(tc.client.name), q(tc.client.module)]], ['id']);
s7 += upsert('units', ['id', 'client_id', 'code', 'name', 'kind', 'parent_id'], unitRows(tUnits), ['id']);
s7 += upsert('pay_bands', ['id', 'client_id', 'code', 'name', 'rank'], tc.ranks.map((b, i) => [id(`pay_band:${T}:${b.id}`), cid(T), q(b.id), q(b.name), i + 1]), ['id']);
s7 += upsert('users', ['id', 'client_id', 'code', 'name', 'role', 'title', 'pay_top_rank'],
  tc.users.map((u) => [id(`user:${u.id}`), cid(T), q(u.id), q(u.name), q(u.type), q(u.title), u.top_rank ? tc.ranks.length : u.rank]), ['id']);
s7 += `DELETE FROM user_units WHERE user_id IN (${tc.users.map((u) => id(`user:${u.id}`)).join(', ')});\n`;
s7 += upsert('user_units', ['user_id', 'unit_id', 'client_id'], tc.users.flatMap((u) => u.units.map((x) => [id(`user:${u.id}`), uid(T, x), cid(T)])), ['user_id', 'unit_id']);
s7 += upsert('reviewers', ['id', 'client_id', 'unit_id', 'label', 'role', 'mock_address'], reviewerRows(tUnits, () => tc.reviewer_roles[0].role), ['id']);
s7 += upsert('review_routes', ['id', 'client_id', 'unit_id', 'step', 'reviewer_id', 'level'], routeRows(tUnits, () => tc.settings.link_default_level), ['id']);
s7 += upsert('settings', ['id', 'client_id', 'key', 'value'],
  Object.entries({ ...tc.settings, level_hides: SETTINGS.carbon.level_hides, unit_kinds: tc.unit_kinds, reviewer_roles: tc.reviewer_roles, job_ref: tc.job_ref, ...COMMON })
    .map(([k, v]) => [id(`setting:${T}:${k}`), cid(T), q(k), jsonb(v)]), ['client_id', 'key']);
s7 += upsert('sources', ['id', 'client_id', 'name', 'kind'], tc.sources.map((x) => [id(`source:${T}:${x.id}`), cid(T), q(x.label), q(SOURCE_KIND[x.kind] ?? 'other')]), ['id']);
s7 += upsert('tags', ['id', 'client_id', 'name'], tc.tags.map((x) => [id(`tag:${T}:${x.id}`), cid(T), q(x.label)]), ['id']);
s7 += upsert('skill_tags', ['client_id', 'list_version', 'tag_id', 'kind', 'names', 'implies'],
  // the spike list plus the tags the pilots' criteria use (css, frontend, ...): the plain client hires from the same CV pool, so the
  // job texts it takes (and a recruiter's own) can name them; with the spike list alone a must-have such as "3 or more years in
  // frontend development" is a tag the list lacks and no CV can meet it
  [...skill.silico].map(([t, v]) => [cid(T), 1, q(t), q(v.kind), arr(v.names), arr(v.implies)]), ['client_id', 'list_version', 'tag_id']);

// ---------------------------------------------------------------- the modules of each client
/** @type {Record<string, {module: string, settings: Record<string, any>}[]>} */
const clientModules = fx('modules').clients;
let s8 = head('The modules each client has, in the order the loader runs them (client_modules). A client with no row has no module.');
s8 += upsert('client_modules', ['id', 'client_id', 'module', 'position', 'settings', 'enabled'],
  Object.entries(clientModules).flatMap(([code, list]) => list.map((m, i) => [id(`client_module:${code}:${m.module}`), cid(code), q(m.module), i + 1, jsonb(m.settings ?? {}), 'true'])), ['client_id', 'module']);

let s9 = head('The seed version, for meta and the reset event.');
s9 += `UPDATE meta SET seed_version = ${q(SEED_VERSION)} WHERE id = 1;\n`;

const out = new URL('db/seed/', root);
mkdirSync(out, { recursive: true });
/** @type {Record<string, any>} */
const files = { '010_clients.sql': s1, '020_users.sql': s2, '030_settings.sql': s3, '040_skill_tags.sql': s4, '050_jobs.sql': s5, '060_hr_positions.sql': s6, '070_third_client.sql': s7, '075_modules.sql': s8, '090_meta.sql': s9 };
for (const [n, s] of Object.entries(files)) writeFileSync(new URL(n, out), s);
console.log(`wrote ${Object.keys(files).length} files; jobs ${jobs.length}, criteria ${crit.length}, skill tags carbon ${skill.carbon.size} silico ${skill.silico.size}`);
