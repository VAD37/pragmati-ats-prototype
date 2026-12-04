// Test check 8: remove or empty each input in a scratch copy and run. No crash, no stack trace, a line for every row left.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, list } from '../../lib.ts';
const run = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'run.ts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chk-'));
const inputs = ['.agents/DONE.md', '.agents/STAGES.md', '.agents/STATUS.md', '.agents/roles/CLAUDE.md', '.agents/docs/product/criteria.md', 'tests/checks/guards.json',
  ...list('.agents/checks').filter(f => f.endsWith('.md') && f !== 'CLAUDE.md' && f !== 'gates.md').map(f => '.agents/checks/' + f)];
const snap = fs.mkdtempSync(path.join(os.tmpdir(), 'chk-snap-'));
for (const f of inputs) { const s = path.join(ROOT, f); if (fs.existsSync(s)) { fs.mkdirSync(path.dirname(path.join(snap, f)), { recursive: true }); fs.copyFileSync(s, path.join(snap, f)); } }
const copy = () => { for (const f of inputs) { const s = path.join(snap, f); if (fs.existsSync(s)) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.copyFileSync(s, path.join(tmp, f)); } } };
const bad: string[] = []; let runs = 0;
const go = (label: string): string => {
  runs++;
  const r = spawnSync(process.execPath, ['--no-warnings', run], { env: { ...process.env, REPO_ROOT: tmp, CHECK_NO_SCRIPTS: '1' }, encoding: 'utf8', timeout: 30000 });
  const out = r.stdout || '';
  if (r.error || ![0, 1].includes(r.status ?? -1) || r.stderr || /\n\s+at .*:\d+/.test(out) || !out.includes('Result:')) bad.push(label);
  return out;
};
try {
  copy();
  const bj = spawnSync(process.execPath, ['--no-warnings', run, '--json'], { env: { ...process.env, REPO_ROOT: tmp, CHECK_NO_SCRIPTS: '1' }, encoding: 'utf8' });
  const J: { lines: { file: string }[] } = JSON.parse(bj.stdout); const base = J.lines.length; const rowsOf = (stem: string) => J.lines.filter(l => l.file === stem).length;
  go('base');
  for (const f of inputs) {
    for (const mode of ['removed', 'half']) {
      fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true }); copy();
      const p = path.join(tmp, f); if (!fs.existsSync(p)) continue;
      if (mode === 'removed') fs.rmSync(p); else fs.writeFileSync(p, fs.readFileSync(p, 'utf8').slice(0, 40));
      const out = go(`${mode} ${f}`);
      const n = out.split('\n').filter(l => / \| (pass|fail|parked) \| guards /.test(l) && !l.startsWith('Stage')).length;
      const stem = (/\.agents\/checks\/(.+)\.md$/.exec(f) || [])[1];
      const want = stem ? (mode === 'removed' ? base - rowsOf(stem) + 1 : null) : base;
      if (want !== null && n !== want) bad.push(`${n} lines, wanted ${want}, ${mode} ${f}`);
    }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(snap, { recursive: true, force: true }); }
console.log(bad.length ? `FAIL ${bad.length} of ${runs} runs broke: ${bad.slice(0, 2).join(', ')}` : `PASS ${runs} runs with a missing or half-written input: a line for every remaining row, no crash, no stack trace`);
