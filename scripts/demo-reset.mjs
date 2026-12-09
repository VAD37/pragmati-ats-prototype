// @ts-nocheck
// One command to a rehearsable demo state: reset the stack's data, load the demo seed, make ONE fresh Silico job
// ("DevOps Engineer (16 years)", years must-have 16), upload the Silico CV set to a run on it, wait for the screening,
// put people on the shortlist, send one guest link, then print the links to open.
//
//   node scripts/demo-reset.mjs <base URL> [--tenant silico|carbon|both] [--live] [--skip-seed] [--wait <seconds>] [--expect-real]
//
// The reset wipes the WHOLE database (every tenant, Silico and Carbon alike), whatever --tenant says: --tenant only picks which
// demo is built afterwards. So --live accepts only --tenant silico or both, and needs DEMO_RESET_CMD (no port guess).
// --tenant: which demo to prepare (default silico). `carbon` makes the Carbon Bank branch-manager job for Thu Duc
// (HCM position POS-CB-4120 checked, CVs from three sources with duplicates, screened, 3 shortlisted, one masked
// link to the branch manager) and prints pass/fail checks; exit 1 if any fails. `both` does silico then carbon.

// --wait: limit for the screening (default 180 s in mock mode, 900 s in real mode); progress prints every 15 s.
// --expect-real: exit 1 if the target's AI answers in mock mode. The AI mode and this reset's AI cost are printed.
// Only localhost / 127.0.0.1 unless --live. Exit 0 on success; exit 1 with one line on a failed step; exit 2 on bad usage.
// Reset: `docker compose run --rm init reset` on the stack that publishes the base URL's port (found from its container
// labels), or the shell command in DEMO_RESET_CMD (use it for a node, reached through the PC:
// DEMO_RESET_CMD="ssh vadpc 'ssh home-pi5 \"cd ~/pragmati-ats-prototype && docker compose --env-file .env -f deploy/compose.yml -p pragmati run --rm init reset\"'"
// DEMO_RESET_CMD must hold no secret: a failed command is printed whole).
// The seed is scripts/seed-demo.mjs, run as a child. Calls reuse the shape of seed-demo.mjs.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { execFileSync, execSync, spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const live = args.includes('--live');
const skipSeed = args.includes('--skip-seed');
const expectReal = args.includes('--expect-real');
const tIdx = args.indexOf('--tenant');
const tenant = tIdx >= 0 ? args[tIdx + 1] : 'silico';
const waitIdx = args.indexOf('--wait');
const waitOpt = waitIdx >= 0 ? Number(args[waitIdx + 1]) : null;
const given = args.find((a, i) => !a.startsWith('--') && (waitIdx < 0 || i !== waitIdx + 1) && (tIdx < 0 || i !== tIdx + 1));
const die = (code, msg) => { console.error(`demo-reset: ${msg}`); process.exit(code); };
if (!['silico', 'carbon', 'both'].includes(tenant)) die(2, '--tenant is silico, carbon or both');
if (!given) die(2, 'usage: node scripts/demo-reset.mjs <base URL> [--tenant silico|carbon|both] [--live] [--skip-seed] [--wait <seconds>] [--expect-real]');
if (waitOpt !== null && !(waitOpt > 0)) die(2, '--wait needs a number of seconds');
let url;
try { url = new URL(given); } catch { die(2, `not a URL: ${given}`); }
if (!live && !['localhost', '127.0.0.1'].includes(url.hostname)) die(2, `refusing ${url.hostname}: not localhost or 127.0.0.1 (pass --live to allow)`);
if (live && tenant === 'carbon') die(2, '--live with --tenant carbon would wipe live Silico too (the reset covers every tenant): use --tenant both');
if (live && !process.env.DEMO_RESET_CMD) die(2, '--live needs DEMO_RESET_CMD (the reset cannot find a live stack by its port)');
const BASE = given.replace(/\/$/, '');

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));
const md5id = (s) => {
  const h = createHash('md5').update(s).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (m) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${m}`);
const t0 = Date.now();

const USER = 'u_si_recruiter';
const TITLE = 'DevOps Engineer (16 years)';
const YEARS = 16;
const WAIT_DRAFT_S = 120;
const SHORTLIST = 3;
const MUST_SEE = ['si-029', 'si-032'];   // the junior and the senior fixtures

// ---- reset ----
function reset() {
  if (process.env.DEMO_RESET_CMD) { execSync(process.env.DEMO_RESET_CMD, { stdio: 'pipe', timeout: 300000 }); return; }
  const port = url.port || '80';
  const id = execFileSync('docker', ['ps', '-q', '--filter', `publish=${port}`], { encoding: 'utf8' }).trim().split('\n')[0];
  if (!id) throw new Error(`no docker container publishes port ${port}; set DEMO_RESET_CMD`);
  const label = (k) => execFileSync('docker', ['inspect', id, '--format', `{{index .Config.Labels "${k}"}}`], { encoding: 'utf8' }).trim();
  const project = label('com.docker.compose.project');
  const files = label('com.docker.compose.project.config_files').split(',').filter(Boolean);
  const cwd = label('com.docker.compose.project.working_dir') || undefined;
  if (!project || !files.length) throw new Error(`container ${id.slice(0, 12)} is not a compose container; set DEMO_RESET_CMD`);
  // A real-mode stack was started with passwords and a key in the child environment only: read them back from its
  // api container (never printed) so `init reset` sees the same values and not the local-only defaults.
  const env = { ...process.env };
  for (const id of execFileSync('docker', ['compose', '-p', project, 'ps', '-q'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean)) {
    let have;
    try { have = JSON.parse(execFileSync('docker', ['inspect', id, '--format', '{{json .Config.Env}}'], { encoding: 'utf8' })); } catch { throw new Error('docker inspect: env not JSON'); }
    for (const kv of have) {
      const i = kv.indexOf('=');
      if (/^(AI_MODE|POSTGRES_PASSWORD|DB_PASS_(APP|JOBS|AI)|ANTHROPIC_API_KEY|AI_BUDGET(_WARN)?_USD)$/.test(kv.slice(0, i))) env[kv.slice(0, i)] = kv.slice(i + 1);
    }
  }
  try {
    execFileSync('docker', ['compose', '-p', project, ...files.flatMap((f) => ['-f', f]), 'run', '--rm', 'init', 'reset'], { stdio: 'pipe', timeout: 300000, cwd, env });
  } catch (e) {
    const tail = String(e.stderr || '').trim().split('\n').slice(-2).join(' | ');
    throw new Error(`init reset failed: ${tail}`);
  }
}

async function waitReady(limitS = 240) {
  const t = Date.now();
  let last = '';
  while (Date.now() - t < limitS * 1000) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      const b = r.ok ? await r.json().catch(() => null) : null;
      if (b && b.ok === true && b.schema === 'built') return;
      last = `${r.status}`;
    } catch (e) { last = String(e.message || e); }
    await sleep(2000);
  }
  throw new Error(`the api is not ready after ${limitS} s: ${last}`);
}

// ---- calls (same shape as seed-demo.mjs) ----
const jar = new Map();
async function call(method, path, body, raw, cookies = jar) {
  const headers = { 'X-Requested-With': 'app' };
  if (cookies.size) headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  let data;
  if (raw) { data = raw.bytes; headers['Content-Type'] = 'application/octet-stream'; headers['X-File-Name'] = encodeURIComponent(raw.name); }
  else if (body !== undefined) { data = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  let res;
  for (let tries = 0; ; tries++) {
    try { res = await fetch(BASE + path, { method, headers, body: data, redirect: 'manual' }); } catch (e) {
      if (method !== 'GET' || tries >= 20) throw e;
      await sleep(3000); continue;
    }
    if (method === 'GET' && [502, 503, 504].includes(res.status) && tries < 20) { await res.arrayBuffer(); await sleep(3000); continue; }
    break;
  }
  for (const c of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
    const [pair] = c.split(';'); const i = pair.indexOf('=');
    cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1));
  }
  const text = await res.text();
  let out = null;
  try { out = text ? JSON.parse(text) : null; } catch { out = text; }
  if (!res.ok) {
    const e = out && out.error ? `${out.error.code}: ${out.error.message}` : `${res.status} ${String(text).slice(0, 120)}`;
    throw new Error(`${method} ${path} -> ${e}`);
  }
  return out;
}

async function main() {
  step('reset');
  reset();
  await waitReady();
  if (!skipSeed) {
    step('seed');
    const r = spawnSync('node', [new URL('seed-demo.mjs', import.meta.url).pathname, BASE], { encoding: 'utf8', timeout: 900000 });
    if (r.status !== 0) throw new Error(`seed-demo failed: ${String(r.stdout).trim().split('\n').slice(-1)[0] || r.stderr}`);
  }

  if (tenant === 'silico' || tenant === 'both') await silico();
  if (tenant === 'carbon' || tenant === 'both') await carbon();
  console.log(`demo-reset: ok against ${BASE} in ${Math.round((Date.now() - t0) / 1000)} s`);
}

async function silico() {
  step('sign in');
  const s = await call('POST', '/api/session', { user_code: USER });

  const ai = (await call('GET', '/api/ai/calls?limit=1')).ai || {};
  step(`AI mode: ${ai.mode || 'unknown'}${ai.model ? ` (${ai.model})` : ''}`);
  if (expectReal && ai.mode !== 'real') throw new Error(`--expect-real: the target's AI is in ${ai.mode || 'unknown'} mode`);
  const WAIT_RUN_S = waitOpt ?? (ai.mode === 'real' ? 900 : 180);

  step('job');
  const jobsFx = JSON.parse(read('fixtures/jobs/jobs.json').toString('utf8'));
  const fx = (Array.isArray(jobsFx) ? jobsFx : jobsFx.jobs).find((j) => j.id === 'si_devops');
  const text = read(`fixtures/jobs/${fx.file}`).toString('utf8')
    .replace(/^# HIRING: .*$/m, `# HIRING: ${TITLE}`)
    .replace(/4 or more years in DevOps/, `${YEARS} or more years in DevOps`);
  const unit_id = md5id(`unit:silico:${fx.pod}`);
  let job = await call('POST', '/api/jobs', { made_from: 'text', text, unit_id, title: TITLE });
  for (const t = Date.now(); job.criteria_state === 'drafting' && Date.now() - t < WAIT_DRAFT_S * 1000;) { await sleep(1000); job = await call('GET', `/api/jobs/${job.id}`); }
  if (job.criteria_state !== 'drafted' || !job.criteria.length) throw new Error(`job criteria ${job.criteria_state}, ${job.criteria.length} lines`);
  let n = 0, sawYears = false;
  const checked = job.criteria.map((x) => {
    const must = x.must && !String(x.tag).startsWith('new:') && ++n <= 8;
    if (x.kind === 'years' && x.must) { sawYears = true; return { ...x, must: true, level: String(YEARS) }; }
    return { ...x, must };
  });
  if (!sawYears) throw new Error('the drafted criteria hold no years must-have');
  job = await call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: checked });
  job = await call('POST', `/api/jobs/${job.id}/confirm`);
  const yrs = job.criteria.find((x) => x.kind === 'years' && x.must);
  if (!yrs || String(yrs.level) !== String(YEARS)) throw new Error(`years must-have is ${yrs && yrs.level}, not ${YEARS}`);

  step('upload');
  const manifest = JSON.parse(read('fixtures/cvs/manifest.json').toString('utf8'));
  const cvList = Array.isArray(manifest) ? manifest : Object.values(manifest).find(Array.isArray);
  const set = cvList.filter((x) => x.client === 'silico' && !(x.flags || []).includes('bad_file'));
  for (const id of MUST_SEE) if (!set.some((x) => x.id === id)) console.log(`note: fixture ${id} is not in the Silico set`);
  const counts = {};
  for (const x of set) counts[x.source.id] = (counts[x.source.id] || 0) + 1;
  const sourceKey = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  let run = await call('POST', '/api/runs', { job_id: job.id, source_id: md5id(`source:silico:${sourceKey}`), consent_at: set[0].consent_time, kind: 'upload' });
  for (const x of set) await call('PUT', `/api/runs/${run.id}/files`, undefined, { name: basename(x.file), bytes: read(`fixtures/cvs/${x.file}`) });
  run = await call('POST', `/api/runs/${run.id}/close`);
  step(`closed run ${run.id.slice(0, 8)} with ${set.length} CVs, waiting for screening`);
  let lastTick = Date.now();
  const tScreen = Date.now();
  for (; run.status === 'running' && Date.now() - tScreen < WAIT_RUN_S * 1000;) {
    await sleep(2000); run = await call('GET', `/api/runs/${run.id}`);
    if (Date.now() - lastTick >= 15000) { lastTick = Date.now(); step(`screening: ${run.stage || run.status}, ${Math.round((Date.now() - tScreen) / 1000)} s of ${WAIT_RUN_S} s`); }
  }
  const screenS = Math.round((Date.now() - tScreen) / 1000);
  if (run.status !== 'done') throw new Error(`run ${run.id} is ${run.status} at ${run.stage} after ${WAIT_RUN_S} s`);

  step('shortlist');
  const list = await call('GET', `/api/jobs/${job.id}/applications?limit=200`);
  if (!list.total) throw new Error('the screened list is empty');
  const bandOf = (r) => r.person_band || r.band || 'none';
  // the fixtures' rows: matched by the planted name (accents ignored)
  const fold = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D').toLowerCase().trim();
  const rowFor = (id) => {
    const x = cvList.find((m) => m.id === id);
    const names = x ? x.planted.filter((q) => q.kind === 'name' || q.kind === 'name_ascii').map((q) => fold(q.value)) : [];
    return list.items.find((r) => r.card && names.includes(fold(r.card.name))) || null;
  };
  const rows = Object.fromEntries(MUST_SEE.map((id) => [id, rowFor(id)]));
  const picks = list.items.slice(0, SHORTLIST);
  for (const row of picks) await call('PUT', `/api/applications/${row.id}/shortlist`, { on: true });
  const recips = await call('GET', `/api/jobs/${job.id}/recipients`);
  if (!recips.items.length) throw new Error('the job\'s unit names nobody to check its shortlists');
  await call('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, { level: recips.default_level });

  step('guest link');
  const sent = await call('POST', `/api/jobs/${job.id}/send`, {});
  const link = sent.items[0];
  const guestUrl = link.url.startsWith('http') ? link.url : BASE + link.url;

  const band = (id) => (rows[id] ? bandOf(rows[id]) : 'not found in the list');
  let cost = null;
  try {
    const c = await call('GET', `/api/ai/calls?job_id=${job.id}&limit=1`);
    cost = c.totals;
  } catch { /* the route is not there: no cost line */ }
  console.log('');
  console.log(`sign-in user:  ${USER} (${s.user.name})`);
  console.log(`job URL:       ${BASE}/jobs/${job.id}`);
  console.log(`run URL:       ${BASE}/runs/${run.id}`);
  console.log(`shortlist URL: ${BASE}/shortlists`);
  console.log(`guest link:    ${guestUrl}`);
  console.log('guest password: (kept out of this output; the message box holds it)');
  console.log(`band si-029 (junior): ${band('si-029')}`);
  console.log(`band si-032 (senior): ${band('si-032')}`);
  console.log(`AI mode: ${ai.mode || 'unknown'}${ai.model ? ` (${ai.model})` : ''}; screening of ${set.length} CVs took ${screenS} s`);
  if (cost) console.log(`AI cost of this reset: $${cost.cost_usd.toFixed(4)} (${cost.calls} calls, ${cost.failed} failed, ${cost.input_tokens} in / ${cost.output_tokens} out tokens)`);
}

