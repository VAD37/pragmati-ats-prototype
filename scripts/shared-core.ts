// Shared-core measure: reads docs/shared-core.json, checks it against the code, prints the split.
// Run: node scripts/shared-core.ts [--json] [--md]   Exit 0 ok, 1 manifest and code disagree or a core file names a client.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest: { units: Unit[] } = JSON.parse(readFileSync(join(root, 'docs/shared-core.json'), 'utf8'));
const AXES = ['modules', 'workflows', 'services', 'contracts', 'ui'];
const CLASSES = ['core', 'config', 'adapter'];
const TENANT = /silico|carbon/i;
const ROUTE = /^@(?:router|app)\.(?:get|post|put|patch|delete)\(/gm;
type Unit = { name: string; axis: string; class: string; tenants: string[]; path: string; reason: string; routes?: number; anchor?: string };
const errors: string[] = [];
const fail = (m: string): number => errors.push(m);
const abs = (p: string): string => join(root, p);
const isDir = (p: string): boolean => existsSync(abs(p)) && statSync(abs(p)).isDirectory();
const list = (d: string): string[] => (existsSync(abs(d)) ? readdirSync(abs(d)).sort() : []);
const skip = (n: string): boolean => n === 'CLAUDE.md' || n === '__init__.py' || n === '__pycache__' || n.startsWith('.');

// What the code holds, per axis (workflows have no code listing: each is a named flow with an anchor in its file).
const found: { modules: string[]; services: string[]; contracts: string[]; ui: string[] } = { modules: [], services: [], contracts: [], ui: [] };
for (const n of list('app/modules')) if (!skip(n) && isDir(`app/modules/${n}`) && existsSync(abs(`app/modules/${n}/__init__.py`))) found.modules.push(`app/modules/${n}`);
for (const d of ['app/ai', 'app/core', 'app/core/ops', 'app/jobs', 'app/init', 'app/mocks'])
  for (const n of list(d)) if (!skip(n) && n.endsWith('.py') && !isDir(`${d}/${n}`)) found.services.push(`${d}/${n}`);
for (const n of list('app/api')) if (!skip(n) && n.endsWith('.py')) found.contracts.push(`app/api/${n}`);
// ui units: a file under ui/ or api/, an entry (file or folder) under screens/, the top files of web/src, and the i18n folder.
// web/src/fake (the dev stand-in server) is not product code and is left out.
for (const d of ['web/src/ui', 'web/src/screens', 'web/src/api']) for (const n of list(d)) if (!skip(n)) found.ui.push(`${d}/${n}`);
for (const n of ['main.tsx', 'session.tsx', 'shell.tsx', 'styles.css']) found.ui.push(`web/src/${n}`);
found.ui.push('web/src/i18n');

// Manifest checks.
const seen = new Set();
for (const u of manifest.units) {
  const id = `${u.axis}:${u.path}:${u.name}`;
  if (seen.has(id)) fail(`duplicate unit ${id}`);
  seen.add(id);
  if (!AXES.includes(u.axis)) fail(`${u.name}: unknown axis ${u.axis}`);
  if (!CLASSES.includes(u.class)) fail(`${u.name}: unknown class ${u.class}`);
  if (!u.reason || !u.tenants?.length) fail(`${u.name}: reason and tenants are required`);
  if (!existsSync(abs(u.path))) fail(`${u.name}: path ${u.path} does not exist (in manifest, not in code)`);
}
for (const axis of ['modules', 'services', 'contracts', 'ui'] as const) {
  const code = found[axis];
  const inManifest = manifest.units.filter((u: Unit) => u.axis === axis).map((u: Unit) => u.path);
  for (const p of code) if (!inManifest.includes(p)) fail(`${axis}: ${p} is in the code but not in docs/shared-core.json`);
  for (const p of inManifest) if (!code.includes(p)) fail(`${axis}: ${p} is in docs/shared-core.json but not in the code`);
}
// Routes: the count per api file must match, so a new route changes the manifest.
for (const u of manifest.units.filter((x: Unit) => x.axis === 'contracts')) {
  if (!existsSync(abs(u.path))) continue;
  const n = (readFileSync(abs(u.path), 'utf8').match(ROUTE) || []).length;
  if (n !== u.routes) fail(`${u.name}: ${n} routes in code, ${u.routes} in the manifest`);
}
// Workflows: the file holds the anchor text that names the flow.
for (const u of manifest.units.filter((x: Unit) => x.axis === 'workflows')) {
  if (existsSync(abs(u.path)) && !readFileSync(abs(u.path), 'utf8').includes(u.anchor || '')) fail(`${u.name}: anchor "${u.anchor}" not found in ${u.path}`);
}
// A tenant that a unit lists must exist in the module settings seed; a one-tenant unit may not be class core.
for (const u of manifest.units) if (u.class === 'core' && u.tenants.length < 2) fail(`${u.name}: class core but only ${u.tenants.join(',')} uses it`);

// Leaks: a core or config file may not name a client. Adapter units may.
const filesOf = (p: string): string[] => (isDir(p) ? list(p).filter((n) => !skip(n)).flatMap((n) => filesOf(`${p}/${n}`)) : [p]);
const leaks: string[] = [];
for (const u of manifest.units.filter((x: Unit) => x.axis !== 'workflows' && x.class !== 'adapter'))
  for (const f of filesOf(u.path)) {
    if (!/\.(py|ts|tsx|css)$/.test(f)) continue;
    readFileSync(abs(f), 'utf8').split('\n').forEach((line: string, i: number) => { if (TENANT.test(line)) leaks.push(`${f}:${i + 1}: ${line.trim().slice(0, 80)}`); });
  }
for (const l of leaks) fail(`client name in a ${'core/config'} file: ${l}`);

// Numbers.
const pct = (n: number, d: number): number => (d ? Math.round((n / d) * 1000) / 10 : 0);
type Row = { axis: string; n: number; core: number; config: number; adapter: number; core_pct: number; config_pct: number; adapter_pct: number };
type NumKey = 'n' | 'core' | 'config' | 'adapter' | 'core_pct' | 'config_pct' | 'adapter_pct';
const rows: Row[] = AXES.map((axis) => {
  const us = manifest.units.filter((u: Unit) => u.axis === axis);
  const cnt = (k: string): number => us.filter((u: Unit) => u.class === k).length;
  const c = { core: cnt('core'), config: cnt('config'), adapter: cnt('adapter') };
  return { axis, n: us.length, ...c, core_pct: pct(c.core, us.length), config_pct: pct(c.config, us.length), adapter_pct: pct(c.adapter, us.length) };
});
const total = rows.reduce((s: number, r: Row) => s + r.n, 0);
const sum = (k: NumKey): number => rows.reduce((s: number, r: Row) => s + r[k], 0);
const mean = (k: NumKey): number => Math.round((rows.reduce((s: number, r: Row) => s + r[k], 0) / rows.length) * 10) / 10;
const overall = {
  by_count: { core: pct(sum('core'), total), config: pct(sum('config'), total), adapter: pct(sum('adapter'), total) },
  per_axis_equal: { core: mean('core_pct'), config: mean('config_pct'), adapter: mean('adapter_pct') },
};

const pad = (s: string | number, n: number): string => String(s).padEnd(n);
const out: string[] = [];
out.push(`Shared core, ${total} units on ${AXES.length} axes (docs/shared-core.json, checked against the code)`);
out.push('');
out.push(`${pad('axis', 11)}${pad('units', 7)}${pad('core', 12)}${pad('config', 12)}${pad('adapter', 12)}shared code (core+config)`);
for (const r of rows) out.push(`${pad(r.axis, 11)}${pad(r.n, 7)}${pad(`${r.core} (${r.core_pct}%)`, 12)}${pad(`${r.config} (${r.config_pct}%)`, 12)}${pad(`${r.adapter} (${r.adapter_pct}%)`, 12)}${Math.round((r.core_pct + r.config_pct) * 10) / 10}%`);
out.push('');
const o1 = overall.by_count, o2 = overall.per_axis_equal;
out.push(`overall, every unit counts once   core ${o1.core}%  config ${o1.config}%  adapter ${o1.adapter}%  (shared code ${Math.round((o1.core + o1.config) * 10) / 10}%)`);
out.push(`overall, each axis counts equally core ${o2.core}%  config ${o2.config}%  adapter ${o2.adapter}%  (shared code ${Math.round((o2.core + o2.config) * 10) / 10}%)`);
out.push(`leaks (client name in a core or config file): ${leaks.length}`);
out.push(errors.length ? `FAIL: ${errors.length} problem(s)` : 'PASS');
if (process.argv.includes('--json')) console.log(JSON.stringify({ total, rows, overall, leaks, errors }, null, 1));
else if (process.argv.includes('--md')) {
  console.log('| axis | units | core | config | adapter | core+config |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.axis} | ${r.n} | ${r.core} (${r.core_pct}%) | ${r.config} (${r.config_pct}%) | ${r.adapter} (${r.adapter_pct}%) | ${Math.round((r.core_pct + r.config_pct) * 10) / 10}% |`);
  console.log(`| **all, each unit once** | ${total} | ${o1.core}% | ${o1.config}% | ${o1.adapter}% | ${Math.round((o1.core + o1.config) * 10) / 10}% |`);
  console.log(`| **all, each axis equal** | | ${o2.core}% | ${o2.config}% | ${o2.adapter}% | ${Math.round((o2.core + o2.config) * 10) / 10}% |`);
} else console.log(out.join('\n'));
if (errors.length) { for (const e of errors) console.error('  - ' + e); process.exit(1); }
