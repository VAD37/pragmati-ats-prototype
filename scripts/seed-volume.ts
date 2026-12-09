#!/usr/bin/env node
// Real volumes through the product's own routes (DONE@d995f05 default 81, step P4).
// Signs in for each client's sign-in user, makes sure its jobs exist and are confirmed, uploads the generated variant
// sets (fixtures/cvs/variants/, made by `node fixtures/cvs/generate.mjs --only-variants --variants 1000`) into runs on
// those jobs, waits for every run to end, and prints one line per step: counts, time, failures. Exit 1 on the first
// failure, 2 on bad usage or missing files.
//
//   node scripts/seed-volume.ts [base URL] [--client carbon|silico|northwind|all] [--count N] [--set volume|quarter]
//                               [--folder <path>] [--zip N] [--parallel N] [--probe-every S] [--wait-min M]
//
//   (no --set)      volume: Carbon Bank 210 CVs (120 on the junior teller job, 60 and 30 on two others), Silico 130 CVs
//                   (70 and 60). --count N scales the plan to N CVs per client.
//   --set quarter   Silico's quarter: 1,000 CVs (--count N: the first N) into one run on one job, with a probe of the
//                   site every --probe-every seconds (default 10) while the run goes. Step P4.
//   --folder <path> the owner's real CVs: every .pdf .docx .txt .zip in the folder, into one run per chosen client.
//                   Nothing is copied; the files are only sent to the product.
//   --zip N         send the files in ZIPs of N files (default: one request per file, --parallel at once, default 4).
//
// Run it on a freshly seeded stack: a CV the product already holds is skipped or linked, and the counts then differ
// from the ones this script expects (it says so and exits 1).
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { basename, extname, join } from 'node:path';

// What the server and the fixture files hold has no fixed shape here: JSON.parse gives the type of each value.
type Json = ReturnType<typeof JSON.parse>;
type Obj = Record<string, Json>;
const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e));
type Row = { id: string; file: string; role: string; bad_kind: string | null; duplicate_of: string | null; same_person_as: string | null; expect: string; bytes: number };
type Manifest = { count: number; expect: Record<string, number>; same_person_pairs: number; files: Row[] };
type Planned = { key: string; set: string; role: string; count: number; source: string };

const argv = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};
const BASE = (argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1]?.startsWith('--'))) || 'http://localhost:8080').replace(/\/$/, '');
const ONLY = flag('--client') ?? 'all';
const COUNT = flag('--count') ? Number(flag('--count')) : 0;
const SET = flag('--set') ?? 'volume';
const FOLDER = flag('--folder');
const ZIP = Number(flag('--zip') ?? 0);
const PARALLEL = Number(flag('--parallel') ?? 4);
const PROBE_S = Number(flag('--probe-every') ?? 10);
const WAIT_MIN = Number(flag('--wait-min') ?? 45);
const usage = (msg: string): never => {
  console.log(`USAGE: ${msg}`);
  process.exit(2);
};
if (!['volume', 'quarter'].includes(SET)) usage(`--set is volume or quarter, not ${SET}`);
if (!['all', 'carbon', 'silico', 'northwind'].includes(ONLY)) usage(`--client is carbon, silico, northwind or all, not ${ONLY}`);
if (SET === 'quarter' && ONLY === 'carbon') usage('the quarter set is Silico\'s: use --client silico');
if (FOLDER && (!existsSync(FOLDER) || !statSync(FOLDER).isDirectory())) usage(`--folder ${FOLDER} is not a folder`);

