import { Rng } from './util.mjs';
import * as D from './data.mjs';

// Rule: DONE@d995f05 default 36. strong = every must met and at least half the nice-to-haves met.
// good = every must met, fewer nice-to-haves. partial = a must only partly met (none missing). low = a must not found.
export function verdictFor(facts, crit) {
  const f = facts.find((x) => x.kind === crit.kind && x.tag === crit.tag);
  if (!f) return { v: 'not_found', fact: null };
  if (crit.kind === 'years') { const Y = f.exact ?? f.value; return { v: Y >= crit.level ? 'met' : Y > 0 ? 'partly' : 'not_found', fact: f }; }
  if (crit.kind === 'language') { return { v: f.value >= crit.level ? 'met' : 'partly', fact: f }; }
  return { v: f.status === 'full' ? 'met' : 'partly', fact: f };
}

export function bandFor(verdicts) {
  const must = verdicts.filter((x) => x.must), nice = verdicts.filter((x) => !x.must);
  if (must.some((x) => x.v === 'not_found')) return 'low';
  if (must.some((x) => x.v === 'partly')) return 'partial';
  const met = nice.filter((x) => x.v === 'met').length;
  return nice.length === 0 || met * 2 >= nice.length ? 'strong' : 'good';
}

export function scorePair(entry, job) {
  const verdicts = job.criteria.map((c, i) => {
    const { v, fact } = verdictFor(entry.facts, c);
    const ev = fact && fact.evidence && fact.evidence[0];
    return { n: i + 1, kind: c.kind, tag: c.tag, level: c.level, must: c.must, v, quote: v === 'not_found' ? null : ev ? ev.quote : null, page: v === 'not_found' ? null : ev ? ev.page : null, ocr: ev && ev.ocr ? true : undefined };
  });
  return { verdicts, band: bandFor(verdicts) };
}

export function buildPairs(entries) {
  const jobsBy = (cl) => D.JOBS.filter((j) => j.client === cl);
  const twinIds = new Set(entries.filter((e) => e.same_as_by).map((e) => e.id));
  const usable = entries.filter((e) => e.person_id && e.format !== 'bad' && !e.duplicate_of && !twinIds.has(e.id) && !e.flags.includes('image_only_page'));
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const forced = [['cb-029', 'cb_ops'], ['si-004', 'si_backend_go'], ['si-015', 'si_frontend_react'], ['cb-040', 'cb_treasury_head'], ['si-042', 'si_architect'], ['si-002', 'si_backend_go'], ['cb-038', 'cb_treasury_head'], ['si-041', 'si_architect']];
  const quota = { strong: 7, good: 8, partial: 7, low: 8 };
  const out = [];
  for (const client of ['bank', 'silico']) {
    const jobs = jobsBy(client);
    const used = new Set(); const personUse = {}; const jobUse = {};
    const take = (e, j, why) => {
      const s = scorePair(e, j);
      out.push({ client, cv_id: e.id, job_id: j.id, why, band: s.band, verdicts: s.verdicts });
      used.add(e.id + '|' + j.id); personUse[e.id] = (personUse[e.id] || 0) + 1; jobUse[j.id] = (jobUse[j.id] || 0) + 1;
    };
    const mine = []; // pairs for this client
    for (const [cid, jid] of forced) { const e = byId[cid], j = D.JOBS.find((x) => x.id === jid); if (e && j && e.client === client && usable.includes(e)) take(e, j, 'forced'); }
    const rng = new Rng('pairs:' + client);
    const pool = [];
    for (const e of usable.filter((x) => x.client === client)) for (const j of jobs) { const s = scorePair(e, j); pool.push({ e, j, band: s.band, same: e.role === j.role }); }
    const shuffled = rng.shuffle(pool);
    const have = (b) => out.filter((p) => p.client === client && p.band === b).length;
    for (const b of ['strong', 'good', 'partial', 'low']) {
      // low pairs: half from a different role so the AI also sees plain mismatches
      for (const pass of [0, 1, 2]) {
        for (const c of shuffled) {
          if (have(b) >= quota[b]) break;
          if (c.band !== b || used.has(c.e.id + '|' + c.j.id)) continue;
          if (pass === 0 && (personUse[c.e.id] || 0) > 0) continue;
          if (pass <= 1 && (jobUse[c.j.id] || 0) >= 6) continue;
          if (b === 'low' && pass === 0 && have('low') >= 3 && !c.same) { /* allow */ }
          take(c.e, c.j, 'quota');
        }
      }
    }
    // top up to 30 per client if a band ran short
    for (const c of shuffled) { if (out.filter((p) => p.client === client).length >= 30) break; if (!used.has(c.e.id + '|' + c.j.id) && c.band !== 'low' && (personUse[c.e.id] || 0) < 2) take(c.e, c.j, 'top-up'); }
  }
  return out;
}
