// The code-health command: node tests/checks/health.ts [--fast] [--staged] [--tighten] [--json]
// One line per row, then PASS or FAIL. No Docker. Needs the installs of `npm run setup` (root package.json).
// Every count has a ceiling in tests/checks/health-baseline.json. A ceiling may only go down:
// a baseline that raises one fails row 14 unless HEALTH_ALLOW_RAISE="<why>" is set (hook) or the
// commit message holds "Baseline raised: <why>" (CI).
//   --fast     skip pyright (the slow row); used by the pre-commit hook
//   --staged   judge the commit, not the working tree (the hook): a row runs only when the commit stages a file in its
//              scope, a count fails only when the commit stages a file it counts, and the tools (tsc, ruff, pyright) run on
//              a temporary checkout of the index, so another agent's unsaved or unstaged files are never read
//   --tighten  write every ceiling that is above today's count down to today's count
//   --json     print the rows as JSON
//   --only 3,6 run only these rows (old callers: d995f05:.agents/checks/)
// Rows follow git d995f05 runs/002-skeleton-and-slice-a/stack-review.md section 5 and core-schema-review.md section 7.
// Rows 15, 18 and 23: gate3-server.md part (c). Rows 16, 17, 19 to 22 of that list are not built yet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASELINE = 'tests/checks/health-baseline.json';
const SELF = 'tests/checks/health.ts';
const argv = process.argv.slice(2);
const args = new Set<string>();
let ONLY: Set<number> | null = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i] ?? '';
  if (a === '--only' && argv[i + 1]) ONLY = new Set((argv[++i] ?? '').split(',').map(Number));
  else if (['--fast', '--staged', '--tighten', '--json'].includes(a)) args.add(a);
  else {
    process.stderr.write('usage: node tests/checks/health.ts [--fast] [--staged] [--tighten] [--json] [--only 1,2]\n');
    process.exit(2);
  }
}

type Baseline = { ceilings: Record<string, number>; floors: Record<string, number>; coverage: Record<string, string> };
type Row = { n: number; name: string; status: 'pass' | 'fail' | 'skip'; text: string };
type Run = { code: number; out: string; err: string; missing: boolean };

// ---- helpers
const rel = (p: string): string => p.replace(/\\/g, '/');
const read = (p: string): string => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const exists = (p: string): boolean => fs.existsSync(path.join(ROOT, p));

