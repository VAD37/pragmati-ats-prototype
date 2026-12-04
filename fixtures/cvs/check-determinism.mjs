// Runs the generator into a scratch folder and compares every file with the committed output. Byte-equal or it lists the differences.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const fx = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-'));
execFileSync(process.execPath, [path.join(here, 'generate.mjs'), '--root', tmp], { stdio: 'inherit' });
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (['node_modules', 'variants'].includes(e.name) ? [] : walk(path.join(d, e.name), base)) : [path.relative(base, path.join(d, e.name))]);
const h = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let diff = 0, n = 0;
// fixtures/seed/ holds files the generator writes and files kept by hand (pods, users, third client, modules, ...): compare only the first kind.
const written = new Set(['clients', 'pay_bands', 'positions', 'sources', 'tags', 'job_templates', 'jobs_seed'].map((n) => `seed/${n}.json`));
const kept = { has: (/** @type {string} */ f) => f.startsWith('seed/') && !f.endsWith('CLAUDE.md') && !written.has(f) };
for (const sub of ['cvs/files', 'cvs/manifest.json', 'jobs', 'expected', 'seed', 'scenarios.md']) {
  const a = path.join(fx, sub), b = path.join(tmp, sub);
  const files = (fs.statSync(a).isDirectory() ? walk(a).filter((f) => !f.endsWith('CLAUDE.md')).map((f) => path.join(sub, f)) : [sub]).filter((f) => !kept.has(f.split(path.sep).join('/')));
  for (const f of files) { n++; if (!fs.existsSync(path.join(tmp, f)) || h(path.join(fx, f)) !== h(path.join(tmp, f))) { diff++; console.log('DIFF', f); } }
}
console.log(`compared ${n} files, ${diff} differ`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(diff ? 1 : 0);
