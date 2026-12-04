// Builds src/fake/data.json from the test-data fixtures, in the shapes of .agents/docs/architecture/api.md.
// Run by hand when the fixtures change: node scripts/make-fake.mjs
// The output is committed, so the Docker build never needs ../fixtures.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const fx = join(here, '..', '..', 'fixtures');
const read = (p) => JSON.parse(readFileSync(join(fx, p), 'utf8'));
const { TAGS, CERTS } = await import('file:///' + join(fx, 'cvs', 'lib', 'data.mjs').replace(/\\/g, '/'));

const manifest = read('cvs/manifest.json').files;
const jobsFx = read('jobs/jobs.json').jobs;
const users = read('seed/users.json').users;
const clientsFx = read('seed/clients.json').clients;
const pods = read('seed/pods.json');
const positions = read('seed/positions.json').positions;
const sourcesFx = read('seed/sources.json').sources;
const tagsFx = read('seed/tags.json').tags;
const templatesFx = read('seed/job_templates.json').templates;
const payBands = read('seed/pay_bands.json');

const uuid = (s) => {
  const h = createHash('sha1').update(s).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
let seed = 20261204;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

const NOW = Date.parse('2026-12-04T09:20:00Z');
const iso = (ms) => new Date(ms).toISOString();
const minutesAgo = (m) => iso(NOW - m * 60000);

const CLIENT = { bank: 'ten_carbon_bank', silico: 'ten_silico_vn' };
const clientInfo = {
  // job_ref and unit_kinds as the session sends them (core pass, round 002); accent and logo from the client's brand setting.
  ten_carbon_bank: { code: 'carbon-bank', name: 'Carbon Bank', next_stage_label: 'Ready for HR', link_levels: ['masked'], accent: '#1F6F5C', logo: 'carbon_bank', job_ref: { label: 'Budgeted position', required: true, lookup: true }, unit_kinds: pods.unit_kinds.ten_carbon_bank },
  ten_silico_vn: { code: 'silico', name: 'Silico', next_stage_label: 'Interview', link_levels: ['anonymous'], accent: '#3B5BDB', logo: 'silico', job_ref: null, unit_kinds: pods.unit_kinds.ten_silico_vn },
};

// ---------- units, sources, tags ----------
// Each unit carries its kind, the client's word for it (unit_kinds) and the unit above it (parent_id), as the session sends them.
/** @param {string} client @param {string} kind */
const kindWords = (client, kind) => {
  const k = pods.unit_kinds[client].find((/** @type {{kind: string}} */ x) => x.kind === kind);
  return { kind_label: k.word, kind_label_plural: k.plural };
};
const units = {
  ten_carbon_bank: pods.org_units
    .filter((u) => u.client === 'ten_carbon_bank')
    .map((u) => ({ id: uuid(u.id), name: u.name, kind: u.kind, parent_id: u.parent ? uuid(u.parent) : null, ...kindWords(u.client, u.kind), key: u.id })),
  ten_silico_vn: pods.pods.map((p) => ({ id: uuid(p.id), name: `${p.name} (${p.end_client})`, kind: p.kind || 'pod', parent_id: null, ...kindWords(p.client, p.kind || 'pod'), key: p.id })),
};
const unitByKey = Object.fromEntries([...units.ten_carbon_bank, ...units.ten_silico_vn].map((u) => [u.key, u]));
const sources = {};
for (const s of sourcesFx) (sources[s.client] ||= []).push({ id: uuid(s.client + s.id), name: s.label, key: s.id });
const tags = {};
for (const t of tagsFx) (tags[t.client] ||= []).push({ id: uuid(t.id), name: t.label });

// ---------- users and sessions ----------
const roleOf = (t) => (t === 'recruiter' || t === 'pod_recruiter' ? 'recruiter' : t === 'admin' ? 'admin' : 'manager');
const sessionUsers = users
  .filter((u) => u.type !== 'reviewer')
  .map((u) => {
    const scope = u.org_units || u.pods;
    const all = units[u.client];
    const mine = scope === 'all' ? all : all.filter((x) => scope.includes(x.key));
    const bandsSeen = u.client === 'ten_carbon_bank' ? (payBands.who_sees[u.type] || payBands.who_sees.recruiter) : null;
    const top = bandsSeen ? payBands.bands.find((b) => b.id === bandsSeen[bandsSeen.length - 1]).name : null;
    return {
      code: u.id.replace(/^u_/, '').replace(/_/g, '-'),
      name: u.name,
      role: roleOf(u.type),
      title: u.title,
      primary: !!u.sign_in,
      client_key: u.client,
      unit_keys: mine.map((x) => x.key),
      pay_bands: bandsSeen,
      session: {
        user: { code: u.id.replace(/^u_/, '').replace(/_/g, '-'), name: u.name, role: roleOf(u.type), title: u.title },
        client: clientInfo[u.client],
        units: mine.map(({ key, ...u }) => u),
        pay_top: top,
        idle_minutes: u.client === 'ten_carbon_bank' ? 15 : 30,
      },
    };
  });

// ---------- CV helpers ----------
const nameOf = (cv) => (cv.planted.find((p) => p.kind === 'name') || cv.planted.find((p) => p.kind === 'name_ascii') || {}).value || fileName(cv).replace(/.[a-z]+$/i, '').replace(/^(CV|Resume)[_ -]*/i, '').replace(/[_-]+/g, ' ').replace(/ (resume|cv|2026|moi)$/gi, '');
const tagLabel = (tag) => {
  const t = TAGS[tag];
  if (t) return t[0].charAt(0).toUpperCase() + t[0].slice(1);
  if (CERTS && CERTS[tag]) return Array.isArray(CERTS[tag]) ? CERTS[tag][0] : String(CERTS[tag]);
  return tag.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
};
const factKey = (kind) => ({ certificate: 'cert', language: 'lang' }[kind] || kind);
const quoteOf = (fact) => {
  if (!fact || !fact.evidence || !fact.evidence.length) return null;
  // The line as it stands in the CV: the first evidence, in the CV's own language.
  const e = fact.evidence[0];
  return { page: e.page || 1, text: e.quote };
};
const tagCount = {};
for (const cv of manifest) for (const f of cv.facts || []) tagCount[f.tag] = (tagCount[f.tag] || 0) + 1;
// The one memorable line (the read call writes it in the real product): where they work and their two rarest skills.
const shortLine = (cv) => {
  const fs2 = cv.facts.filter((x) => (x.kind === 'skill' || x.kind === 'cert') && x.status === 'full').sort((a, b) => tagCount[a.tag] - tagCount[b.tag] || a.tag.localeCompare(b.tag));
  if (!fs2.length) return null;
  const kind = cv.client === 'bank' ? ['a commercial bank', 'a joint-stock bank', 'a finance company'] : ['a software company', 'a payments start-up', 'an outsourcing firm'];
  const where = kind[(cv.id.charCodeAt(cv.id.length - 1) + cv.id.length) % 3];
  const since = 2026 - Math.min(cv.domain_years || 2, 4);
  const sk = fs2.slice(0, 2).map((f) => tagLabel(f.tag).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()));
  const lead = (cv.role_title || 'Works').replace(/^./, (c) => c.toUpperCase());
  return `${lead} at ${where} since ${since}. Known for ${sk.join(' and ')}.`;
};
const fileName = (cv) => cv.file.split('/').pop().replace(/^(cb|si)-\d+_/, '');
const bytes = (cv) => cv.bytes || 180000;