// Where the tools run: the repository itself, or (--staged) a temporary checkout of the index, made by makeWork().
let WORK = ROOT;
function run(cmd: string, argv: string[], timeoutMs = 120000): Promise<Run> {
  return new Promise((resolve) => {
    let out = ''; let err = '';
    let child;
    try { child = spawn(cmd, argv, { cwd: WORK, env: { ...process.env, NO_COLOR: '1', UV_PROJECT_ENVIRONMENT: path.join(ROOT, '.venv') } }); } catch { resolve({ code: -1, out, err, missing: true }); return; }
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.stdout.on('data', (d: Buffer) => { out += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { err += d.toString(); });
    child.on('error', () => { clearTimeout(timer); resolve({ code: -1, out, err, missing: true }); });
    child.on('close', (code: number | null) => { clearTimeout(timer); resolve({ code: code ?? -1, out, err, missing: false }); });
  });
}
const node = (script: string, argv: string[]): Promise<Run> => run(process.execPath, [path.join(ROOT, script), ...argv]);

function git(argv: string[]): string {
  const r = spawnSync('git', argv, { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : '';
}

const lines = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean);
// --staged (the hook) judges the commit, not the working tree: the files and contents of the index, so another
// agent's unstaged, half-done work never refuses this commit. The tool rows (1 to 5) still read the working tree.
const STAGED = args.has('--staged') ? lines(git(['diff', '--cached', '--name-only'])) : null;
const UNSTAGED = new Set(STAGED ? lines(git(['diff', '--name-only'])) : []);
// Every file git would commit: tracked plus untracked, ignored left out (so `.env`, node_modules, sources/ never count).
const FILES = STAGED ? lines(git(['ls-files'])) : lines(git(['ls-files', '-co', '--exclude-standard'])).filter((f) => exists(f));

const isEnvFile = (f: string): boolean => /(^|\/)\.env(\.|$)/.test(f);
const TEXT = /\.(py|ts|tsx|mts|mjs|js|cjs|sql|sh|ps1|md|json|jsonl|yml|yaml|toml|txt|html|css|Dockerfile|dockerignore|gitignore|gitattributes|example|lock|nvmrc)$|(^|\/)(Dockerfile|Caddyfile|[a-z_]+\.Dockerfile)$/;
function textOf(f: string): string {
  if (isEnvFile(f) && !f.endsWith('.env.example')) return '';
  if (STAGED && (UNSTAGED.has(f) || !exists(f))) return git(['show', `:${f}`]).slice(0, 2_000_000);
  try { if (fs.statSync(path.join(ROOT, f)).size > 2_000_000) return ''; } catch { return ''; }
  return read(f);
}
const INDEX = new Set(FILES);
// A file the commit holds (--staged: the index; else the disk).
const has = (p: string): boolean => (STAGED ? INDEX.has(p) : exists(p));
const files = (re: RegExp, not?: RegExp): string[] => FILES.filter((f) => re.test(f) && f !== SELF && !(not && not.test(f)));
function countIn(list: string[], re: RegExp): { n: number; where: string[] } {
  let n = 0; const where: string[] = [];
  for (const f of list) {
    const t = textOf(f); const m = t.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'));
    if (m && m.length) { n += m.length; where.push(`${f} ${m.length}`); }
  }
  return { n, where };
}
// How much more of `re` the staged files in `list` hold than they held at HEAD (lines when `byLine`, else matches).
const NL = String.fromCharCode(10);
function grew(list: string[], re: RegExp, byLine = false, skip?: RegExp): number {
  if (!STAGED) return 1;
  const flat = new RegExp(re.source, re.flags.replace('g', ''));
  const glob = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  const n = (t: string): number => (byLine ? t.split(NL).filter((l) => flat.test(l) && !(skip && skip.test(l))).length : (t.match(glob) ?? []).length);
  let d = 0;
  for (const f of list) if (STAGED.includes(f)) d += n(textOf(f)) - n(git(['show', `HEAD:${f}`]));
  return d;
}
function countLines(list: string[], re: RegExp, skip?: RegExp): number {
  let n = 0;
  for (const f of list) for (const l of textOf(f).split('\n')) if (re.test(l) && !(skip && skip.test(l))) n++;
  return n;
}

// ---- baseline
function parseBaseline(text: string): Baseline | null {
  try {
    const o = JSON.parse(text) as Partial<Baseline>;
    return { ceilings: o.ceilings ?? {}, floors: o.floors ?? {}, coverage: o.coverage ?? {} };
  } catch { return null; }
}
const baseText = read(BASELINE);
const base = parseBaseline(baseText) ?? { ceilings: {}, floors: {}, coverage: {} };
const measured: Record<string, number> = {};

const rows: Row[] = [];
const touched = (scope: RegExp): boolean => STAGED === null || STAGED.some((f) => scope.test(f));
const stagedIn = (re: RegExp): boolean => STAGED === null || STAGED.some((f) => re.test(f));
// Compare counts with their ceilings. A key with no ceiling yet has ceiling 0.
// `scopes` (hook only): a key can fail the commit only when the commit stages a file the key counts; otherwise it is
// shown and never fails (CI judges every key on every push).
// `own` (hook only): how much of the excess this commit adds (a count worse than HEAD, or hits in a file the commit
// stages); a key over its ceiling because of earlier commits, with 0 from this one, shows and does not fail it.
function ceil(counts: Record<string, number>, scopes: Record<string, RegExp> = {}, own: Record<string, () => number> = {}): { ok: boolean; text: string } {
  const parts: string[] = []; let ok = true;
  for (const [k, v] of Object.entries(counts)) {
    measured[k] = v;
    const c = base.ceilings[k] ?? 0;
    const sc = scopes[k];
    if (v > c && sc && !stagedIn(sc)) parts.push(`${k} ${v} (ceiling ${c}; not in this commit)`);
    else if (v > c && STAGED && own[k] && own[k]() <= 0) parts.push(`${k} ${v} (ceiling ${c}; not made worse by this commit)`);
    else if (v > c) { ok = false; parts.push(`${k} ${v} > ${c}`); } else parts.push(v < c ? `${k} ${v} (ceiling ${c}, can go down)` : `${k} ${v}`);
  }
  return { ok, text: parts.join('; ') };
}
const asked = (n: number): boolean => ONLY === null || ONLY.has(n);
function add(n: number, name: string, scope: RegExp, fn: () => { ok: boolean; text: string }): void {
  if (!asked(n)) return;
  if (!touched(scope)) { rows.push({ n, name, status: 'skip', text: 'no staged file in scope' }); return; }
  try { const r = fn(); rows.push({ n, name, status: r.ok ? 'pass' : 'fail', text: r.text }); }
  catch (e) { rows.push({ n, name, status: 'fail', text: `row crashed: ${e instanceof Error ? e.message : String(e)}` }); }
}

// ---- slow tools, started together
const fast = args.has('--fast');
const ALL = /./;
const links: string[] = [];
// --staged: the tools read a temporary checkout of the index (what the commit holds), with every installed
// node_modules linked in, never the working tree. Removed before exit.
function makeWork(): void {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'health-'));
  const out = spawnSync('git', ['checkout-index', `--prefix=${rel(tmp)}/`, '-a'], { cwd: ROOT, encoding: 'utf8' });
  if (out.status !== 0) { fs.rmSync(tmp, { recursive: true, force: true }); throw new Error(`git checkout-index failed: ${(out.stderr ?? '').trim().slice(0, 100)}`); }
  for (const f of ['package.json', ...FILES.filter((x) => x.endsWith('/package.json'))]) {
    const dir = path.posix.dirname(f); const nm = path.posix.join(dir === '.' ? '' : dir, 'node_modules');
    if (!fs.existsSync(path.join(ROOT, nm)) || fs.existsSync(path.join(tmp, nm))) continue;
    fs.mkdirSync(path.dirname(path.join(tmp, nm)), { recursive: true });
    fs.symlinkSync(path.join(ROOT, nm), path.join(tmp, nm), 'junction'); links.push(path.join(tmp, nm));
  }
  if (fs.existsSync(path.join(ROOT, '.venv'))) { fs.symlinkSync(path.join(ROOT, '.venv'), path.join(tmp, '.venv'), 'junction'); links.push(path.join(tmp, '.venv')); }
  WORK = tmp;
  process.on('exit', cleanWork);
}
function cleanWork(): void {
  if (WORK === ROOT) return;
  for (const l of links) { try { fs.rmdirSync(l); } catch { try { fs.unlinkSync(l); } catch { /* left for the OS temp cleaner */ } } }
  try { fs.rmSync(WORK, { recursive: true, force: true }); } catch { /* temp folder; the OS cleans it */ }
}
const SCRIPT_SCOPE = /^(tests|scripts|db\/tools|fixtures|evals|web\/scripts)\/.*\.(m?js|ts)$|^(tsconfig|package(-lock)?)\.json$/;
const WEB_SCOPE = /^web\/(src\/|tsconfig\.json|package(-lock)?\.json)/;
const PY_SCOPE = /^(app|evals)\/.*\.py$|^pyproject\.toml$|^uv\.lock$/;
const want = (scope: RegExp, ...ns: number[]): boolean => touched(scope) && ns.some(asked);
const TOOL_SCOPES: [number[], RegExp][] = [[[1], WEB_SCOPE], [[2], SCRIPT_SCOPE], [[3, 4, 5, 6], PY_SCOPE], [[8], /^(pyproject\.toml|uv\.lock|requirements\.lock\.txt|app\/requirements\.txt)$/]];
if (STAGED && TOOL_SCOPES.some(([ns, sc]) => want(sc, ...ns))) makeWork();
const missingTool = (r: Run, fix: string): string | null => (r.missing || /Cannot find module|ENOENT|No such file/.test(r.err) ? `tool missing: run ${fix}` : null);
const pWeb = want(WEB_SCOPE, 1) && exists('web/node_modules/typescript/bin/tsc') ? node('web/node_modules/typescript/bin/tsc', ['--noEmit', '-p', 'web', '--pretty', 'false']) : Promise.resolve(null);
const pTsc = want(SCRIPT_SCOPE, 2) && exists('node_modules/typescript/bin/tsc') ? node('node_modules/typescript/bin/tsc', ['-p', 'tsconfig.json', '--pretty', 'false']) : Promise.resolve(null);
const pRuff = want(PY_SCOPE, 3, 6) ? run('uv', ['run', '--frozen', '--quiet', 'ruff', 'check', 'app', 'evals', '--extend-select', 'S608', '--output-format', 'json']) : Promise.resolve(null);
const pFmt = want(PY_SCOPE, 4) ? run('uv', ['run', '--frozen', '--quiet', 'ruff', 'format', '--check', 'app', 'evals']) : Promise.resolve(null);
const pPyright = !fast && want(PY_SCOPE, 5) && exists('node_modules/pyright/index.js')
  ? run('uv', ['sync', '--frozen', '--quiet']).then(() => node('node_modules/pyright/index.js', ['--outputjson']))
  : Promise.resolve(null);
