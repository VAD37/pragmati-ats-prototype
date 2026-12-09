// Fills the product with its first jobs and CVs through its own routes, as each client's one recruiter
// (the user the client's setting sign_in_user names; DONE@d995f05 default 60).
// Per client: sign in, make 2 jobs from the job texts in fixtures/jobs/, wait for the drafted criteria, confirm,
// start one run, upload 20 CVs from fixtures/cvs/, close it, wait until it is done, read the screened list.
// One line per step. Exits 1 on the first failure.
// Safe to run again for a client it stopped on: a job already made (same title, same unit) is reused, an upload
// is skipped when the job already holds CVs (a run still going is waited for), tags are reused, and a shortlist
// already sent is left as it is. A run that stopped half way is finished by the next run of this script.
//
//   node scripts/seed-demo.mjs [base URL]        default http://localhost:8080
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';

const BASE = (process.argv[2] || 'http://localhost:8080').replace(/\/$/, '');
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));
const json = (p) => JSON.parse(read(p).toString('utf8'));
const md5id = (s) => {
  const h = createHash('md5').update(s).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RUN_CVS = 20;
const TAGS = ['Call first', 'Speaks English', 'Can start now'];
const TAGGED_CVS = 8;
const WAIT_DRAFT_S = 120;
const WAIT_RUN_S = 600;

// The two jobs per client: text files, so the job is made from pasted text (step 1).
const CLIENTS = [
  { code: 'carbon', fixture: 'bank', lead: 'u_cb_recruiter', name: 'Carbon Bank', jobs: ['cb_ops', 'cb_branch_mgr'] },
  // fence: one person of the 20 CVs is kept to a pod the job is not in (scenario S11-N-SI: the EU recruiter finds 0 rows).
  { code: 'silico', fixture: 'silico', lead: 'u_si_recruiter', name: 'Silico', jobs: ['si_frontend_react', 'si_devops'],
    fence: { cv: 'si-002', unit: 'pod_us_core' } },
  // The plain client (no module): its own units, its own rank, its own source, its own two job texts (fixtures/jobs/northwind.json),
  // and CV files of Silico's that no pilot run holds, so its first job fits some of them and the bands spread.
  { code: 'northwind', fixture: 'silico', lead: 'u_nw_recruiter', name: 'Northwind', jobs: ['nw_platform_engineer', 'nw_test_automation'],
    units: ['nw_store_harbour', 'nw_store_mill'], pay_band: 'nw_rank_store', source: 'careers_page', apart_from: 'silico' },
];

const jobsFx = json('fixtures/jobs/jobs.json');
const jobList = [...(Array.isArray(jobsFx) ? jobsFx : jobsFx.jobs), ...json('fixtures/jobs/northwind.json').jobs];
const manifest = json('fixtures/cvs/manifest.json');
const cvList = Array.isArray(manifest) ? manifest : Object.values(manifest).find(Array.isArray);

// The api answers 503 then 502 for about a minute after a reset (the tables are being made, the proxy has no api yet): wait
// for the health route to say ok with the schema built before the first call, and again try a read that met a gateway error.
async function waitReady(limitS = 240) {
  const t = Date.now();
  let last = '';
  while (Date.now() - t < limitS * 1000) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      const b = r.ok ? await r.json().catch(() => null) : null;
      if (b && b.ok === true && b.schema === 'built') { console.log(`ready       health ok, schema built, after ${Math.round((Date.now() - t) / 1000)} s`); return; }
      last = `${r.status} ${b ? JSON.stringify(b) : ''}`;
    } catch (e) { last = String(e.message || e); }
    await sleep(2000);
  }
  throw new Error(`the api is not ready after ${limitS} s: ${last}`);
}
const GATEWAY = new Set([502, 503, 504]);

