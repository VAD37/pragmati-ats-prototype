// Test check 2: the command prints one line per check and per exit line, plus the summary.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, loadChecks, mustIds } from '../../lib.ts';
const run = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'run.ts');
const env = { ...process.env, CHECK_NESTED: '1', REPO_ROOT: ROOT };
const r = spawnSync(process.execPath, ['--no-warnings', run], { cwd: ROOT, env, encoding: 'utf8', timeout: 50000 });
const lines = (r.stdout || '').split('\n');
const checkLines = lines.filter(l => /^[A-Za-z ]+ \| [^|]+ \| (\d+|-) \| (pass|fail|parked) \| guards /.test(l) && !l.startsWith('Stage |'));
const stageLines = lines.filter(l => l.startsWith('Stage | '));
const rows = loadChecks(mustIds()).reduce((n, x) => n + (x.state === 'ok' ? x.rows.length : 1), 0);
const problems: string[] = [];
if (r.error || ![0, 1].includes(r.status ?? -1)) problems.push('command did not finish');
if (r.stderr) problems.push('stderr not empty');
if (checkLines.length !== rows) problems.push(`${checkLines.length} lines for ${rows} rows`);
if (!stageLines.length) problems.push('no exit lines');
for (const k of ['== Summary', 'Must steps passing:', 'Slices tagged:', 'Result:']) if (!(r.stdout || '').includes(k)) problems.push(`summary lacks ${k}`);
console.log(problems.length ? `FAIL ${problems.join('; ')}` : `PASS ${checkLines.length} check lines, ${stageLines.length} exit lines, summary present`);
