import fs from 'node:fs';
import path from 'node:path';
import { Rng, sha256, slug } from './util.mjs';
import { planPeople } from './plan.mjs';
import { makeIdentity } from './model.mjs';
import * as D from './data.mjs';
import { STYLES, renderPdf } from './render.mjs';

// Variants of the generated CVs: other people, not other files. Used by step P4 (1,000 CVs for Silico) and by the
// volume runs (more than 100 CVs per client, more than 100 on a junior job). Not committed: made on demand.
//
// What varies, per variant: name, email, phones, address, id number, links; the employers (drawn again from the
// same pool); the dates (every earlier job moves back by 0 to 8 months, the length of each job stays, so the years
// the CV states stay true); the skills (0 to 2 dropped, sometimes a "learning" line too); layout and page size.
// What is planted on purpose, in known counts (the same rule at any size, so a set of N has counts you can add up):
//   bad file    every 50th variant:   empty, wrong type (HTML named .pdf) or cut in half. Expected: failed.
//   byte copy   every 50th (25th) and every 100th (12th) variant: the bytes of an earlier variant of the same role,
//               under another name. Expected: skipped_duplicate when its original is in the same run.
//   twin        every 100th (37th) variant: another file, same person (same email and phone as an earlier variant).
//               Expected: ok, and the two people are one person record.
// The files stay small (one page, about 35 KB).
/** @typedef {Record<string, any>} Obj */
/** @type {Record<string, {client: string, tag: string, roles: [string, number][], pool?: {folder: string, prefix: string}}>} */
export const SETS = {
  silico: { client: 'silico', tag: 'si', roles: [['backend', 24], ['frontend', 22], ['qa', 10], ['devops', 18], ['data', 14], ['architect', 12]] },
  silicovol: { client: 'silico', tag: 'sv', roles: [['frontend', 50], ['devops', 40], ['qa', 10]] },
  bank: { client: 'bank', tag: 'cb', roles: [['teller', 50], ['ops', 30], ['branch_manager', 15], ['risk', 5]] },
  // The pool of the mock import module (DONE@d995f05 default 83): not committed, clean (no bad file, no copy, no twin), one folder per client.
  pool_carbon: { client: 'bank', tag: 'pc', roles: [['teller', 30], ['ops', 25], ['branch_manager', 15], ['risk', 15], ['compliance', 15]], pool: { folder: 'carbon', prefix: 'pool-cb' } },
  pool_silico: { client: 'silico', tag: 'ps', roles: [['backend', 24], ['frontend', 22], ['qa', 10], ['devops', 18], ['data', 14], ['architect', 12]], pool: { folder: 'silico', prefix: 'pool-si' } },
  pool_plain: { client: 'bank', tag: 'pp', roles: [['teller', 50], ['ops', 30], ['branch_manager', 20]], pool: { folder: 'plain', prefix: 'pool-pl' } },
};
const FILE_STYLES = [(/** @type {string} */ n) => `CV_${n}.pdf`, (/** @type {string} */ n) => `${n}_CV.pdf`, (/** @type {string} */ n) => `${n}-Resume.pdf`, (/** @type {string} */ n) => `CV-${n}-2026.pdf`, (/** @type {string} */ n) => `${n}_Profile.pdf`];

/** @param {number[]} ym @param {number} k @returns {number[]} */
const shiftBack = (ym, k) => { const t = (ym[0] ?? 0) * 12 + ((ym[1] ?? 1) - 1) - k; return [Math.floor(t / 12), (t % 12) + 1]; };
/** @type {Record<string, string[]>} */
const POOLS = { bank: D.BANK_EMPLOYERS, fin: D.FIN_EMPLOYERS, other: D.OTHER_EMPLOYERS, tech: D.TECH_EMPLOYERS };

/** @param {Rng} rng @param {Obj} base */
function variantHistory(rng, base) {
  const emps = rng.shuffle(POOLS[base.employerKind] || D.TECH_EMPLOYERS);
  const k = rng.int(0, 8);
  const hist = base.history.map((/** @type {Obj} */ j, /** @type {number} */ n) => ({
    ...j, employer: emps[n % emps.length],
    start: j.current ? j.start : shiftBack(j.start, k), end: j.end && !j.current ? shiftBack(j.end, k) : j.end,
  }));
  return hist;
}