const jar = new Map();  // every cookie the product sets: the session and the message box
async function call(method, path, body, raw, cookies = jar) {
  const headers = { 'X-Requested-With': 'app' };
  if (cookies.size) headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  let data;
  if (raw) {
    data = raw.bytes;
    headers['Content-Type'] = 'application/octet-stream';
    headers['X-File-Name'] = encodeURIComponent(raw.name);
  } else if (body !== undefined) {
    data = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }
  let res;
  for (let tries = 0; ; tries++) {   // a read that met a gateway error or a dropped connection is tried again for a minute
    try { res = await fetch(BASE + path, { method, headers, body: data, redirect: 'manual' }); } catch (e) {
      if (method !== 'GET' || tries >= 20) throw e;
      await sleep(3000);
      continue;
    }
    if (method === 'GET' && GATEWAY.has(res.status) && tries < 20) { await res.arrayBuffer(); await sleep(3000); continue; }
    break;
  }
  const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of set) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1));
  }
  const text = await res.text();
  let out = null;
  try { out = text ? JSON.parse(text) : null; } catch { out = text; }
  if (!res.ok) {
    const e = out && out.error ? `${out.error.code}: ${out.error.message}` : `${res.status} ${String(text).slice(0, 120)}`;
    throw new Error(`${method} ${path} -> ${res.status} ${e}`);
  }
  return out;
}

let failed = false;
const t0 = Date.now();
function line(client, step, msg) {
  console.log(`${client.padEnd(11)} ${step.padEnd(14)} ${msg}`);
}

