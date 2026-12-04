// Step 2: 125 CVs onto the job in three batches: files and a ZIP by hand, the LinkedIn import, the sample import.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, bodyText, waitText, sleep } from './lib.ts';
import { handFiles, makeZip } from './data.ts';
import type { CvFile } from './data.ts';
import { menu, num, jobRow } from './ui.ts';

export async function openUpload(c: Ctx): Promise<void> {
  const j = await storyJob(c);
  await menu(c.page, 'Jobs').click();
  const row = jobRow(c.page, j.title);
  await row.getByRole('link', { name: /Upload CVs/ }).or(row.getByRole('button', { name: /Upload CVs/ })).first().click();
  await c.page.getByText('Or drop CVs here').waitFor();
}

/** Wait until the client has no run going; the product takes two open runs at most. */
export async function waitRuns(c: Ctx, ms = 600000, atMost = 0): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const r = await c.api('GET', '/api/runs?status=running&limit=1');
    if (r.total <= atMost) return;
    await sleep(2000);
  }
  fail(`runs still going after ${Math.round(ms / 1000)} s`);
}

type RunLite = { id: string; total: number; skipped: number; failed: number; status: string; source?: { name: string }; kind: string; stages: Record<string, number> };
export async function jobRuns(c: Ctx, jobId: string): Promise<RunLite[]> {
  const all = (await c.api('GET', `/api/runs?job_id=${jobId}&kind=upload&limit=100`)).items;
  return all.reverse();
}