/** @param {string} sdir @param {string} name @param {number} n @param {Obj[]} people */
async function makeSet(sdir, name, n, people) {
  const set = /** @type {NonNullable<(typeof SETS)[string]>} */ (SETS[name]);
  const pool = set.pool;
  const usedFile = new Set();
  fs.rmSync(sdir, { recursive: true, force: true });
  fs.mkdirSync(sdir, { recursive: true });
  const layouts = ['classic', 'compact', 'modern', 'plain'];
  /** @type {Obj[]} */
  const rows = [];
  /** @type {Map<string, {row: Obj, buf: Buffer, ident: Obj | null}>} */
  const made = new Map(); // id -> {row, buf, ident}
  const usedEmail = new Set(), usedPhone = new Set(); // no two variants are one person by chance
  /** @type {Record<string, string>} */
  const lastOfRole = {};  // role -> latest plain variant id (a candidate original for a copy or a twin)
  for (let i = 1; i <= n; i++) {
    const id = pool ? `${pool.prefix}-${String(i).padStart(4, '0')}` : `${set.tag}v-${String(i).padStart(4, '0')}`;
    const rng = new Rng('variant:' + id);
    const role = rng.weighted(set.roles);
    let file = `${id}.pdf`;
    const bad = !pool && i % 50 === 0 ? ['empty', 'wrong_type', 'corrupt'][(i / 50) % 3] : null;
    const copyOf = !pool && !bad && (i % 50 === 25 || i % 100 === 12) && lastOfRole[role] ? lastOfRole[role] : null;
    const twinOf = !pool && !bad && !copyOf && i % 100 === 37 && lastOfRole[role] ? lastOfRole[role] : null;
    /** @type {Obj} */
    const row = { id, file, set: name, client: set.client, role, base_person: null, bad_kind: null, duplicate_of: null, same_person_as: null, expect: 'ok' };
    let buf;
    if (bad) {
      if (bad === 'empty') buf = Buffer.alloc(0);
      else if (bad === 'wrong_type') buf = Buffer.from(`<html><body>not a CV ${id}</body></html>`);
      else { const src = [...made.values()].reverse().find((m) => m.buf.length > 1000)?.buf ?? Buffer.alloc(2000); buf = src.subarray(0, Math.floor(src.length * 0.5)); }
      Object.assign(row, { bad_kind: bad, expect: 'failed' });
    } else if (copyOf) {
      const orig = /** @type {{row: Obj, buf: Buffer}} */ (made.get(copyOf));
      buf = orig.buf;
      Object.assign(row, { duplicate_of: copyOf, expect: 'skipped_duplicate', base_person: orig.row.base_person });
    } else {
      const pool = people.filter((/** @type {Obj} */ p) => p.role === role && p.client === set.client);
      const base = /** @type {Obj} */ (rng.pick(pool));
      const nameKind = set.client === 'bank' ? 'vi' : rng.weighted([['vi', 0.75], ['envi', 0.25]]);
      const ident = makeIdentity(rng, role, nameKind);
      { while (usedEmail.has(ident.email) || usedPhone.has(ident.phone)) { ident.email = ident.email.replace('@', `${rng.int(0, 9)}@`); ident.phone = ident.phone.slice(0, -1) + rng.int(0, 9); } usedEmail.add(ident.email); usedPhone.add(ident.phone); }
      if (twinOf) { const o = /** @type {Obj} */ (made.get(twinOf)?.ident); ident.email = o.email; ident.phone = o.phone; row.same_person_as = twinOf; }
      if (pool) {
        const nm = ident.ascii.replace(/\s+/g, '_');
        const style = /** @type {(n: string) => string} */ (FILE_STYLES[rng.int(0, FILE_STYLES.length - 1)]);
        file = style(nm);
        for (let k = 2; usedFile.has(file); k++) file = style(`${nm}${k}`);
        usedFile.add(file);
        row.file = file;
      }
      const planted = [{ kind: 'name', value: ident.display }, { kind: 'email', value: ident.email }, { kind: 'phone', value: ident.phone }, { kind: 'address', value: ident.address }];
      let idNumber = null;
      if (rng.chance(0.5)) { idNumber = String(rng.int(1, 96)).padStart(3, '0') + rng.int(0, 3) + String(ident.birthYear % 100).padStart(2, '0') + rng.digits(6); planted.push({ kind: 'id_number', value: idNumber }); }
      const links = [];
      if (rng.chance(0.5)) { const l = `linkedin.com/in/${ident.slugBase}-${rng.hex(3)}`; links.push(l); planted.push({ kind: 'profile_link', value: l }); }
      const history = variantHistory(rng, base);
      for (const j of history) planted.push({ kind: 'employer', value: j.employer });
      const school = rng.pick(set.client === 'bank' ? D.SCHOOLS_BANK : D.SCHOOLS_TECH);
      const eduYear = (history[history.length - 1]?.start[0] ?? 2020) - rng.int(0, 2);
      const P = { ...base, id, ident, planted, history, idNumber, links, school, eduYear, hobby: rng.int(0, 3), showDob: false, salary: null, referee: null, quality: 'good' };
      const dropIds = base.claims.filter((/** @type {Obj} */ c) => c.kind === 'skill' || c.kind === 'certificate').map((/** @type {Obj} */ c) => c.id);
      const removed = rng.shuffle(dropIds).slice(0, rng.int(0, 2));
      if (rng.chance(0.25)) { const l = base.claims.find((/** @type {Obj} */ c) => c.kind === 'skill' && c.status === 'partial' && !removed.includes(c.id)); if (l) removed.push(l.id); }
      const language = set.client === 'bank' ? (rng.chance(0.7) ? 'vi' : 'en') : (rng.chance(0.8) ? 'en' : 'vi');
      const layout = /** @type {string} */ (layouts[i % layouts.length]);
      const plan = { layout, style: /** @type {Obj} */ (STYLES)[layout], format: 'pdf', language, pagesTarget: 1, dateStyle: 'num', asciiName: false, injection: null, scanClaims: null, photo: false, removed };
      const r = await renderPdf(P, plan, { base: 0, f: 0, fVi: 0, fEn: 0, scale: 0.9 });
      buf = r.buf;
      Object.assign(row, { base_person: base.id, language, pages: r.pages, planted, employers: history.map((/** @type {Obj} */ j) => j.employer), facts: base.claims.filter((/** @type {Obj} */ c) => !removed.includes(c.id)).map((/** @type {Obj} */ c) => ({ id: c.id, status: c.status, value: c.value })) });
      made.set(id, { row, buf, ident });
      lastOfRole[role] = id;
    }
    if (!made.has(id)) made.set(id, { row, buf, ident: null });
    fs.writeFileSync(path.join(sdir, file), buf);
    row.bytes = buf.length; row.sha256 = sha256(buf);
    rows.push(row);
  }
  const by = (/** @type {(r: Obj) => any} */ f) => rows.filter(f).length;
  /** @type {Record<string, number>} */
  const roles = {};
  for (const r of rows) roles[r.role] = (roles[r.role] || 0) + 1;
  const emails = new Set(rows.flatMap((/** @type {Obj} */ r) => (r.planted || []).filter((/** @type {Obj} */ p) => p.kind === 'email').map((/** @type {Obj} */ p) => p.value)));
  if (pool) {
    const slim = rows.map((x) => ({ id: x.id, file: x.file, sha256: x.sha256, client: pool.folder, role: x.role, language: x.language, bytes: x.bytes }));
    fs.writeFileSync(path.join(sdir, 'manifest.json'), JSON.stringify({ note: 'The pool of the mock import module (DONE@d995f05 default 83). Made by: node fixtures/cvs/generate.mjs --only-pool. Not in git. Every person is made up.', client: pool.folder, count: slim.length, files: slim }, null, 1) + '\n');
    return { count: slim.length, total_bytes: rows.reduce((t, x) => t + x.bytes, 0), expect: {}, same_person_pairs: 0, distinct_emails: emails.size };
  }
  const manifest = {
    note: `Variants for the volume runs and step P4, set "${name}". Not committed to git (folder is ignored). Made by: node generate.mjs --variants ${name === 'silico' ? 1000 : '<silico>'} (see fixtures/cvs/CLAUDE.md)`,
    set: name, client: set.client, count: rows.length,
    expect: { ok: by((/** @type {Obj} */ r) => r.expect === 'ok'), skipped_duplicate: by((/** @type {Obj} */ r) => r.expect === 'skipped_duplicate'), failed: by((/** @type {Obj} */ r) => r.expect === 'failed') },
    same_person_pairs: by((/** @type {Obj} */ r) => r.same_person_as), distinct_emails: emails.size, roles,
    total_bytes: rows.reduce((s, r) => s + r.bytes, 0), files: rows,
  };
  fs.writeFileSync(path.join(sdir, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  return manifest;
}

/** @param {string} root @param {{silico?: number, bank?: number, silicovol?: number}} [counts] */
export async function generateVariants(root, { silico = 1000, bank = 300, silicovol = 250 } = {}) {
  const dir = path.join(root, 'cvs', 'variants');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^var-\d+\.pdf$|^manifest\.json$/.test(f)) fs.rmSync(path.join(dir, f)); // the old flat layout
  const { people } = planPeople();
  /** @type {Record<string, Obj>} */
  const out = {};
  if (silico) out.silico = await makeSet(path.join(dir, 'silico'), 'silico', silico, people);
  if (silicovol) out.silicovol = await makeSet(path.join(dir, 'silicovol'), 'silicovol', silicovol, people);
  if (bank) out.bank = await makeSet(path.join(dir, 'bank'), 'bank', bank, people);
  return out;
}

/** The mock import pool: fixtures/pool/<client>/ (git-ignored, made on demand). @param {string} root @param {{carbon?: number, silico?: number, plain?: number}} [counts] */
export async function generatePool(root, { carbon = 300, silico = 300, plain = 50 } = {}) {
  const { people } = planPeople();
  /** @type {Record<string, Obj>} */
  const out = {};
  for (const [set, n] of /** @type {[string, number][]} */ ([['pool_carbon', carbon], ['pool_silico', silico], ['pool_plain', plain]])) {
    const folder = /** @type {{folder: string}} */ (SETS[set]?.pool).folder;
    const sdir = path.join(root, 'pool', folder);
    fs.rmSync(sdir, { recursive: true, force: true });
    fs.mkdirSync(sdir, { recursive: true });
    out[folder] = await makeSet(sdir, set, n, people);
  }
  return out;
}
void slug;
