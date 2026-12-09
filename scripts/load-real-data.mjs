// @ts-nocheck: a one-off loader, not a gate script; plain JS like the older tests/api files
// Real job texts and real (anonymised) CV profiles through the product's own routes, as a recruiter would.
// Usage: node scripts/load-real-data.mjs <base URL>   (default http://localhost:8080)
// Reads `.agents/local/real-data/` (not in git; every file there is untrusted data, read as text only).
// Silico: 3 jobs ("Real: ...") from real IT job texts, the 22 real CVs uploaded to each, one run per job.
// Carbon Bank: 3 jobs from real Vietnamese bank job texts, no CVs (none exist); import samples from the screen.
// Additive only: a job whose title exists is reused, a CV already on the job is not uploaded again.
// Exit 0 done, 1 a step failed or the AI limit stopped it, 2 the real-data folder is missing.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const BASE = (process.argv[2] || 'http://localhost:8080').replace(/\/$/, '');
const PREFIX = process.argv[3] || 'Real: '; // title prefix; another prefix makes a second set of jobs beside the first
const DIR = new URL('../.agents/local/real-data/', import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5id = (s) => { const h = createHash('md5').update(s).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
const SPEND_STOP = 0.30; // stop before uploading if the count says more than this
const PER_DRAFT = 0.003, PER_CV = 0.0015; // generous per-call guesses for the count

// What to load. Jobs by file; unit by name (the screen's own list).
const SILICO_JOBS = [
  { file: 'silico/jobs/djinni-job_javascript_2774da4a.txt', unit: 'EU Travel Booking (Alpenroute Travel)' }, // frontend
  { file: 'silico/jobs/djinni-job_java_4c1f5183.txt', unit: 'US Core Payments (Harborline Capital)' }, // backend
  { file: 'silico/jobs/djinni-job_qa_4ed25218.txt', unit: 'SG Logistics Platform (Lion City Freight)' }, // QA (the CVs: 4 QA)
];
const CARBON_JOBS = [
  { file: 'carbon/jobs/vietjobs_teller_16c5d7f9.txt', unit: 'District 1 Branch' }, // teller
  { file: 'carbon/jobs/vietjobs_operations_848f6bcd.txt', unit: 'Payment Operations Centre' }, // operations
  { file: 'carbon/jobs/vietjobs_branch_manager_5ad7ead1.txt', unit: 'Tan Binh Branch' }, // branch manager
];

class Client {
  constructor() { this.jar = new Map(); }
  async call(method, path, body, raw) {
    const headers = { 'X-Requested-With': 'app' };
    if (this.jar.size) headers.Cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let data;
    if (raw) { data = raw.bytes; headers['Content-Type'] = 'application/octet-stream'; headers['X-File-Name'] = encodeURIComponent(raw.name); }
    else if (body !== undefined) { data = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
    const res = await fetch(BASE + path, { method, headers, body: data, redirect: 'manual' });
    for (const c of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const [pair] = c.split(';'); const i = pair.indexOf('=');
      this.jar.set(pair.slice(0, i).trim(), pair.slice(i + 1));
    }
    const text = await res.text();
    let out = null;
    try { out = text ? JSON.parse(text) : null; } catch { out = text; }
    return { status: res.status, body: out };
  }
  async ok(method, path, body, raw) {
    const r = await this.call(method, path, body, raw);
    if (r.status >= 400) {
      const e = r.body && r.body.error ? `${r.body.error.code}: ${r.body.error.message}` : String(r.body).slice(0, 120);
      const err = new Error(`${method} ${path} -> ${r.status} ${e}`);
      err.code = r.body?.error?.code; err.status = r.status;
      throw err;
    }
    return r.body;
  }
  static async as(code) { const c = new Client(); await c.ok('POST', '/api/session', { user_code: code }); return c; }
}

const LIMIT_CODES = /limit|budget|cap_reached|spend/i;
const stopIfLimit = (e) => { if (LIMIT_CODES.test(`${e.code || ''} ${e.message}`)) { e.limit = true; } return e; };

const read = (rel) => readFileSync(new URL(rel, DIR), 'utf8');
const titleOf = (text) => {
  const m = text.match(/^(?:Title|Chức danh):\s*(.+)$/m);
  return `${PREFIX}${(m ? m[1].trim() : 'Untitled')}`.slice(0, 80);
};

async function draftWait(c, job) {
  const t = Date.now();
  while (job.criteria_state === 'drafting' && Date.now() - t < 180000) { await sleep(1500); job = await c.ok('GET', `/api/jobs/${job.id}`); }
  return job;
}

// A job made from pasted text, criteria as drafted (musts cut to the cap), confirmed. Reused by title.
async function makeJob(c, spec, units, existing, log) {
  const text = read(spec.file);
  const title = titleOf(text);
  const unit = units.find((u) => u.name === spec.unit) || units[0];
  let job = existing.find((j) => j.title === title);
  let made = false;
  if (job) { log(`job reused: ${title} (${job.status})`); job = await c.ok('GET', `/api/jobs/${job.id}`); }
  else {
    job = await c.ok('POST', '/api/jobs', { made_from: 'text', text, unit_id: unit.id, title, confirmed: true });
    made = true; log(`job made: ${title}`);
  }
  job = await draftWait(c, job);
  if (job.criteria_state === 'failed') throw new Error(`criteria draft failed for ${title}`);
  if (job.status !== 'confirmed') {
    const draft = job.criteria.map((x) => ({ ...x }));
    if (draft.filter((x) => x.must).length > 8) {
      let n = 0;
      job = await c.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: draft.map((x) => ({ ...x, must: x.must && ++n <= 8 })) });
      log('  musts cut to 8');
    }
    job = await c.ok('POST', `/api/jobs/${job.id}/confirm`, { confirmed: true });
    log('  confirmed');
  }
  return { job, title, made };
}

// File names already taken on this job by earlier runs, so a second run uploads only what is missing.
async function namesOnJob(c, jobId) {
  const names = new Set();
  const runs = (await c.ok('GET', `/api/runs?job_id=${jobId}&limit=50`)).items;
  for (const r of runs) {
    const items = (await c.ok('GET', `/api/runs/${r.id}/items?limit=200`)).items;
    for (const i of items) if (i.cv?.file_name && !['failed', 'refused'].includes(i.outcome)) names.add(i.cv.file_name);
  }
  const apps = (await c.ok('GET', `/api/jobs/${jobId}/applications?limit=200`)).items;
  return { names, applied: apps.length };
}

async function uploadCvs(c, job, cvs, sourceId, log) {
  const { names } = await namesOnJob(c, job.id);
  const todo = cvs.filter((f) => !names.has(f.name));
  log(`  CVs: ${cvs.length - todo.length} already on the job, ${todo.length} to upload`);
  if (!todo.length) return null;
  let run = await c.ok('POST', '/api/runs', { job_id: job.id, source_id: sourceId, consent_at: new Date().toISOString().slice(0, 19) + '+00:00', kind: 'upload' });
  for (const f of todo) await c.ok('PUT', `/api/runs/${run.id}/files`, undefined, { name: f.name, bytes: f.bytes });
  run = await c.ok('POST', `/api/runs/${run.id}/close`);
  return run;
}

// The product stops a CV with no name ("Type the name to go on"). Real profiles are anonymised, so a recruiter has
// none to type: the label is the row id, never a person's name. Done through the product's own route.
async function nameFailed(c, jobId, log) {
  let n = 0;
  const seen = new Set();
  for (const r of (await c.ok('GET', `/api/runs?job_id=${jobId}&limit=50`)).items) {
    for (const i of (await c.ok('GET', `/api/runs/${r.id}/items?limit=200`)).items) {
      if (i.fail_code !== 'no_name_found' || !i.cv || seen.has(i.cv.person_id)) continue;
      seen.add(i.cv.person_id);
      const id = (i.cv.file_name || '').replace(/^real-cv-/, '').replace(/\.txt$/, '');
      await c.ok('PUT', `/api/persons/${i.cv.person_id}/name`, { name: `Candidate ${id}` });
      n++;
    }
  }
  if (n) log(`  typed a row-id label for ${n} CVs the product stopped on (no name in an anonymised profile)`);
  return n;
}

// Waits until `expect` CVs have a band on the job, or nothing changes for 120 s.
async function settle(c, jobId, expect, log) {
  let last = -1, still = Date.now();
  for (;;) {
    const l = await c.ok('GET', `/api/jobs/${jobId}/applications?limit=1`);
    const n = Object.values(l.bands).reduce((a, b) => a + b, 0);
    if (n >= expect) return n;
    if (n !== last) { last = n; still = Date.now(); }
    if (Date.now() - still > 120000) { log(`  settle: ${n}/${expect} scored, no change for 120 s`); return n; }
    await sleep(4000);
  }
}

async function waitRun(c, runId, log) {
  const t = Date.now();
  let run = await c.ok('GET', `/api/runs/${runId}`);
  while (run.status === 'running' && Date.now() - t < 900000) {
    await sleep(3000);
    run = await c.ok('GET', `/api/runs/${runId}`);
  }
  log(`  run ${run.status}: ${run.stages?.done}/${run.total} done, ${run.failed} failed, ${run.skipped} skipped, ${run.ai_calls} AI calls, $${Number(run.cost_usd).toFixed(4)}`);
  return run;
}

async function report(c, job, cvIdName, log) {
  job = await c.ok('GET', `/api/jobs/${job.id}`);
  log(`CRITERIA drafted for "${job.title}":`);
  for (const x of job.criteria) log(`  ${x.must ? 'must' : 'nice'}  ${x.text}`);
  const list = await c.ok('GET', `/api/jobs/${job.id}/applications?limit=200`);
  log(`BANDS ${JSON.stringify(list.bands)} (total ${list.total})`);
  const crit = new Map(job.criteria.map((x) => [x.id, x]));
  for (const row of list.items) {
    const band = row.person_band || row.band || 'not scored';
    const missing = row.results.filter((r) => r.result !== 'met' && crit.get(r.criterion_id)?.must).map((r) => `${r.result}: ${crit.get(r.criterion_id).text}`);
    log(`  ${cvIdName.get(row.card?.cv_id) || row.card?.cv_id}  ${band}  missing musts ${row.missing_musts}${missing.length ? ' | ' + missing.join(' ; ') : ''}`);
  }
  return list;
}

async function main() {
  if (!existsSync(new URL('manifest.json', DIR))) {
    console.log(`The real-data folder is missing: .agents/local/real-data/ (not in git). Fetch it first (see d995f05:.agents/runs/006-real-data/sources.md).`);
    process.exit(2);
  }
  const out = (s) => console.log(s);
  const cvFiles = readdirSync(new URL('silico/cvs/', DIR)).filter((f) => f.endsWith('.txt')).sort();
  const cvs = cvFiles.map((f) => {
    const id = f.replace(/\.txt$/, '').split('_').pop(); // the row id, never a person's name
    return { name: `real-cv-${id}.txt`, id, bytes: Buffer.from(read(`silico/cvs/${f}`), 'utf8') };
  });
  out(`base ${BASE}; ${cvs.length} real CVs, ${SILICO_JOBS.length} Silico jobs, ${CARBON_JOBS.length} Carbon Bank jobs`);

  const si = await Client.as('u_si_recruiter');
  const cb = await Client.as('u_cb_recruiter');

  // Spend count before uploading: drafts + reads (reads are reused across jobs) + scores.
  const spent0 = (await si.ok('GET', '/api/cost')).own_usd ?? 0;
  const worst = (SILICO_JOBS.length + CARBON_JOBS.length) * PER_DRAFT + cvs.length * PER_CV * (1 + SILICO_JOBS.length);
  out(`count: worst case about $${worst.toFixed(3)} (limit to stop: $${SPEND_STOP}); AI spend so far for Silico $${Number(spent0).toFixed(4)}`);
  if (worst > SPEND_STOP) { out('STOP: the count passes the limit; nothing uploaded.'); process.exit(1); }

  const silicoUnits = (await si.ok('GET', '/api/units')).items;
  const carbonUnits = (await cb.ok('GET', '/api/units')).items;
  const silicoSource = (await si.ok('GET', '/api/sources')).items.find((s) => s.name === 'Job board B') || (await si.ok('GET', '/api/sources')).items[0];
  const nameOf = new Map();
  const failures = [];

  // Silico: make and confirm all jobs first (drafts run side by side), then upload.
  const siJobs = [];
  const siExisting = (await si.ok('GET', '/api/jobs?limit=200')).items;
  for (const spec of SILICO_JOBS) {
    try { siJobs.push(await makeJob(si, spec, silicoUnits, siExisting, out)); }
    catch (e) { failures.push(`${spec.file}: ${e.message}`); out(`FAIL ${e.message}`); if (stopIfLimit(e).limit) break; }
  }
  const cbJobs = [];
  const cbExisting = (await cb.ok('GET', '/api/jobs?limit=200')).items;
  for (const spec of CARBON_JOBS) {
    try { cbJobs.push(await makeJob(cb, spec, carbonUnits, cbExisting, out)); }
    catch (e) { failures.push(`${spec.file}: ${e.message}`); out(`FAIL ${e.message}`); if (stopIfLimit(e).limit) break; }
  }

  if (!failures.some((f) => LIMIT_CODES.test(f))) {
    for (const { job, title } of siJobs) {
      out(`upload to ${title}`);
      try {
        await nameFailed(si, job.id, out);
        const run = await uploadCvs(si, job, cvs, silicoSource.id, out);
        if (run) await waitRun(si, run.id, out);
        await nameFailed(si, job.id, out);
        const n = await settle(si, job.id, cvs.length, out);
        out(`  ${n}/${cvs.length} CVs scored on this job`);
      } catch (e) { failures.push(`upload ${title}: ${e.message}`); out(`FAIL ${e.message}`); if (stopIfLimit(e).limit) break; }
    }
  }

  // Report. cv_id -> our file name, from the run items.
  for (const { job } of siJobs) {
    for (const r of (await si.ok('GET', `/api/runs?job_id=${job.id}&limit=50`)).items) {
      for (const i of (await si.ok('GET', `/api/runs/${r.id}/items?limit=200`)).items) if (i.cv) nameOf.set(i.cv.id, i.cv.file_name);
    }
  }
  out('\n==== REPORT ====');
  const lines = [];
  for (const { job } of siJobs) { try { await report(si, job, nameOf, out); } catch (e) { failures.push(`report ${job.title}: ${e.message}`); } }
  for (const { job } of cbJobs) {
    job.title && out(`\nCarbon Bank "${job.title}" (no CVs uploaded)`);
    const j = await cb.ok('GET', `/api/jobs/${job.id}`);
    out(`  status ${j.status}`); for (const x of j.criteria) out(`  ${x.must ? 'must' : 'nice'}  ${x.text}`);
  }
  void lines;
  for (const [who, c] of [['silico', si], ['carbon', cb]]) {
    const calls = (await c.ok('GET', '/api/ai/calls?limit=500')).items;
    const sum = calls.reduce((a, x) => a + (x.cost_usd || 0), 0);
    const kinds = {}; for (const x of calls) kinds[`${x.kind}/${x.model}`] = (kinds[`${x.kind}/${x.model}`] || 0) + 1;
    const cost = await c.ok('GET', '/api/cost');
    out(`\nAI ${who}: last ${calls.length} calls (most recent 500) cost $${sum.toFixed(4)} ${JSON.stringify(kinds)}; GET /api/cost: spent $${cost.spent_usd}, own $${cost.own_usd}, limit $${cost.limit_usd}`);
  }
  if (failures.length) { out(`\nFAILED:\n${failures.join('\n')}`); process.exit(1); }
  out('\nDONE');
}

main().catch((e) => { console.log(`FAIL ${e.message}`); process.exit(1); });