const root = new URL('../', import.meta.url);
const readJson = (p: string): Json => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const md5id = (s: string): string => {
  const h = createHash('md5').update(s).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// ---- what each client gets (job keys are the ids of fixtures/jobs/jobs.json) -----------------------------------------
const CLIENTS: { code: string; name: string; tenant: string; sets: Planned[]; quarterJob: string; lead?: string }[] = [
  {
    code: 'carbon', name: 'Carbon Bank', tenant: 'ten_carbon_bank', quarterJob: 'cb_teller',
    sets: [
      { key: 'cb_teller', set: 'bank', role: 'teller', count: 120, source: 'board_a' },      // the junior job: more than 100 on its own
      { key: 'cb_ops', set: 'bank', role: 'ops', count: 60, source: 'board_b' },
      { key: 'cb_branch_mgr', set: 'bank', role: 'branch_manager', count: 30, source: 'referral' },
    ],
  },
  {
    code: 'silico', name: 'Silico', tenant: 'ten_silico_vn', quarterJob: 'si_frontend_react',
    sets: [
      { key: 'si_frontend_react', set: 'silicovol', role: 'frontend', count: 70, source: 'board_a' },
      { key: 'si_devops', set: 'silicovol', role: 'devops', count: 60, source: 'board_b' },
    ],
  },
  {
    // the plain third client: rows and settings only (fixtures/seed/third_client.json); its jobs come from scripts/seed-demo.mjs
    code: 'northwind', name: 'Northwind', tenant: 'northwind', quarterJob: 'si_frontend_react', lead: 'u_nw_recruiter',
    sets: [
      { key: 'si_frontend_react', set: 'silicovol', role: 'frontend', count: 50, source: 'careers_page' },
    ],
  },
];

// ---- the product's routes, called the way the browser calls them -----------------------------------------------------------------
let raceRetries = 0;
const jar = new Map<string, string>();
async function call(method: string, path: string, body?: unknown, raw?: { name: string; bytes: Uint8Array }): Promise<Obj> {
  for (let attempt = 1; ; attempt++) {
    const headers: Record<string, string> = { 'X-Requested-With': 'app' };
    if (jar.size) headers['Cookie'] = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let data: BodyInit | undefined;
    if (raw) {
      data = Uint8Array.from(raw.bytes);
      headers['Content-Type'] = 'application/octet-stream';
      headers['X-File-Name'] = encodeURIComponent(raw.name);
    } else if (body !== undefined) {
      data = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }
    let res: Response;
    try {
      res = await fetch(BASE + path, { method, headers, body: data, redirect: 'manual' });
    } catch (e) {
      if (attempt < 6) { await sleep(5000); continue; }  // the stack is being rebuilt by someone else: wait and retry
      throw new Error(`${method} ${path}: ${errMsg(e)}`);
    }
    // Two uploads into one run at once can lose the race for the run's next sequence number: the server answers 500
    // (run_uploads_run_id_seq_key), now and then the proxy 502, and has stored nothing, so the same file is sent again,
    // after a pause that grows. Counted and printed. A stack being rebuilt gives 502 and 503 for a minute: same wait.
    const isUpload = method === 'PUT' && path.includes('/files');
    if ((res.status === 500 && isUpload) || res.status === 502 || res.status === 503) {
      if (attempt < (isUpload ? 40 : 6)) {
        await res.arrayBuffer();
        if (isUpload) raceRetries++;
        await sleep(isUpload ? Math.min(5000, 50 * attempt) + Math.floor(Math.random() * 250) : 5000);
        continue;
      }
    }
    for (const c of res.headers.getSetCookie()) {
      const [pair = ''] = c.split(';');
      const i = pair.indexOf('=');
      jar.set(pair.slice(0, i).trim(), pair.slice(i + 1));
    }
    const text = await res.text();
    let out: Obj = {};
    try { out = text ? JSON.parse(text) : {}; } catch { out = { raw: text }; }
    if (!res.ok) {
      const e = out['error'] ? `${out['error'].code}: ${out['error'].message}` : `${res.status} ${text.slice(0, 160)}`;
      throw new Error(`${method} ${path} -> ${res.status} ${e}${out['error']?.field ? ` (field ${out['error'].field})` : ''}`);
    }
    return out;
  }
}

function line(who: string, step: string, msg: string): void {
  console.log(`${who.padEnd(11)} ${step.padEnd(9)} ${msg}`);
}
const secs = (ms: number): string => (ms / 1000).toFixed(ms < 10000 ? 1 : 0);

// ---- a ZIP made here, members stored (a CV is already compressed) ----------------------------------------------------
function makeZip(members: { name: string; bytes: Uint8Array }[]): Uint8Array {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let at = 0;
  for (const m of members) {
    const name = Buffer.from(m.name, 'utf8');
    const sum = crc32(m.bytes);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6);
    head.writeUInt32LE(sum, 14); head.writeUInt32LE(m.bytes.length, 18); head.writeUInt32LE(m.bytes.length, 22);
    head.writeUInt16LE(name.length, 26);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt32LE(sum, 16); dir.writeUInt32LE(m.bytes.length, 20); dir.writeUInt32LE(m.bytes.length, 24);
    dir.writeUInt16LE(name.length, 28); dir.writeUInt32LE(at, 42);
    local.push(head, name, Buffer.from(m.bytes));
    central.push(dir, name);
    at += 30 + name.length + m.bytes.length;
  }
  const dirBytes = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(members.length, 8); end.writeUInt16LE(members.length, 10);
  end.writeUInt32LE(dirBytes.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, dirBytes, end]);
}