const pPins = want(/^(pyproject\.toml|uv\.lock|requirements\.lock\.txt|app\/requirements\.txt)$/, 8)
  ? Promise.all([run('uv', ['lock', '--check', '--quiet']), run('uv', ['export', '--frozen', '--no-dev', '--no-emit-project', '--quiet'])])
  : Promise.resolve(null);
const [rWeb, rTsc, rRuff, rFmt, rPyright, rPins] = await Promise.all([pWeb, pTsc, pRuff, pFmt, pPyright, pPins]);

// ---- 1. web types
add(1, 'web types (tsc strict over web/)', WEB_SCOPE, () => {
  if (!rWeb) return { ok: false, text: 'web/node_modules missing: run npm ci --prefix web' };
  const n = (rWeb.out.match(/error TS\d+/g) ?? []).length;
  const c = ceil({ 'web.types': n });
  return { ok: c.ok && (rWeb.code === 0 || n > 0), text: c.text };
});

// ---- 2. script types (root tsconfig.json: strict, noUncheckedIndexedAccess, checkJs)
const TSC_GROUPS = ['tests/checks', 'tests/api', 'tests/ux', 'scripts', 'db/tools', 'fixtures', 'evals', 'web/scripts'];
add(2, 'script types (root tsconfig.json)', SCRIPT_SCOPE, () => {
  if (!rTsc) return { ok: false, text: 'node_modules missing: run npm ci' };
  const counts: Record<string, number> = { 'types.ts-files': 0 };
  const inStaged: Record<string, number> = {};
  for (const g of TSC_GROUPS) counts[`types.${g}`] = 0;
  for (const l of rTsc.out.split('\n')) {
    const m = /^(.+?)\(\d+,\d+\): error TS\d+/.exec(l.trim());
    if (!m || !m[1]) continue;
    const f = rel(m[1]);
    const key = /\.m?ts$/.test(f) ? 'types.ts-files' : `types.${TSC_GROUPS.find((x) => f.startsWith(x + '/')) ?? 'other'}`;
    counts[key] = (counts[key] ?? 0) + 1;
    if (STAGED?.includes(f)) inStaged[key] = (inStaged[key] ?? 0) + 1;
  }
  // A folder's count can fail the commit only when the commit stages a file of that folder (or the shared config).
  const cfg = '|^(tsconfig|package(-lock)?)\\.json$';
  const scopes: Record<string, RegExp> = { 'types.ts-files': new RegExp(`^(tests|scripts|db/tools|fixtures|evals|web/scripts)/.*\\.m?ts$${cfg}`), 'types.other': SCRIPT_SCOPE };
  for (const g of TSC_GROUPS) scopes[`types.${g}`] = new RegExp(`^${g}/.*\\.(m?js|ts)$${cfg}`);
  // a folder over its ceiling fails the commit only through errors in files the commit stages
  const cfgStaged = Boolean(STAGED?.some((f) => /^(tsconfig|package(-lock)?)\.json$/.test(f)));
  const own: Record<string, () => number> = Object.fromEntries(Object.keys(counts).map((k) => [k, () => (cfgStaged ? 1 : inStaged[k] ?? 0)]));
  const c = ceil(counts, scopes, own);
  return { ok: c.ok && (rTsc.code === 0 || /error TS/.test(rTsc.out)), text: c.text };
});

