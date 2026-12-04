// P5: the presenter runs the reset: one command on the node, no redeploy, not a route. The story starts again from step 1. AI spend, stored AI replies and the golden set stay.
import { execFileSync, execSync } from 'node:child_process';
import type { Ctx } from './lib.ts';
import { ok, eq, fail } from './lib.ts';
import { sql } from './s15.ts';
import { step1 } from './s01.ts';

const KEEP = ['keep.ai_usage', 'keep.ai_calls', 'keep.golden_pairs', 'keep.eval_runs', 'keep.eval_results', 'keep.budget'];

/** The reset, then the demo seed, the way the node runs them. STORY_RESET_CMD and STORY_SEED_CMD say how on another stack (a shell command each). */
function reset(c: Ctx): void {
  const local = /^http:\/\/localhost:8095/.test(c.base);
  if (process.env.STORY_RESET_CMD) execSync(process.env.STORY_RESET_CMD, { stdio: 'pipe', timeout: 300000 });
  else if (local) execFileSync('docker', ['compose', '-p', 'stories', '-f', process.env.STORY_COMPOSE ?? 'compose.yml', '-f', '.agents/local/stories/override.yml', 'run', '--rm', 'init', 'reset'], { stdio: 'pipe', timeout: 300000 });
  else fail('no reset command for this stack: set STORY_RESET_CMD to the node\'s reset (docker compose run --rm init reset)');
}

function seed(c: Ctx): void {
  const local = /^http:\/\/localhost:8095/.test(c.base);
  if (process.env.STORY_SEED_CMD) execSync(process.env.STORY_SEED_CMD, { stdio: 'pipe', timeout: 600000 });
  else if (local) execFileSync('node', [process.env.STORY_SEED_JS ?? 'scripts/seed-demo.mjs', c.base], { stdio: 'pipe', timeout: 600000 });
}

export async function stepP5(c: Ctx): Promise<string> {
  // not a route: nobody on the site can wipe the demo
  for (const m of ['GET', 'POST', 'DELETE'] as const) {
    const r = await c.bctx.request.fetch(`${c.base}/api/reset`, { method: m, headers: { 'X-Requested-With': 'app' } });
    eq(`${m} /api/reset`, r.status(), 404);
  }
  const anon = await c.browser.newContext();
  for (const m of ['POST', 'DELETE'] as const) eq(`${m} /api/reset with no session`, (await anon.request.fetch(`${c.base}/api/reset`, { method: m, headers: { 'X-Requested-With': 'app' } })).status(), 404);
  await anon.close();

  const keepBefore = KEEP.map(t => sql(c, `select count(*) from ${t}`)).join(',');
  const spendBefore = sql(c, 'select coalesce(sum(cost_usd), 0) from keep.ai_usage');
  const cvsBefore = Number(sql(c, 'select count(*) from cvs'));
  const health0 = (await c.bctx.request.get(`${c.base}/api/health`).then(r => r.json()));
  const t0 = Date.now();
  reset(c);
  const secs = Math.round((Date.now() - t0) / 1000);

  // what is kept, what is gone
  eq('rows kept (AI usage, replies, golden pairs, eval runs and results, budget)', KEEP.map(t => sql(c, `select count(*) from ${t}`)).join(','), keepBefore);
  eq('AI spend after the reset', sql(c, 'select coalesce(sum(cost_usd), 0) from keep.ai_usage'), spendBefore);
  const wiped = Number(sql(c, 'select count(*) from cvs'));
  eq('CVs right after the reset, before the demo data comes back', wiped, 0);
  seed(c);
  const cvsAfter = Number(sql(c, 'select count(*) from cvs'));
  ok('the story\'s CVs are gone and the demo CVs are back', cvsAfter <= cvsBefore && cvsAfter >= 20, [cvsBefore, cvsAfter]);
  eq('story jobs left', Number(sql(c, `select count(*) from jobs where title like 'Story %'`)), 0);
  // no redeploy: the same build answers, and the server was not restarted
  const health1 = (await c.bctx.request.get(`${c.base}/api/health`).then(r => r.json()));
  eq('commit answering after the reset', health1.commit, health0.commit);

  // the story starts again from step 1
  c.state = {};
  await c.signIn();
  const again = await step1(c);
  return `reset and demo seed in ${secs} s with one command, no redeploy (commit ${String(health1.commit ?? '').slice(0, 7)}); kept ${keepBefore} rows of spend, replies, golden pairs, evals, budget; CVs ${cvsBefore} to ${cvsAfter}; /api/reset answers 404; step 1 passes again: ${again.slice(0, 60)}`;
}