// ---- the variant sets ------------------------------------------------------------------------------------------------
const manifests = new Map<string, Manifest>();
function loadSet(name: string): Manifest {
  const held = manifests.get(name);
  if (held) return held;
  const p = `fixtures/cvs/variants/${name}/manifest.json`;
  if (!existsSync(new URL(p, root))) usage(`${p} is missing. Make the sets: node fixtures/cvs/generate.mjs --only-variants --variants 1000 (npm ci in fixtures/cvs first; about 100 s)`);
  const m: Manifest = readJson(p);
  manifests.set(name, m);
  return m;
}
const fileOf = (set: string, r: Row): Uint8Array => readFileSync(new URL(`fixtures/cvs/variants/${set}/${r.file}`, root));

// The rows for one job: the set's rows of the job's role, in order. A byte copy joins only when its original is already
// in the same run (else the product links it to the held CV instead of skipping it, and the count would differ).
const used = new Map<string, Set<string>>();
function pick(set: string, role: string, count: number): Row[] {
  const m = loadSet(set);
  const taken = used.get(set) ?? new Set<string>();
  used.set(set, taken);
  const out: Row[] = [];
  const inRun = new Set<string>();
  for (const r of m.files) {
    if (out.length >= count) break;
    if (r.role !== role || taken.has(r.id)) continue;
    if (r.duplicate_of && !inRun.has(r.duplicate_of)) continue;
    if (r.same_person_as && !inRun.has(r.same_person_as)) continue;
    out.push(r);
    inRun.add(r.id);
  }
  if (out.length < count) usage(`set ${set} holds ${out.length} usable ${role} CVs, ${count} wanted: make more (generate.mjs --variants)`);
  for (const r of out) taken.add(r.id);
  return out;
}
const expectOf = (rows: Row[]): { skipped: number; failed: number; refused: number } => ({
  skipped: rows.filter((r) => r.expect === 'skipped_duplicate').length,
  failed: rows.filter((r) => r.expect === 'failed' && r.bad_kind !== 'empty').length,   // an empty file never gets into the run: refused at upload
  refused: rows.filter((r) => r.bad_kind === 'empty').length,
});

