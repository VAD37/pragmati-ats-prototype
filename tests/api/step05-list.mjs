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
  const beyond = await si.ok('GET', `/api/jobs/${job.id}/applications?limit=1&offset=${list.total}`);
  check(beyond.items.length === 0 && beyond.by_screened?.ai === list.total,
    'a page past the final result still reports every AI-screened application on the job');
  check(list.order === 'best_first', 'best fit first by default');
  const ranks = list.items.map((r) => RANK[r.person_band || r.band] ?? 4);
  check(ranks.every((x, i) => i === 0 || ranks[i - 1] <= x), 'rows run from the best band down');
  check(list.items.every((r) => r.decision !== 'reject'), 'the AI never rejects');
  const withMusts = await si.ok('GET', `/api/jobs/${job.id}/applications?sort=missing_first&limit=200`);
  const mm = withMusts.items.map((r) => r.missing_musts);
  check(mm.every((x, i) => i === 0 || mm[i - 1] >= x), 'sort=missing_first puts missing must-haves first');
  // What tells two CVs of the same name apart (DONE default 74): last employer, town, the day the CV arrived.
  const started = Date.now() - 10 * 60 * 1000;
  check(list.items.every((r) => 'employer' in r.card && 'place' in r.card && Date.parse(r.card.arrived_at) > started),
    'every row carries employer and place (null when the CV does not say) and the time the CV arrived');
  let quotes = 0, found = 0, told = 0, inText = 0;
  for (const row of list.items) {
    check(row.results.length === job.criteria.length, `row ${row.card.name.slice(0, 1)}.: a result for each criterion`);
    const text = await si.ok('GET', `/api/cvs/${row.card.cv_id}/text`);
    const lines = new Map(text.pages.flatMap((p) => p.lines.map((l) => [l.id, l.text])));
    for (const r of row.results) if (r.quote) { quotes++; if (lines.get(r.quote.line_id) === r.quote.text) found++; }
    const all = [...lines.values()].join(' ');
    for (const v of [row.card.employer, row.card.place]) if (v) { told++; if (all.includes(v)) inText++; }
    check(!row.card.place || !/\d/.test(row.card.place), `row ${row.card.name.slice(0, 1)}.: the place is a town, never a street number`);
  }
  check(told > 0 && inText === told, `every employer and place on a row is written in that CV's own text (${inText}/${told})`);
  const lib = await si.ok('GET', '/api/cvs?limit=200');
  const same = lib.items.find((x) => x.cv_id === list.items[0].card.cv_id);
  check(same && same.employer === list.items[0].card.employer && same.place === list.items[0].card.place && same.arrived_at === list.items[0].card.arrived_at,
    'the CV library row carries the same three fields');
  check(quotes > 0 && found === quotes, `every quoted line is in the CV text (${found}/${quotes})`);
  // The original file: shown in the page, never a download, never stored; one event each time it is opened.
  const first = list.items[0].card.cv_id;
  const before = (await si.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
  const off = await si.call('GET', `/api/cvs/${first}/file`);
  check(off.status === 403 && off.body?.error?.code === 'download_off', `the file route is closed while cv_download is off (${off.status})`);
  check((await si.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total === before, 'a refused download writes no open event');
  await si.ok('PUT', '/api/settings/cv_download', { value: true });
  const file = await si.call('GET', `/api/cvs/${first}/file`);
  await si.ok('PUT', '/api/settings/cv_download', { value: false });
  const h = file.headers;
  check(file.status === 200 && /^inline;/.test(h['content-disposition'] || '') && !/attachment/.test(h['content-disposition'] || ''),
    `the original is served inline, not as a download (${h['content-disposition']})`);
  check(/no-store/.test(h['cache-control'] || '') && h['x-content-type-options'] === 'nosniff', `and is not stored or type-guessed (${h['cache-control']})`);
  check(!h['content-disposition'].includes(list.items[0].card.name), 'under a name the server makes, not one from the person');
  const after = (await si.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
  check(after === before + 1, `one cv.original_opened event for the one open (${after - before})`);
  const scored = (await si.ok('GET', `/api/events?run_id=${run.id}&name=cv.scored&limit=200`)).items;
  check(scored.length === list.total && scored.every((e) => 'band' in e.details && 'reused' in e.details), `one cv.scored event per CV (${scored.length})`);
});
