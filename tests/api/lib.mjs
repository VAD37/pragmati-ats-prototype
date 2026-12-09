// Shared helpers for the API tests. Each test signs in through the product's own routes, as a real user would.
// Base URL: first argument, or API_BASE, or http://localhost:8080. Last line of every test: PASS or FAIL <why>.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { crc32, deflateRawSync } from 'node:zlib';

export const BASE = (process.argv[2] || process.env.API_BASE || 'http://localhost:8080').replace(/\/$/, '');
const root = new URL('../../', import.meta.url);
/** @param {string} p */
export const read = (p) => readFileSync(new URL(p, root));
/** @param {string} p @returns {any} */
export const json = (p) => JSON.parse(read(p).toString('utf8'));
/** @param {number} ms */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** @param {string} s */
export const md5id = (s) => {
  const h = createHash('md5').update(s).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
// The one user per client on the sign-in page: a recruiter with every unit and the top rank (DONE@d995f05 default 60).
export const LEAD = { carbon: 'u_cb_recruiter', silico: 'u_si_recruiter' };
/** @returns {any[]} */
export const manifest = () => json('fixtures/cvs/manifest.json').files;
/** @param {string} id @returns {any} */
export const jobFixture = (id) => json('fixtures/jobs/jobs.json').jobs.find((j) => j.id === id);

export class Client {
  constructor() { this.jar = new Map(); }

  /** @param {string} method @param {string} path @param {any} [body] @param {{name: string, bytes: any}} [raw] @returns {Promise<{status: number, body: any}>} */
  async call(method, path, body, raw) {
    const headers = { 'X-Requested-With': 'app' };
    if (this.jar.size) headers.Cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let data;
    if (raw) {
      data = raw.bytes;
      headers['Content-Type'] = 'application/octet-stream';
      headers['X-File-Name'] = encodeURIComponent(raw.name);
    } else if (body !== undefined) {
      data = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(BASE + path, { method, headers, body: data, redirect: 'manual' });
    for (const c of res.headers.getSetCookie ? res.headers.getSetCookie() : []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      this.jar.set(pair.slice(0, i).trim(), pair.slice(i + 1));
    }
    const text = await res.text();
    let out = null;
    try { out = text ? JSON.parse(text) : null; } catch { out = text; }
    return { status: res.status, body: out, headers: Object.fromEntries(res.headers) };
  }

  /** @param {string} method @param {string} path @param {any} [body] @param {{name: string, bytes: any}} [raw] @returns {Promise<any>} */
  async ok(method, path, body, raw) {
    const r = await this.call(method, path, body, raw);
    if (r.status >= 400) {
      const e = r.body && r.body.error ? `${r.body.error.code}: ${r.body.error.message}` : String(r.body).slice(0, 120);
      throw new Error(`${method} ${path} -> ${r.status} ${e}`);
    }
    return r.body;
  }

  /** @param {string} userCode */
  static async as(userCode) {
    const c = new Client();
    await c.ok('POST', '/api/session', { user_code: userCode });
    return c;
  }
}

// A confirmed job from a saved job (0 AI calls), in the given unit.
/** @param {Client} c @param {string} unitId @param {Record<string, any>} [extra] @returns {Promise<any>} */
export async function templateJob(c, unitId, extra = {}) {
  const tpl = (await c.ok('GET', '/api/job-templates')).items[0];
  if (!tpl) throw new Error('no saved job for this client');
  let job = await c.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: unitId, ...extra });
  if (job.criteria.filter((x) => x.must).length > 8) {
    let n = 0;
    job = await c.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: job.criteria.map((x) => ({ ...x, must: x.must && ++n <= 8 })) });
  }
  return c.ok('POST', `/api/jobs/${job.id}/confirm`);
}