// ---- the probe: is the site usable while a run goes ------------------------------------------------------------------
type Probe = { stop: () => { n: number; errors: number; jobsMax: number; pageMax: number; slowest: string; jobsMs: number[]; pageMs: number[] } };
function startProbe(who: string): Probe {
  const jobsMs: number[] = [];
  const pageMs: number[] = [];
  let errors = 0;
  let slowest = '';
  let slowestMs = 0;
  let live = true;
  const once = async (): Promise<void> => {
    const t = Date.now();
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'app' };
      if (jar.size) headers['Cookie'] = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
      const r = await fetch(`${BASE}/api/jobs?limit=50`, { headers });
      await r.arrayBuffer();
      if (!r.ok) throw new Error(`GET /api/jobs ${r.status}`);
      const a = Date.now() - t;
      jobsMs.push(a);
      // one page load: the page and everything it names, fetched together
      const t2 = Date.now();
      const home = await fetch(`${BASE}/`);
      const html = await home.text();
      if (!home.ok) throw new Error(`GET / ${home.status}`);
      const assets = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)].map((x) => x[1] ?? '');
      const got = await Promise.all(assets.map(async (u) => { const x = await fetch(BASE + u); await x.arrayBuffer(); return x.ok; }));
      if (got.some((ok) => !ok)) throw new Error('an asset of the page did not load');
      const b = Date.now() - t2;
      pageMs.push(b);
      if (Math.max(a, b) > slowestMs) { slowestMs = Math.max(a, b); slowest = a >= b ? `GET /api/jobs ${a} ms` : `page load (${assets.length + 1} files) ${b} ms`; }
    } catch (e) {
      errors++;
      line(who, 'probe', `FAILED ${errMsg(e)}`);
    }
  };
  void (async () => { while (live) { await once(); for (let i = 0; i < PROBE_S * 10 && live; i++) await sleep(100); } })();
  return {
    stop: () => {
      live = false;
      return { n: jobsMs.length, errors, jobsMax: Math.max(0, ...jobsMs), pageMax: Math.max(0, ...pageMs), slowest, jobsMs, pageMs };
    },
  };
}