// ---- 3. ruff check (default rules), 4. ruff format
type RuffHit = { code: string | null; filename: string };
let ruffHits: RuffHit[] | null = null;
if (rRuff) { try { ruffHits = JSON.parse(rRuff.out) as RuffHit[]; } catch { ruffHits = null; } }
add(3, 'ruff check app evals', PY_SCOPE, () => {
  if (!rRuff || !ruffHits) return { ok: false, text: missingTool(rRuff ?? { code: -1, out: '', err: '', missing: true }, 'uv sync --frozen') ?? `ruff gave no JSON: ${(rRuff?.err ?? '').split('\n')[0]}` };
  return ceil({ 'py.ruff': ruffHits.filter((h) => h.code !== 'S608').length });
});
add(4, 'ruff format --check app evals', PY_SCOPE, () => {
  if (!rFmt || rFmt.missing) return { ok: false, text: 'uv missing' };
  const n = (rFmt.out.match(/^Would reformat/gm) ?? []).length;
  if (rFmt.code !== 0 && n === 0) return { ok: false, text: `ruff format failed: ${rFmt.err.split('\n')[0]}` };
  return ceil({ 'py.format-files': n });
});

// ---- 5. pyright basic over app and evals
if (fast && asked(5)) rows.push({ n: 5, name: 'pyright basic (app, evals)', status: 'skip', text: '--fast' });
else add(5, 'pyright basic (app, evals)', PY_SCOPE, () => {
  if (!rPyright) return { ok: false, text: 'node_modules/pyright missing: run npm ci' };
  let j: { generalDiagnostics: { file: string; severity: string }[] };
  try { j = JSON.parse(rPyright.out) as typeof j; } catch { return { ok: false, text: `pyright gave no JSON: ${rPyright.err.split('\n')[0]}` }; }
  const errs = j.generalDiagnostics.filter((d) => d.severity === 'error');
  const inEvals = errs.filter((d) => /[\\/]evals[\\/]/.test(d.file)).length;
  return ceil({ 'py.pyright.app': errs.length - inEvals, 'py.pyright.evals': inEvals });
});

