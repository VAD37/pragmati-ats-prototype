// Shared-core measure: reads docs/shared-core.json, checks it against the code, prints the split.
// Run: node scripts/shared-core.ts [--json] [--md]   Exit 0 ok, 1 manifest and code disagree or a core file names a client.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest: { units: Unit[] } = JSON.parse(readFileSync(join(root, 'docs/shared-core.json'), 'utf8'));
const AXES = ['modules', 'workflows', 'services', 'contracts', 'ui'];
const CLASSES = ['core', 'config', 'adapter'];
const ROUTE = /^@(?:router|app)\.(?:get|post|put|patch|delete)\(/gm;
type Unit = { name: string; axis: string; class: string; tenants: string[]; path: string; reason: string; routes?: number; anchor?: string };
const errors: string[] = [];
const fail = (m: string): number => errors.push(m);
const abs = (p: string): string => join(root, p);
const isDir = (p: string): boolean => existsSync(abs(p)) && statSync(abs(p)).isDirectory();
const list = (d: string): string[] => (existsSync(abs(d)) ? readdirSync(abs(d)).sort() : []);
const skip = (n: string): boolean => n === 'CLAUDE.md' || n === '__init__.py' || n === '__pycache__' || n.startsWith('.');

const filesOf = (p: string): string[] => (isDir(p) ? list(p).filter((n) => n !== '__pycache__' && n !== 'CLAUDE.md').flatMap((n) => filesOf(`${p}/${n}`)) : [p]);

// What the code holds, per axis (workflows have no code listing: each is a named flow with an anchor in its file).
const found: { modules: string[]; services: string[]; contracts: string[]; ui: string[] } = { modules: [], services: [], contracts: [], ui: [] };
for (const n of list('app/modules')) if (!skip(n) && isDir(`app/modules/${n}`) && existsSync(abs(`app/modules/${n}/__init__.py`))) found.modules.push(`app/modules/${n}`);
// Left out on purpose: app/mocks (stand-ins for outside systems, like web/src/fake) and web/src/fake.
const PKGS = ['ai', 'api', 'core', 'jobs', 'init', 'modules', 'mocks', '__pycache__'];
for (const n of list('app')) if (isDir(`app/${n}`) && !PKGS.includes(n)) fail(`app/${n}/ is a new package: add it to the measure (scripts/shared-core.ts) and the manifest`);
for (const n of list('web/src')) if (isDir(`web/src/${n}`) && !['ui', 'screens', 'api', 'i18n', 'fake'].includes(n)) fail(`web/src/${n}/ is a new folder: add it to the measure and the manifest`);
for (const d of ['app/ai', 'app/core', 'app/core/ops', 'app/jobs', 'app/init'])
  for (const n of list(d)) if (!skip(n) && n.endsWith('.py') && !isDir(`${d}/${n}`)) found.services.push(`${d}/${n}`);
for (const n of list('app/api')) if (!skip(n) && n.endsWith('.py')) found.contracts.push(`app/api/${n}`);
// ui units: a file under ui/ or api/, an entry (file or folder) under screens/, the top files of web/src, and the i18n folder.
// web/src/fake (the dev stand-in server) is not product code and is left out.
for (const d of ['web/src/ui', 'web/src/screens', 'web/src/api']) for (const n of list(d)) if (!skip(n)) found.ui.push(`${d}/${n}`);
for (const n of list('web/src')) if (!skip(n) && !isDir(`web/src/${n}`)) found.ui.push(`web/src/${n}`);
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
  if (!u.anchor || u.anchor.length < 8) { fail(`${u.name}: a workflow needs an anchor (a real "def name" of at least 8 characters)`); continue; }
  const file = isDir(u.path) ? `${u.path}/__init__.py` : u.path;
  if (existsSync(abs(file)) && !readFileSync(abs(file), 'utf8').includes(u.anchor)) fail(`${u.name}: anchor "${u.anchor}" not found in ${file}`);
  const unit = manifest.units.find((x: Unit) => x.axis !== 'workflows' && x.path === u.path);
  if (unit && unit.class !== u.class) fail(`${u.name}: workflow is ${u.class} but ${u.path} is ${unit.class}`);
}
// Modules are derived from the seed: the clients of a module are its rows in db/seed/075_modules.sql.
// Both clients -> core. One client and the folder holds a `def` or `class` -> adapter. One client, no code -> config.
const seedClients: Record<string, string[]> = {};
for (const m of readFileSync(abs('db/seed/075_modules.sql'), 'utf8').matchAll(/md5\('client_module:([a-z_]+):([a-z_]+)'\)/g)) (seedClients[m[2] ?? ""] ||= []).push(m[1] ?? "");
const allClients = [...new Set(Object.values(seedClients).flat())].sort();
for (const u of manifest.units.filter((x: Unit) => x.axis === 'modules')) {
  const name = basename(u.path);
  const clients = (seedClients[name] || []).slice().sort();
  const code = filesOf(u.path).some((f) => f.endsWith('.py') && /^(def|class) /m.test(readFileSync(abs(f), 'utf8')));
  const derived = clients.length >= allClients.length ? 'core' : code ? 'adapter' : 'config';
  if (!clients.length) fail(`module ${name} has no row in db/seed/075_modules.sql`);
  if (JSON.stringify(clients) !== JSON.stringify(u.tenants.slice().sort())) fail(`module ${name}: manifest tenants ${u.tenants} but the seed gives ${clients}`);
  if (derived !== u.class) fail(`module ${name}: manifest says ${u.class}, the seed and code give ${derived}`);
}
// Config rule for services and contracts: a unit is config if its behaviour differs between the clients because of a
// settings or module row, which for code means it reads the settings table or the module rows. Core files read none.
const READS = /from settings|\bsettings\(cur\)|ops\.settings\(|client_modules|module_settings\(|\.setting\(|ops\.set_value|ops\.values|modules_ops/;
for (const u of manifest.units.filter((x: Unit) => x.axis === 'services' || x.axis === 'contracts')) {
  const reads = READS.test(readFileSync(abs(u.path), 'utf8'));
  if (reads && u.class === 'core') fail(`${u.name}: reads client settings or module rows, so it is config, not core`);
  if (!reads && u.class === 'config') fail(`${u.name}: class config but reads no settings or module rows`);
}
for (const u of manifest.units) if (u.class === 'core' && u.tenants.length < allClients.length) fail(`${u.name}: class core but only ${u.tenants.join(',')} uses it`);

// Leaks: a core or config file outside the module folders may not name a client (codes from the seed files) or a
// client-only module (hcm, silico_pod_wall ...). Core modules are scanned too. Adapter and config modules may name themselves.
const clientCodes = new Set<string>();
for (const f of ['db/seed/010_clients.sql', 'db/seed/070_third_client.sql'])
  for (const m of readFileSync(abs(f), 'utf8').matchAll(/^  \(md5\('client:([a-z_]+)'\)::uuid, '([a-z_]+)', '/gm)) clientCodes.add(m[2] ?? "");
const oneClientModules = manifest.units.filter((x: Unit) => x.axis === 'modules' && x.class !== 'core').map((x: Unit) => basename(x.path));
const TENANT = new RegExp(`\\b(${[...clientCodes, ...oneClientModules].join('|')})\\b`, 'i');
const leaks: string[] = [];
for (const u of manifest.units.filter((x: Unit) => x.axis !== 'workflows' && x.class !== 'adapter' && !(x.axis === 'modules' && x.class === 'config')))
  for (const f of filesOf(u.path)) {
    if (!/\.(py|ts|tsx|css)$/.test(f)) continue;
    readFileSync(abs(f), 'utf8').split('\n').forEach((line: string, i: number) => { if (TENANT.test(line)) leaks.push(`${f}:${i + 1}: ${line.trim().slice(0, 80)}`); });
  }
for (const l of leaks) fail(`client or client-only module named in a core or config file: ${l}`);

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
const hard = rows.filter((r: Row) => r.axis !== 'workflows');
const hn = hard.reduce((a: number, r: Row) => a + r.n, 0);
const hc = (k: 'core' | 'config' | 'adapter'): number => pct(hard.reduce((a: number, r: Row) => a + r[k], 0), hn);
out.push(`strict, the 4 axes read from code (no hand-listed workflows), each unit once   core ${hc('core')}%  config ${hc('config')}%  adapter ${hc('adapter')}%  (shared code ${Math.round((hc('core') + hc('config')) * 10) / 10}%)`);
out.push(`leaks (client name in a core or config file): ${leaks.length}`);
out.push(errors.length ? `FAIL: ${errors.length} problem(s)` : 'PASS');
if (process.argv.includes('--json')) console.log(JSON.stringify({ total, rows, overall, leaks, errors }, null, 1));
else if (process.argv.includes('--md')) {
  console.log('| axis | units | core | config | adapter | core+config |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.axis} | ${r.n} | ${r.core} (${r.core_pct}%) | ${r.config} (${r.config_pct}%) | ${r.adapter} (${r.adapter_pct}%) | ${Math.round((r.core_pct + r.config_pct) * 10) / 10}% |`);
  console.log(`| **all, each unit once** | ${total} | ${o1.core}% | ${o1.config}% | ${o1.adapter}% | ${Math.round((o1.core + o1.config) * 10) / 10}% |`);
  console.log(`| **4 code axes, each unit once (strict)** | ${hn} | ${hc('core')}% | ${hc('config')}% | ${hc('adapter')}% | ${Math.round((hc('core') + hc('config')) * 10) / 10}% |`);
  console.log(`| **all, each axis equal** | | ${o2.core}% | ${o2.config}% | ${o2.adapter}% | ${Math.round((o2.core + o2.config) * 10) / 10}% |`);
} else console.log(out.join('\n'));
if (errors.length) { for (const e of errors) console.error('  - ' + e); process.exit(1); }
