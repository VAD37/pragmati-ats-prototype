#!/usr/bin/env node
// Worktree + pull request flow. No dependencies. Usage: node scripts/wt.mjs <command> ... (see USAGE).
// Never prunes docker, never kills by pattern, never skips the hook, never force-pushes.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = `node scripts/wt.mjs <command>
  new <name>          worktree <main clone>/.worktrees/<name> on branch <name> from origin/main, installs deps
  sync <name>         merge origin/main into the branch (refuses a dirty tree)
  stack <name> <port> [--real]  compose project pragmati-<name>, proxy on 127.0.0.1:<port>, mock AI (--real: real AI, see below)
  pr <name> [--title t] [--body-file f]   push and open the pull request against main
  done <name>         after the merge: stack down, worktree and branch removed (refuses if not merged)
  (--real reads ANTHROPIC_API_KEY, POSTGRES_PASSWORD, AI_BUDGET_USD, AI_BUDGET_WARN_USD from the main clone's .env and
   keeps random DB_PASS_APP/JOBS/AI in <worktree>/.agents/local/real-<name>.env (mode 600). Values are never printed.)
  list                worktrees, branch, ahead/behind origin/main, PR and CI, stack`;

/** @param {string} cmd @param {string[]} args @param {string} [cwd] */
const out = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
/** @param {string} cmd @param {string[]} args @param {string} [cwd] */
const tryOut = (cmd, args, cwd) => { try { return out(cmd, args, cwd); } catch { return null; } };
/** @param {string} cmd @param {string[]} args @param {string} cwd @param {Record<string, string>} [env] */
const run = (cmd, args, cwd, env) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) die(`failed (${r.status}): ${cmd} ${args.join(' ')}`);
};
/** @param {string} msg @param {number} [code] @returns {never} */
function die(msg, code = 1) { console.error(msg); process.exit(code); }

// The main clone: parent of the shared .git dir, whichever worktree this runs from.
const here = dirname(fileURLToPath(import.meta.url)); // this repo, wherever the command is typed
const common = resolve(here, out('git', ['rev-parse', '--git-common-dir'], here));
const main = dirname(common);
/** @param {string} name */
const wtPath = (name) => join(main, '.worktrees', name);
/** @param {string} name */
const ctxPath = (name) => join(main, '.worktrees', `.ctx-${name}`); // beside the worktree, not inside it: tsc and health would read a copy inside it
/** @param {string} name */
const project = (name) => `pragmati-${name}`;

/** @param {string | undefined} name @returns {string} */
function needName(name) {
  if (!name || !/^[a-z0-9][a-z0-9-]*$/.test(name)) die(`name must be lowercase letters, digits, dashes\n${USAGE}`, 2);
  if (/^(main|live|dev|local|ci|check|latest|head)$/.test(name)) die(`reserved name: ${name}`, 2);
  return name;
}
/** A compose project of that name that wt.mjs did not start (no override file in the worktree) is not ours to touch. */
/** @param {string} name @param {string} p */
function ownStackOnly(name, p) {
  const up = JSON.parse(tryOut('docker', ['compose', 'ls', '-a', '--format', 'json']) ?? '[]');
  if (up.some((/** @type {any} */ s) => s.Name === project(name)) && !existsSync(join(p, '.agents', 'local', `stack-${name}.yml`)))
    die(`refused: compose project ${project(name)} exists and was not started by wt.mjs`);
}
/** Worktree path of a branch, from git itself (finds old-layout ../pragmati-wt-<name> trees too); the new layout if none. */
/** @param {string} name */
function treeOf(name) {
  for (const b of out('git', ['worktree', 'list', '--porcelain'], main).split('\n\n'))
    if (/^branch refs\/heads\/(.*)$/m.exec(b)?.[1] === name) return /^worktree (.*)$/m.exec(b)?.[1] ?? wtPath(name);
  return wtPath(name);
}
/** @param {string} name */
function needTree(name) {
  const p = treeOf(name);
  if (!existsSync(p)) die(`no worktree for branch ${name} (expected ${wtPath(name)})`);
  return p;
}

/** @param {string} name */
function cmdNew(name) {
  const p = wtPath(name);
  if (existsSync(p) || treeOf(name) !== p) die(`${treeOf(name)} already exists`);
  run('git', ['fetch', 'origin'], main);
  run('git', ['worktree', 'add', p, '-b', name, '--track', 'origin/main'], main);
  run('npm', ['ci'], p);
  run('npm', ['--prefix', 'web', 'ci'], p);
  // The type check row of health also reads fixtures/cvs and tests/ux (as `npm run setup` does).
  run('npm', ['ci', '--ignore-scripts', '--prefix', 'fixtures/cvs'], p);
  run('npm', ['ci', '--ignore-scripts', '--prefix', 'tests/ux'], p);
  run('uv', ['sync', '--frozen'], p);
  console.log(p);
}

/** @param {string} name */
function cmdSync(name) {
  const p = needTree(name);
  if (out('git', ['status', '--porcelain'], p)) die('tree is dirty: commit by explicit path first');
  run('git', ['fetch', 'origin'], p);
  const r = spawnSync('git', ['merge', '--no-edit', 'origin/main'], { cwd: p, stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('conflicts:\n' + (tryOut('git', ['diff', '--name-only', '--diff-filter=U'], p) ?? ''));
    die('resolve, commit by explicit path, or `git merge --abort`');
  }
}

// A worktree's .git is a file, but both Dockerfiles COPY .git/HEAD and .git/refs. Least risky fix: leave the
// Dockerfiles alone and build from a generated context (a copy of the tracked and new files plus a real
// .git/HEAD that holds the commit id). The Dockerfiles read a bare commit id from HEAD (their `*) sha=$h` branch).
/** @param {string} p */
function makeContext(p) {
  const ctx = ctxPath(basename(p).replace(/^pragmati-wt-/, ''));
  rmSync(ctx, { recursive: true, force: true });
  const files = out('git', ['ls-files', '-co', '--exclude-standard', '-z'], p).split('\0').filter(Boolean);
  for (const f of files) {
    if (!existsSync(join(p, f))) continue; // deleted, not yet committed
    cpSync(join(p, f), join(ctx, f), { recursive: true });
  }
  mkdirSync(join(ctx, '.git', 'refs'), { recursive: true });
  writeFileSync(join(ctx, '.git', 'refs', '.keep'), '');
  writeFileSync(join(ctx, '.git', 'HEAD'), out('git', ['rev-parse', 'HEAD'], p) + '\n');
  return ctx;
}

/** Values for a real-AI stack, for the compose child's environment only. Never printed, logged or put in an error. */
/** @param {string} name @param {string} p @returns {Record<string, string>} */
function realEnv(name, p) {
  const envFile = join(main, '.env');
  if (!existsSync(envFile)) die(`--real needs ${envFile} (ANTHROPIC_API_KEY, POSTGRES_PASSWORD); not found`);
  /** @type {Record<string, string>} */
  const mine = {};
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && m[1]) mine[m[1]] = (m[2] ?? '').replace(/^(['"])(.*)\1$/, '$2');
  }
  const key = mine.ANTHROPIC_API_KEY ?? '', dbPass = mine.POSTGRES_PASSWORD ?? '';
  if (!key) die(`--real refused: ANTHROPIC_API_KEY is missing or empty in ${envFile}`);
  if (!dbPass) die(`--real refused: POSTGRES_PASSWORD is missing or empty in ${envFile}`);
  const saved = join(p, '.agents', 'local', `real-${name}.env`);
  /** @type {Record<string, string>} */
  const pass = {};
  if (existsSync(saved)) for (const line of readFileSync(saved, 'utf8').split('\n')) { const i = line.indexOf('='); if (i > 0) pass[line.slice(0, i)] = line.slice(i + 1); }
  const names = ['DB_PASS_APP', 'DB_PASS_JOBS', 'DB_PASS_AI'];
  if (names.some((k) => !pass[k])) {
    for (const k of names) pass[k] = randomBytes(18).toString('hex');
    mkdirSync(dirname(saved), { recursive: true });
    writeFileSync(saved, names.map((k) => `${k}=${pass[k]}`).join('\n') + '\n', { mode: 0o600 });
    chmodSync(saved, 0o600);
  }
  /** @type {Record<string, string>} */
  const env = { AI_MODE: 'real', ANTHROPIC_API_KEY: key, POSTGRES_PASSWORD: dbPass };
  // One $10 for live and the demo together: the demo stack gets a small share unless the shell says otherwise.
  env.AI_BUDGET_USD = process.env.AI_BUDGET_USD || '2';
  env.AI_BUDGET_WARN_USD = process.env.AI_BUDGET_WARN_USD || '1.5';
  for (const k of names) env[k] = String(pass[k]);
  if (dbPass.startsWith('local-only') || names.some((k) => env[k] === dbPass)) die('--real refused: POSTGRES_PASSWORD in the main .env is a local-only default or equals another password');
  return env;
}

/** @param {string} name @param {string} port @param {boolean} real */
async function cmdStack(name, port, real) {
  const p = needTree(name);
  ownStackOnly(name, p);
  if (!/^\d+$/.test(port ?? '')) die('port must be a number', 2);
  const modeFile = join(p, '.agents', 'local', `stack-mode-${name}`);
  const had = existsSync(modeFile) ? readFileSync(modeFile, 'utf8').trim() : null;
  const hasVolume = (tryOut('docker', ['volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${project(name)}`]) ?? '').includes('db-data');
  const want = real ? 'real' : 'mock';
  if ((had && had !== want) || (real && hasVolume && !had))
    die(`refused: stack ${name} was made in ${had ?? 'mock'} mode and its database keeps that password. Remove it by name first (docker compose -p ${project(name)} down with the volumes option), then delete ${modeFile}`);
  const env = real ? realEnv(name, p) : { AI_MODE: 'mock' };
  mkdirSync(dirname(modeFile), { recursive: true });
  writeFileSync(modeFile, want + '\n');
  const ctx = makeContext(p);
  const app = `pragmati-app:${name}`, proxy = `pragmati-proxy:${name}`;
  // Own image tags: the root compose.yml names one shared tag, which two stacks would overwrite.
  /** @param {string} s */
  const svc = (s) => `  ${s}:\n    image: ${app}\n`;
  const override = `# generated by scripts/wt.mjs stack; not tracked
services:
  api:
    image: ${app}
    build:
      context: ${ctx}
${['init', 'jobs', 'ai', 'mocks'].map(svc).join('')}  proxy:
    image: ${proxy}
    build:
      context: ${ctx}
    ports: !override
      - "127.0.0.1:${port}:80"
`;
  const file = join(p, '.agents', 'local', `stack-${name}.yml`);
  writeFileSync(file, override);
  run('docker', ['compose', '-p', project(name), '-f', 'compose.yml', '-f', file, 'up', '--build', '-d'], p, env);
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/api/health`)).ok) { console.log(`up: http://127.0.0.1:${port} (AI ${real ? 'real' : 'mock'})`); return; } } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 3000));
  }
  die(`no /api/health answer on ${port} after 180 s; docker compose -p ${project(name)} logs`);
}