async function seedClient(c) {
  jar.clear();
  const s = await call('POST', '/api/session', { user_code: c.lead });
  // unit counts in the client's own words (unit.kind_label_plural), never a word of this script
  const kinds = new Map();
  for (const u of s.units) kinds.set(u.kind_label_plural, (kinds.get(u.kind_label_plural) || 0) + 1);
  line(c.name, 'sign in', `ok as ${s.user.name} (${s.user.role}): ${[...kinds].map(([w, n]) => `${n} ${w}`).join(', ')}`);

  // The job's id in the client's own system (client.job_ref): a list to pick from when the client has one.
  const ref = s.client.job_ref;
  const positions = (await call('GET', '/api/job-refs')).items;
  line(c.name, 'job refs', ref ? `${ref.label}${ref.required ? ' (required)' : ''}: ${positions.length} to pick from` : 'none kept by this client');

  const made = [];
  const have = (await call('GET', '/api/jobs?limit=200')).items;
  for (const [i, key] of c.jobs.entries()) {
    const fx = jobList.find((j) => j.id === key);
    const text = read(`fixtures/jobs/${fx.file}`).toString('utf8');
    const pos = fx.position_id ? positions.find((p) => p.id === fx.position_id) : null;
    if (fx.position_id && !pos) throw new Error(`${fx.position_id} is not in /api/job-refs`);
    const unit_id = pos ? pos.unit_id : md5id(`unit:${c.code}:${c.units ? c.units[i] : fx.pod}`);
    const before = have.find((/** @type {any} */ j) => j.title === fx.title && j.unit.id === unit_id);
    if (before && before.status === 'confirmed') {
      line(c.name, 'job', `${key}: already made and confirmed, kept`);
      made.push(await call('GET', `/api/jobs/${before.id}`));
      continue;
    }
    let job = before ? await call('GET', `/api/jobs/${before.id}`) : await call('POST', '/api/jobs', {
      made_from: 'text', text, unit_id, title: fx.title, ...(pos ? { external_ref: pos.id } : {}), ...(c.pay_band ? { pay_band: c.pay_band } : {}),
    });
    const t = Date.now();
    while (job.criteria_state === 'drafting' && Date.now() - t < WAIT_DRAFT_S * 1000) {
      await sleep(1000);
      job = await call('GET', `/api/jobs/${job.id}`);
    }
    if (job.criteria_state !== 'drafted' || !job.criteria.length) {
      throw new Error(`job ${key}: criteria ${job.criteria_state}, ${job.criteria.length} lines after ${WAIT_DRAFT_S} s`);
    }
    // The recruiter's check (step 1): a must-have outside the tag list (tag "new:...") cannot be matched to a CV
    // fact, so it becomes a nice-to-have; and 8 must-haves at most, the rule of confirm.
    let n = 0;
    const checked = job.criteria.map((x) => ({ ...x, must: x.must && !String(x.tag).startsWith('new:') && ++n <= 8 }));
    if (checked.some((x, i) => x.must !== job.criteria[i].must)) {
      job = await call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: checked });
    }
    job = await call('POST', `/api/jobs/${job.id}/confirm`);
    line(c.name, 'job', `${key}: ${job.criteria.length} criteria (${job.criteria.filter((x) => x.must).length} must), confirmed${job.pay_band ? `, pay band ${job.pay_band}` : ''}`);
    made.push(job);
  }

  // One run of 20 CVs on the first job, from one source with one consent time (api.md "Runs").
  const job = made[0];
  // CVs for the job's role first (fixtures/jobs/jobs.json role_family), then others, as a real batch would be.
  const family = jobList.find((j) => j.id === c.jobs[0]).role_family;
  const mine = cvList.filter((x) => x.client === c.fixture && !(x.flags || []).includes('bad_file'));
  let picked = [...mine.filter((x) => x.role === family), ...mine.filter((x) => x.role !== family)].slice(0, RUN_CVS);
  if (c.apart_from) {
    // Another client holds its own copies of the same fixture people: an erase of one person for one client would leave
    // a person of that name in the other. This client takes other people (the end of the list), never the same names.
    /** @type {any} */
    const other = CLIENTS.find((x) => x.code === c.apart_from);
    /** @type {any[]} */
    const all = cvList || [];
    const otherFamily = jobList.find((/** @type {any} */ j) => j.id === other.jobs[0]).role_family;
    const theirs = all.filter((x) => x.client === other.fixture && !(x.flags || []).includes('bad_file'));
    const used = new Set([...theirs.filter((x) => x.role === otherFamily), ...theirs.filter((x) => x.role !== otherFamily)].slice(0, RUN_CVS).map((x) => x.id));
    picked = [...mine].reverse().filter((x) => !used.has(x.id) && x.role !== 'data').slice(0, RUN_CVS);   // the data role stays free: the API tests upload those files as new
  }
  const counts = {};
  for (const x of picked) counts[x.source.id] = (counts[x.source.id] || 0) + 1;
  const [sourceKey] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const consent_at = picked[0].consent_time;
  // A job that already holds CVs was uploaded before (this script stopped later): do not upload again.
  const held = await call('GET', `/api/jobs/${job.id}/applications?limit=1`);
  const runs = (await call('GET', '/api/runs?limit=50')).items.filter((/** @type {any} */ r) => r.job?.id === job.id);
  const going = runs.find((/** @type {any} */ r) => r.status === 'running');
  let run;
  if (going) {
    run = going;
    line(c.name, 'upload', `a run of this job is still going (${run.id.slice(0, 8)}): closing it and waiting`);
    run = await call('POST', `/api/runs/${run.id}/close`);
  } else if (held.total > 0) {
    run = runs.find((/** @type {any} */ r) => r.status === 'done') || null;
    line(c.name, 'upload', `${held.total} CVs already on the job: no new upload`);
  } else {
    run = await call('POST', '/api/runs', { job_id: job.id, source_id: md5id(`source:${c.code}:${c.source || sourceKey}`), consent_at, kind: 'upload' });
    let slowest = 0;
    for (const x of picked) {
      const r = await call('PUT', `/api/runs/${run.id}/files`, undefined, { name: basename(x.file), bytes: read(`fixtures/cvs/${x.file}`) });
      slowest = Math.max(slowest, r.accept_ms);
    }
    run = await call('POST', `/api/runs/${run.id}/close`);
    line(c.name, 'upload', `${picked.length} CVs into run ${run.id.slice(0, 8)}, slowest accept ${slowest} ms`);
  }

  const waitRun = async (/** @type {any} */ r) => {
    const t = Date.now();
    while (r && r.status === 'running' && Date.now() - t < WAIT_RUN_S * 1000) {
      await sleep(2000);
      r = await call('GET', `/api/runs/${r.id}`);
    }
    if (r && r.status !== 'done') throw new Error(`run ${r.id}: ${r.status} at ${r.stage} after ${WAIT_RUN_S} s`);
    if (r) line(c.name, 'run', `done in ${Math.round((Date.now() - t) / 1000)} s: total ${r.total}, screened ${r.stages.done}, skipped ${r.skipped}, failed ${r.failed}, ${r.ai_calls} AI calls, $${r.cost_usd.toFixed(4)}`);
    return r;
  };
  run = await waitRun(run);

  let list = await call('GET', `/api/jobs/${job.id}/applications?limit=200`);
  // A run that an earlier seed left half made (the upload stopped on a gateway error) holds fewer than the 20: the CVs it
  // lacks go up in one more run of the same source, so the people the next steps need (the fenced person, the golden set) are there.
  const names = new Set(list.items.map((/** @type {any} */ r) => r.card.name));
  const lacking = picked.filter((x) => { const p = x.planted.find((/** @type {any} */ q) => q.kind === 'name'); return p && !names.has(p.value); });
  if (lacking.length && lacking.length < picked.length) {
    let more = await call('POST', '/api/runs', { job_id: job.id, source_id: md5id(`source:${c.code}:${c.source || sourceKey}`), consent_at, kind: 'upload' });
    for (const x of lacking) await call('PUT', `/api/runs/${more.id}/files`, undefined, { name: basename(x.file), bytes: read(`fixtures/cvs/${x.file}`) });
    more = await call('POST', `/api/runs/${more.id}/close`);
    line(c.name, 'upload', `${lacking.length} CVs the job lacked, into run ${more.id.slice(0, 8)}`);
    await waitRun(more);
    list = await call('GET', `/api/jobs/${job.id}/applications?limit=200`);
  }
  if (!list.total) throw new Error(`screened list of ${job.id} is empty`);
  const b = list.bands;
  line(c.name, 'screened', `${list.total} on the list: strong ${b.strong}, good ${b.good}, partial ${b.partial}, low ${b.low}`);

  // Recruiter tags on some of the screened CVs, for the job's unit, so the tag filter of the screened list and of
  // the CV library shows rows (owner feedback row 15). Made and set through the product's own routes.
  const tags = [];
  const known = (await call('GET', '/api/tags')).items || [];
  for (const name of TAGS) tags.push(known.find((/** @type {any} */ x) => x.name === name) || await call('POST', '/api/tags', { name }));
  const rows = list.items.slice(0, TAGGED_CVS);
  for (const [i, row] of rows.entries()) {
    const mine = [tags[i % tags.length], ...(i % 2 ? [] : [tags[(i + 1) % tags.length]])];
    await call('PUT', `/api/cvs/${row.card.cv_id}/tags`, { tag_ids: mine.map((x) => x.id), unit_id: job.unit.id });
  }
  const byTag = await call('GET', `/api/jobs/${job.id}/applications?tag=${tags[0].id}&limit=200`);
  if (!byTag.total) throw new Error(`no screened CV carries the tag "${tags[0].name}" after tagging ${rows.length}`);
  line(c.name, 'tags', `${tags.length} tags on ${rows.length} screened CVs; the list filtered by "${tags[0].name}" shows ${byTag.total}`);

  await goldenSet(c, job, list);
  await shareStory(c, job, list, c.fence ? fenceName(c) : null);
  if (c.fence) await fencePerson(c);
}

