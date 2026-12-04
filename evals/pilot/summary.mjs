// Joins the pilot JSON with the stack's stored calls: tokens, ms, cost per CV; the text actually sent (keep.ai_calls.request_text)
// checked for the planted name, email and phone; per-criterion agreement; recorded replies. Prints markdown rows.
// Usage: PILOT_PSQL=... node evals/pilot/summary.mjs <real json> <mock json>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { manifest, json } from '../../tests/api/lib.mjs';

/** @type {any} */ const real = JSON.parse(readFileSync(process.argv[2] ?? '', 'utf8'));
/** @type {any} */ const mock = JSON.parse(readFileSync(process.argv[3] ?? '', 'utf8'));
/** @type {Record<string, any>} */ const mf = Object.fromEntries(manifest().map((/** @type {any} */ f) => [f.id, f]));
/** @type {Record<string, any>} */ const ex = Object.fromEntries(json('fixtures/expected/pairs.json').pairs.map((/** @type {any} */ p) => [p.pair_id, p]));
/** @param {string} q @returns {any[]} */
const sql = (q) => JSON.parse(execSync(process.env.PILOT_PSQL ?? '', { input: `select coalesce(jsonb_agg(t),'[]'::jsonb) from (${q}) t;`, encoding: 'utf8' }).trim());
const norm = (/** @type {any} */ s) => String(s).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
const digits = (/** @type {any} */ s) => String(s).replace(/\D/g, '');
/** @type {any[]} */ const rows = sql(`select cr.cv_id::text, u.ms, u.input_tokens as tin, u.output_tokens as tout, u.cache_read_tokens as cr, u.cache_write_tokens as cw, u.cost_usd::float as usd, u.model, u.status,
  c.request_text, c.reply, c.prompt_version, c.masking_version, c.tag_list_version, c.call_key
  from cv_reads cr join keep.ai_usage u on u.id = cr.usage_id join keep.ai_calls c on c.call_key = u.call_key where u.origin='product' and u.status='ok'`);
/** @type {Record<string, any>} */ const by = Object.fromEntries(rows.map((/** @type {any} */ r) => [r.cv_id, r]));
mkdirSync(new URL('../replies/pilot-001/', import.meta.url), { recursive: true });
const BAND = ['low', 'partial', 'good', 'strong'];
let same = 0, within = 0, mockSame = 0, vs = 0, vt = 0, qn = 0, qok = 0, usd = 0, tin = 0, tout = 0, ms = 0, sentChars = 0;
/** @type {any[]} */ const table = [];
/** @type {any[]} */ const leakRows = [];
for (const p of real.pairs) {
  const r = by[p.cv_id_product];
  const m = mock.pairs.find((/** @type {any} */ x) => x.pair === p.pair);
  const e = ex[p.pair];
  const sent = r.request_text || '';
  const planted = (mf[p.cv].planted || []).filter((/** @type {any} */ x) => ['name', 'email', 'phone'].includes(x.kind));
  const found = planted.filter((/** @type {any} */ x) => (x.kind === 'phone' ? digits(sent).includes(digits(x.value)) : norm(sent).includes(norm(x.value)))).map((/** @type {any} */ x) => x.kind);
  const hasMark = ['[NAME]', '[EMAIL]', '[PHONE]'].filter((/** @type {any} */ k) => sent.includes(k));
  leakRows.push({ pair: p.pair, cv: p.cv, sent_chars: sent.length, planted: planted.map((/** @type {any} */ x) => x.kind).join('/'), found_in_sent: found, marks: hasMark.join(' ') });
  // per criterion by position (the job's list and the expected list have the same order)
  let cs = 0; const exp = e.criteria;
  p.verdicts.forEach((/** @type {any} */ v, /** @type {any} */ i) => { const x = exp[i]?.expected; if (x) { vt++; if (v.result === x) { cs++; vs++; } } });
  const q = p.verdicts.filter((/** @type {any} */ v) => v.quote);
  qn += q.length; qok += q.filter((/** @type {any} */ v) => v.line_in_masked && v.quote_is_the_line).length;
  const d = Math.abs(BAND.indexOf(p.real_band) - BAND.indexOf(p.expected_band));
  if (d === 0) same++;
  if (d <= 1) within++;
  if (m.real_band === p.expected_band) mockSame++;
  usd += r.usd; tin += r.tin; tout += r.tout; ms += r.ms; sentChars += sent.length;
  const gaps = p.verdicts.map((/** @type {any} */ v, /** @type {any} */ i) => (exp[i] && v.result !== exp[i].expected ? `${exp[i].tag}: exp ${exp[i].expected} got ${v.result}` : null)).filter(Boolean);
  table.push({ pair: p.pair, cv: p.cv, job: p.job, exp: p.expected_band, mock: m.real_band, real: p.real_band, same: d === 0, musts_missing: p.missing_musts, quotes: q.length, quotes_ok: q.filter((/** @type {any} */ v) => v.line_in_masked && v.quote_is_the_line).length,
    verdicts: `${cs}/${p.verdicts.length}`, tin: r.tin, tout: r.tout, cache_r: r.cr, cache_w: r.cw, usd: r.usd, ms: r.ms, gaps });
  writeFileSync(new URL(`../replies/pilot-001/${p.pair}-${p.cv}.json`, import.meta.url), JSON.stringify({ pair: p.pair, cv: p.cv, job: p.job, model: r.model, prompt_version: r.prompt_version, masking_version: r.masking_version, tag_list_version: r.tag_list_version, tokens: { in: r.tin, out: r.tout, cache_read: r.cr, cache_write: r.cw }, cost_usd: r.usd, ms: r.ms, call_key: r.call_key, reply: r.reply }, null, 1));
}
const sum = { pairs: real.pairs.length, same_band: same, within_one: within, mock_same_band: mockSame, verdicts_same: vs, verdicts_total: vt, quotes: qn, quotes_ok: qok, cost_usd: Number(usd.toFixed(6)), tokens_in: tin, tokens_out: tout, seconds_sum_calls: Number((ms / 1000).toFixed(1)), avg_ms: Math.round(ms / real.pairs.length), sent_chars_total: sentChars, leaks: leakRows.filter((/** @type {any} */ l) => l.found_in_sent.length).length };
writeFileSync(new URL('../runs/pilot-summary-real-001.json', import.meta.url), JSON.stringify({ sum, table, leakRows }, null, 1));
console.log(JSON.stringify(sum));
for (const t of table) console.log(`| ${t.pair} | ${t.cv} | ${t.job} | ${t.exp} | ${t.mock} | ${t.real} | ${t.musts_missing} | ${t.quotes_ok}/${t.quotes} | ${t.verdicts} | ${t.tin}+${t.cache_r + t.cache_w}c/${t.tout} | $${t.usd.toFixed(6)} | ${(t.ms / 1000).toFixed(1)} s | ${t.gaps.join('; ')} |`);
for (const l of leakRows) console.log(JSON.stringify(l));