// One run of the given manifest entries; waits until it ends.
/** @param {Client} c @param {string} jobId @param {any[]} files @param {{client?: string, source?: string, wait?: number}} [opts] @returns {Promise<{run: any, accepts: number[]}>} */
export async function runOf(c, jobId, files, { client, source = 'board_a', wait = 300 } = {}) {
  let run = await c.ok('POST', '/api/runs', { job_id: jobId, source_id: md5id(`source:${client}:${source}`), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  const accepts = [];
  for (const f of files) {
    // a manifest entry (read from fixtures/cvs) or a file made by the test: {name, bytes}
    const raw = f.bytes instanceof Uint8Array ? { name: f.name, bytes: f.bytes } : { name: f.file.split('/').pop(), bytes: read(`fixtures/cvs/${f.file}`) };
    const r = await c.ok('PUT', `/api/runs/${run.id}/files`, undefined, raw);
    accepts.push(r.accept_ms);
  }
  run = await c.ok('POST', `/api/runs/${run.id}/close`);
  const t = Date.now();
  while (run.status === 'running' && Date.now() - t < wait * 1000) {
    await sleep(1500);
    run = await c.ok('GET', `/api/runs/${run.id}`);
  }
  return { run, accepts };
}

// Runs a test body: prints its lines, then PASS or FAIL. Exit 0 on PASS.
/** @param {string} name @param {(check: (ok: any, what: string) => void) => Promise<void>} body */
export async function test(name, body) {
  const fails = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  try {
    await body(check);
  } catch (e) {
    fails.push(e.message);
    console.log(`FAIL ${e.message}`);
  }
  console.log(fails.length ? `FAIL ${name}: ${fails[0]}` : `PASS ${name}`);
  process.exitCode = fails.length ? 1 : 0;
}

// A ZIP file made here (no package): members are deflated. For upload tests of ZIPs no fixture holds.
/** @param {{name: string, bytes: Buffer}[]} members @returns {Buffer} */
export function makeZip(members) {
  const local = [];
  const central = [];
  let at = 0;
  for (const m of members) {
    const name = Buffer.from(m.name, 'utf8');
    const packed = deflateRawSync(m.bytes, { level: 9 });
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
    head.writeUInt32LE(crc32(m.bytes), 14); head.writeUInt32LE(packed.length, 18); head.writeUInt32LE(m.bytes.length, 22);
    head.writeUInt16LE(name.length, 26);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(8, 10);
    dir.writeUInt32LE(crc32(m.bytes), 16); dir.writeUInt32LE(packed.length, 20); dir.writeUInt32LE(m.bytes.length, 24);
    dir.writeUInt16LE(name.length, 28); dir.writeUInt32LE(at, 42);
    local.push(head, name, packed);
    central.push(dir, name);
    at += 30 + name.length + packed.length;
  }
  const dirBytes = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(members.length, 8); end.writeUInt16LE(members.length, 10);
  end.writeUInt32LE(dirBytes.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, dirBytes, end]);
}

// Random lower-case letters: a mark no earlier run of a test has used.
/** @param {number} [n] */
export const letters = (n = 10) => Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
/** @param {number} n */
export const digits = (n) => Array.from({ length: n }, () => String(Math.floor(Math.random() * 10))).join('');

// A CV made by the test, as a text file. Its mark is in its lines, so no stored AI reply covers it and no
// earlier run holds the same file. `given` is a made-up given name no other person has: search by it.
/** @param {{family?: string, email?: string, phone?: string, role?: string, extra?: string[], mark?: string, given?: string}} [o] */
export function freshCv(o = {}) {
  const mark = o.mark || letters(10);
  const given = o.given || mark[0].toUpperCase() + mark.slice(1, 7);
  const person = `${o.family || 'Nguyễn Thị'} ${given}`;
  const text = [
    person,
    o.role || 'Senior accountant',
    ...(o.email ? [`Email: ${o.email}`] : []),
    ...(o.phone ? [`Phone: ${o.phone}`] : []),
    '',
    'Experience',
    'Chief accountant at a trading firm, 03/2015 - 05/2024.',
    'Month-end close, tax filing, audit support, Excel.',
    `Project ${mark}: moved the ledger to a new system.`,
    ...(o.extra || []),
    '',
    'Education',
    'Bachelor of Accounting, 2010',
    '',
  ].join('\n');
  return { name: `cv-${mark}.txt`, bytes: Buffer.from(text, 'utf8'), mark, given, person, text };
}

// Every event of one name on one run (the caller's client), oldest last.
/** @param {Client} c @param {string} runId @param {string} name @returns {Promise<any[]>} */
export async function runEvents(c, runId, name) {
  const out = [];
  for (let off = 0; off < 5000; off += 200) {
    const page = (await c.ok('GET', `/api/events?run_id=${runId}&name=${name}&limit=200&offset=${off}`)).items;
    out.push(...page);
    if (page.length < 200) break;
  }
  return out;
}

/** @param {Client} c @param {string} name @returns {Promise<number>} */
export const eventTotal = async (c, name) => (await c.ok('GET', `/api/events?name=${name}&limit=1`)).total;

// A CV's text as one string. view: 'read' (as read) or 'masked' (identity hidden, as the AI is sent it).
/** @param {Client} c @param {string} cvId @param {string} [view] @returns {Promise<{text: string, masked: any}>} */
export async function cvText(c, cvId, view = 'read') {
  const r = await c.ok('GET', `/api/cvs/${cvId}/text?view=${view}`);
  return { text: r.pages.flatMap((/** @type {any} */ p) => p.lines.map((/** @type {any} */ l) => l.text)).join('\n'), masked: r.masked };
}