// The AI check (DONE step 8): a small golden set per pilot client, the expected bands of fixtures/expected/pairs.json for the
// CVs just uploaded on the client's first job, stored through PUT /api/ai-check/golden; then one round through
// POST /api/ai-check/rounds (the AI part stores it; the stack's mode marks it mock or real). The plain client has pairs of its
// own (fixtures/expected/northwind-pairs.json), none of them with a hidden instruction. Safe to run again: pairs are set again, a round
// is made only when the client has none.
const pairsFx = json('fixtures/expected/pairs.json').pairs;
/** @param {any} c @param {any} job @param {any} list */
async function goldenSet(c, job, list) {
  const byName = new Map(list.items.map((/** @type {any} */ r) => [r.card.name, r.card.cv_id]));
  const pairs = [];
  let hiddenIn = 0;   // CVs of the set that carry a hidden instruction (the fixtures mark them): kept in the set at their expected fit
  // The plain client has its own: fixtures/expected/northwind-pairs.json (the people of its run, the fits of its first job text).
  const own = c.apart_from ? json('fixtures/expected/northwind-pairs.json').pairs.filter((/** @type {any} */ p) => p.in_golden_set && p.job_id === c.jobs[0]) : null;
  for (const x of own || pairsFx.filter((/** @type {any} */ p) => p.client === c.fixture && p.job_id === c.jobs[0])) {
    const cv = (cvList || []).find((/** @type {any} */ m) => m.id === x.cv_id);
    const planted = cv && cv.planted.find((/** @type {any} */ q) => q.kind === 'name');
    const cv_id = planted && byName.get(planted.value);
    if (cv_id) { pairs.push({ cv_id, job_id: job.id, band: x.expected_band }); if (cv.hidden_instruction) hiddenIn++; }
  }
  if (!pairs.length) throw new Error(`no golden pair of ${c.name} matches a screened CV`);
  if (!hiddenIn && !own) throw new Error(`no golden pair of ${c.name} is a CV with a hidden instruction (step 8 counts them)`);
  const have = await call('GET', '/api/ai-check');
  await call('PUT', '/api/ai-check/golden', { pairs });
  // The golden pairs and the rounds outlive a reset: a round counts as current when it has the pairs of now and has seen the
  // hidden-instruction CVs of the set (a round stored before the pairs held one has hidden_total 0).
  const lastRound = have.rounds[have.rounds.length - 1];
  const seen = lastRound && lastRound.pairs === pairs.length && lastRound.hidden_total >= hiddenIn;
  if (seen) { line(c.name, 'ai check', `${pairs.length} golden pairs set; ${have.rounds.length} rounds already stored`); return; }
  await call('POST', '/api/ai-check/rounds');
  const t = Date.now();
  let now = have;
  while (now.rounds.length <= have.rounds.length && Date.now() - t < 60000) { await sleep(1000); now = await call('GET', '/api/ai-check'); }
  if (now.rounds.length <= have.rounds.length) throw new Error('the AI check round was not stored in 60 s');
  const r = now.rounds[now.rounds.length - 1];
  line(c.name, 'ai check', `${pairs.length} golden pairs (${hiddenIn} with a hidden instruction), round ${r.round} (${r.mode}): same fit ${r.same_band_pct}%, within one ${r.within_one_pct}%, hidden kept ${r.hidden_kept} of ${r.hidden_total}`);
}

