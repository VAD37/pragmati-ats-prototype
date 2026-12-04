// Shared by `<step id>.ts` here: a must step passes when the story run (`node tests/story/run.ts <base URL>`) last passed it for
// both pilot clients, Carbon Bank and Silico. The run keeps its rows in `.agents/local/stories/results.json` (local, not in git),
// one row per client and step, the newest wins. No second counting: this only reads what that run measured.
import fs from 'node:fs';
import path from 'node:path';

type Row = { client: string; step: string; status: 'PASS' | 'FAIL' | 'SKIP'; reason: string; base: string; at: string };
const FILE = path.join(process.env.REPO_ROOT ?? process.cwd(), '.agents', 'local', 'stories', 'results.json');
const CLIENTS = ['carbon', 'silico'];

export function verdict(step: string): void {
  let rows: Row[] = [];
  try { rows = (JSON.parse(fs.readFileSync(FILE, 'utf8'))).rows; } catch { /* no run yet */ }
  if (!rows.length) { console.log(`FAIL no story run yet: node tests/story/run.ts <base URL>`); return; }
  const where = (b: string): string => (/localhost|127\.0\.0\.1/.test(b) ? 'local' : 'live');
  const out: string[] = []; let pass = true;
  for (const cl of CLIENTS) {
    const mine = rows.filter(r => r.client === cl && r.step === step).sort((a, b) => a.at.localeCompare(b.at));
    const r = mine[mine.length - 1];
    if (!r) { pass = false; out.push(`${cl}: not run`); continue; }
    if (r.status !== 'PASS') { pass = false; out.push(`${cl} ${r.status === 'SKIP' ? 'skipped' : 'failed'} on ${where(r.base)}: ${r.reason.replace(/\s+/g, ' ')}`); } else out.push(`${cl} on ${where(r.base)}`);
  }
  const line = pass ? `PASS ${out.join(', ')}` : `FAIL ${out.filter(o => / (failed|skipped) |not run/.test(o)).join('; ')}`;
  console.log(line.slice(0, 105));
}
