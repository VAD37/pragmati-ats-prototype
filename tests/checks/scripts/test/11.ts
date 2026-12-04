// Test check 11: the API tests pass against a running stack (node tests/api/run-all.mjs <base>).
// Runs only against the stack named in API_BASE (no CI job sets it yet); unset or not answering: PARKED.
// Never aimed at a stack by default: the tests write jobs and uploads, and build agents work on the dev stack.
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.env.REPO_ROOT || process.cwd();
const base = (process.env.API_BASE || '').replace(/\/$/, '');
if (!base) { console.log('PARKED no stack named: set API_BASE to a running stack'); process.exit(0); }
let up = false;
try { up = (await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(3000) })).ok; } catch { up = false; }
if (!up) { console.log(`PARKED no stack answers at ${base}/api/health`); process.exit(0); }
const r = spawnSync(process.execPath, [path.join(ROOT, 'tests/api/run-all.mjs'), base], { cwd: ROOT, encoding: 'utf8', timeout: 55_000 });
const lines = (r.stdout || '').trim().split('\n');
const last = lines[lines.length - 1] ?? '';
if (r.error) console.log(`FAIL API tests did not finish in 55 s (${lines.length} lines)`);
else if (r.status === 0 && /^all \d+ passed/.test(last)) console.log(`PASS ${last}`);
else console.log(`FAIL ${last}: ${(lines.find((l) => /FAIL/.test(l)) ?? '').trim()}`.slice(0, 105));