/** The name written in the fixture CV that is kept to one pod. @param {any} c */
function fenceName(c) {
  const row = (cvList || []).find((/** @type {any} */ x) => x.id === c.fence.cv);
  const p = row && row.planted.find((/** @type {any} */ x) => x.kind === 'name');
  if (!p) throw new Error(`${c.fence.cv} has no planted name in the manifest`);
  return p.value;
}

/** Keeps the person to the pod, through the product's own route (PUT /api/persons/{id}/units), as the lead who sees that
 * pod. Done last: a placed-person module moves a kept person to the pod of a job when the end client accepts them, so the
 * shortlist story leaves this person out (see shareStory) and nothing after this line changes the scope. @param {any} c */
async function fencePerson(c) {
  const name = fenceName(c);
  const found = (await call('GET', `/api/cvs?q=${encodeURIComponent(name)}&limit=50`)).items.filter((/** @type {any} */ x) => x.name === name);
  if (!found.length) throw new Error(`${name} is not among the CVs of ${c.name}`);
  const pod = md5id(`unit:${c.code}:${c.fence.unit}`);
  const ids = [...new Set(found.map((/** @type {any} */ x) => x.person_id))];
  for (const id of ids) await call('PUT', `/api/persons/${id}/units`, { unit_ids: [pod], reason: 'client_exclusive' });
  line(c.name, 'fence', `${name} kept to ${c.fence.unit} (${ids.length} person record${ids.length > 1 ? 's' : ''}): other pods find nobody by that name`);
}

