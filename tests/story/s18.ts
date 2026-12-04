// Step 18: the home page: numbers and charts, each equal to a count from the database.
import type { Ctx } from './lib.ts';
import { ok, eq, waitText } from './lib.ts';
import { menu, num } from './ui.ts';
import { sql } from './s15.ts';

export async function step18(c: Ctx): Promise<string> {
  const { page } = c;
  await menu(page, 'Home').click();
  await waitText(page, /CVs held/, 20000, 'home numbers');
  await page.locator('.ledger-i .n').first().waitFor();
  await page.waitForTimeout(1500); // the numbers count up
  const shown: Record<string, number> = {};
  const items = page.locator('.ledger-i');
  for (let i = 0; i < (await items.count()); i++) {
    const it = items.nth(i);
    shown[(await it.locator('.l').innerText()).trim()] = num(await it.locator('.n').innerText());
  }
  const want = ['CVs held', 'Jobs open', 'Runs in progress', 'Links waiting', 'Answers for you'];
  for (const w of want) ok(`the home page shows "${w}" with a number`, Number.isFinite(shown[w]), shown);

  // the same numbers from the database, for this client
  const cid = `(select id from clients where code = '${c.client.code}')`;
  const one = (q: string): number => Number(sql(c, q));
  const db: Record<string, number> = {
    'CVs held': one(`select count(*) from cvs where client_id = ${cid}`),
    'Jobs open': one(`select count(*) from jobs where not is_template and status in ('draft', 'confirmed') and client_id = ${cid}`),
    'Runs in progress': one(`select count(*) from runs where status = 'running' and client_id = ${cid}`),
    'Links waiting': one(`select count(*) from links l where l.client_id = ${cid} and l.state = 'live' and l.ends_at > now() and exists (select 1 from applications a where a.job_id = l.job_id and a.shortlisted and not exists (select 1 from link_answers x where x.link_id = l.id and x.application_id = a.id))`),
    'Answers for you': one(`select count(*) from link_answers where confirmed_at is null and client_id = ${cid}`),
  };
  for (const w of want) eq(`${w}: shown on the page against the database count`, shown[w], db[w]);
  ok('a link waits and an answer needs the recruiter, so the story left something to show', (shown['Links waiting'] ?? 0) > 0 || (shown['Answers for you'] ?? 0) > 0, shown);

  // the charts
  const bar = (await page.locator('.fitbar').getAttribute('aria-label')) ?? '';
  const bands = Object.fromEntries(['strong', 'good', 'partial', 'low'].map((k, i) => [k, one(`select count(*) from applications where client_id = ${cid} and ${['strong', 'good', 'partial', 'low'].map(x => `coalesce(person_band, band) = '${x}'`)[i]}`)]));
  const parts = [...bar.matchAll(/(\w[\w ]*?) (\d+)(?:,|$)/g)].map(m => Number(m[2]));
  eq('fit bar numbers (strong, good, partial, low) against the database', parts.join(','), [bands.strong, bands.good, bands.partial, bands.low].join(','));
  const dayLabel = (await page.locator('.daychart').getAttribute('aria-label')) ?? '';
  const chartTotal = [...dayLabel.matchAll(/: (\d+)/g)].reduce((s, m) => s + Number(m[1]), 0);
  const dbDays = one(`select count(*) from cvs where client_id = ${cid} and created_at >= current_date - 13`);
  eq('CVs in the 14-day chart against the database', chartTotal, dbDays);
  return `home shows ${want.map(w => `${w} ${shown[w]}`).join(', ')}, each equal to its database count; fit bar ${parts.join('/')} and the 14-day chart (${chartTotal} CVs) equal theirs`;
}
