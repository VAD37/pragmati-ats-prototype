// Step 5: the screened list: four bands, a result per criterion with the line quoted from the CV, best fit first
// (orchestrator decision 3), missing must-haves first on request; the AI never rejects; one scored event per CV.
import { Client, LEAD, md5id, manifest, runOf, templateJob, test } from './lib.mjs';
const RANK = { strong: 0, good: 1, partial: 2, low: 3 };

test('step 5 screened list', async (check) => {
  const si = await Client.as(LEAD.silico);
  const job = await templateJob(si, md5id('unit:silico:pod_sg_platform'));
  const files = manifest().filter((f) => f.client === 'silico' && f.source.id === 'board_b' && !(f.flags || []).includes('bad_file')).slice(0, 5);
  const { run } = await runOf(si, job.id, files, { client: 'silico', source: 'board_b' });
  check(run.status === 'done', `the run ends (${run.status})`);
  const list = await si.ok('GET', `/api/jobs/${job.id}/applications?limit=200`);
  check(list.total > 0 && ['strong', 'good', 'partial', 'low'].every((b) => typeof list.bands[b] === 'number'), `four bands (${JSON.stringify(list.bands)})`);
  check(list.order === 'best_first', 'best fit first by default');
  const ranks = list.items.map((r) => RANK[r.person_band || r.band] ?? 4);
  check(ranks.every((x, i) => i === 0 || ranks[i - 1] <= x), 'rows run from the best band down');
  check(list.items.every((r) => r.decision !== 'reject'), 'the AI never rejects');
  const withMusts = await si.ok('GET', `/api/jobs/${job.id}/applications?sort=missing_first&limit=200`);
  const mm = withMusts.items.map((r) => r.missing_musts);
  check(mm.every((x, i) => i === 0 || mm[i - 1] >= x), 'sort=missing_first puts missing must-haves first');
  let quotes = 0, found = 0;
  for (const row of list.items) {
    check(row.results.length === job.criteria.length, `row ${row.card.name.slice(0, 1)}.: a result for each criterion`);
    const text = await si.ok('GET', `/api/cvs/${row.card.cv_id}/text`);
    const lines = new Map(text.pages.flatMap((p) => p.lines.map((l) => [l.id, l.text])));
    for (const r of row.results) if (r.quote) { quotes++; if (lines.get(r.quote.line_id) === r.quote.text) found++; }
  }
  check(quotes > 0 && found === quotes, `every quoted line is in the CV text (${found}/${quotes})`);
  const scored = (await si.ok('GET', `/api/events?run_id=${run.id}&name=cv.scored&limit=200`)).items;
  check(scored.length === list.total && scored.every((e) => 'band' in e.details && 'reused' in e.details), `one cv.scored event per CV (${scored.length})`);
});