function judge(cv, c) {
  const f = cv.facts.find((x) => x.id === `${factKey(c.kind)}:${c.tag}`);
  if (!f || f.status === 'absent') return { result: 'not_found', quote: null };
  if (c.kind === 'years') {
    const y = f.exact ?? f.value ?? 0;
    return { result: y >= c.level ? 'met' : y > 0 ? 'partly' : 'not_found', quote: quoteOf(f), years: y };
  }
  if (c.kind === 'language') {
    const lv = f.value ?? 2;
    return { result: lv >= (c.level || 2) ? 'met' : 'partly', quote: quoteOf(f) };
  }
  return { result: f.status === 'full' ? 'met' : 'partly', quote: quoteOf(f) };
}
function bandOf(results, criteria, half = 0.5) {
  const must = criteria.map((c, i) => [c, results[i]]).filter(([c]) => c.must);
  const nice = criteria.map((c, i) => [c, results[i]]).filter(([c]) => !c.must);
  if (must.some(([, r]) => r.result === 'not_found')) return 'low';
  if (must.some(([, r]) => r.result === 'partly')) return 'partial';
  const met = nice.filter(([, r]) => r.result === 'met').length;
  return met >= Math.ceil(half * nice.length) ? 'strong' : 'good';
}

// ---------- jobs ----------
const jobPlan = {
  cb_teller: { status: 'confirmed', screened: true, by: 'Khanh Bui' },
  cb_risk: { status: 'confirmed', screened: true, by: 'Khanh Bui' },
  cb_ops: { status: 'confirmed', screened: 'running', by: 'Khanh Bui' },
  cb_branch_mgr: { status: 'draft', criteria_state: 'drafted' },
  cb_treasury_head: { status: 'confirmed', screened: true, by: 'Thao Vu' },
  cb_aml: { status: 'draft', criteria_state: 'drafting' },
  si_backend_go: { status: 'confirmed', screened: true, by: 'Trần Quang Huy' },
  si_frontend_react: { status: 'confirmed', screened: true, by: 'Nguyễn Hà My' },
  si_qa: { status: 'confirmed', screened: 'running', by: 'Nguyễn Hà My' },
  si_devops: { status: 'confirmed', screened: true, by: 'Lê Thanh Vân' },
  si_data: { status: 'draft', criteria_state: 'drafted' },
  si_architect: { status: 'confirmed', screened: true, by: 'Nguyễn Hà My' },
};
const related = {
  teller: ['teller', 'branch_manager', 'ops'],
  risk: ['risk', 'compliance', 'ops'],
  ops: ['ops', 'teller', 'risk'],
  branch_manager: ['branch_manager', 'teller'],
  executive: ['executive', 'risk'],
  compliance: ['compliance', 'risk'],
  backend: ['backend', 'architect', 'data'],
  frontend: ['frontend', 'backend'],
  qa: ['qa', 'frontend', 'backend'],
  devops: ['devops', 'backend', 'architect'],
  data: ['data', 'backend'],
  architect: ['architect', 'backend', 'devops'],
};

