// Step 3: the repeated file is skipped, the person in two files is one record, a count shows, a wrong merge can be split.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, bodyText, allItems } from './lib.ts';
import { PEOPLE } from './data.ts';
import { menu, num } from './ui.ts';

export async function step3(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const runs = ((await c.api('GET', `/api/runs?job_id=${j.id}&kind=upload&limit=100`)).items).filter((r: Json) => r.source?.name === 'Uploaded by hand');
  ok('the hand run of step 2 exists', runs.length === 1, runs.length);
  const run = runs[0];

  // the run page shows the count of repeats; the file list shows the skipped copy
  await menu(page, 'Runs').click();
  await page.getByRole('row').filter({ hasText: 'Uploaded by hand' }).filter({ hasText: j.title }).getByRole('link').first().click();
  const text = await waitText(page, /Repeats skipped/, 15000, 'run page');
  const shown = num(/Repeats skipped\s+(\d+)/.exec(text)?.[1]);
  eq('repeats skipped on the page equals the run', shown, run.skipped);
  const items = (await c.api('GET', `/api/runs/${run.id}/items?limit=100`)).items;
  const repeats = items.filter((i: Json) => i.outcome === 'skipped_duplicate' || i.outcome === 'already_held');
  eq('items skipped for being repeats equal the count shown', repeats.length, shown);
  const dups = items.filter((i: Json) => i.outcome === 'skipped_duplicate');
  ok('the planted byte copy is skipped for being a repeated file', dups.length === 1, dups.length);
  await waitText(page, /Skipped, a repeat/, 10000, 'the file list');
  // the copy cost nothing: no AI read or score event for its item number, only the skip
  const ev = await allItems(c, `/api/events?run_id=${run.id}`);
  const forCopy = ev.filter((e: Json) => e.item_no === dups[0].no);
  ok('the copy has one event, the skip', forCopy.length === 1 && forCopy[0].name === 'cv.duplicate_skipped', forCopy.map((e: Json) => e.name));
  for (const r of repeats) {
    const mine = ev.filter((e: Json) => e.item_no === r.no && e.name === 'cv.scored' && e.details?.reused === false);
    eq(`AI calls for repeat ${r.no}`, mine.length, 0);
  }

  // one person in two files: one record, both sources
  const who = PEOPLE[c.client.fixture];
  await menu(page, 'CVs').click();
  await page.getByRole('searchbox', { name: 'Search CVs' }).fill(who.merged);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await waitText(page, /CVs? found/, 15000, 'library search');
  const cards = page.locator('ul.cards button.cvcard').filter({ hasText: who.merged });
  await cards.first().waitFor({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const n = await cards.count();
  ok('the two files of the person are listed', n === 2, n);
  await cards.first().click();
  await page.getByText('Source', { exact: true }).waitFor();
  const from = page.locator('dl.kv dt', { hasText: /^Source$/ }).locator('xpath=following-sibling::dd[1]/span');
  const sources = await from.count();
  ok('one person found in two sources or more', sources >= 2, sources);
  const list = (await c.api('GET', `/api/cvs?q=${encodeURIComponent(who.merged)}&limit=10`)).items;
  const detail = await c.api('GET', `/api/cvs/${list[0].cv_id}`);
  eq('files held by the one person', detail.person.cv_count, 2);
  eq('sources of the one person', detail.person.sources.length, sources);

  // a wrong merge can be split by the recruiter
  const split = page.getByRole('button', { name: /split/i });
  if (!(await split.count())) fail(`no way on any screen to split a wrong merge (person ${who.merged} has 2 files, 2 sources); repeat skipped ${shown}, copy skipped with 0 AI calls`);
  void bodyText;
  return '';
}
