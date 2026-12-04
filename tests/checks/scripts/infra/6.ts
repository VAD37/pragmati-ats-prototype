// Infra check 6: no secret in git. Row 11 of the code-health command: no .env file tracked, no key-shaped line
// in any file git would commit (it names the file and line, never the value).
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.env.REPO_ROOT || process.cwd();
const r = spawnSync(process.execPath, ['--no-warnings', path.join(ROOT, 'tests/checks/health.ts'), '--only', '11'], { cwd: ROOT, encoding: 'utf8', timeout: 55_000 });
const row = (r.stdout || '').split('\n').find((l) => /^\s*11 secrets/.test(l)) ?? '';
if (r.status === 0 && / PASS$/.test(row)) console.log('PASS secret scan: 0 key-shaped lines, no .env file in git');
else console.log(`FAIL ${row.replace(/^\s*11 secrets:\s*/, '') || 'secret scan did not run'}`.slice(0, 105));
