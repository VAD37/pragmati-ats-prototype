// The check command: node tests/checks/run.ts [--stage N] [--role name] [--json] [--prev file] [--save file]
// Reads .agents/checks/*.md, runs the script registered for each check, prints one line per check,
// one line per exit line of the current stage, then the summary that fills the STATUS.md scoreboard.
// Needs no service, Docker or network. Never throws on a missing or half-written input.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import type { SpawnSyncReturns } from 'node:child_process';
import { ROOT, read, exists, list, splitRow, section, mustIds, mustIdsFound, loadChecks } from './lib.ts';

type Status = 'pass' | 'fail' | 'parked';
type Result = { status: Status; reason: string };
type Opt = { json: boolean; stage: string | null; role: string | null; prev: string | null; save: string | null };
type Counts = { checks: number; pass: number; fail: number; parked: number };
type Board = Counts & { group: string; role: string; stem: string };
type Line = { group: string; role: string; file: string; n: number | string; status: Status; guards: string; reason: string; title: string };
type Snapshot = { roles?: Record<string, Partial<Counts>>; mustPassing?: number; exitTrue?: number; slicesTagged?: number };

const args = process.argv.slice(2);
const opt: Opt = { json: false, stage: null, role: null, prev: null, save: null };
for (let i = 0; i < args.length; i++) {
  const a = args[i] ?? '';
  const v = args[i + 1];
  if (a === '--json') opt.json = true;
  else if ((a === '--stage' || a === '--role' || a === '--prev' || a === '--save') && v !== undefined) { opt[a === '--stage' ? 'stage' : a === '--role' ? 'role' : a === '--prev' ? 'prev' : 'save'] = v; i++; }
  else { process.stderr.write('usage: node tests/checks/run.ts [--stage N] [--role name] [--json] [--prev file] [--save file]\n'); process.exit(2); }
}

const one = (s: unknown): string => String(s).replace(/\s+/g, ' ').replace(/\|/g, '/').trim().slice(0, 100);

// A check script is <name>.ts (Node 23.6+ runs it directly) or, until converted, <name>.mjs. The .ts file wins.
const pick = (stem: string): string => (exists(stem + '.ts') ? stem + '.ts' : stem + '.mjs');

function runScript(rel: string, role: string, id: number | string): Result {
  if (!exists(rel) || process.env.CHECK_NO_SCRIPTS) return { status: 'fail', reason: 'missing: no script' };
  if (process.env.CHECK_NESTED && rel.startsWith('tests/checks/scripts/test/')) return { status: 'fail', reason: 'nested: skipped' };
  let r: SpawnSyncReturns<string>;
  try {
    r = spawnSync(process.execPath, [...(rel.endsWith('.ts') ? ['--no-warnings'] : []), path.join(ROOT, rel)], {
      cwd: ROOT, encoding: 'utf8', timeout: 60000, maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, CHECK_ROLE: role, CHECK_ID: String(id), REPO_ROOT: ROOT },
    });
  } catch { return { status: 'fail', reason: 'script error' }; }
  if (r.error && 'code' in r.error && r.error.code === 'ETIMEDOUT') return { status: 'fail', reason: 'timeout' };
  if (r.error || r.signal) return { status: 'fail', reason: r.signal ? 'timeout' : 'script error' };
  const lines = (r.stdout || '').split('\n').map(s => s.trim()).filter(Boolean);
  const m = /^(PASS|FAIL|PARKED)\b[: ]*(.*)$/i.exec(lines[lines.length - 1] || '');
  if (!m) return { status: 'fail', reason: 'script error' };
  const word = (m[1] ?? '').toLowerCase();
  const status: Status = word === 'pass' ? 'pass' : word === 'parked' ? 'parked' : 'fail';
  if (status === 'pass' && r.status !== 0) return { status: 'fail', reason: 'script error' };
  return { status, reason: one(m[2]) };
}

