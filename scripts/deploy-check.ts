#!/usr/bin/env node
// Confirms that a pushed commit is live: polls <url>/deploy-version until it shows the commit.
// usage: node scripts/deploy-check.ts [--commit <sha>] [--url <base>] [--timeout <seconds>] [--path </p> ...]
//   --commit   commit to wait for. Default: HEAD of this repo.
//   --url      site base. Default: $DEPLOY_URL, else https://pragmati-demo.vad37.com
//   --timeout  seconds to wait. Default 900 (the node polls GitHub every 60 s, then builds).
//   --path     extra path that must answer 200 once the commit is live. Repeatable. Example: --path /api/health
// exit 0 = live, 1 = not live in time or a path failed, 2 = bad usage or the commit is not on origin/main.
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt: { url: string; timeout: number; paths: string[]; commit?: string } = { url: process.env.DEPLOY_URL || 'https://pragmati-demo.vad37.com', timeout: 900, paths: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const next = (): string => {
    if (i + 1 >= args.length) fail(2, `missing value for ${a}`);
    return args[++i] ?? '';
  };
  if (a === '--commit') opt.commit = next();
  else if (a === '--url') opt.url = next();
  else if (a === '--timeout') opt.timeout = Number(next());
  else if (a === '--path') opt.paths.push(next());
  else fail(2, `unknown option ${a}`);
}

function fail(code: number, msg: string): never {
  console.log(code === 2 ? `USAGE: ${msg}` : `FAIL: ${msg}`);
  process.exit(code);
}
const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();

let want = '';
try {
  want = git('rev-parse', opt.commit || 'HEAD');
} catch {
  fail(2, `not a commit in this repo: ${opt.commit || 'HEAD'}`);
}
if (!Number.isFinite(opt.timeout) || opt.timeout <= 0) fail(2, 'timeout must be a number of seconds');
const base = opt.url.replace(/\/+$/, '');

// The node only sees what is on origin/main. A commit that was never pushed can never go live.
try {
  git('merge-base', '--is-ancestor', want, 'origin/main');
} catch {
  fail(2, `${want.slice(0, 7)} is not on origin/main (last fetch). Push first.`);
}
const head = git('rev-parse', 'origin/main');
if (head !== want) console.log(`note: origin/main is at ${head.slice(0, 7)}; the site will show that commit, not ${want.slice(0, 7)}`);
const target = head;

// The deployer skips the build when every changed path is docs (deploy/deployer.sh, docs_only: keep the two equal).
// Then /deploy-version keeps showing the last built commit, and that still counts: live.
function docsOnlySince(live: string): boolean {
  let files: string[];
  try { files = git('diff', '--name-only', live, target).split('\n').filter(Boolean); } catch { return false; }
  return files.length > 0 && files.every((f) => !f.startsWith('evals/prompts/') && (/^(\.agents|docs|sources)\//.test(f) || f.endsWith('.md')));
}

async function get(path: string): Promise<{ status: number; body: string }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(`${base}${path}`, { signal: ctl.signal, cache: 'no-store', headers: { 'user-agent': 'deploy-check' } });
    return { status: r.status, body: (await r.text()).trim() };
  } catch (e) {
    const cause = e instanceof Error ? e.cause : undefined;
    const code = cause && typeof cause === 'object' && 'code' in cause ? String(cause.code) : '';
    return { status: 0, body: code || (e instanceof Error ? e.name : String(e)) };
  } finally {
    clearTimeout(t);
  }
}

const start = Date.now();
const secs = () => Math.round((Date.now() - start) / 1000);
let last = '';
console.log(`waiting for ${target.slice(0, 7)} at ${base} (up to ${opt.timeout}s)`);
for (;;) {
  const r = await get('/deploy-version');
  const seen = r.status === 200 && /^[0-9a-f]{40}$/.test(r.body) ? r.body : `HTTP ${r.status} ${r.body.slice(0, 60)}`;
  if (seen !== last) {
    console.log(`${String(secs()).padStart(4)}s  live: ${/^[0-9a-f]{40}$/.test(seen) ? seen.slice(0, 7) : seen}`);
    last = seen;
  }
  if (seen === target) break;
  if (/^[0-9a-f]{40}$/.test(seen) && docsOnlySince(seen)) {
    console.log(`      ${seen.slice(0, 7)}..${target.slice(0, 7)} changes docs only: the node skips that build`);
    break;
  }
  if (secs() >= opt.timeout) {
    fail(1, `after ${secs()}s the site shows "${/^[0-9a-f]{40}$/.test(seen) ? seen.slice(0, 7) : seen}", not ${target.slice(0, 7)}. ` +
      'The build failed on the node, or the deployer is down. The old version keeps running.');
  }
  await new Promise((res) => setTimeout(res, 10000));
}

for (const p of ['/', ...opt.paths]) {
  // A fresh container may need a moment. Give each path up to 60 s.
  let r = { status: 0, body: '' };
  for (let n = 0; n < 12; n++) {
    r = await get(p);
    if (r.status === 200) break;
    await new Promise((res) => setTimeout(res, 5000));
  }
  if (r.status !== 200) fail(1, `${target.slice(0, 7)} is built, but ${p} answers HTTP ${r.status}`);
  console.log(`      ${p} -> 200`);
}
console.log(`LIVE ${target.slice(0, 7)} after ${secs()}s`);