const jobs = [];
const applications = {}; // job id -> rows
const quick = {}; // cv id -> quick look (without on_jobs, filled later)
const runs = [];
const runItems = {};
const events = [];
const cvClient = {};

const cvId = (cv) => uuid('cv' + cv.id);
const personId = (cv) => uuid('person' + (cv.person_id || cv.id));

const posUnit = Object.fromEntries(positions.map((p) => [p.position_id, p.org_unit_id]));
let evNo = 0;
const ev = (o) => events.push({ id: uuid('ev' + evNo++), ...o });

for (const jf of jobsFx) {
  const clientKey = CLIENT[jf.client];
  const plan = jobPlan[jf.id];
  const unitKey = jf.pod || posUnit[jf.position_id];
  const unit = unitByKey[unitKey];
  const id = uuid('job' + jf.id);
  const crit = jf.confirmed_criteria.map((c, i) => ({
    id: uuid(`crit${jf.id}${i}`),
    position: i + 1,
    must: c.must,
    kind: c.kind,
    tag: c.tag,
    any_of: [],
    level: c.level == null ? '' : c.kind === 'language' ? ['', 'basic', 'working', 'fluent', 'native'][c.level] : String(c.level),
    text: jf.language === 'vi' && clientKey === 'ten_carbon_bank' ? c.text_vi : c.text_en,
    drafted_by: 'ai',
    edited: i === 2 && plan.status === 'confirmed',
    _lv: c.level,
  }));
  const job = {
    id,
    title: jf.title,
    unit: { id: unit.id, name: unit.name },
    external_ref: jf.position_id || null,
    level: jf.level,
    place: jf.place,
    pay_band: jf.pay_band ? payBands.bands.find((b) => b.id === jf.pay_band).name : null,
    made_from: jf.format === 'txt' ? 'text' : 'file',
    status: plan.status,
    criteria_state: plan.criteria_state || 'drafted',
    nice_half: 0.5,
    confirmed: plan.status === 'confirmed' ? { role: 'recruiter', name: plan.by, at: minutesAgo(60 * 24 * (3 + (jobs.length % 4))) } : null,
    criteria: plan.criteria_state === 'drafting' ? [] : crit.map(({ _lv, ...c }) => c),
    counts: { cvs: 0, shortlisted: 0, by_band: { strong: 0, good: 0, partial: 0, low: 0, none: 0 }, by_source: [] },
    tags: [],
    note_count: 0,
    _client: clientKey,
    _unit: unitKey,
    _payband: jf.pay_band,
    _created: minutesAgo(60 * 24 * (6 + (jobs.length % 5))),
  };
  jobs.push(job);
  ev({ at: job._created, name: 'job.made', actor_kind: 'user', actor_role: 'recruiter', job_id: id, details: { made_from: job.made_from }, _client: clientKey, _unit: unitKey });
  if (job.criteria_state === 'drafted') ev({ at: iso(Date.parse(job._created) + 40000), name: 'criteria.drafted', actor_kind: 'system', actor_role: 'ai', job_id: id, details: { count: crit.length, must_count: crit.filter((c) => c.must).length, reused: false }, _client: clientKey, _unit: unitKey });
  if (job.confirmed) ev({ at: job.confirmed.at, name: 'criteria.confirmed', actor_kind: 'user', actor_role: 'recruiter', job_id: id, details: { count: crit.length, must_count: crit.filter((c) => c.must).length, edited_count: 1 }, _client: clientKey, _unit: unitKey });
  if (!plan.screened) continue;

  // Which CVs were uploaded onto this job
  const pool = manifest.filter((cv) => cv.client === jf.client);
  const rel = related[jf.role_family];
  let picked = pool.filter((cv) => cv.role && rel.includes(cv.role));
  if (jf.role_family !== 'executive') picked = picked.filter((cv) => cv.pay_band !== 'cb_band_executive');
  const specials = jf.id === 'cb_teller' ? ['cb-047', 'cb-048', 'cb-049', 'cb-050'] : jf.id === 'si_backend_go' ? ['si-049', 'si-050'] : [];
  picked = picked.filter((cv) => !cv.flags.includes('same_person_other_file') && !cv.flags.includes('exact_duplicate_file'));
  picked = [...picked, ...pool.filter((cv) => specials.includes(cv.id))];
  const running = plan.screened === 'running';

  // Runs: one per batch (source)
  const byBatch = [1, 2, 3].map((b) => picked.filter((cv) => cv.batch === b));
  const runBase = NOW - (running ? 0 : 60000 * 60 * (20 + jobs.length * 3));
  const rows = [];
  byBatch.forEach((batch, bi) => {
    if (!batch.length) return;
    const runId = uuid(`run${jf.id}${bi}`);
    const src = sources[clientKey].find((s) => s.key === batch[0].source.id);
    const isLive = running && bi === 2;
    const start = running ? NOW - (bi === 2 ? 4 : 30 - bi * 10) * 60000 : runBase + bi * 25 * 60000;
    const items = [];
    let skipped = 0, failed = 0, aiCalls = 0, cost = 0;
    batch.forEach((cv, n) => {
      const bad = cv.flags.includes('bad_file');
      const dupFile = cv.flags.includes('exact_duplicate_file');
      const item = {
        no: n + 1,
        stage: 'done',
        outcome: 'ok',
        file_kind: cv.format === 'docx' ? 'word' : cv.format === 'bad' ? 'unknown' : 'pdf',
        bytes_size: bytes(cv),
        pages: cv.pages || null,
        cv: bad ? null : { id: cvId(cv), file_name: fileName(cv) },
      };
      if (bad) {
        item.outcome = cv.expected_result?.startsWith('Refused') ? 'refused' : 'failed';
        item.fail_code = cv.bytes === 0 ? 'empty_file' : cv.expected_result?.includes('not a PDF') ? 'wrong_type' : 'cut_off_pdf';
        item.message = cv.bytes === 0 ? 'The file is empty. Ask for the CV again.' : cv.expected_result?.includes('not a PDF') ? 'This is not a PDF or Word file. Ask for a PDF.' : 'The PDF is cut off and could not be read. Ask for the file again.';
        item.cv = { id: null, file_name: fileName(cv) };
        item.stage = 'received';
        failed++;
      } else if (dupFile) {
        item.outcome = 'skipped_duplicate';
        item.message = 'The same file is already on this job.';
        skipped++;
      }
      if (isLive && !bad) {
        const st = ['done', 'done', 'screened', 'identity_hidden', 'read', 'received'];
        item.stage = n < 3 ? 'done' : st[Math.min(5, Math.floor((n - 1) / 1.6))];
        if (item.stage !== 'done') item.outcome = null;
      }
      items.push(item);
      if (!bad && !dupFile && item.stage === 'done') {
        aiCalls += 1 + Math.round(crit.length / 3);
        cost += 0.00057 + 0.00015 * Math.round(crit.length / 3);
      }
    });
    runItems[runId] = items;
    const stageCount = (s) => items.filter((it) => it.outcome !== 'failed' && it.outcome !== 'refused' && ['received', 'read', 'identity_hidden', 'screened', 'done'].indexOf(it.stage) >= ['received', 'read', 'identity_hidden', 'screened', 'done'].indexOf(s)).length;
    const run = {
      id: runId,
      kind: 'upload',
      job: { id, title: job.title },
      source: { id: src.id, name: src.name },
      by: { role: 'recruiter', name: plan.by },
      started_at: iso(start),
      ended_at: isLive ? null : iso(start + (90 + batch.length * 9) * 1000),
      stage: isLive ? 'read' : 'done',
      status: isLive ? 'running' : 'done',
      total: items.length,
      stages: { received: stageCount('received'), read: stageCount('read'), identity_hidden: stageCount('identity_hidden'), screened: stageCount('screened'), done: stageCount('done') },
      skipped,
      failed,
      ai_calls: aiCalls,
      cost_usd: +cost.toFixed(4),
      _client: clientKey,
      _unit: unitKey,
      _consent: batch[0].consent_time,
    };
    if (isLive) {
      const s = run.stages;
      run.stage = s.done === s.received ? 'done' : s.screened < s.identity_hidden ? 'screened' : s.identity_hidden < s.read ? 'identity_hidden' : 'read';
    }
    runs.push(run);
    ev({ at: run.started_at, name: 'run.received', actor_kind: 'user', actor_role: 'recruiter', run_id: runId, job_id: id, details: { kind: 'upload', source_id: src.id, files: items.length }, _client: clientKey, _unit: unitKey });

    batch.forEach((cv, n) => {
      const it = items[n];
      const t = start + (20 + n * 7) * 1000;
      if (it.outcome === 'refused' || it.outcome === 'failed') {
        ev({ at: iso(t), name: it.outcome === 'refused' ? 'upload.refused' : 'cv.failed', stage: 'received', actor_kind: 'system', actor_role: 'jobs', run_id: runId, job_id: id, item_no: it.no, details: { reason: it.fail_code }, _client: clientKey, _unit: unitKey });
        return;
      }
      if (it.outcome === 'skipped_duplicate') {
        ev({ at: iso(t), name: 'cv.duplicate_skipped', stage: 'received', actor_kind: 'system', actor_role: 'jobs', run_id: runId, job_id: id, item_no: it.no, subject: { cv_id: cvId(cv), name: nameOf(cv) }, details: { reason: 'same_file' }, _client: clientKey, _unit: unitKey });
        return;
      }
      const stIdx = ['received', 'read', 'identity_hidden', 'screened', 'done'].indexOf(it.stage);
      const subj = { cv_id: cvId(cv), name: nameOf(cv) };
      if (stIdx >= 1) {
        const img = cv.flags.includes('image_only_page') ? 1 : 0;
        ev({ at: iso(t + 4000), name: 'cv.read', stage: 'read', actor_kind: 'system', actor_role: 'jobs', run_id: runId, job_id: id, item_no: it.no, subject: subj, details: { file_kind: it.file_kind, pages_found: cv.pages, pages_read: cv.pages - img, pages_image: img, pages_unreadable: 0 }, _client: clientKey, _unit: unitKey });
      }
      if (stIdx >= 2) {
        const count = (k) => cv.planted.filter((p) => p.kind === k || (k === 'name' && p.kind === 'name_ascii')).length;
        ev({ at: iso(t + 5000), name: 'cv.identity_hidden', stage: 'identity_hidden', actor_kind: 'system', actor_role: 'jobs', run_id: runId, job_id: id, item_no: it.no, subject: subj, details: { name: count('name'), email: count('email'), phone: count('phone'), id_number: count('id_number'), link: count('profile_link'), address: count('address'), birth_date: count('date_of_birth'), employer: count('employer'), scan_ok: true }, _client: clientKey, _unit: unitKey });
      }
      if (stIdx >= 3) {
        const results = crit.map((c) => judge(cv, { ...c, level: c._lv }));
        const band = bandOf(results, crit);
        ev({ at: iso(t + 9000), name: 'cv.scored', stage: 'screened', actor_kind: 'system', actor_role: 'ai', run_id: runId, job_id: id, item_no: it.no, subject: subj, details: { band, model: 'claude-haiku-5-5', input_tokens: 1800 + n * 13, output_tokens: 140 + n, cost_usd: 0.00102, reused: false, judge_calls: Math.round(crit.length / 3) }, _client: clientKey, _unit: unitKey });
      }
      if (stIdx < 3) return;
      cvClient[cv.id] = clientKey;
      const results = crit.map((c) => judge(cv, { ...c, level: c._lv }));
      const band = bandOf(results, crit);
      const appId = uuid(`app${jf.id}${cv.id}`);
      const cvTags = rnd() < 0.25 ? [tags[clientKey][Math.floor(rnd() * tags[clientKey].length)]] : [];
      rows.push({
        id: appId,
        card: {
          cv_id: cvId(cv),
          person_id: personId(cv),
          name: nameOf(cv),
          title: cv.role_title,
          years: cv.domain_years ?? null,
          short_line: shortLine(cv),
          tags: cvTags,
          instruction_flag: false,
        },
        band,
        person_band: null,
        decision: null,
        status: 'screened',
        shortlisted: false,
        missing_musts: results.filter((r, i) => crit[i].must && r.result === 'not_found').length,
        not_checked: 0,
        results: results.map((r, i) => ({ criterion_id: crit[i].id, result: r.result, quote: r.quote ? { line_id: `p${r.quote.page}.0${(i % 9) + 1}`, page: r.quote.page, text: r.quote.text } : null })),
        sources: [src.name].concat(cv.id === 'cb-005' ? ['Job board B'] : cv.id === 'si-009' ? ['Referral'] : []),
        note_count: 0,
        reused: false,
        actions: ['move_next', 'move_up', 'reject', 'shortlist', 'note', 'tag', 'open_original', 'erase'],
        _order: n,
        _batch: bi,
      });

      // Quick look
      const img = cv.flags.includes('image_only_page');
      quick[cvId(cv)] = {
        card: rows[rows.length - 1].card,
        person: {
          id: personId(cv),
          name: nameOf(cv),
          sources: [{ name: src.name, consent_at: new Date(cv.consent_time).toISOString() }].concat(cv.id === 'cb-005' ? [{ name: 'Job board B', consent_at: '2026-11-12T03:10:00.000Z' }] : []),
          cv_count: cv.id === 'cb-005' || cv.id === 'si-009' ? 2 : 1,
        },
        pages_total: cv.pages,
        pages: Array.from({ length: cv.pages }, (_, i) => ({ page: i + 1, status: img && i === cv.pages - 1 ? 'image' : 'text' })),
        roles: makeRoles(cv),
        facts: cv.facts
          .filter((f) => f.status !== 'absent')
          .map((f) => ({ kind: f.kind === 'cert' ? 'certificate' : f.kind === 'lang' ? 'language' : f.kind, tag: f.tag, tag_name: tagLabel(f.tag), level: f.kind === 'years' ? String(f.value) : f.kind === 'lang' ? ['', 'basic', 'working', 'fluent', 'native'][f.value || 2] : f.value ? String(f.value) : '', status: f.status === 'full' ? 'found' : 'partly', quotes: (f.evidence || []).slice(0, 2).map((e, k) => ({ line_id: `p${e.page || 1}.${String(k + 3).padStart(2, '0')}`, page: e.page || 1, text: e.quote })) })),
        on_jobs: [],
        file: { name: fileName(cv), kind: cv.format === 'docx' ? 'word' : 'pdf', bytes_size: bytes(cv) },
        _client: clientKey,
        _payband: cv.pay_band,
        _fence: cv.flags.includes('fenced_to_one_pod') ? 'pod_us_core' : null,
      };
    });
  });

  // A decision or two, so both values show on the list
  const strongs = rows.filter((r) => r.band === 'partial');
  if (strongs[0]) Object.assign(strongs[0], { person_band: 'good', decision: null });
  const lows = rows.filter((r) => r.band === 'low');
  if (lows[1]) Object.assign(lows[1], { decision: 'reject' });

  applications[id] = rows;
  for (const r of rows) {
    job.counts.cvs++;
    job.counts.by_band[r.band || 'none']++;
  }
  const bySrc = {};
  for (const r of rows) for (const s of r.sources) bySrc[s] = (bySrc[s] || 0) + 1;
  job.counts.by_source = Object.entries(bySrc).map(([name, count]) => ({ source_id: sources[clientKey].find((s) => s.name === name).id, name, count }));
}

