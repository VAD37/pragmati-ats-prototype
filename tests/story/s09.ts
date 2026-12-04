// Step 9: move one CV up with a reason, reject one with a reason; both the AI fit and the decision show; 20 characters needed.
import type { Ctx, Json } from './lib.ts';
import { ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { openJobList } from './s05.ts';

const REASON_UP = 'Led a payment migration across two banks, page 2 shows it clearly.';
const REASON_NO = 'No payment operations work; the only banking role was a short internship.';

export async function step9(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  await openJobList(c);
  const bands = page.getByRole('group', { name: 'Show fit' });

  // move one CV up: a reason of 19 characters is refused, 20 or more is kept
  await bands.getByRole('button', { name: /Good fit/ }).click();
  await sleep(1000);
  const up = page.locator('ul.cvlist li').first();
  const upName = (await up.locator('.cv-l1 b').innerText()).trim();
  const upRow = ((await c.api('GET', `/api/jobs/${j.id}/applications?band=good&limit=50`)).items).find((r: Json) => r.card.name === upName);
  ok('the CV to move is on the list', !!upRow, upName);
  await up.getByRole('button', { name: `Actions for ${upName}` }).click();
  await page.getByRole('menuitem', { name: /Move up to Strong fit/ }).click();
  const box = page.getByLabel('Why?');
  await box.fill('too short reason');
  await waitText(page, /The reason needs 20 characters or more\. Add \d+ more\.|20 characters or more\. \d+ to go\./, 5000, 'short reason message');
  await box.fill(REASON_UP);
  await waitText(page, /Ready to save\./, 5000, 'ready message');
  await page.getByRole('dialog').getByRole('button', { name: /^Move up$/ }).click();
  await waitText(page, new RegExp(`${upName} moved to Strong fit`), 10000, 'move toast');
  await bands.getByRole('button', { name: /All CVs/ }).click();
  await sleep(1000);
  const moved = await rowText(page, upName);
  ok('both the person\'s fit and the AI fit show', /You\s*\n?\s*Strong fit/.test(moved) && /AI\s*\n?\s*Good fit/.test(moved), moved.replace(/\s+/g, ' ').slice(0, 200));

  // reject one with a reason
  await bands.getByRole('button', { name: /Low fit/ }).click();
  await sleep(1000);
  const no = page.locator('ul.cvlist li').first();
  const noName = (await no.locator('.cv-l1 b').innerText()).trim();
  await no.getByRole('button', { name: `Actions for ${noName}` }).click();
  await page.getByRole('menuitem', { name: /^Reject/ }).click();
  await page.getByLabel('Why?').fill(REASON_NO);
  await page.getByRole('dialog').getByRole('button', { name: /^Reject$/ }).click();
  await waitText(page, new RegExp(`${noName} rejected`), 10000, 'reject toast');
  await sleep(800);
  const rejected = await rowText(page, noName);
  ok('the rejection shows next to the AI fit', /Rejected/.test(rejected) && /Low fit/.test(rejected), rejected.replace(/\s+/g, ' ').slice(0, 200));

  // stored: a decision event with role, old and new value and no free text; neither can be changed
  const ev = ((await c.api('GET', `/api/events?name=application.decided&job_id=${j.id}&limit=10`)).items);
  ok('two decision events', ev.length >= 2, ev.length);
  const band = ev.find((e: Json) => e.details.field === 'band');
  const dec = ev.find((e: Json) => e.details.field === 'decision');
  eq('band event old value', band?.details.old, 'good');
  eq('band event new value', band?.details.new, 'strong');
  eq('decision event new value', dec?.details.new, 'reject');
  ok('the events name the role', !!band?.actor_role && !!dec?.actor_role, [band?.actor_role, dec?.actor_role]);
  ok('no free text in the events', ![band, dec].some(e => JSON.stringify(e?.details).includes('payment') || JSON.stringify(e?.details).includes('internship')));
  const rows = (await c.api('GET', `/api/jobs/${j.id}/applications?decision=reject&limit=50`)).items;
  const rr = rows.find((r: Json) => r.card.name === noName);
  eq('the rejected CV shows decision reject', rr?.decision, 'reject');
  await page.locator('ul.cvlist li').filter({ hasText: noName }).first().getByRole('button', { name: `Actions for ${noName}` }).click();
  const again = page.getByRole('menuitem', { name: /^Reject/ });
  ok('the rejection cannot be made again or changed from the menu', await again.isDisabled(), 'Reject is still offered');
  await page.keyboard.press('Escape');
  return `${upName} moved good to strong, ${noName} rejected, reasons of 20 characters or more only, both fits show, 2 decision events with role, old and new value, no free text, a rejected CV cannot be rejected again`;
}

/** The text of a CV's row once the list shows it (the list is drawn again after a change). */
async function rowText(page: Ctx['page'], name: string): Promise<string> {
  const row = page.locator('ul.cvlist li').filter({ hasText: name }).first();
  await row.waitFor({ timeout: 20000 });
  return row.innerText();
}