// Slice B (DONE steps 12 to 16): a shortlist of 5 with identity hidden, one link to the people the unit names, the
// reviewer's answers on the page with no sign-in, and the recruiter's confirm. Everything through the product's routes.
const SHORTLIST = 5;
/** @param {any} c @param {any} job @param {any} list @param {string | null} skipName */
async function shareStory(c, job, list, skipName) {
  const sentBefore = (await call('GET', `/api/links?job_id=${job.id}`)).items.filter((/** @type {any} */ l) => l.state !== 'taken_back');
  if (sentBefore.length) { line(c.name, 'link', `already sent for this job (${sentBefore.length}): the shortlist story is kept`); return; }
  const lvl = (await call('GET', `/api/jobs/${job.id}/recipients`));
  const level = lvl.default_level;
  let made = [];
  const on = [];
  for (const row of list.items.slice(0, 14)) {
    if (made.length >= SHORTLIST) break;
    if (skipName && row.card.name === skipName) continue;   // the fenced person is never sent out for a review
    await call('PUT', `/api/applications/${row.id}/shortlist`, { on: true });
    on.push(row.id);
    const hide = await call('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, { level });
    const view = await call('GET', `/api/jobs/${job.id}/shortlist?level=${level}`);
    made = view.items;
    // a person whose identity could not be hidden at this level is not shown to a reviewer: leave them off the list
    if (view.missing) { await call('PUT', `/api/applications/${row.id}/shortlist`, { on: false }); on.pop(); }
    if (made.length >= SHORTLIST) line(c.name, 'shortlist', `${made.length} on the shortlist, identity hidden at level ${level}: ${JSON.stringify(hide.counts)}, ${hide.ai_calls} AI calls`);
  }
  if (made.length < SHORTLIST) throw new Error(`only ${made.length} of ${SHORTLIST} people could be shown at level ${level}`);
  if (!lvl.items.length) throw new Error(`the unit of ${job.id} names nobody to check its shortlists`);
  const sent = await call('POST', `/api/jobs/${job.id}/send`, {});
  const link = sent.items[0];
  line(c.name, 'link', `sent to ${sent.items.map((/** @type {any} */ x) => x.reviewer.label).join(', ')}: ${link.url.split('#')[0]}#..., password shown once, ends ${link.ends_at}`);

  // the reviewer: no account, a cookie jar of its own
  const guest = new Map();
  const code = link.url.split('#')[1];
  await call('POST', '/api/guest/open', { code, password: link.password }, undefined, guest);
  const page = await call('GET', '/api/guest/shortlist', undefined, undefined, guest);
  const answers = ['yes', 'yes', 'yes', 'hold', 'no'];
  for (const [i, p] of page.items.entries()) {
    await call('POST', `/api/guest/people/${p.token}/answer`, { value: answers[i % answers.length], comment: ['Strong fit for the role.', 'Worth an interview.', 'Good, and available soon.', 'Need to see one more profile first.', 'Not the right level for this team.'][i % 5] }, undefined, guest);
  }
  line(c.name, 'review', `reviewer answered ${page.items.length}: yes ${answers.slice(0, page.items.length).filter((/** @type {any} */ x) => x === 'yes').length}`);

  const needs = await call('GET', `/api/needs-you?job_id=${job.id}`);
  const done = await call('POST', `/api/links/${link.id}/confirm`);
  line(c.name, 'confirm', `needs you ${needs.items.length}; accepted ${done.accepted}, held ${done.held}, declined ${done.declined}, next stage "${done.next_stage_label}"`);
}

try { await waitReady(); } catch (e) { line('seed-demo', 'FAILED', e.message); process.exit(1); }
for (const c of CLIENTS) {
  try {
    await seedClient(c);
  } catch (e) {
    line(c.name, 'FAILED', e.message);
    failed = true;
    break;
  }
}
console.log(failed ? `seed-demo: FAILED against ${BASE}` : `seed-demo: ok against ${BASE} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exitCode = failed ? 1 : 0;