// ---- stage and exit lines
function currentStage(): number {
  if (opt.stage && /^\d+$/.test(opt.stage)) return Number(opt.stage);
  const m = /Stage:\s*(\d+)/.exec(read('.agents/STATUS.md'));
  return m ? Number(m[1]) : 1;
}
function exitLines(stage: number): { n: number; text: string }[] {
  const sec = section(read('.agents/STAGES.md'), /^##\s+2\./);
  for (const l of sec.split('\n')) {
    const cells = l.trim().startsWith('|') ? splitRow(l) : [];
    if (cells[0] !== String(stage)) continue;
    const text = cells.slice(2).join(' | ');
    const marks = [...text.matchAll(/\((\d+)\)/g)];
    const out: { n: number; text: string }[] = [];
    if (marks.length) {
      marks.forEach((m, i) => {
        const next = marks[i + 1];
        const end = next ? (next.index ?? text.length) : text.length;
        out.push({ n: Number(m[1]), text: text.slice((m.index ?? 0) + m[0].length, end).trim() });
      });
    } else {
      text.split(/(?<=\.)\s+/).filter(s => s.trim()).forEach((s, i) => out.push({ n: i + 1, text: s.trim() }));
    }
    return out;
  }
  return [];
}

// ---- main
const stage = currentStage();
const ids = mustIds();
const warnings: string[] = [];
if (!mustIdsFound()) warnings.push('DONE.md section 3 not readable: using the default list of 23 step ids');
const roles = loadChecks(ids);
const want = opt.role ? opt.role.toLowerCase() : null;
const shown = want ? roles.filter(r => r.stem.toLowerCase() === want || r.role.toLowerCase() === want) : roles;

const lines: Line[] = [];     // check lines
const board: Board[] = [];    // per role counts
const checkStatus: Record<string, Status> = {}; // `${stem}/${n}` -> status, for must step guards
const guardsOf: Record<string, string[]> = {};  // same key -> ids
for (const r of shown) {
  const c: Board = { group: r.group, role: r.role, stem: r.stem, checks: 0, pass: 0, fail: 0, parked: 0 };
  board.push(c);
  const add = (n: number | string, status: Status, guards: string, reason: string, title = ''): void => {
    lines.push({ group: r.group, role: r.role, file: r.stem, n, status, guards, reason, title });
    c.checks++; c[status]++;
  };
  if (r.state === 'nofile') { add('-', 'fail', '-', 'no checks file'); continue; }
  if (r.state === 'notable') { add('-', 'fail', '-', 'no check table'); continue; }
  for (const row of r.rows) {
    const key = `${r.stem}/${row.n}`;
    const gl = row.guards ? row.guards.label : '?';
    let status: Status; let reason: string;
    if (row.parked) { status = 'parked'; reason = `parked: ${row.parked}`; }
    else { const s = runScript(pick(`tests/checks/scripts/${r.stem}/${row.n}`), r.role, row.n); status = s.status; reason = s.reason; }
    if (row.badGuards) reason += ' (guards name an unknown step)';
    checkStatus[key] = status; guardsOf[key] = row.guards ? row.guards.ids : [];
    add(row.n, status, gl, reason, row.title);
  }
}

type StageLine = { n: number; status: Status; reason: string; text: string };
type Step = { id: string; status: 'pass' | 'fail'; script: Status; scriptReason: string; guardFails: number };
const stageLines: StageLine[] = []; let exitTrue = 0; let exitTotal = 0; const steps: Step[] = []; let mustPassing: string[] = [];
if (!want) {
  const els = exitLines(stage);
  if (!els.length) stageLines.push({ n: 0, status: 'fail', reason: 'no exit lines found in STAGES.md', text: '' });
  for (const e of els) {
    const s = runScript(pick(`tests/checks/stages/${stage}-${e.n}`), `stage ${stage}`, e.n);
    stageLines.push({ n: e.n, status: s.status, reason: s.reason, text: e.text.slice(0, 120) });
  }
  exitTotal = els.length; exitTrue = stageLines.filter(l => l.status === 'pass').length;

  for (const id of ids) {
    const s = runScript(pick(`tests/checks/steps/${id}`), 'step', id);
    const blockers = Object.keys(guardsOf).filter(k => (guardsOf[k] ?? []).includes(id) && checkStatus[k] === 'fail');
    const pass = s.status === 'pass' && !blockers.length;
    steps.push({ id, status: pass ? 'pass' : 'fail', script: s.status, scriptReason: s.reason, guardFails: blockers.length });
  }
  mustPassing = steps.filter(s => s.status === 'pass').map(s => s.id);
}

// ---- orphans
const rowKeys = new Set<string>(); for (const r of roles) for (const w of r.rows) rowKeys.add(`${r.stem}/${w.n}`);
const orphans: string[] = [];
for (const d of list('tests/checks/scripts')) for (const f of list(`tests/checks/scripts/${d}`)) {
  const m = /^(\d+)\.(?:mjs|ts)$/.exec(f); if (m && !rowKeys.has(`${d}/${Number(m[1])}`)) orphans.push(`scripts/${d}/${f}`);
}
const elNums = new Set(exitLines(stage).map(e => e.n));
for (const f of list('tests/checks/stages')) {
  const m = /^(\d+)-(\d+)\.(?:mjs|ts)$/.exec(f); if (m && Number(m[1]) === stage && !elNums.has(Number(m[2]))) orphans.push(`stages/${f}`);
}
for (const f of list('tests/checks/steps')) {
  const m = /^(P?\d+)\.(?:mjs|ts)$/.exec(f); if (m && !ids.includes(m[1] ?? '')) orphans.push(`steps/${f}`);
}
const unknownGuards = lines.filter(l => l.guards === '?').length;

// ---- slices tagged
let slicesTagged = 0; let sliceLetters: string[] = [];
try {
  const g = spawnSync('git', ['tag', '-l', 'slice-ok-*'], { cwd: ROOT, encoding: 'utf8', timeout: 10000 });
  if (!g.error && g.status === 0) {
    const tags = g.stdout.split('\n').map(s => s.trim()).filter(Boolean);
    slicesTagged = tags.length;
    sliceLetters = [...new Set(tags.map(t => (/^slice-ok-([a-z])/i.exec(t) || [])[1]).filter((x): x is string => Boolean(x)))].sort();
  }
} catch { slicesTagged = 0; }

// ---- totals and snapshot
const tot: Counts = { checks: 0, pass: 0, fail: 0, parked: 0 };
const KEYS = ['checks', 'pass', 'fail', 'parked'] as const;
for (const c of board) for (const k of KEYS) tot[k] += c[k];
const stageFail = stageLines.filter(l => l.status === 'fail').length;
const anyFail = tot.fail + stageFail > 0;
const exitCode = anyFail ? 1 : 0;

let prev: Snapshot | null = null;
if (opt.prev) { try { const p: Snapshot = JSON.parse(fs.readFileSync(opt.prev, 'utf8')); prev = p; } catch { prev = null; } }
function change(c: Board): string {
  if (!prev) return 'no earlier run';
  const p = prev.roles && prev.roles[c.stem];
  if (!p) return 'new';
  const d = (['pass', 'fail', 'parked'] as const).map((k): [string, number] => [k, c[k] - (p[k] || 0)]).filter(([, v]) => v);
  return d.length ? d.map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(', ') : 'no change';
}
const snapshot = { roles: Object.fromEntries(board.map(c => [c.stem, { checks: c.checks, pass: c.pass, fail: c.fail, parked: c.parked }])), mustPassing: mustPassing.length, exitTrue, slicesTagged };
if (opt.save) { try { fs.writeFileSync(opt.save, JSON.stringify(snapshot, null, 1)); } catch { warnings.push('could not write the --save file'); } }

const scoreboard = board.map(c => ({ group: c.group, role: c.role, checks: c.checks, pass: c.pass, fail: c.fail, parked: c.parked, change: change(c) }));

if (opt.json) {
  process.stdout.write(JSON.stringify({
    stage, lines, stageLines: stageLines.map(l => ({ stage, line: l.n, status: l.status, reason: l.reason, text: l.text })),
    scoreboard, totals: tot, exitLinesTrue: exitTrue, exitLinesTotal: exitTotal,
    mustStepsPassing: mustPassing.length, mustStepsTotal: ids.length, mustPassingIds: mustPassing, steps,
    slicesTagged, sliceLetters, orphanScripts: orphans, checksWithUnknownGuards: unknownGuards, warnings, exitCode,
    change: prev ? { mustPassing: mustPassing.length - (prev.mustPassing || 0), exitTrue: exitTrue - (prev.exitTrue || 0) } : 'no earlier run',
  }, null, 1) + '\n');
  process.exit(exitCode);
}

const out: string[] = [];
for (const l of lines) out.push(`${l.group} | ${l.role} | ${l.n} | ${l.status} | guards ${l.guards} | ${l.reason}`);
for (const l of stageLines) out.push(`Stage | stage ${stage} | ${l.n} | ${l.status} | guards - | ${l.reason}`);
out.push('');
out.push('== Summary (fills the STATUS.md scoreboard)');
out.push('');
out.push('| Group | Role | Checks | Pass | Fail | Parked | Change since last round |');
out.push('|---|---|---|---|---|---|---|');
for (const s of scoreboard) out.push(`| ${s.group} | ${s.role} | ${s.checks} | ${s.pass} | ${s.fail} | ${s.parked} | ${s.change} |`);
out.push('');
out.push(`Totals: ${tot.checks} checks, ${tot.pass} pass, ${tot.fail} fail, ${tot.parked} parked`);
if (!want) {
  out.push(`Stage ${stage} exit lines true: ${exitTrue} of ${exitTotal}`);
  out.push(`Must steps passing: ${mustPassing.length} of ${ids.length}${mustPassing.length ? ' (' + mustPassing.join(', ') + ')' : ''}`);
  out.push(`Slices tagged: ${slicesTagged}${sliceLetters.length ? ' (slices ' + sliceLetters.join(', ') + ')' : ''}`);
  out.push(`Orphan scripts: ${orphans.length}${orphans.length ? ' (' + orphans.join(', ') + ')' : ''}`);
  out.push(`Checks with guards unknown: ${unknownGuards}`);
  if (prev) out.push(`Since last round: must steps ${mustPassing.length - (prev.mustPassing || 0)}, exit lines ${exitTrue - (prev.exitTrue || 0)}`);
  out.push('');
  out.push('Must steps (script, then failing checks that guard it):');
  for (const s of steps) out.push(`${s.id} | ${s.status} | script ${s.script}${s.script === 'pass' ? '' : ': ' + s.scriptReason} | guard checks failing: ${s.guardFails}`);
}
for (const w of warnings) out.push(`Warning: ${w}`);
out.push('');
out.push(`Result: ${anyFail ? 'FAIL' : 'PASS'} (exit ${exitCode})`);
process.stdout.write(out.join('\n') + '\n');
process.exit(exitCode);
