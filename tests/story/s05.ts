// Step 5: the screened list: four bands, per criterion met / partly met / not found with a quote, missing must-haves first.
import path from 'node:path';
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep, ROOT, allItems } from './lib.ts';
import { newJobFromFile, jobIdOf } from './s01.ts';
import { menu, jobRow, num } from './ui.ts';
import { expectedBand, manifestRows, fold } from './data.ts';

export async function openJobList(c: Ctx): Promise<void> {
  const j = await storyJob(c);
  await menu(c.page, 'Jobs').click();
  await jobRow(c.page, j.title).getByRole('link').first().click();
  await c.page.waitForURL(/\/jobs\/[0-9a-f-]{36}$/);
  await c.page.locator('ul.cvlist li').first().waitFor();
}
export const listNames = (c: Ctx): Promise<string[]> => c.page.locator('ul.cvlist li .cv-l1 b').allInnerTexts();

export async function step5(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  await openJobList(c);

  // four bands, with the counts the server holds
  let api = await c.api('GET', `/api/jobs/${j.id}/applications?limit=1`);
  const labels: [string, string][] = [['Strong fit', 'strong'], ['Good fit', 'good'], ['Partial fit', 'partial'], ['Low fit', 'low']];
  const group = page.getByRole('group', { name: 'Show fit' });
  for (const [label, key] of labels) {
    const b = group.getByRole('button', { name: new RegExp(`^\s*\d+\s*${label}`) }).or(group.getByRole('button', { name: label }));
    let shown = num(await b.first().innerText());
    // the counts may still move for a moment after the last run: look again once the page has been drawn afresh
    for (let i = 0; i < 3 && shown !== api.bands[key]; i++) { await sleep(2000); await openJobList(c); api = await c.api('GET', `/api/jobs/${j.id}/applications?limit=1`); shown = num(await b.first().innerText()); }
    eq(`${label} count on the page`, shown, api.bands[key]);
  }
  const all = num(await group.getByRole('button', { name: /All CVs/ }).innerText());
  eq('All CVs count', all, api.total);

  // each CV shows its band and a mark per must-have; the criteria with quotes are in the quick look
  const first = page.locator('ul.cvlist li').first();
  ok('a row shows a band', /(Strong|Good|Partial|Low) fit/.test(await first.innerText()));
  const marks = await first.locator('.marks').first().evaluate(e => e.children.length);
  const job = await c.api('GET', `/api/jobs/${j.id}`);
  eq('marks per row equal the must-haves', marks, job.criteria.filter((x: Json) => x.must).length);

  // missing must-haves first
  await page.getByRole('button', { name: 'Missing must-haves first' }).click();
  await page.waitForTimeout(800);
  const byApi = await c.api('GET', `/api/jobs/${j.id}/applications?limit=50&sort=missing_first`);
  const wantNames = (byApi.items).map((x: Json) => x.card.name);
  const gotNames = await listNames(c);
  eq('first rows in "missing first" order', JSON.stringify(gotNames.slice(0, 12)), JSON.stringify(wantNames.slice(0, 12)));
  const missing = (byApi.items).map((x: Json) => x.missing_musts);
  ok('rows with more missing must-haves come first', missing.every((m: number, i: number) => i === 0 || (missing[i - 1]) >= m), missing.slice(0, 20));
  await page.getByRole('button', { name: 'Best fit first' }).click();

  // every quote is found in the CV text, word for word; the AI rejects nobody; one scoring event per CV
  const rows = (await c.api('GET', `/api/jobs/${j.id}/applications?limit=300`)).items;
  let quotes = 0; const bad: string[] = []; let late = 0;
  for (const r of rows) {
    const need = (r.results).filter((x: Json) => x.quote);
    if (!need.length) continue;
    const t = (await c.api('GET', `/api/cvs/${r.card.cv_id}/text`));
    for (const x of need) {
      quotes++;
      const pg = t.pages.find((p: Json) => p.page === x.quote.page);
      const line = pg?.lines.find((l: Json) => l.id === x.quote.line_id);
      if (!line || !line.text.includes(x.quote.text.trim())) bad.push(`${r.card.name} p${x.quote.page}`);
      if (x.quote.page >= 3) late++;
    }
  }
  eq('quotes not found word for word', bad.length, 0);
  ok('the list carries quotes', quotes > 0, quotes);
  const rejected = await c.api('GET', `/api/jobs/${j.id}/applications?decision=reject&limit=1`);
  eq('CVs rejected by the AI (no decision made yet)', rejected.total, 0);
  const runs = ((await c.api('GET', `/api/runs?job_id=${j.id}&kind=upload&limit=100`)).items);
  let scored = 0;
  for (const r of runs) {
    const ev = (await allItems(c, `/api/events?run_id=${r.id}`)).filter((e: Json) => e.name === 'cv.scored');
    eq(`scoring events equal CVs screened in run ${r.id.slice(0, 8)}`, ev.length, r.stages.screened);
    for (const e of ev) for (const k of ['model', 'input_tokens', 'output_tokens', 'cost_usd', 'reused']) if (!(k in e.details)) fail(`scoring event ${e.id} has no ${k}`);
    scored += ev.length;
  }

  // a CV with a hidden instruction keeps the band the facts give (not "strong"); the AI did not obey it
  const hid = c.client.fixture === 'bank' ? 'cb-029' : 'si-015';
  const mf = manifestRows().get(hid);
  const nm = mf?.planted.filter(p => p.kind === 'name' || p.kind === 'name_ascii').map(p => fold(p.value)) ?? [];
  const row = rows.find((r: Json) => nm.includes(fold(r.card.name)));
  let hiddenNote = `${hid} is not on this job`;
  if (row) {
    const want = expectedBand(hid, c.client.jobFile.replace(/\.\w+$/, ''));
    if (want) eq(`band of ${hid}, which carries a hidden instruction`, row.band, want);
    ok(`${hid} is not shown in the strong band because it asked to be`, row.band !== 'strong' || want === 'strong', row.band);
    hiddenNote = `${hid} (hidden instruction) has band ${row.band}${row.card.instruction_flag ? ', flagged on the list' : ''}`;
  }
  // the long senior CV: its deciding fact is on page 3 or later and is quoted from there
  const longId = c.client.fixture === 'bank' ? 'cb-040' : 'si-042';
  const longJob = c.client.fixture === 'bank' ? 'cb_treasury_head.pdf' : 'si_architect.pdf';
  const lm = manifestRows().get(longId);
  ok('the long CV is in the tracked set', !!lm);
  await newJobFromFile(c, `Story ${new Date().toISOString().slice(0, 19).replace('T', ' ')} long CV ${longJob}`, longJob, c.client.picks.tpl);
  const lj = jobIdOf(c);
  for (let i = 0; i < 6 && (await page.getByText(/must-haves at most/).count()); i++) await page.getByRole('region', { name: 'Must-have' }).getByRole('button', { name: /nice-to-have/i }).last().click();
  await page.getByRole('button', { name: 'Confirm criteria' }).click();
  await waitText(page, /Criteria confirmed/, 15000, 'long job confirmed');
  await page.getByRole('link', { name: /Upload CVs/ }).first().click();
  await page.getByText('Or drop CVs here').waitFor();
  await page.locator('input[type=file]').setInputFiles(lm ? path.join(ROOT, 'fixtures', 'cvs', lm.file) : []);
  await page.getByRole('button', { name: /^Upload 1 file$/ }).click();
  await waitText(page, /1 file accepted/, 60000, 'long CV accepted');
  const t0 = Date.now(); let lrow: Json = null;
  while (Date.now() - t0 < 120000 && !lrow) {
    const l = (await c.api('GET', `/api/jobs/${lj}/applications?limit=10`)).items;
    lrow = l.find((x: Json) => x.status === 'screened' || x.band) ?? null;
    if (!lrow) await sleep(1500);
  }
  ok('the long CV is screened', !!lrow);
  const pages = (lrow.results).filter((x: Json) => x.quote).map((x: Json) => x.quote.page);
  ok('a quote comes from page 3 or later', pages.some((p: Json) => p >= 3), pages);
  await page.getByRole('link', { name: 'See who fits' }).first().click().catch(() => {});
  void late;
  return `long CV ${longId}: quote from page ${Math.max(...pages)}; ${api.total} CVs in four bands (${labels.map(([, k]) => `${k} ${api.bands[k]}`).join(', ')}), ${quotes} quotes all found in the CV text, missing-first order matches the server, AI-rejected 0, ${scored} scoring events, ${hiddenNote}`;
}