function makeRoles(cv) {
  const kind = cv.client === 'bank' ? ['a commercial bank', 'a joint-stock bank', 'a finance company'] : ['a software company', 'a payments start-up', 'an outsourcing firm'];
  const yrs = cv.domain_years || 2;
  const end = 2026;
  const r = [{ title: cv.role_title, employer_kind: kind[0], start: `${end - Math.min(yrs, 4)}-03`, end: 'present', tags: cv.facts.filter((f) => f.kind === 'skill').slice(0, 3).map((f) => tagLabel(f.tag)) }];
  if (yrs > 4) r.push({ title: cv.role_title.replace(/^(Senior|Staff|Lead|Principal)\s+/, ''), employer_kind: kind[1], start: `${end - yrs}-07`, end: `${end - Math.min(yrs, 4)}-02`, tags: cv.facts.filter((f) => f.kind === 'skill').slice(3, 5).map((f) => tagLabel(f.tag)) });
  return r;
}

// on_jobs for quick looks
for (const job of jobs) for (const r of applications[job.id] || []) {
  const q = quick[r.card.cv_id];
  if (q) q.on_jobs.push({ application_id: r.id, job: { id: job.id, title: job.title }, band: r.band, status: r.decision === 'reject' ? 'rejected' : 'screened' });
}

