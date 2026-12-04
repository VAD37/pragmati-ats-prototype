// Test check 7: every failing exit line and failing check has an issue line with an owner.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, read, splitRow } from '../../lib.ts';
const run = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'run.ts');
const r = spawnSync(process.execPath, ['--no-warnings', run, '--json'], { cwd: ROOT, env: { ...process.env, CHECK_NESTED: '1', REPO_ROOT: ROOT }, encoding: 'utf8', timeout: 50000 });
type Out = { stageLines: { status: string; stage: number; line: number }[]; lines: { status: string; reason: string; file: string; n: number | string }[] };
let j: Out; try { j = JSON.parse(r.stdout); } catch { console.log('FAIL command output not readable'); process.exit(0); }
const issues = read('.agents/issues.md').split('\n').filter(l => l.trim().startsWith('|')).map(splitRow)
  .filter(c => c.length >= 6 && /^\d+$/.test(c[0] ?? '') && c[4] && !/^fixed$/i.test(c[5] ?? ''));
const has = (key: string) => issues.some(c => (c[3] ?? '').toLowerCase().split(/[;,]\s*/).includes(key.toLowerCase()));
const miss: string[] = [];
for (const s of j.stageLines) if (s.status === 'fail' && !has(`stage ${s.stage} line ${s.line}`)) miss.push(`stage ${s.stage} line ${s.line}`);
const grouped = new Set<string>();
for (const l of j.lines) {
  if (l.status !== 'fail' || l.reason.startsWith('nested')) continue;
  if (l.reason.startsWith('missing') || l.reason.startsWith('no ')) { if (!grouped.has(l.file) && !has(`${l.file}/*`)) { grouped.add(l.file); miss.push(`${l.file}/*`); } }
  else if (!has(`${l.file}/${l.n}`) && !has(`${l.file}/*`)) miss.push(`${l.file}/${l.n}`);
}
console.log(miss.length ? `FAIL ${miss.length} fails with no issue line: ${miss.slice(0, 4).join(' ')}` : 'PASS every fail has an issue line and an owner');
