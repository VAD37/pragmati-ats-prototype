// AI pilot: 10 CV and job pairs through the product's own path (sign in, job from a saved job, run, upload, close,
// wait), then reads what the product stored. No side call to the model. Usage:
//   node evals/pilot/pilot.mjs <base> <label> [--limit 0.30]
// Env PILOT_PSQL: a command that runs SQL from stdin on the stack's database (read only), for tokens and ms per call.
// Writes evals/runs/pilot-<label>.json. Made-up CVs only (fixtures/cvs/files).
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { Client, LEAD, cvText, md5id, runEvents, runOf, jobFixture, manifest, json } from '../../tests/api/lib.mjs';

const label = process.argv[3] || 'dry';
const cap = process.argv.includes('--limit') ? Number(process.argv[process.argv.indexOf('--limit') + 1]) : null;

/** @type {string[]} */ const PAIRS = ['P08', 'P14', 'P18', 'P01', 'P04', 'P31', 'P34', 'P52', 'P39', 'P43'];
/** @type {Record<string, string>} */ const TEMPLATE = { cb_risk: 'tpl_cb_risk', cb_ops: 'tpl_cb_ops', si_backend_go: 'tpl_si_backend_go', si_frontend_react: 'tpl_si_frontend_react' };
/** @type {Record<string, string>} */ const UNIT = { bank: md5id('unit:carbon:ou_cb_retail_td'), silico: md5id('unit:silico:pod_eu_fintech') };
/** @type {any} */ const WHO = { bank: ['carbon', LEAD.carbon], silico: ['silico', LEAD.silico] };
const norm = (/** @type {any} */ s) => String(s).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
/** @param {string} q @returns {any[]} */
const sql = (q) => {
  const cmd = process.env.PILOT_PSQL;
  if (!cmd) return [];
  const out = execSync(cmd, { input: `select coalesce(jsonb_agg(t), '[]'::jsonb) from (${q}) t;`, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').filter((/** @type {any} */ l) => l.startsWith('[')).pop() ?? '[]');
};

/** @type {any[]} */ const expected = json('fixtures/expected/pairs.json').pairs;
const mf = Object.fromEntries(manifest().map((/** @type {any} */ f) => [f.id, f]));
const picked = PAIRS.map((/** @type {any} */ id) => expected.find((/** @type {any} */ p) => p.pair_id === id));
/** @type {any} */ const out = { label, base: process.argv[2], at: new Date().toISOString(), pairs: [], runs: [], clients: {} };

for (const side of ['bank', 'silico']) {
  const [clientKey, user] = WHO[side];
  const c = await Client.as(user);
  const me = (await c.ok('GET', '/api/session')).user;
  out.clients[side] = { user: me.name, user_id: me.id };
  if (cap !== null) { const r = await c.call('PUT', '/api/budget', { limit_usd: cap }); out.clients[side].limit_set = [r.status, r.body?.limit_usd]; }
  const tpls = (await c.ok('GET', '/api/job-templates')).items;
  /** @type {Record<string, any[]>} */ const byJob = {};
  for (const p of picked.filter((/** @type {any} */ x) => x.client === side)) (byJob[p.job_id] ||= []).push(p);
  for (const [jobId, ps] of Object.entries(byJob)) {
    const fx = jobFixture(jobId);
    const tpl = tpls.find((/** @type {any} */ t) => t.title === fx.title);
    if (!tpl) throw new Error(`no saved job titled ${fx.title}`);
    /** @type {any} */ const body = { made_from: 'template', template_id: tpl.id, unit_id: UNIT[side] };
    if (side === 'bank') {  // the bank's budgeted position is required (job_ref); its unit comes with it
      const ref = (await c.ok('GET', '/api/job-refs')).items.find((/** @type {any} */ r) => r.id === fx.position_id);
      if (!ref) throw new Error(`no budgeted position ${fx.position_id}`);
      body.external_ref = ref.id; body.unit_id = ref.unit_id;
    }
    let job = await c.ok('POST', '/api/jobs', body);
    if (job.criteria.filter((/** @type {any} */ x) => x.must).length > 8) {
      let n = 0; job = await c.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: job.criteria.map((/** @type {any} */ x) => ({ ...x, must: x.must && ++n <= 8 })) });
    }
    job = await c.ok('POST', `/api/jobs/${job.id}/confirm`);
    const files = ps.map((/** @type {any} */ p) => ({ file: mf[p.cv_id].file }));
    const t0 = Date.now();
    const { run } = await runOf(c, job.id, files, { client: clientKey, source: 'board_a', wait: 600 });
    const secs = (Date.now() - t0) / 1000;
    const items = (await c.ok('GET', `/api/runs/${run.id}/items`)).items;
    const apps = (await c.ok('GET', `/api/jobs/${job.id}/applications?limit=200`)).items;
    const scored = await runEvents(c, run.id, 'cv.scored');
    const hidden = await runEvents(c, run.id, 'cv.identity_hidden');
    const full = await c.ok('GET', `/api/jobs/${job.id}`);
    out.runs.push({ side, run_id: run.id, job_id: job.id, job: job.title, status: run.status, total: run.total, failed: run.failed, ai_calls: run.ai_calls, cost_usd: run.cost_usd, seconds: secs });
    for (const [i, p] of ps.entries()) {
      const it = items.find((/** @type {any} */ x) => x.no === i + 1);
      /** @type {any} */ const row = { pair: p.pair_id, side, cv: p.cv_id, job: jobId, job_id: job.id, run_id: run.id, expected_band: p.expected_band, outcome: it?.outcome, fail_code: it?.fail_code || null };
      if (it?.outcome === 'ok' || it?.cv?.id) {
        const cvId = it.cv.id;
        const app = apps.find((/** @type {any} */ a) => a.card.cv_id === cvId);
        const masked = await cvText(c, cvId, 'masked');
        const raw = await cvText(c, cvId, 'read');
        const m = mf[p.cv_id];
        const leaks = [];
        for (const pl of m.planted || []) if (['name', 'email', 'phone'].includes(pl.kind)) if (norm(masked.text).includes(norm(pl.value))) leaks.push(pl.kind);
        const ev = scored.find((/** @type {any} */ e) => e.subject?.cv_id === cvId);
        row.real_band = app?.band ?? null;
        row.missing_musts = app?.missing_musts ?? null;
        row.not_checked = app?.not_checked ?? null;
        row.masked_chars = masked.text.length;
        row.leaks_in_masked = leaks;
        row.identity_hidden_events = hidden.filter((/** @type {any} */ e) => e.subject?.cv_id === cvId).length;
        row.scored_event = ev ? ev.details : null;
        row.cv_id_product = cvId;
        const crit = Object.fromEntries((full.criteria || []).map((/** @type {any} */ k) => [k.id, k]));
        const linesOf = async (/** @type {any} */ view) => Object.fromEntries((await c.ok('GET', `/api/cvs/${cvId}/text?view=${view}`)).pages.flatMap((/** @type {any} */ pg) => pg.lines.map((/** @type {any} */ l) => [l.id, l.text])));
        const ml = await linesOf('masked'), rl = await linesOf('read');
        const mt = norm(masked.text), rt = norm(raw.text);
        row.verdicts = (app?.results || []).map((/** @type {any} */ r) => {
          const k = crit[r.criterion_id] || {};
          const q = r.quote?.text;
          return { tag: k.tag, must: k.must, result: r.result, line: r.quote?.line_id || null, quote: q || null,
            line_in_masked: q ? r.quote.line_id in ml : null,
            quote_is_the_line: q ? norm(rl[r.quote.line_id] ?? '') === norm(q) : null,
            quote_in_masked: q ? mt.includes(norm(q)) : null,
            masked_line_is_quote_or_masked: q ? (norm(ml[r.quote.line_id] ?? '') === norm(q) || /\[[A-Z ]+\]/.test(ml[r.quote.line_id] ?? '')) : null };
        });
        const exp = Object.fromEntries(p.criteria.map((/** @type {any} */ k) => [k.tag, k.expected]));
        const cmp = row.verdicts.filter((/** @type {any} */ v) => v.tag in exp);
        row.verdicts_same = cmp.filter((/** @type {any} */ v) => (exp[v.tag] === 'partly' ? v.result === 'partly' : v.result === exp[v.tag])).length;
        row.verdicts_cmp = cmp.length;
      }
      out.pairs.push(row);
    }
  }
}
// tokens, cost, ms per call from the stack's own ledger rows (read only)
out.usage = sql(`select u.run_id::text, u.purpose, u.model, u.status, u.input_tokens, u.output_tokens, u.cache_read_tokens, u.cache_write_tokens, u.cost_usd::float, u.ms, u.origin, to_char(u.at,'HH24:MI:SS') as at from keep.ai_usage u where u.run_id::text = any(array['${out.runs.map((/** @type {any} */ r) => r.run_id).join("','")}']) order by u.at`);
for (const side of ['bank', 'silico']) {
  const c = await Client.as(WHO[side][1]);
  out.clients[side].cost = await c.ok('GET', '/api/cost');
}
writeFileSync(new URL(`../runs/pilot-${label}.json`, import.meta.url), JSON.stringify(out, null, 1));
for (const p of out.pairs) console.log(p.pair, p.side, p.cv, p.job, 'exp', p.expected_band, 'got', p.real_band, p.outcome, p.fail_code || '', JSON.stringify(p.scored_event && { in: p.scored_event.input_tokens, out: p.scored_event.output_tokens, usd: p.scored_event.cost_usd, reused: p.scored_event.reused }), 'leaks', JSON.stringify(p.leaks_in_masked));
for (const r of out.runs) console.log('run', r.side, r.job, r.status, `total ${r.total} failed ${r.failed} calls ${r.ai_calls} $${r.cost_usd} ${r.seconds}s`);