// A rescreen run (step 7) and the AI runs (step 8)
const teller = jobs.find((j) => j.title.startsWith('Giao dịch viên'));
const backend = jobs.find((j) => j.title.startsWith('Backend Engineer'));
for (const [job, client, who] of [[teller, 'ten_carbon_bank', 'Khanh Bui'], [backend, 'ten_silico_vn', 'Trần Quang Huy']]) {
  const n = job.counts.cvs;
  runs.push({ id: uuid('rescreen' + job.id), kind: 'rescreen', job: { id: job.id, title: job.title }, source: null, by: { role: 'recruiter', name: who }, started_at: minutesAgo(95), ended_at: minutesAgo(94), stage: 'done', status: 'done', total: n, stages: { received: n, read: n, identity_hidden: n, screened: n, done: n }, skipped: 0, failed: 0, ai_calls: 0, cost_usd: 0, _client: client, _unit: job._unit });
  ev({ at: minutesAgo(94), name: 'run.repeated', actor_kind: 'user', actor_role: 'recruiter', job_id: job.id, details: { reused: n, new_calls: 0 }, _client: client, _unit: job._unit });
  runs.push({ id: uuid('golden' + client), kind: 'golden', job: null, source: null, by: { role: 'admin', name: 'AI check' }, started_at: minutesAgo(60 * 30), ended_at: minutesAgo(60 * 29), stage: 'done', status: 'done', total: 30, stages: { received: 30, read: 30, identity_hidden: 30, screened: 30, done: 30 }, skipped: 0, failed: 0, ai_calls: 30, cost_usd: 0.84, _client: client, _unit: null });
  runs.push({ id: uuid('eval1' + client), kind: 'eval', job: null, source: null, by: { role: 'admin', name: 'AI check' }, started_at: minutesAgo(60 * 26), ended_at: minutesAgo(60 * 26 - 6), stage: 'done', status: 'done', total: 30, stages: { received: 30, read: 30, identity_hidden: 30, screened: 30, done: 30 }, skipped: 0, failed: 0, ai_calls: 41, cost_usd: 0.031, _client: client, _unit: null });
  runs.push({ id: uuid('eval2' + client), kind: 'eval', job: null, source: null, by: { role: 'admin', name: 'AI check' }, started_at: minutesAgo(60 * 5), ended_at: null, stage: 'screened', status: 'failed', total: 30, stages: { received: 30, read: 30, identity_hidden: 30, screened: 12, done: 12 }, skipped: 0, failed: 18, ai_calls: 14, cost_usd: 0.011, _client: client, _unit: null });
}
runs.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));

