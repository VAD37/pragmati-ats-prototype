// Runs every API test in order against one base URL. node tests/api/run-all.mjs [base URL] [--shard i/n]
// With --shard i/n (1-based) it runs only the i-th of n shares: the files are dealt out by the seconds they took in CI
// (WEIGHT below, slowest first onto the lightest share) so the shares end together. Each file prints its seconds.
// Every test makes its own data, so the shares share nothing and each can run on a stack of its own.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
// Seconds a file took on a CI runner (measured in run 47465703360; a file not listed counts DEFAULT). Only used to split; a stale number costs balance, not correctness.
/** @type {Record<string, number>} */
const WEIGHT = {
  'cross-client.mjs': 12,
  'modules.mjs': 1,
  'plain-client.mjs': 6,
  'signin-users.mjs': 1,
  'step01-jobs.mjs': 5,
  'step02-close-race.mjs': 47,
  'step02-limit-message.mjs': 2,
  'step02-parallel-uploads.mjs': 8,
  'step02-upload.mjs': 10,
  'step03-duplicates.mjs': 10,
  'step04-identity.mjs': 6,
  'step05-list.mjs': 4,
  'step06-cost.mjs': 62,
  'step07-repeat.mjs': 3,
  'step08-aicheck.mjs': 2,
  'step09-decisions.mjs': 1,
  'step10-notes-tags.mjs': 6,
  'step11-access.mjs': 11,
  'step12-hide-floor.mjs': 6,
  'step12-shortlist.mjs': 4,
  'step13-links.mjs': 6,
  'step14-reviewer.mjs': 6,
  'step15-guest-burst.mjs': 3,
  'step15-refused.mjs': 6,
  'step66-telemetry.mjs': 20,
  'step16-confirm.mjs': 6,
  'step16-plain-core-alone.mjs': 11,
  'step17-erase.mjs': 11,
  'step17-erase-words.mjs': 7,
  'step18-home.mjs': 4,
  'step18-ops-numbers.mjs': 6,
  'step19-sources.mjs': 133,
  'step63-settings.mjs': 7,
  'step63-settings-numbers.mjs': 2,
  'step64-screens-needs.mjs': 1,
  'step65-ai-telemetry.mjs': 5,
  'step75-library.mjs': 11,
  'step87-whole-entries.mjs': 6,
  'step90-ai-control.mjs': 75,
  'step91-tenant-budget.mjs': 30,
};
const DEFAULT = 10;
const args = process.argv.slice(2);
/** @type {{ i: number, n: number } | null} */
let shard = null;
const si = args.indexOf('--shard');
if (si >= 0) {
  const m = /^(\d+)\/(\d+)$/.exec(args[si + 1] || '');
  const i = Number(m?.[1]), n = Number(m?.[2]);
  if (!m || i < 1 || i > n) { console.error('usage: --shard i/n with 1 <= i <= n'); process.exit(2); }
  shard = { i, n };
  args.splice(si, 2);
}
const all = readdirSync(here).filter((f) => /^(step\d+|cross|signin|plain-client|modules).*\.mjs$/.test(f)).sort();
let files = all;
if (shard) {
  /** @type {{ s: number, f: string[] }[]} */
  const load = Array.from({ length: shard.n }, () => ({ s: 0, f: [] }));
  /** @param {string} f */
  const w = (f) => WEIGHT[f] ?? DEFAULT;
  for (const f of [...all].sort((a, b) => w(b) - w(a) || (a < b ? -1 : 1))) {
    const t = load.reduce((p, c) => (c.s < p.s ? c : p));
    t.s += w(f); t.f.push(f);
  }
  const mine = load[shard.i - 1];
  files = mine ? mine.f.sort() : [];
  console.log(`shard ${shard.i}/${shard.n}: ${files.length} of ${all.length} files, about ${mine?.s} s`);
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