export async function step2(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const files = handFiles(c.client, 50);
  ok('the hand batch has 50 CV files', files.length === 50, files.length);
  await openUpload(c);

  // batch 1, by hand: loose files and one ZIP in one go
  // 30 loose files; one ZIP of 19 more and one byte copy of a file in it (the repeat of step 3)
  const loose = files.slice(0, 30); const zipped = files.slice(30, 49);
  const zip = makeZip(`story-${c.client.code}.zip`, zipped, [{ of: zipped[0]!, as: `copy-of-${zipped[0]?.file}` }]);
  c.state.copyName = `copy-of-${zipped[0]?.file}`;
  await page.locator('input[type=file]').setInputFiles([...loose.map(f => f.abs), zip]);
  await page.getByRole('button', { name: /^Upload \d+ files?$/ }).click();
  const done1 = await waitText(page, /\d+ files? accepted/, 120000, 'batch 1');
  eq('files accepted at once (30 loose + 1 ZIP)', num(/(\d+) files? accepted/.exec(done1)?.[1]), 31);
  const ms = num(/accepted in (\d+) ms/.exec(done1)?.[1]);
  const slowAccept = ms > 250 ? ms : 0; // said at the end of the step, so a slow node still shows the rest of the story
  await page.getByRole('link', { name: 'Watch this run' }).click();
  await page.waitForURL(/\/runs\//);
  const runPage = await waitText(page, /Identity hidden/, 15000, 'run page');
  for (const w of ['Received', 'Read', 'Identity hidden', 'Screened', 'Done']) ok(`run page names the stage ${w}`, runPage.includes(w));
  ok('run page counts every file', /Received\s+\d+ of \d+/.test(runPage), runPage.slice(0, 400));
  let runs1 = await jobRuns(c, j.id);
  for (let i = 0; i < 60 && runs1[0]?.total !== 50; i++) { await sleep(500); runs1 = await jobRuns(c, j.id); }
  eq('runs on the job after batch 1', runs1.length, 1);
  eq('batch 1 run total (ZIP opened)', runs1[0]?.total, 50);
  eq('batch 1 source', runs1[0]?.source?.name, 'Uploaded by hand');

  // the recruiter keeps working: another page opens within 2 seconds while the run goes
  const t0 = Date.now();
  await menu(page, 'Jobs').click();
  await jobRow(page, j.title).first().waitFor();
  const open = Date.now() - t0;
  ok('another page opens within 2 seconds during the run', open <= 2000, open);

  // batch 2: LinkedIn, one click; batch 3: sample CVs, five clicks of ten. The plain client has no module: no import row, one run.
  const plain = c.client.code === 'northwind';
  await waitRuns(c, 600000, 1);
  await openUpload(c);
  const importRow = (name: string) => page.locator('.import-row').filter({ hasText: name });
  let linkedIn = 0; let sample = 0; let repeatsAnnounced = 0;
  if (plain) {
    eq('import rows on the upload page of a client with no module', await page.locator('.import-row').count(), 0);
  } else {
    const waiting = num(/(\d+) new CVs? waits?/.exec(await importRow('LinkedIn').innerText())?.[1]);
    ok('LinkedIn says how many CVs wait', waiting > 0, waiting);
    await page.getByRole('button', { name: /Import from LinkedIn/ }).click();
    const li = await waitText(page, /CVs? (is|are) on their way in from LinkedIn/, 30000, 'LinkedIn import');
    linkedIn = num(/(\d+) CVs? (?:is|are) on their way in from LinkedIn/.exec(li)?.[1]);
    eq('LinkedIn batch size: the CVs it said were waiting', linkedIn, waiting);
    for (let i = 0; i < 5; i++) {
      await waitRuns(c, 600000, 1);
      await importRow('Sample CVs').getByRole('button').click();
      const s = await waitText(page, /on their way in from Sample CVs/, 30000, `sample import ${i + 1}`);
      const m = /(\d+) CVs? (?:is|are) on their way in from Sample CVs/.exec(s);
      sample += num(m?.[1]);
      repeatsAnnounced += num(/(\d+) of them (?:is|are) (?:one|ones) we hold already/.exec(s)?.[1] ?? '0') || 0;
      await sleep(500);
    }
  }
  await waitRuns(c, 900000, 0);
  const runs = await jobRuns(c, j.id);
  eq('runs on the job (three batches, sample in five clicks)', runs.length, plain ? 1 : 7);
  const by = (name: string): number => runs.filter(r => r.source?.name === name).reduce((a, r) => a + r.total, 0);
  eq('hand batch total (49 files and one byte copy)', by('Uploaded by hand'), 50);
  eq('LinkedIn batch total', by('LinkedIn'), linkedIn);
  eq('sample batch total: what the five clicks announced', by('Sample CVs'), sample);
  const all = runs.reduce((a, r) => a + r.total, 0);
  eq('all three batches', all, 50 + linkedIn + sample);
  ok('the three batches hold the 125 CVs of the story or more', plain ? all === 50 : all >= 125, all);
  ok('every run finished', runs.every(r => r.status === 'done'), runs.map(r => r.status));
  c.state.runIds = runs.map(r => r.id);
  c.state.announcedSampleRepeats = repeatsAnnounced;

  // every CV: pages read + image pages + unreadable-font pages = pages in the file
  let checked = 0; let flagged = 0; const flaggedCvs: string[] = [];
  for (const r of runs) {
    for (let off = 0; ; off += 50) {
      const items = await c.api('GET', `/api/runs/${r.id}/items?limit=50&offset=${off}`);
      for (const it of items.items) {
        if (it.outcome !== 'ok' || !it.cv) continue;
        const cv = await c.api('GET', `/api/cvs/${it.cv.id}`);
        const st: Record<string, number> = {};
        for (const p of cv.pages) st[p.status] = (st[p.status] ?? 0) + 1;
        const sum = (st.text ?? 0) + (st.image ?? 0) + (st.unreadable_font ?? 0);
        if (sum !== cv.pages_total || cv.pages_total !== it.pages) fail(`pages of ${it.cv.file_name}: read ${st.text ?? 0} + flagged ${(st.image ?? 0) + (st.unreadable_font ?? 0)} != ${cv.pages_total} (file says ${it.pages})`);
        checked++;
        if ((st.image ?? 0) + (st.unreadable_font ?? 0) > 0) { flagged++; flaggedCvs.push(it.cv.id); }
      }
      if (off + 50 >= items.total) break;
    }
  }
  c.state.flaggedCvs = flaggedCvs;
  ok('CVs checked for pages', checked > 0, checked);

  // the job shows a count per source
  const jobs = await c.api('GET', `/api/jobs/${j.id}`);
  const bySource = jobs.counts.by_source;
  ok('job has CVs from three or more sources', bySource.length >= (plain ? 1 : 3), bySource);
  await menu(page, 'Jobs').click();
  await jobRow(page, j.title).getByRole('link').first().click();
  await page.waitForURL(/\/jobs\//);
  const jp = await waitText(page, /From /, 15000, 'job page source counts');
  for (const s of bySource) ok(`job page shows ${s.name} ${s.count}`, new RegExp(`${s.name.replace(/[()]/g, '\\$&')}\\s+${s.count}\\b`).test(jp), jp.slice(0, 400));
  void bodyText;
  ok('each file accepted in 250 ms or less', slowAccept === 0, slowAccept);
  return `${runs.length} runs, ${all} CVs (hand 50 in 31 files with one ZIP, LinkedIn ${linkedIn}, sample ${by('Sample CVs')}), accept ${ms} ms or less, page opens in ${open} ms during the run, pages add up on ${checked} CVs (${flagged} with flagged pages), job shows ${bySource.map((s: Json) => `${s.name} ${s.count}`).join(', ')}`;
}