// Filter and decision events
for (const job of [teller, backend]) {
  const rows = applications[job.id];
  ev({ at: minutesAgo(80), name: 'list.filtered', actor_kind: 'user', actor_role: 'recruiter', job_id: job.id, details: { keys: ['band'], shown: job.counts.by_band.strong, ai_calls_added: 0 }, _client: job._client, _unit: job._unit });
  const rej = rows.find((r) => r.decision === 'reject');
  if (rej) ev({ at: minutesAgo(70), name: 'application.decided', actor_kind: 'user', actor_role: 'recruiter', job_id: job.id, subject: { cv_id: rej.card.cv_id, name: rej.card.name }, details: { field: 'decision', old: null, new: 'reject', reason_chars: 46 }, _client: job._client, _unit: job._unit });
  const up = rows.find((r) => r.person_band);
  if (up) ev({ at: minutesAgo(66), name: 'application.decided', actor_kind: 'user', actor_role: 'recruiter', job_id: job.id, subject: { cv_id: up.card.cv_id, name: up.card.name }, details: { field: 'band', old: up.band, new: up.person_band, reason_chars: 38 }, _client: job._client, _unit: job._unit });
}
ev({ at: minutesAgo(40), name: 'access.blocked', actor_kind: 'user', actor_role: 'manager', details: { reason: 'pay_band', target_kind: 'cv' }, _client: 'ten_carbon_bank', _unit: 'ou_cb_retail_td' });
ev({ at: minutesAgo(38), name: 'access.blocked', actor_kind: 'user', actor_role: 'recruiter', details: { reason: 'fence', target_kind: 'cv' }, _client: 'ten_silico_vn', _unit: 'pod_eu_fintech' });
events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