/** @param {string} name @param {string[]} rest */
function cmdPr(name, rest) {
  const p = needTree(name);
  const branch = out('git', ['branch', '--show-current'], p) || die('detached HEAD');
  if (['main', 'live'].includes(branch)) die(`refused: ${branch}`);
  /** @param {string} k */
  const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
  run('git', ['push', '-u', 'origin', branch], p); // plain push: never --force
  const existing = tryOut('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'url', '-q', '.[0].url'], p);
  if (existing) return console.log(existing);
  const title = opt('--title') ?? out('git', ['log', '-1', '--format=%s'], p);
  const bf = opt('--body-file');
  const body = bf ? resolve(bf) : join(p, '.github', 'pull_request_template.md');
  console.log(out('gh', ['pr', 'create', '--base', 'main', '--head', branch, '--title', title, '--body-file', body], p));
}

/** Real stack only, best effort: print its AI spend before the stack and its volumes go. */
/** @param {string} name @param {string} p */
async function spentNote(name, p) {
  if (!existsSync(join(p, '.agents', 'local', `real-${name}.env`))) return;
  try {
    const port = out('docker', ['compose', '-p', project(name), 'port', 'proxy', '80']).split(':').pop();
    const h = { 'X-Requested-With': 'app', 'Content-Type': 'application/json' };
    const s = await fetch(`http://127.0.0.1:${port}/api/session`, { method: 'POST', headers: h, body: JSON.stringify({ user_code: 'u_si_recruiter' }) });
    const cookie = s.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const c = await (await fetch(`http://127.0.0.1:${port}/api/cost`, { headers: { ...h, Cookie: cookie } })).json();
    console.log(`AI spent on stack ${name}: $${c.spent_usd} (counts against the shared $10)`);
  } catch { console.log(`AI spend of stack ${name} not read (stack down?)`); }
}

/** @param {string} name */
async function cmdDone(name) {
  const p = needTree(name);
  const branch = out('git', ['branch', '--show-current'], p) || die('detached HEAD');
  if (['main', 'live'].includes(branch)) die(`refused: ${branch}`);
  if (out('git', ['status', '--porcelain'], p)) die(`refused: uncommitted files in ${p}`);
  ownStackOnly(name, p);
  run('git', ['fetch', 'origin'], main);
  if (spawnSync('git', ['merge-base', '--is-ancestor', branch, 'origin/main'], { cwd: main }).status !== 0)
    die(`refused: branch ${branch} is not merged into origin/main`);
  await spentNote(name, p);
  run('docker', ['compose', '-p', project(name), 'down', '-v'], main);
  for (const img of [`pragmati-app:${name}`, `pragmati-proxy:${name}`]) tryOut('docker', ['image', 'rm', img]);
  rmSync(ctxPath(name), { recursive: true, force: true });
  rmSync(join(dirname(main), `pragmati-ctx-${name}`), { recursive: true, force: true }); // old layout
  run('git', ['worktree', 'remove', p], main);
  run('git', ['branch', '-D', branch], main); // merged into origin/main was proved above
  console.log(`removed ${p} and branch ${branch}`);
}

function cmdList() {
  /** @type {any[]} */
  const prs = JSON.parse(tryOut('gh', ['pr', 'list', '--state', 'open', '--json', 'number,headRefName,statusCheckRollup'], main) ?? '[]');
  /** @type {string[]} */
  const stacks = JSON.parse(tryOut('docker', ['compose', 'ls', '--format', 'json'], main) ?? '[]').map((/** @type {any} */ s) => s.Name);
  const blocks = out('git', ['worktree', 'list', '--porcelain'], main).split('\n\n');
  for (const b of blocks) {
    const path = /^worktree (.*)$/m.exec(b)?.[1];
    const branch = /^branch refs\/heads\/(.*)$/m.exec(b)?.[1] ?? '(detached)';
    if (!path) continue;
    const ab = tryOut('git', ['rev-list', '--left-right', '--count', `origin/main...${branch === '(detached)' ? 'HEAD' : branch}`], path);
    const [behind, ahead] = ab ? ab.split(/\s+/) : ['?', '?'];
    const pr = prs.find((x) => x.headRefName === branch);
    let ci = '-';
    if (pr) {
      /** @type {any[]} */
      const c = pr.statusCheckRollup ?? [];
      const st = (/** @type {any} */ x) => x.conclusion || x.state || x.status;
      const heavy = ['health', 'sql', 'image', 'api'];
      const bad = c.some((x) => ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT'].includes(st(x)));
      const ran = heavy.every((h) => c.some((x) => String(x.name).startsWith(h) && st(x) === 'SUCCESS'));
      ci = !c.length ? 'none' : bad ? 'FAIL' : ran ? 'green' : c.every((x) => ['SUCCESS', 'SKIPPED', 'NEUTRAL'].includes(st(x))) ? 'skipped' : 'running';
    }
    const name = basename(path).replace(/^pragmati-wt-/, '');
    const stack = path === main ? '-' : stacks.includes(project(name)) ? 'up' : 'no';
    console.log(`${basename(path)}  ${branch}  ahead ${ahead} behind ${behind}  pr ${pr ? '#' + pr.number : '-'}  ci ${ci}  stack ${stack}`);
  }
}

const [cmd, a0, b = '', ...rest] = process.argv.slice(2);
const a = ['new', 'sync', 'stack', 'pr', 'done'].includes(String(cmd)) ? needName(a0) : '';
switch (cmd) {
  case 'new': cmdNew(a); break;
  case 'sync': cmdSync(a); break;
  case 'stack': await cmdStack(a, b, rest.includes('--real')); break;
  case 'pr': cmdPr(a, [b, ...rest]); break;
  case 'done': await cmdDone(a); break;
  case 'list': cmdList(); break;
  default: die(USAGE, 2);
}