// ---- Carbon Bank: the Thu Duc branch-manager job, checked in HCM, three sources, screened, shortlisted, masked link ----
async function carbon() {
  const CUSER = 'u_cb_recruiter';
  const CTITLE = 'Giám đốc Phòng giao dịch Thủ Đức (POS-CB-4120)';   // the position in the title: the seed also holds a job of the plain name
  const POSITION = 'POS-CB-4120';          // Branch Manager, Thu Duc: budgeted, grade G8, unit ou_cb_retail_td
  const checks = [];
  const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); };
  step('carbon: sign in');
  const s = await call('POST', '/api/session', { user_code: CUSER });
  const ai = (await call('GET', '/api/ai/calls?limit=1')).ai || {};
  step(`AI mode: ${ai.mode || 'unknown'}${ai.model ? ` (${ai.model})` : ''}`);
  if (expectReal && ai.mode !== 'real') throw new Error(`--expect-real: the target's AI is in ${ai.mode || 'unknown'} mode`);
  const WAIT_RUN_S = waitOpt ?? (ai.mode === 'real' ? 900 : 180);

  const units = (await call('GET', '/api/units')).items;
  const unit = units.find((u) => u.name === 'Thu Duc Branch');
  if (!unit) throw new Error('the Thu Duc Branch unit is not in the seed');
  const text = read('fixtures/jobs/cb_branch_mgr.md').toString('utf8').replace(/^# TUYỂN DỤNG: .*$/m, `# TUYỂN DỤNG: ${CTITLE}`);

  // The "position missing" case, shown before the job: the same request with a position HCM does not know is stopped
  // with a question and nothing is written; the screen shows "This position is not in HCM. Continue anyway?".
  step('hcm: position missing case');
  const jobsBefore = (await call('GET', '/api/jobs?limit=1')).total;
  let askedMissing = '';
  try { await call('POST', '/api/jobs', { made_from: 'text', text, unit_id: unit.id, title: CTITLE, external_ref: 'POS-CB-9999' }); }
  catch (e) { askedMissing = String(e.message); }
  const jobsAfter = (await call('GET', '/api/jobs?limit=1')).total;
  check('hcm asks when the position is missing (409 confirm_needed, nothing written)', /confirm_needed/.test(askedMissing) && /not in HCM/.test(askedMissing) && jobsAfter === jobsBefore, `${askedMissing.replace(/^POST \/api\/jobs -> /, '')}; jobs ${jobsBefore} -> ${jobsAfter}`);

  step('carbon: job with the HCM position');
  let job = await call('POST', '/api/jobs', { made_from: 'text', text, unit_id: unit.id, title: CTITLE, external_ref: POSITION });
  for (const t = Date.now(); job.criteria_state === 'drafting' && Date.now() - t < WAIT_DRAFT_S * 1000;) { await sleep(1000); job = await call('GET', `/api/jobs/${job.id}`); }
  if (job.criteria_state !== 'drafted' || !job.criteria.length) throw new Error(`job criteria ${job.criteria_state}, ${job.criteria.length} lines`);
  let n = 0;
  job = await call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: job.criteria.map((x) => ({ ...x, must: x.must && !String(x.tag).startsWith('new:') && ++n <= 6 })) });
  job = await call('POST', `/api/jobs/${job.id}/confirm`);
  check('job exists with the HCM position, confirmed', job.status === 'confirmed' && job.external_ref === POSITION, `${job.title}, ${job.external_ref}, pay band ${job.pay_band}`);

  step('upload');
  const manifest = JSON.parse(read('fixtures/cvs/manifest.json').toString('utf8'));
  const cvList = Array.isArray(manifest) ? manifest : manifest.files;
  const sources = (await call('GET', '/api/sources')).items;
  const bank = cvList.filter((x) => x.client === 'bank' && !(x.flags || []).includes('bad_file'));
  // referral and board A first, board B last: its two repeats (cb-047 same person, other file; cb-048 the same file) land on people already held
  const order = ['referral', 'board_a', 'board_b'];
  let uploaded = 0, skipped = 0, exact = 0, heldBefore = 0, firstRun = null;
  for (const key of order) {
    const set = bank.filter((x) => x.source.id === key);
    const src = sources.find((x) => x.name === set[0].source.label);
    if (!src) throw new Error(`source ${set[0].source.label} is not in the list`);
    let run = await call('POST', '/api/runs', { job_id: job.id, source_id: src.id, consent_at: set[0].consent_time, kind: 'upload' });
    for (const x of set) await call('PUT', `/api/runs/${run.id}/files`, undefined, { name: basename(x.file), bytes: read(`fixtures/cvs/${x.file}`) });
    run = await call('POST', `/api/runs/${run.id}/close`);
    const tScreen = Date.now();
    let tick = Date.now();
    for (; run.status === 'running' && Date.now() - tScreen < WAIT_RUN_S * 1000;) {
      await sleep(2000); run = await call('GET', `/api/runs/${run.id}`);
      if (Date.now() - tick >= 15000) { tick = Date.now(); step(`screening ${src.name}: ${run.stage || run.status}, ${Math.round((Date.now() - tScreen) / 1000)} s of ${WAIT_RUN_S} s`); }
    }
    if (run.status !== 'done') throw new Error(`run ${run.id} is ${run.status} at ${run.stage} after ${WAIT_RUN_S} s`);
    const its = (await call('GET', `/api/runs/${run.id}/items?limit=200`)).items || [];
    const same = its.filter((i) => i.outcome === 'skipped_duplicate').length;     // this job already holds the file
    const held = its.filter((i) => i.outcome === 'already_held').length;          // an earlier job of the client holds it
    uploaded += set.length; skipped += same + held; run.n_skipped = same + held; exact += same; heldBefore += held;
    firstRun = firstRun || run;
    step(`${src.name}: ${set.length} CVs in, ${run.n_skipped || 0} already held, ${Math.round((Date.now() - tScreen) / 1000)} s`);
  }

  step('shortlist');
  const list = await call('GET', `/api/jobs/${job.id}/applications?limit=200`);
  const bandOf = (r) => r.person_band || r.band || 'none';
  const bands = {};
  for (const r of list.items) bands[bandOf(r)] = (bands[bandOf(r)] || 0) + 1;
  const picks = list.items.slice(0, SHORTLIST);
  for (const row of picks) await call('PUT', `/api/applications/${row.id}/shortlist`, { on: true });
  const recips = await call('GET', `/api/jobs/${job.id}/recipients`);
  const mgr = recips.items[0];
  if (!mgr) throw new Error('the Thu Duc branch names nobody to check its shortlists');
  const level = recips.levels.includes('masked') ? 'masked' : recips.default_level;
  await call('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, { level });
  const sent = await call('POST', `/api/jobs/${job.id}/send`, { recipients: [{ reviewer_id: mgr.reviewer.id, level }] });
  const link = sent.items[0];
  const guestUrl = link.url.startsWith('http') ? link.url : BASE + link.url;

  // The guest side, in its own cookie jar: open with the password, read the shortlist and each person's page, and look for
  // every identity value the fixtures planted in these CVs (email, phone as digits, id number, profile link, referee).
  // Not on live: opening the link there sets first_opened_at and writes link.opened.
  const code = decodeURIComponent(guestUrl.split('#')[1] || '');
  const gjar = new Map();
  let opened = false, leak = 'not read', people = 0, scanned = 0;
  if (live) { leak = 'skipped on --live (opening the link would write link.opened)'; }
  else {
    try {
      await call('POST', '/api/guest/open', { code, password: link.password }, undefined, gjar);
      opened = true;
      const g = await call('GET', '/api/guest/shortlist', undefined, undefined, gjar);
      people = (g.items || []).length;
      const docs = [g];
      for (const it of g.items || []) docs.push(await call('GET', `/api/guest/people/${encodeURIComponent(it.token)}`, undefined, undefined, gjar));
      const strings = [];
      (function walk(v) { if (typeof v === 'string') strings.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(docs);
      const flat = strings.join('\n').toLowerCase();
      const digits = strings.map((x) => x.replace(/\D/g, ''));
      const found = {};
      for (const q of bank.flatMap((x) => x.planted || [])) {
        const v = String(q.value || '');
        let hit = false;
        if (q.kind === 'phone') { const d = v.replace(/\D/g, '').replace(/^(84|0)/, ''); hit = d.length >= 8 && digits.some((x) => x.includes(d)); }
        else if (['email', 'id_number', 'profile_link', 'referee_name'].includes(q.kind)) hit = v.length > 3 && flat.includes(v.toLowerCase());
        else continue;
        scanned++;
        if (hit) found[q.kind] = (found[q.kind] || 0) + 1;
      }
      if (flat.includes('@')) found.at_sign = 1;
      leak = Object.keys(found).length ? `found ${JSON.stringify(found)}` : 'none';
    } catch (e) { leak = `guest read failed: ${String(e.message).split('\n')[0]}`; }
  }
  const page = await fetch(guestUrl.split('#')[0]);

  check(`${list.total} CVs screened (from ${uploaded} files in 3 sources)`, list.total >= 40, `bands ${JSON.stringify(bands)}`);
  const multi = new Set(list.items.filter((r) => (r.sources || []).length > 1).map((r) => r.card && r.card.name));
  check('duplicates merged (cb-048 repeated file skipped; cb-047 same person joins the first CV)', skipped >= 1 && multi.size >= 1, `${exact} exact repeat skipped, ${heldBefore} file already held by an earlier job, ${multi.size} person held from 2 sources`);
  check('shortlist has 3', (await call('GET', `/api/jobs/${job.id}/shortlist?level=${level}`)).total === SHORTLIST, `${SHORTLIST} people, level ${level}`);
  check(`masked-level link sent to the branch manager (${mgr.reviewer.label})`, link.level === 'masked' && sent.total === 1, `level ${link.level}, ${link.people} people`);
  check('link page opens with 200', page.status === 200, `GET ${guestUrl.split('#')[0]} -> ${page.status}`);
  if (live) checks.push({ name: 'guest data holds no planted email, phone, id number, profile link, referee or @', ok: true, skip: true, detail: leak });
  else {
    check('link accepts the password and lists the shortlist', opened && people === SHORTLIST, `${people} people`);
    check(`guest data (shortlist and each person) holds none of the ${scanned} planted values, no @`, leak === 'none' && scanned > 0, leak);
  }

  console.log('');
  console.log(`sign-in user:  ${CUSER} (${s.user.name})`);
  console.log(`job URL:       ${BASE}/jobs/${job.id}`);
  console.log(`shortlist URL: ${BASE}/shortlists`);
  console.log(`guest link:    ${guestUrl}`);
  console.log('guest password: (kept out of this output; the message box holds it)');
  console.log(`AI mode: ${ai.mode || 'unknown'}${ai.model ? ` (${ai.model})` : ''}`);
  try {
    const c = (await call('GET', `/api/ai/calls?job_id=${job.id}&limit=1`)).totals;
    if (c) console.log(`AI cost of the Carbon job: $${c.cost_usd.toFixed(4)} (${c.calls} calls, ${c.failed} failed, ${c.input_tokens} in / ${c.output_tokens} out tokens)`);
  } catch { /* no cost route: no line */ }
  console.log('carbon checks:');
  for (const c of checks) console.log(`  ${c.skip ? 'SKIP' : c.ok ? 'PASS' : 'FAIL'}  ${c.name}  [${c.detail}]`);
  if (checks.some((c) => !c.ok)) die(1, `FAILED: ${checks.filter((c) => !c.ok).length} carbon check(s) failed`);
}

main().catch((e) => die(1, `FAILED: ${String(e.message || e).split('\n')[0]}`));