// Cost per client
const cost = {};
for (const ck of Object.keys(clientInfo)) {
  const mine = runs.filter((r) => r._client === ck);
  const upl = mine.filter((r) => r.kind === 'upload' || r.kind === 'rescreen');
  const spent = mine.reduce((s, r) => s + r.cost_usd, 0);
  const cvs = upl.reduce((s, r) => s + r.stages.done, 0);
  const uplCost = upl.reduce((s, r) => s + r.cost_usd, 0);
  cost[ck] = {
    limit_usd: 10,
    warn_usd: 8,
    spent_usd: +spent.toFixed(4),
    held_usd: 0.02,
    hard_cap_usd: 10,
    outside_product_usd: 0.0074,
    per_cv_usd: +(uplCost / Math.max(1, cvs)).toFixed(5),
    runs: upl.map((r) => ({ run_id: r.id, job_title: r.job.title, cvs: r.stages.done, ai_calls: r.ai_calls, cost_usd: r.cost_usd, per_cv_usd: r.stages.done ? +(r.cost_usd / r.stages.done).toFixed(5) : 0 })),
    quoted_old_system: { usd_per_run: 4.12, label: 'quoted' },
  };
}

const aiCheck = {
  pass_line_pct: 60,
  golden: { pairs: 60, model: 'claude-opus-5-5', cost_usd: 1.68, stored_at: minutesAgo(60 * 29) },
  rounds: [
    { round: 1, at: minutesAgo(60 * 26), what_changed: 'First prompt, tags only', pairs: 60, same_band_pct: 58, within_one_pct: 88, per_criterion_pct: 81, hidden_kept: 3, hidden_total: 4, cost_usd: 0.062 },
    { round: 2, at: minutesAgo(60 * 20), what_changed: 'Years counted by code, not the AI', pairs: 60, same_band_pct: 67, within_one_pct: 93, per_criterion_pct: 86, hidden_kept: 4, hidden_total: 4, cost_usd: 0.058 },
  ],
};

