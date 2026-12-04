// Shared by test checks 10 (SQL tests) and 12 (third-client test): runs `sh db/tests/run.sh` once against a
// throwaway database container and keeps the output for 2 minutes, so the two checks share one run.
// No container running: PARKED. The check command itself needs no Docker; CI starts the container (job sql).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.env.REPO_ROOT || process.cwd();
const CONTAINER = process.env.SQL_TEST_CONTAINER || 'pragmati-data-test';
const CACHE = path.join(ROOT, '.agents', 'local', 'sql-check-run.txt');

export type SqlRun = { parked: string } | { lines: string[] };

export function sqlRun(): SqlRun {
  try {
    const st = fs.statSync(CACHE);
    if (Date.now() - st.mtimeMs < 120_000) return { lines: fs.readFileSync(CACHE, 'utf8').split('\n') };
  } catch { /* no cache yet */ }
  const ps = spawnSync('docker', ['ps', '--filter', `name=^${CONTAINER}$`, '--format', '{{.Names}}'], { encoding: 'utf8', timeout: 10_000 });
  if (ps.error || ps.status !== 0) return { parked: 'no Docker here: SQL tests run in CI (job sql)' };
  if (ps.stdout.trim() !== CONTAINER) return { parked: `no ${CONTAINER} container: SQL tests run in CI (job sql)` };
  let r = spawnSync('sh', ['db/tests/run.sh', CONTAINER], { cwd: ROOT, encoding: 'utf8', timeout: 55_000 });
  if (r.error && (r.error as NodeJS.ErrnoException).code === 'ENOENT') r = spawnSync('bash', ['db/tests/run.sh', CONTAINER], { cwd: ROOT, encoding: 'utf8', timeout: 55_000 });
  if (r.error) return { parked: `run.sh did not run: ${r.error.message.slice(0, 60)}` };
  const out = `${r.stdout}\n${r.stderr}`;
  try { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, out); } catch { /* cache is optional */ }
  return { lines: out.split('\n') };
}

export const isFail = (l: string): boolean => /^(FAIL|ERROR)|ERROR:/.test(l.trim());
export const isThird = (l: string): boolean => l.includes('third client:');
