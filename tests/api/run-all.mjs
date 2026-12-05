// Runs every API test in order against one base URL. node tests/api/run-all.mjs [base URL] [--shard i/n]
// With --shard i/n (1-based) it runs only the i-th of n shares: the files are dealt out by the seconds they took in CI
// (WEIGHT below, slowest first onto the lightest share) so the shares end together. Each file prints its seconds.
// Every test makes its own data, so the shares share nothing and each can run on a stack of its own.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
// Seconds a file took on a CI runner (a file not listed counts DEFAULT). Only used to split; a stale number costs balance, not correctness.
const WEIGHT = {};
const DEFAULT = 10;
const args = process.argv.slice(2);
let shard = null;
const si = args.indexOf('--shard');
if (si >= 0) {
  const m = /^(\d+)\/(\d+)$/.exec(args[si + 1] || '');
  if (!m || +m[1] < 1 || +m[1] > +m[2]) { console.error('usage: --shard i/n with 1 <= i <= n'); process.exit(2); }
  shard = { i: +m[1], n: +m[2] };
  args.splice(si, 2);
}
const all = readdirSync(here).filter((f) => /^(step\d+|cross|signin|plain-client|modules).*\.mjs$/.test(f)).sort();
let files = all;
if (shard) {
  const load = Array.from({ length: shard.n }, () => ({ s: 0, f: [] }));
  const w = (f) => WEIGHT[f] ?? DEFAULT;
  for (const f of [...all].sort((a, b) => w(b) - w(a) || (a < b ? -1 : 1))) {
    const t = load.reduce((p, c) => (c.s < p.s ? c : p));
    t.s += w(f); t.f.push(f);
  }
  files = load[shard.i - 1].f.sort();
  console.log(`shard ${shard.i}/${shard.n}: ${files.length} of ${all.length} files, about ${load[shard.i - 1].s} s`);
}
let failed = 0;
const t0 = Date.now();
for (const f of files) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [join(here, f), ...args], { encoding: 'utf8' });
  const last = (r.stdout || '').trim().split('\n').pop();
  console.log(`${f.padEnd(34)} ${String(Math.round((Date.now() - t) / 1000)).padStart(4)} s  ${last}`);
  if (r.status !== 0) { failed++; process.stdout.write((r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL') || l.startsWith('  leak')).map((l) => `    ${l}\n`).join('') + (r.stderr ? `    ${r.stderr.split('\n')[0]}\n` : '')); }
}
console.log(failed ? `${failed} of ${files.length} failed` : `all ${files.length} passed`, `(${Math.round((Date.now() - t0) / 1000)} s)`);
process.exitCode = failed ? 1 : 0;