const templates = templatesFx.map((t) => ({ id: uuid(t.id), title: t.title, level: t.level, criteria_count: t.criteria.length, _client: CLIENT[t.client], _key: t.id }));
const templateCriteria = Object.fromEntries(templatesFx.map((t) => [uuid(t.id), t.criteria]));
const hrPositions = positions.filter((p) => p.status === 'budgeted').map((p) => ({ id: p.position_id, title: p.title, unit_id: unitByKey[p.org_unit_id].id, grade: p.grade, open: p.headcount_budget - p.headcount_filled }));

// The CV library: every CV of the client that was read, plus the executive ones on the treasury job
const library = Object.values(quick).map((q) => ({ ...q.card, _client: q._client, _payband: q._payband, _fence: q._fence, _jobs: q.on_jobs.map((o) => o.job.id) }));

// Fake job texts for "made from text"
const out = {
  now: iso(NOW),
  users: sessionUsers,
  units,
  sources,
  tags,
  templates,
  template_criteria: templateCriteria,
  hr_positions: hrPositions,
  jobs,
  applications,
  quick,
  library,
  runs,
  run_items: runItems,
  events,
  cost,
  ai_check: aiCheck,
};
mkdirSync(join(here, '..', 'src', 'fake'), { recursive: true });
writeFileSync(join(here, '..', 'src', 'fake', 'data.json'), JSON.stringify(out));
console.log('jobs', jobs.length, 'runs', runs.length, 'events', events.length, 'cvs', library.length, 'bytes', JSON.stringify(out).length);
for (const j of jobs) console.log(j.title, j.status, j.criteria_state, JSON.stringify(j.counts.by_band));