// ---- 6. counts that may not rise
const TS = files(/\.(ts|tsx|mts)$/);
const TS_NOT_FAKE = TS.filter((f) => !f.startsWith('web/src/fake/'));
const PY = files(/\.py$/);
const CODE = files(/\.(py|ts|tsx|mts|mjs|js|cjs)$/);
const R_SILENT = /except\b[^\n]*:[ \t]*(?:#[^\n]*)?\n[ \t]*pass\b|except\b[^\n]*:[ \t]*pass\b/g;
const R_ANY = /(?:[:<,|&(]\s*|\bas\s+)any\b(?!\s*[\w'"])/g;
const R_CAST = /\bas\s+(?!const\b)[A-Za-z_{[(]/; const R_CAST_SKIP = /^\s*(?:(?:import|export)\b|\/\/)/;
const R_SUPP = /eslint-disable|#\s*noqa|type:\s*ignore|@ts-(?:ignore|expect-error|nocheck)|pyright:\s*ignore/g;
const R_BODY = /\bbody:\s*dict\b|\b\w+:\s*Obj\b/g; const R_CATCH = /catch\s*(?:\([^)]*\))?\s*\{\s*\}/g;
const APP_PY = PY.filter((f) => f.startsWith('app/')); const JS_ONLY = CODE.filter((f) => !f.endsWith('.py'));
add(6, 'counts: any, casts, suppressions, dict bodies, built SQL, silent except', /\.(py|ts|tsx|mts|mjs|js|cjs)$/, () => {
  const counts: Record<string, number> = {
    'ts.any': countIn(TS_NOT_FAKE, R_ANY).n,
    'ts.as-casts': countLines(TS, R_CAST, R_CAST_SKIP),
    'suppressions': countIn(CODE, R_SUPP).n,
    'py.body-dict': countIn(APP_PY, R_BODY).n,
    'py.silent-except': countIn(PY, R_SILENT).n,
    'js.empty-catch': countIn(JS_ONLY, R_CATCH).n,
  };
  if (ruffHits) counts['py.sql-built'] = ruffHits.filter((h) => h.code === 'S608').length;
  const tsRe = /\.(ts|tsx|mts)$/; const codeRe = /\.(py|ts|tsx|mts|mjs|js|cjs)$/; const pyRe = /\.py$/;
  return ceil(counts, {
    'ts.any': /^(?!web\/src\/fake\/).*\.(ts|tsx|mts)$/, 'ts.as-casts': tsRe, 'suppressions': codeRe, 'py.body-dict': /^app\/.*\.py$/,
    'py.silent-except': pyRe, 'js.empty-catch': /\.(ts|tsx|mts|mjs|js|cjs)$/, 'py.sql-built': pyRe,
  }, {
    'ts.any': () => grew(TS_NOT_FAKE, R_ANY), 'ts.as-casts': () => grew(TS, R_CAST, true, R_CAST_SKIP), 'suppressions': () => grew(CODE, R_SUPP),
    'py.body-dict': () => grew(APP_PY, R_BODY), 'py.silent-except': () => grew(PY, R_SILENT), 'js.empty-catch': () => grew(JS_ONLY, R_CATCH),
    'py.sql-built': () => (ruffHits ?? []).filter((h) => h.code === 'S608' && STAGED?.some((f) => rel(h.filename).endsWith('/' + f))).length,
  });
});

// ---- 7. test wiring: every test file is reached from the check command and asserts something
add(7, 'test wiring', /^(tests|db\/tests)\/|test_[^/]*\.py$/, () => {
  const bad: string[] = [];
  const checkScripts = textOf('.github/workflows/ci.yml'); // the CI jobs are what reach the test files
  const runAll = textOf('tests/api/run-all.mjs') + textOf('tests/api/run-all.ts');
  const pat = /readdirSync\(here\)\.filter\(\(f\) => \/(.+?)\/\.test\(f\)\)/.exec(runAll);
  const apiRe = pat && pat[1] ? new RegExp(pat[1]) : null;
  if (!/tests\/api\/run-all/.test(checkScripts)) bad.push('tests/api/run-all not called by CI (ci.yml)');
  if (!/db\/tests\/run\.sh/.test(checkScripts)) bad.push('db/tests/run.sh not called by CI (ci.yml)');
  for (const f of files(/^tests\/api\/[^/]+\.(mjs|ts)$/)) {
    const b = path.basename(f);
    if (/^(lib|run-all)\./.test(b)) continue;
    if (!apiRe || !apiRe.test(b)) bad.push(`${f} not run by run-all`);
    if (!/\bFAIL\b|assert|check\(/.test(textOf(f))) bad.push(`${f} asserts nothing`);
  }
  for (const f of files(/^db\/tests\/[^/]+\.sql$/)) {
    const b = path.basename(f);
    if (/^(00_setup|99_end)\.sql$/.test(b)) continue;
    if (!/^[1-8]/.test(b)) bad.push(`${f} not run by run.sh ([1-8]*.sql)`);
    if (!/t_check\(/.test(textOf(f))) bad.push(`${f} asserts nothing`);
  }
  const py = files(/(^|\/)test_[^/]*\.py$/);
  if (py.length && !/pytest/.test(checkScripts)) bad.push(`${py.length} test_*.py with no pytest step in ci.yml`);
  const c = ceil({ 'tests.unwired': bad.length });
  return { ok: c.ok, text: c.text + (bad.length ? ` (${bad.slice(0, 3).join('; ')})` : '') };
});

// ---- 8. pins and locks
add(8, 'pins and locks', /Dockerfile|compose[^/]*\.yml$|package(-lock)?\.json$|pyproject\.toml$|uv\.lock$|requirements[^/]*\.txt$/, () => {
  const bad: string[] = [];
  for (const f of files(/(^|\/)(Dockerfile|[^/]+\.Dockerfile)$/)) {
    const stages = new Set<string>();
    for (const l of textOf(f).split('\n')) {
      const m = /^FROM\s+(?:--platform=\S+\s+)?(\S+)(?:\s+AS\s+(\S+))?/i.exec(l.trim());
      if (!m || !m[1]) continue;
      if (m[2]) stages.add(m[2].toLowerCase());
      const img = m[1];
      if (stages.has(img.toLowerCase()) && !img.includes(':')) continue;
      if (!/:[^/]+$/.test(img) || /:latest$/.test(img)) bad.push(`${f} FROM ${img}`);
    }
  }
  for (const f of files(/(^|\/)compose[^/]*\.ya?ml$/)) for (const l of textOf(f).split('\n')) {
    const m = /^\s*image:\s*["']?([^"'\s#]+)/.exec(l);
    if (m && m[1] && (!/:[^/]+$/.test(m[1]) || /:latest$/.test(m[1]))) bad.push(`${f} image ${m[1]}`);
  }
  for (const d of ['', 'web/', 'fixtures/cvs/', 'tests/ux/']) if (has(`${d}package.json`) && !has(`${d}package-lock.json`)) bad.push(`${d}package-lock.json missing`);
  if (!has('uv.lock')) bad.push('uv.lock missing');
  // pyproject.toml and app/requirements.txt (the fallback install) name the same versions
  const pins = (t: string): string[] => [...t.matchAll(/^\s*"?([A-Za-z0-9_.\-[\]]+==[^",\s]+)"?,?\s*$/gm)].map((m) => (m[1] ?? '').toLowerCase()).sort();
  const pp = pins(textOf('pyproject.toml').split('[dependency-groups]')[0] ?? ''); const rq = pins(textOf('app/requirements.txt'));
  if (pp.join() !== rq.join()) bad.push('pyproject.toml and app/requirements.txt differ');
  if (!/--require-hashes/.test(textOf('Dockerfile')) || !/requirements\.lock\.txt/.test(textOf('Dockerfile'))) bad.push('Dockerfile does not install requirements.lock.txt with --require-hashes');
  if (rPins) {
    const [chk, exp] = rPins;
    if (chk.code !== 0) bad.push(`uv.lock out of date with pyproject.toml (${(chk.err.trim().split('\n').pop() ?? '').slice(0, 80)})`);
    const body = (t: string): string => t.replace(/\r\n/g, '\n').split('\n').filter((l) => !l.startsWith('#')).join('\n').trim();
    if (exp.code !== 0 || body(exp.out) !== body(textOf('requirements.lock.txt'))) bad.push('requirements.lock.txt differs from uv export (run the line in pyproject.toml)');
  }
  const c = ceil({ 'pins.problems': bad.length });
  return { ok: c.ok, text: c.text + (bad.length ? ` (${bad.slice(0, 3).join('; ')})` : '') };
});

// ---- 9. doc truth: backticked repo paths exist; "enforced"-style claims sit beside a script that exists
const DOCS = files(/^\.agents\/docs\/architecture\/[^/]+\.md$|^\.agents\/(RULES|GATES|NOW|BACKLOG)\.md$|(^|\/)CLAUDE\.md$/);
const EXT = /\.(md|mjs|ts|tsx|js|py|sql|json|jsonl|yml|yaml|sh|ps1|txt|toml|lock|html|css|png|pdf|docx)$/;
function pathLike(s: string): boolean {
  if (/[\s<>*{}$|"'`,;=]|^[-~@/.]?$|^(https?:|\/|~|-|@|\.[a-z]+$)|\.\.\.|^\.env/.test(s)) return false;
  return s.includes('/') ? /^[\w.@-]+(\/[\w.@-]+)*\/?$/.test(s) && (EXT.test(s) || s.endsWith('/')) : EXT.test(s) && /^[\w.-]+$/.test(s);
}
function resolves(doc: string, p: string): boolean {
  const q = p.replace(/:\d+(-\d+)?$/, '').replace(/\/$/, '');
  if (!q) return true;
  const local = path.posix.join(path.posix.dirname(doc), q);
  // Only what git holds counts, so a clean clone and this machine agree: from the root, from the doc's folder,
  // or as the tail of a path in the repo (`cvs/`, `src/fake/data.json`). A path git ignores by design
  // (`sources/`, `web/dist/`, `.agents/local/`) counts as true: it exists only on a working machine.
  const inGit = (x: string): boolean => FILES.some((f) => f === x || f.startsWith(x + '/'));
  return inGit(q) || inGit(local) || FILES.some((f) => f.endsWith('/' + q) || f.includes('/' + q + '/')) || ignored(q) || ignored(local);
}
const ignoredCache = new Map<string, boolean>();
function ignored(p: string): boolean {
  if (!ignoredCache.has(p)) {
    // The path itself, or a file inside it (a folder git ignores need not exist on a clean clone).
    const hit = (x: string): boolean => spawnSync('git', ['check-ignore', '-q', '--no-index', x], { cwd: ROOT }).status === 0;
    // Any parent folder ignored counts too: on macOS `sources/*` are symlinks, and git will not look past one.
    const parts = p.split('/');
    const parents = parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join('/'));
    ignoredCache.set(p, hit(p) || hit(`${p}/probe.txt`) || parents.some((x) => hit(x) || hit(`${x}/probe.txt`)));
  }
  return ignoredCache.get(p) ?? false;
}
add(9, 'doc truth', /\.md$/, () => {
  const missing: string[] = []; const unbacked: string[] = [];
  for (const d of DOCS) {
    const t = textOf(d);
    for (const m of t.matchAll(/`([^`\n]+)`/g)) {
      const s = (m[1] ?? '').trim().replace(/:\d+(-\d+)?(,\d+)*$/, '');
      if (pathLike(s) && !resolves(d, s)) missing.push(`${d}: ${s}`);
    }
    for (const l of t.split('\n')) {
      if (!/a lint enforces|lint checks|is enforced by|checked by a script|runs in the tests|checked by ci/i.test(l)) continue;
      const scripts = [...l.matchAll(/`([^`\s]+\.(?:mjs|ts|sh|py|ps1))`/g)].map((m) => m[1] ?? '');
      if (!scripts.some((s) => resolves(d, s))) unbacked.push(`${d}: ${l.trim().slice(0, 60)}`);
    }
  }
  const c = ceil({ 'docs.missing-paths': missing.length, 'docs.unbacked-claims': unbacked.length });
  const shown = [...missing, ...unbacked].slice(0, process.env.HEALTH_VERBOSE ? 999 : 3).join('; ');
  return { ok: c.ok, text: c.text + (c.ok || !shown ? '' : ` (${shown})`) };
});

// ---- 10. coverage map: every folder and file ending is named in the baseline with the row that checks it, or exempt
function coverKey(f: string): string | null {
  const keys = Object.keys(base.coverage).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    const slash = k.lastIndexOf('/'); const dir = slash < 0 ? '.' : k.slice(0, slash); const pat = k.slice(slash + 1);
    const inDir = dir === '**' ? true : dir === '.' ? !f.includes('/') : f.startsWith(dir + '/');
    const name = path.posix.basename(f);
    const okName = pat === '*' || (pat.startsWith('*') ? name.endsWith(pat.slice(1)) : name === pat);
    if (inDir && okName) return k;
  }
  return null;
}
add(10, 'coverage map', ALL, () => {
  const unlisted = new Map<string, number>();
  for (const f of STAGED ? STAGED.filter((x) => INDEX.has(x)) : FILES) {
    if (coverKey(f)) continue;
    const parts = f.split('/'); const dir = parts.length > 2 ? `${parts[0]}/${parts[1]}` : parts.length > 1 ? parts[0] : '.';
    const ext = path.posix.extname(f) || path.posix.basename(f);
    const k = `${dir}/*${ext}`; unlisted.set(k, (unlisted.get(k) ?? 0) + 1);
  }
  const badValues = Object.entries(base.coverage).filter(([, v]) => !/^(row [\d, ]+|exempt: .{5,})/.test(v)).map(([k]) => k);
  const c = ceil({ 'coverage.unlisted': unlisted.size, 'coverage.bad-entries': badValues.length }, { 'coverage.bad-entries': /^tests\/checks\/health-baseline\.json$/ });
  return { ok: c.ok, text: c.text + (unlisted.size ? ` (add to coverage: ${[...unlisted.keys()].slice(0, 4).join(', ')})` : '') };
});

// ---- 11. secrets: no .env file in git, no key-shaped line in any file git would commit (file and line only, never the value)
const KEY_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /sk-ant-[A-Za-z0-9_-]{20,}/, /AKIA[0-9A-Z]{16}/, /gh[pousr]_[A-Za-z0-9]{30,}/,
  /xox[abprs]-[A-Za-z0-9-]{10,}/, /AIza[0-9A-Za-z_-]{35}/, /eyJhIjoi[A-Za-z0-9_-]{30,}/,
];
add(11, 'secrets', ALL, () => {
  const hits: string[] = [];
  for (const f of FILES) {
    if (isEnvFile(f) && !f.endsWith('.env.example')) { hits.push(`${f} is in git`); continue; }
    if (!TEXT.test(f)) continue;
    textOf(f).split('\n').forEach((l, i) => { if (KEY_PATTERNS.some((re) => re.test(l))) hits.push(`${f}:${i + 1}`); });
  }
  const c = ceil({ 'secrets.hits': hits.length });
  return { ok: c.ok, text: c.text + (hits.length ? ` (${hits.slice(0, 5).join(', ')})` : '') };
});

// ---- 12. general core: no client name or code in core code or the schema; pilot words not above today's count
const CORE_APP = files(/^app\/.*\.py$/, /^app\/modules\//);
const CORE_SQL = files(/^db\/(schema|keep)\.sql$/);
const CORE_WEB = files(/^web\/src\/.*\.(ts|tsx|css)$/, /^web\/src\/fake\//);
const CLIENT = /carbon|silico|\b(?:cb|si)_\w+|_(?:cb|si)_\w*/gi;
const PILOT = /\bpods?\b|branch|\bbank|head_office|client_manager|hr[ _]position|fence|demo_lead/gi;
add(12, 'general core (client names 0, pilot words not above today)', /^app\/|^db\/(schema|keep)\.sql$|^web\/src\//, () => {
  // Names are counted only in the parts the commit stages (a commit in app/ is not refused for a name in web/src).
  const part = (list: string[], re: RegExp): string[] => (stagedIn(re) ? list : []);
  const names = countIn([...part(CORE_APP, /^app\/(?!modules\/).*\.py$/), ...part(CORE_SQL, /^db\/(schema|keep)\.sql$/), ...part(CORE_WEB, /^web\/src\/(?!fake\/).*\.(ts|tsx|css)$/)], CLIENT);
  const c = ceil({
    'core.client-names': names.n,
    'core.pilot-words.app': countIn(CORE_APP, PILOT).n,
    'core.pilot-words.schema': countIn(CORE_SQL, PILOT).n,
    'core.pilot-words.web': countIn(CORE_WEB, PILOT).n,
  }, {
    'core.client-names': /^(app\/(?!modules\/).*\.py|db\/(schema|keep)\.sql|web\/src\/(?!fake\/).*\.(ts|tsx|css))$/,
    'core.pilot-words.app': /^app\/(?!modules\/).*\.py$/, 'core.pilot-words.schema': /^db\/(schema|keep)\.sql$/,
    'core.pilot-words.web': /^web\/src\/(?!fake\/).*\.(ts|tsx|css)$/,
  }, {
    'core.client-names': () => grew([...CORE_APP, ...CORE_SQL, ...CORE_WEB], CLIENT),
    'core.pilot-words.app': () => grew(CORE_APP, PILOT), 'core.pilot-words.schema': () => grew(CORE_SQL, PILOT), 'core.pilot-words.web': () => grew(CORE_WEB, PILOT),
  });
  return { ok: c.ok, text: c.text + (names.n ? ` (client names in ${names.where.slice(0, 3).join(', ')})` : '') };
});

// ---- 13. shared share: app/modules/ against all of app/
add(13, 'shared core share of app/', /^app\//, () => {
  const lines = (l: string[]): number => l.reduce((s, f) => s + textOf(f).split('\n').filter((x) => x.trim()).length, 0);
  const all = lines(files(/^app\/.*\.py$/)); const mod = lines(files(/^app\/modules\/.*\.py$/));
  const pct = all ? Math.floor(((all - mod) / all) * 1000) / 10 : 100;
  measured['core.shared-pct'] = pct;
  const floor = base.floors['core.shared-pct'] ?? 80;
  return { ok: pct >= floor, text: `core.shared-pct ${pct} (floor ${floor}; ${mod} of ${all} lines in app/modules/)` };
});

// ---- 14. the baseline only tightens
add(14, 'baseline only tightens', /^tests\/checks\/health-baseline\.json$/, () => {
  if (!baseText) return { ok: false, text: `${BASELINE} missing` };
  const ref = process.env.HEALTH_BASE_REF || 'HEAD';
  const old = parseBaseline(git(['show', `${ref}:${BASELINE}`]));
  if (!old) return { ok: true, text: `no baseline at ${ref}: first version` };
  const raised: string[] = [];
  for (const [k, v] of Object.entries(base.ceilings)) { const o = old.ceilings[k]; if (o !== undefined && v > o) raised.push(`${k} ${o} -> ${v}`); }
  for (const [k, v] of Object.entries(base.floors)) { const o = old.floors[k]; if (o !== undefined && v < o) raised.push(`${k} floor ${o} -> ${v}`); }
  if (!raised.length) return { ok: true, text: `no ceiling raised since ${ref}` };
  const why = process.env.HEALTH_ALLOW_RAISE || (/Baseline raised: \S/.test(git(['log', '-1', '--format=%B'])) && ref !== 'HEAD' ? 'commit message' : '');
  return { ok: Boolean(why), text: `raised since ${ref}: ${raised.join(', ')}${why ? ` (allowed: ${why})` : ' (set HEALTH_ALLOW_RAISE="<why>" and write "Baseline raised: <why>" in the commit message)'}` };
});

// Rows 15, 18 and 23 follow git d995f05 runs/002-skeleton-and-slice-a/gate3-server.md, part (c).
// ---- 15. Python unit test files that `uv run pytest` runs: a floor, it may only go up
add(15, 'unit test files run by uv run pytest', /^tests\/unit\/|^pyproject\.toml$/, () => {
  const n = files(/^tests\/unit\/test_[^/]+\.py$/).filter((f) => /^def test_/m.test(textOf(f))).length;
  const wired = /testpaths\s*=\s*\[\s*"tests\/unit"\s*\]/.test(textOf('pyproject.toml'));
  measured['py.unit-test-files'] = n;
  const floor = base.floors['py.unit-test-files'] ?? 5;
  return { ok: wired && n >= floor, text: `py.unit-test-files ${n} (floor ${floor})${wired ? '' : '; pyproject.toml testpaths does not name tests/unit'}` };
});

// ---- 18. the queue lease outlasts the longest outside wait of one work row by 30 s or more
add(18, 'queue lease minus the longest outside wait', /^app\/.*\.py$/, () => {
  const num = (f: string, re: RegExp): number | null => { const m = re.exec(textOf(f)); return m && m[1] ? Number(m[1]) : null; };
  const lease = num('app/core/queue.py', /^LEASE_SECONDS\s*=\s*([\d.]+)/m);
  const waits: Record<string, number | null> = {
    'the AI (REAL_SECONDS)': num('app/ai/client.py', /^REAL_SECONDS\s*=\s*([\d.]+)/m),
    'the AI mock (AI_MOCK_TIMEOUT)': num('app/ai/client.py', /AI_MOCK_TIMEOUT",\s*"([\d.]+)"/),
    'an outside system (OUTSIDE_SECONDS)': num('app/core/modules.py', /^OUTSIDE_SECONDS\s*=\s*([\d.]+)/m),
    'reading a file (CHILD_SECONDS)': num('app/jobs/intake.py', /^CHILD_SECONDS\s*=\s*([\d.]+)/m),
  };
  // any other wait written as a number on an httpx call in app/ counts too
  for (const f of files(/^app\/.*\.py$/)) for (const m of textOf(f).matchAll(/httpx\.\w+\([^)]*timeout=([\d.]+)/g)) waits[`${f}`] = Number(m[1]);
  const missing = Object.entries(waits).filter(([, v]) => v === null).map(([k]) => k);
  if (lease === null || missing.length) return { ok: false, text: `not found: ${[lease === null ? 'LEASE_SECONDS' : '', ...missing].filter(Boolean).join(', ')}` };
  const longest = Math.max(...Object.values(waits).map((v) => v ?? 0));
  const margin = lease - longest;
  measured['queue.lease-margin-s'] = margin;
  return { ok: margin >= 30, text: `queue.lease-margin-s ${margin} (lease ${lease} s, longest outside wait ${longest} s; must be 30 or more)` };
});

// ---- 23. API test files that no CI job runs before `live` moves
add(23, 'API test files run by no CI job', /^tests\/api\/|^\.github\/workflows\//, () => {
  const ci = files(/^\.github\/workflows\/[^/]+\.ya?ml$/).map(textOf).join('\n').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  const jobs = ci.split(/^ {2}(?=[\w-]+:\s*$)/m).map((b) => ({ name: (/^([\w-]+):/.exec(b) ?? [])[1] ?? '', body: b }));
  const runner = jobs.find((j) => /run:.*\bnode\s+(?:--\S+\s+)*tests\/api\/run-all\.mjs/.test(j.body));
  const live = jobs.find((j) => j.name === 'live');
  const gated = Boolean(runner && live && new RegExp('needs:\\s*\\[[^\\]]*\\b' + runner.name + '\\b').test(live.body));
  const pat = /readdirSync\(here\)\.filter\(\(f\) => \/(.+?)\/\.test\(f\)\)/.exec(textOf('tests/api/run-all.mjs'));
  const re = pat && pat[1] ? new RegExp(pat[1]) : null;
  const tests = files(/^tests\/api\/[^/]+\.(mjs|ts)$/).filter((f) => !/^(lib|run-all)\./.test(path.basename(f)));
  const notRun = tests.filter((f) => !gated || !re || !re.test(path.basename(f)));
  const c = ceil({ 'tests.api-not-in-ci': notRun.length });
  return { ok: c.ok, text: `${c.text} of ${tests.length}${runner ? ` (CI job ${runner.name}${gated ? ', needed by live' : ', NOT needed by live'})` : ' (no CI job calls tests/api/run-all.mjs)'}` };
});

// ---- tighten, print
if (args.has('--tighten')) {
  const o = JSON.parse(baseText) as Baseline & Record<string, unknown>;
  let n = 0;
  for (const [k, v] of Object.entries(measured)) if (k in o.ceilings && v < (o.ceilings[k] ?? 0)) { o.ceilings[k] = v; n++; }
  fs.writeFileSync(path.join(ROOT, BASELINE), JSON.stringify(o, null, 2) + '\n');
  process.stderr.write(`tightened ${n} ceilings\n`);
}
cleanWork();
rows.sort((a, b) => a.n - b.n);
const failed = rows.filter((r) => r.status === 'fail');
if (args.has('--json')) process.stdout.write(JSON.stringify({ rows, measured }, null, 1) + '\n');
else for (const r of rows) process.stdout.write(`${String(r.n).padStart(2)} ${r.name}: ${r.text} ${r.status.toUpperCase()}\n`);
const ran = rows.filter((r) => r.status !== 'skip').length;
process.stdout.write(failed.length
  ? `FAIL ${failed.length} of ${ran} rows: ${failed.map((r) => r.n).join(', ')}\n`
  : `PASS ${ran} rows${ran < rows.length ? `, ${rows.length - ran} skipped` : ''}\n`);
process.exit(failed.length ? 1 : 0);
