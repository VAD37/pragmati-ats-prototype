// Step 7: change the filters five times, run the same job again: the list re-sorts at once, added AI cost is $0, new AI calls 0.
import type { Ctx, Json } from './lib.ts';
import { ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { num } from './ui.ts';
import { openJobList, listNames } from './s05.ts';

async function filterEvents(c: Ctx, jobId: string): Promise<number> {
  return ((await c.api('GET', `/api/events?name=list.filtered&job_id=${jobId}&limit=1`))).total;
}

export async function step7(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  await openJobList(c);
  await sleep(1500);
  const before = await filterEvents(c, j.id);
  const bands = page.getByRole('group', { name: 'Show fit' });
  const names0 = await listNames(c);

  // five changes, each a click on a filter or on the order
  const t0 = Date.now();
  await bands.getByRole('button', { name: /Strong fit/ }).click();
  await sleep(1200);
  const strong = await listNames(c);
  await bands.getByRole('button', { name: /Good fit/ }).click();
  await sleep(1200);
  const good = await listNames(c);
  await bands.getByRole('button', { name: /Good fit/ }).click();     // the same band again clears it
  await sleep(1200);
  await page.getByRole('button', { name: 'Missing must-haves first' }).click();
  await sleep(1200);
  const missingFirst = await listNames(c);
  await page.getByRole('button', { name: 'Best fit first' }).click();
  await sleep(1200);
  const shownMs = Date.now() - t0;
  if (c.client.code === 'northwind') {
    // the plain client's 49 CVs sit in one band: a band filter with no CV in it lists nobody, and the same list is shown again once it is cleared
    const bandsNow = (await c.api('GET', `/api/jobs/${j.id}/applications?limit=1`)).bands;
    eq('rows with the strong fit filter on', strong.length, bandsNow.strong);
    eq('rows with the good fit filter on', good.length, bandsNow.good);
  } else {
    ok('the list changed with the band filter at once', JSON.stringify(strong) !== JSON.stringify(names0) && strong.length > 0, [strong.length, names0.length]);
    ok('the band filter shows only that band', JSON.stringify(good) !== JSON.stringify(strong));
  }
  ok('the order changed the list', JSON.stringify(missingFirst) !== JSON.stringify(names0));
  const added = num(await page.locator('.aicost .n').innerText());
  eq('AI cost added after the filters (dollars)', added, 0);
  // the page sends each change on its own: the last one may still be on its way
  let after = await filterEvents(c, j.id);
  for (let i = 0; i < 10 && after - before < 5; i++) { await sleep(1000); after = await filterEvents(c, j.id); }
  eq('filter events stored for five changes', after - before, 5);
  const evs = ((await c.api('GET', `/api/events?name=list.filtered&job_id=${j.id}&limit=5`)).items);
  eq('AI calls added by the filters', evs.reduce((a: Json, e: Json) => a + Number(e.details.ai_calls_added ?? 0), 0), 0);

  // the same job again
  const costBefore = (await c.api('GET', '/api/cost')).spent_usd;
  await page.getByRole('button', { name: 'Screen again' }).click();
  const msg = await waitText(page, /Screened again: \d+ new AI calls?, \$[\d.]+ added/, 60000, 'screen again');
  eq('new AI calls on the same job again', num(/Screened again: (\d+) new AI call/.exec(msg)?.[1]), 0);
  const rep = ((await c.api('GET', `/api/events?name=run.repeated&job_id=${j.id}&limit=1`)).items)[0];
  eq('stored run.repeated new calls', rep?.details.new_calls, 0);
  const costAfter = (await c.api('GET', '/api/cost')).spent_usd;
  eq('spend added by running the same job again', Math.round((costAfter - costBefore) * 1e6), 0);
  return `5 filter changes in ${Math.round(shownMs / 1000)} s each re-sorted the list, 5 filter events with 0 AI calls, AI cost added $0.00, same job again: 0 new AI calls, 0 added spend`;
}
