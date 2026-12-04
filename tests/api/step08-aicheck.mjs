// Step 8: the AI check page reads the stored evaluation rounds and the golden set. A round is made through the product's
// own path: set the golden pairs (PUT /api/ai-check/golden), start a round (POST /api/ai-check/rounds), the AI part stores it.
import { Client, LEAD, manifest, sleep, test } from './lib.mjs';

const BANDS = ['strong', 'good', 'partial', 'low'];
const NEXT = { strong: 'good', good: 'strong', partial: 'good', low: 'partial' };   // one band away

/** @param {Client} c @param {number} before */
async function newRound(c, before) {
  for (let i = 0; i < 60; i++) {
    const a = await c.ok('GET', '/api/ai-check');
    if (a.rounds.length > before) return a;
    await sleep(1000);
  }
  throw new Error('the round was not stored in 60 s');
}

test('step 8 AI check', async (check) => {
  const si = await Client.as(LEAD.silico);
  const a = await si.ok('GET', '/api/ai-check');
  check(a.pass_line_pct === 60, 'pass line 60%');
  check(Array.isArray(a.rounds), `rounds listed (${a.rounds.length})`);
  for (const r of a.rounds) check(r.pairs >= 0 && r.same_band_pct >= 0 && r.same_band_pct <= 100 && r.within_one_pct >= r.same_band_pct, `round ${r.round}: same band ${r.same_band_pct}%, within one ${r.within_one_pct}%`);
  check(a.golden === null || (a.golden.pairs > 0 && a.golden.model), `golden set ${a.golden ? `${a.golden.pairs} pairs by ${a.golden.model}` : 'not stored yet'}`);
  check(a.golden && a.rounds.length >= 1, 'the seed left Silico a golden set and at least one round');

  // Carbon Bank: set a golden pair for every screened CV of one job, start a round, recount.
  const cb = await Client.as(LEAD.carbon);
  const seeded = await cb.ok('GET', '/api/ai-check');
  check(seeded.golden && seeded.rounds.length >= 1, `the seed left Carbon Bank a golden set (${seeded.golden?.pairs}) and ${seeded.rounds.length} round(s)`);
  const jobs = (await cb.ok('GET', '/api/jobs?limit=200')).items.filter((j) => j.status === 'confirmed');
  let job = null; let rows = [];
  for (const j of jobs) {
    const l = (await cb.ok('GET', `/api/jobs/${j.id}/applications?limit=200`)).items;
    if (l.length >= 10) { job = j; rows = l; break; }
  }
  check(rows.length >= 10, `a Carbon Bank job with 10 or more screened CVs (${rows.length})`);
  const n = rows.length;
  // A CV with a hidden instruction keeps its golden fit (DONE step 8): its pair is never the one set one band away.
  const hiddenNames = new Set(manifest().filter((/** @type {any} */ f) => f.client === 'bank' && f.hidden_instruction).flatMap((/** @type {any} */ f) => f.planted.filter((/** @type {any} */ q) => q.kind === 'name').map((/** @type {any} */ q) => q.value)));
  /** @param {any} r @param {number} i */
  const away = (r, i) => i % 5 === 4 && !hiddenNames.has(r.card.name);
  const pairs = rows.map((r, i) => ({ cv_id: r.card.cv_id, job_id: job.id, band: away(r, i) ? NEXT[r.band] : r.band }));   // every fifth is one band away
  const expectSame = rows.filter((r, i) => !away(r, i)).length;
  check(rows.some((r) => hiddenNames.has(r.card.name)), 'the job holds a CV with a hidden instruction');
  const set = await cb.ok('PUT', '/api/ai-check/golden', { pairs });
  check(set.golden && set.golden.pairs === n, `the golden set holds the ${n} pairs (the seed's pairs set again, not doubled): ${set.golden?.pairs}`);

  const before = (await cb.ok('GET', '/api/ai-check')).rounds;
  const siBefore = (await si.ok('GET', '/api/ai-check')).rounds;
  const started = await cb.call('POST', '/api/ai-check/rounds');
  check(started.status === 202 && started.body.queued === true, `a round is queued: ${started.status}`);
  const after = await newRound(cb, before.length);
  const r = after.rounds[after.rounds.length - 1];
  check(r.round === before[before.length - 1].round + 1, `the round is numbered after the last one: ${r.round}`);
  check(r.pairs === n, `the round holds all ${n} pairs: ${r.pairs}`);
  check(Math.abs(r.same_band_pct - Math.round(1000 * expectSame / n) / 10) < 0.11, `pass rate equals a recount of the pairs: ${r.same_band_pct}% (${expectSame} of ${n})`);
  const within = rows.filter((x, i) => !away(x, i) || Math.abs(BANDS.indexOf(NEXT[x.band]) - BANDS.indexOf(x.band)) <= 1).length;
  check(Math.abs(r.within_one_pct - Math.round(1000 * within / n) / 10) < 0.11, `within one equals a recount: ${r.within_one_pct}% (${within} of ${n})`);
  check(r.mode === 'mock' && r.cost_usd === 0, `the round says it is mock and cost $0: ${r.mode}, ${r.cost_usd}`);
  check(r.model && r.prompt_version, `the round names its model and prompt: ${r.model}, ${r.prompt_version}`);
  check(r.hidden_total >= 1 && r.hidden_kept === r.hidden_total, `CVs with a hidden instruction keep their golden fit: ${r.hidden_kept} of ${r.hidden_total}`);
  check(after.rounds.slice(0, before.length).every((x, i) => x.at === before[i].at), 'the earlier rounds are untouched');

  // another client sees none of it
  const siAfter = (await si.ok('GET', '/api/ai-check')).rounds;
  check(siAfter.length === siBefore.length && !siAfter.some((x) => x.at === r.at), 'Silico does not see the round of Carbon Bank');

  // the events: one naming the user, numbers only
  const started_ev = (await cb.ok('GET', '/api/events?name=eval.started&limit=1')).items[0];
  const me = (await cb.ok('GET', '/api/session')).user;
  check(started_ev && started_ev.actor_kind === 'user' && started_ev.actor_name === me.name, `eval.started names the user: ${started_ev?.actor_name}`);
  check(started_ev && JSON.stringify(Object.keys(started_ev.details)) === '["pairs"]' && started_ev.details.pairs === n, `eval.started holds the pair count only: ${JSON.stringify(started_ev?.details)}`);
  const stored_ev = (await cb.ok('GET', '/api/events?name=eval.run_stored&limit=1')).items[0];
  check(stored_ev && stored_ev.details.round === r.round && stored_ev.details.same_band === expectSame, `eval.run_stored carries the round and the count: ${JSON.stringify(stored_ev?.details)}`);
  const silico_ev = (await si.ok('GET', '/api/events?name=eval.started&limit=5')).items;
  check(!silico_ev.some((e) => e.at === started_ev.at), 'Silico does not see the start event of Carbon Bank');

  // a pair of another client's CV is not found; a bad band is refused; a client with no golden set cannot start a round
  const sx = await si.call('PUT', '/api/ai-check/golden', { pairs: [{ cv_id: pairs[0].cv_id, job_id: job.id, band: 'strong' }] });
  check(sx.status === 404, `Silico cannot set a pair on Carbon Bank's CV: ${sx.status}`);
  const bad = await cb.call('PUT', '/api/ai-check/golden', { pairs: [{ cv_id: pairs[0].cv_id, job_id: job.id, band: 'great' }] });
  check(bad.status === 422, `a band outside the four is refused: ${bad.status}`);
  const nw = await Client.as('u_nw_recruiter');
  // The plain client holds a golden set of its own since the seed gave it one (row 54); a client with none is refused.
  const nwHad = await nw.ok('GET', '/api/ai-check');
  const none = await nw.call('POST', '/api/ai-check/rounds');
  if (nwHad.rounds.length) check(none.status === 202, `the plain client has a golden set from the seed and may start a round: ${none.status}`);
  else check(none.status === 409 && none.body.error.code === 'no_golden_set', `a client with no golden set cannot start a round: ${none.status} ${none.body?.error?.code}`);
});
