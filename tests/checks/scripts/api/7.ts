// API check 7: the Python unit tests pass. Runs `uv run pytest` (tests/unit, set in pyproject.toml).
// No uv on this machine: PARKED (CI job health runs them on every push).
import { spawnSync } from 'node:child_process';

const ROOT = process.env.REPO_ROOT || process.cwd();
const r = spawnSync('uv', ['run', '--frozen', 'pytest'], { cwd: ROOT, encoding: 'utf8', timeout: 55_000, shell: process.platform === 'win32' });
const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
const last = out.trim().split('\n').filter((l) => /\b(passed|failed|error)/.test(l)).pop() ?? '';
if (r.error && 'code' in r.error && r.error.code === 'ENOENT') console.log('PARKED no uv here: unit tests run in CI (job health)');
else if (r.status === 0 && /\d+ passed/.test(last) && !/failed|error/.test(last)) console.log(`PASS uv run pytest: ${last.trim()}`.slice(0, 105));
else console.log(`FAIL uv run pytest: ${last.trim() || out.trim().split('\n').pop() || 'did not run'}`.slice(0, 105));
