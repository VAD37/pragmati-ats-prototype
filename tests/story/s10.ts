// Step 10: write a note and set tags on a CV and on a job; filter the list by tag.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { openJobList } from './s05.ts';
import { pickAction } from './ui.ts';

export async function step10(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  await openJobList(c);
  const tag = `Story tag ${Date.now().toString().slice(-6)}`;

  // a tag on a CV, from its actions menu
  const row = page.locator('ul.cvlist li').nth(1);
  const name = (await row.locator('.cv-l1 b').innerText()).trim();
  await pickAction(page, row.getByRole('button', { name: `Actions for ${name}` }), /^Tags/);
  const picker = page.getByRole('dialog').getByRole('combobox').or(page.getByRole('dialog').getByRole('textbox')).first();
  await picker.fill(tag);
  await picker.press('Enter');
  await page.getByRole('dialog').locator('.chip.on', { hasText: tag }).waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await waitText(page, new RegExp(`Tags saved on ${name}`), 10000, 'tag saved');
  await sleep(500);
  const chip = await page.locator('ul.cvlist li').filter({ hasText: name }).first().innerText();
  ok('the tag shows on the CV in the list', chip.includes(tag), chip.replace(/\s+/g, ' ').slice(-160));

  // the list filtered by the tag
  const filter = page.getByRole('combobox', { name: 'Filter by tag' });
  await filter.fill(tag);
  let note = '';
  if (!(await page.getByRole('option', { name: tag }).count())) {
    note = 'the new tag was not offered in the filter until the job page was opened again';
    await openJobList(c);
    await page.getByRole('combobox', { name: 'Filter by tag' }).fill(tag);
  }
  await page.getByRole('option', { name: tag }).first().click();
  await sleep(1200);
  const shown = await page.locator('ul.cvlist li').count();
  const api = await c.api('GET', `/api/jobs/${j.id}/applications?limit=50`);
  const tagged = (api.items).filter((r: Json) => r.card.tags.some((t: Json) => t.name === tag)).length;
  eq('rows shown when filtered by the tag', shown, tagged);
  ok('at least one CV carries the tag', tagged >= 1, tagged);

  // a note on the CV, written where the CV is shown
  await page.getByRole('button', { name: new RegExp(`Clear the tag filter`) }).click().catch(() => {});
  await page.locator('ul.cvlist li').filter({ hasText: name }).first().getByRole('button', { name: `Actions for ${name}` }).click();
  const noteItem = page.getByRole('menuitem', { name: /note/i });
  const noteOn = (await noteItem.count()) > 0 && !(await noteItem.first().isDisabled());
  await page.keyboard.press('Escape');
  const problems: string[] = [];
  if (!noteOn) problems.push('"Write a note" in the CV menu is greyed out ("Later"), so no note can be written on a CV');
  // a tag and a note on the job itself: on the story job's own page, with the CV list
  await openJobList(c);
  const tagCtl = await page.getByRole('button', { name: /^(Tags of this job|Add a tag)/ }).count();
  const noteCtl = await page.getByRole('button', { name: /^(Notes on this job|Write a note)/ }).count();
  if (!tagCtl) problems.push('the job page has no control for a tag on the job');
  if (!noteCtl) problems.push('the job page has no control for a note on the job');
  if (problems.length) fail(`${problems.join('; ')}. (A tag on a CV and the filter by tag work: ${tagged} CV carries "${tag}".)`);
  return `tag on a CV, filter shows ${tagged}, note and job tag present ${note}`;
}
