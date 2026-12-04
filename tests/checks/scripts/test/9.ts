// Test check 9: the code-health command passes (node tests/checks/health.ts): types, lint, format, pyright,
// counts, test wiring, pins, doc truth, coverage map, secrets, general core, shared share, ceilings only go down.
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.env.REPO_ROOT || process.cwd();
const r = spawnSync(process.execPath, ['--no-warnings', path.join(ROOT, 'tests/checks/health.ts')], { cwd: ROOT, encoding: 'utf8', timeout: 58_000 });
const lines = (r.stdout || '').trim().split('\n');
const last = lines[lines.length - 1] ?? '';
if (r.error) console.log('FAIL health.ts did not finish in 58 s');
else if (/^PASS/.test(last) && r.status === 0) console.log(`PASS health: ${last.slice(5)}`);
else {
  const bad = lines.filter((l) => / FAIL$/.test(l)).map((l) => l.trim().split(':')[0]).join('; ');
  console.log(`FAIL health rows: ${bad || last}`.slice(0, 105));
}