// ---- one job's job, one run ------------------------------------------------------------------------------------------
async function ensureJob(c: (typeof CLIENTS)[number], key: string): Promise<Obj> {
  const jobsFx: Obj[] = readJson('fixtures/jobs/jobs.json')['jobs'];
  const fx = jobsFx.find((j) => j['id'] === key);
  if (!fx) throw new Error(`fixtures/jobs/jobs.json has no job ${key}`);
  const list: Obj[] = (await call('GET', '/api/jobs?limit=200'))['items'];
  let job = list.find((j) => j['title'] === fx['title']);
  if (job && job['status'] === 'confirmed') return job;
  if (!job) {
    const positions: Obj[] = (await call('GET', '/api/job-refs'))['items'] ?? [];
    const pos = fx['position_id'] ? positions.find((p) => p['id'] === fx['position_id']) : null;
    const unit_id = pos ? pos['unit_id'] : md5id(`unit:${c.code}:${fx['pod']}`);
    const extra = { unit_id, title: fx['title'], ...(pos ? { external_ref: pos['id'] } : {}) };
    const bytes = readFileSync(new URL(`fixtures/jobs/${fx['file']}`, root));
    if (['docx', 'pdf'].includes(fx['format'])) {
      job = await call('POST', '/api/jobs', { made_from: 'file', ...extra });
      const id = job['id'];
      await call('PUT', `/api/jobs/${id}/file`, undefined, { name: fx['file'], bytes });
      job = await call('GET', `/api/jobs/${id}`);
    } else {
      job = await call('POST', '/api/jobs', { made_from: 'text', text: bytes.toString('utf8'), ...extra });
    }
  } else {
    job = await call('GET', `/api/jobs/${job['id']}`);
  }
  const t = Date.now();
  while (job && job['criteria_state'] === 'drafting' && Date.now() - t < 120000) {
    await sleep(1000);
    job = await call('GET', `/api/jobs/${job['id']}`);
  }
  if (!job || job['status'] === 'confirmed') return job;
  if (job['criteria_state'] !== 'drafted' || !(job['criteria'] ?? []).length) throw new Error(`job ${key}: criteria ${job['criteria_state']}`);
  let n = 0;
  const drafted: Obj[] = job['criteria'];
  const checked = drafted.map((x) => ({ ...x, must: x['must'] && !String(x['tag']).startsWith('new:') && ++n <= 8 }));
  job = await call('PUT', `/api/jobs/${job['id']}/criteria`, { criteria: checked });
  return call('POST', `/api/jobs/${job['id']}/confirm`);
}
type Item = { name: string; bytes: Uint8Array; refuse?: boolean };  // refuse: an empty file, which the product turns away at upload
async function uploadAndWait(who: string, step: string, job: Obj, source: string, items: Item[], expect: { skipped: number; failed: number; refused: number } | null, probe: boolean): Promise<Obj> {
  const p = probe ? startProbe(who) : null;
  const retriesBefore = raceRetries;
  const t0 = Date.now();
  let run = await call('POST', '/api/runs', { job_id: job['id'], source_id: md5id(`source:${CLIENT_CODE}:${source}`), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  // requests: one per file, or one per ZIP of --zip files; --parallel at once, like a browser
  const requests: Item[] = [];
  if (ZIP > 0) for (let i = 0; i < items.length; i += ZIP) requests.push({ name: `batch-${String(i / ZIP + 1).padStart(3, '0')}.zip`, bytes: makeZip(items.slice(i, i + ZIP)) });
  else requests.push(...items);
  const accepts: number[] = [];
  let refused = 0;
  let refusal = '';
  let next = 0;
  const worker = async (): Promise<void> => {
    for (;;) {
      const r = requests[next++];
      if (!r) return;
      try {
        const a = await call('PUT', `/api/runs/${run['id']}/files`, undefined, r);
        if (r.refuse && ZIP === 0) throw new Error(`${r.name}: an empty file was accepted`);
        accepts.push(a['accept_ms']);
      } catch (e) {
        const m = errMsg(e);
        if (!(r.refuse && ZIP === 0 && m.includes('-> 422'))) throw e;
        refused++;
        refusal = m.slice(m.indexOf('-> 422') + 7);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, PARALLEL) }, worker));
  const tAccepted = Date.now() - t0;
  run = await call('POST', `/api/runs/${run['id']}/close`);
  accepts.sort((a, b) => a - b);
  const slow = accepts[accepts.length - 1] ?? 0;
  const med = accepts[Math.floor(accepts.length / 2)] ?? 0;
  line(who, `${step} up`, `${items.length} CVs in ${requests.length} request${requests.length === 1 ? '' : 's'}, all accepted in ${secs(tAccepted)} s (accept time per request: median ${med} ms, slowest ${slow} ms; ${raceRetries - retriesBefore} sent again after a 500 from two uploads at once)${refused ? `; ${refused} empty file${refused === 1 ? '' : 's'} refused at upload: ${refusal}` : ''}`);

  const t1 = Date.now();
  let lastPrint = 0;
  while (run['status'] === 'running') {
    if (Date.now() - t1 > WAIT_MIN * 60000) throw new Error(`run ${run['id']} is still ${run['stage']} after ${WAIT_MIN} minutes (${JSON.stringify(run['stages'])})`);
    await sleep(2000);
    run = await call('GET', `/api/runs/${run['id']}`);
    if (Date.now() - lastPrint > 60000) { lastPrint = Date.now(); line(who, `${step} ..`, `${run['stage']}: ${JSON.stringify(run['stages'])}`); }
  }
  const runMs = Date.now() - t1;
  const pr = p ? p.stop() : null;
  const cost = Number(run['cost_usd'] ?? 0).toFixed(4);
  line(who, `${step} run`, `${run['status']} in ${secs(runMs)} s (${secs(Date.now() - t0)} s from the first byte): total ${run['total']}, screened ${run['stages']?.['done']}, skipped ${run['skipped']}, failed ${run['failed']}, ${run['ai_calls']} AI calls, $${cost}`);
  if (pr) line(who, `${step} site`, `${pr.n} probes every ${PROBE_S} s: slowest ${pr.slowest || 'none'}; GET /api/jobs max ${pr.jobsMax} ms, page load max ${pr.pageMax} ms, ${pr.errors} errors`);
  if (run['status'] !== 'done') throw new Error(`run ${run['id']} ended ${run['status']} at ${run['stage']}`);
  if (run['total'] !== items.length - refused) throw new Error(`run ${run['id']}: total ${run['total']}, ${items.length - refused} accepted`);
  if (expect && (run['skipped'] !== expect.skipped || run['failed'] !== expect.failed)) {
    throw new Error(`run ${run['id']}: skipped ${run['skipped']} and failed ${run['failed']}, the set holds ${expect.skipped} byte copies and ${expect.failed} bad files that get into the run (a stack that already holds these CVs gives other numbers: reset it)`);
  }
  if (pr && pr.errors) throw new Error(`${pr.errors} site probes failed during the run`);
  return run;
}
let CLIENT_CODE = '';

// ---- main ------------------------------------------------------------------------------------------------------------
const t00 = Date.now();
const users: Obj[] = readJson('fixtures/seed/users.json')['users'];
let failed = false;
for (const c of CLIENTS) {
  if (ONLY !== 'all' && ONLY !== c.code) continue;
  if (SET === 'quarter' && c.code !== 'silico') continue;
  CLIENT_CODE = c.code;
  jar.clear();
  try {
    const lead = c.lead ? { id: c.lead } : users.find((u) => u['client'] === c.tenant && u['sign_in']);
    if (!lead) throw new Error(`fixtures/seed/users.json has no sign_in user for ${c.tenant}`);
    const s = await call('POST', '/api/session', { user_code: lead['id'] });
    line(c.name, 'sign in', `ok as ${s['user'].name} (${s['user'].role})`);

    if (FOLDER) {
      const files = readdirSync(FOLDER).filter((f) => ['.pdf', '.docx', '.txt', '.zip'].includes(extname(f).toLowerCase())).sort();
      if (!files.length) usage(`${FOLDER} holds no .pdf, .docx, .txt or .zip file`);
      const items = files.map((f) => ({ name: basename(f), bytes: readFileSync(join(FOLDER, f)) }));
      const job = await ensureJob(c, c.sets[0]?.key ?? c.quarterJob);
      line(c.name, 'job', `${job['title']}: ${job['criteria']?.length ?? '?'} criteria, confirmed`);
      await uploadAndWait(c.name, 'folder', job, 'referral', items, null, false);
      continue;
    }

    if (SET === 'quarter') {
      const m = loadSet('silico');
      const n = COUNT > 0 ? Math.min(COUNT, m.count) : m.count;
      const rows = m.files.slice(0, n);
      const job = await ensureJob(c, c.quarterJob);
      line(c.name, 'job', `${job['title']}: confirmed; quarter set: ${n} CVs, ${expectOf(rows).skipped} byte copies, ${expectOf(rows).failed + expectOf(rows).refused} bad files (${expectOf(rows).refused} empty), ${rows.filter((r) => r.same_person_as).length} same person twice`);
      await uploadAndWait(c.name, 'quarter', job, 'board_a', rows.map((r) => ({ name: r.file, bytes: fileOf('silico', r), refuse: r.bad_kind === 'empty' })), expectOf(rows), true);
      continue;
    }

    const total = c.sets.reduce((a, p) => a + p.count, 0);
    let sent = 0;
    const jobsDone: string[] = [];
    for (const plan of c.sets) {
      const want = COUNT > 0 ? Math.max(1, Math.floor((plan.count * COUNT) / total)) : plan.count;
      const job = await ensureJob(c, plan.key);
      line(c.name, 'job', `${plan.key}: ${job['title']}: confirmed, ${job['criteria']?.length ?? '?'} criteria`);
      const rows = pick(plan.set, plan.role, want);
      const run = await uploadAndWait(c.name, plan.key, job, plan.source, rows.map((r) => ({ name: r.file, bytes: fileOf(plan.set, r), refuse: r.bad_kind === 'empty' })), expectOf(rows), false);
      sent += rows.length;
      jobsDone.push(`${plan.key} ${rows.length}`);
      const list = await call('GET', `/api/jobs/${job['id']}/applications?limit=1`);
      const b = list['bands'] ?? {};
      line(c.name, `${plan.key} list`, `${list['total']} on the screened list (run ${String(run['id']).slice(0, 8)}): strong ${b.strong}, good ${b.good}, partial ${b.partial}, low ${b.low}`);
    }
    line(c.name, 'total', `${sent} CVs in ${c.sets.length} runs: ${jobsDone.join(', ')}`);
  } catch (e) {
    line(c.name, 'FAILED', errMsg(e));
    failed = true;
    break;
  }
}
console.log(failed ? `seed-volume: FAILED against ${BASE}` : `seed-volume: ok against ${BASE} in ${secs(Date.now() - t00)} s`);
process.exit(failed ? 1 : 0);
