// P3: the presenter opens the numbers panel: today, target and what this run measured; a projection is never called measured; recomputed from stored events it equals the shown number.
import type { Ctx, Json } from './lib.ts';
import { ok, eq, waitText } from './lib.ts';
import { menu, num } from './ui.ts';
import { sql } from './s15.ts';

type Item = {
  id: string; pick: string; label: string; unit: string;
  today: { value: number | null }; target: { value: number | null };
  measured: { value: number | null; basis: string }; projection?: { value: number | null } | null;
};
const UNIT_SECONDS: Record<string, number> = { days: 86400, hours: 3600, minutes: 60, seconds: 1 };

/** The measure behind each line, worked out again from stored events (and the rows the CVs and runs live in): the figure in the line's own unit. */
function recompute(c: Ctx, it: Item): number | null {
  const cid = `(select id from clients where code = '${c.client.code}')`;
  const one = (q: string): number | null => { const v = sql(c, q); return v === '' ? null : Number(v); };
  const unit = UNIT_SECONDS[it.unit] ?? 1;
  const sec = (v: number | null): number | null => (v === null ? null : v / unit);
  const kind = it.id.replace(/^(cb|si)_/, '');
  const runSpan = (where: string, order: string): string => `select extract(epoch from (f.at - r0.at)) from runs r
      join lateral (select min(at) AS at from events where run_id = r.id and name = 'run.received') r0 on true
      join lateral (select max(at) AS at from events where run_id = r.id and name = 'run.finished') f on true
      where r.client_id = ${cid} and ${where} order by ${order} limit 1`;
  switch (kind) {
    case 'screening_time': return sec(one(runSpan(`r.kind = 'upload' and r.status = 'done' and r.done_at is not null and r.total > 0`, 'r.done_at desc')));
    case 'intake_time': return sec(one(runSpan(`r.kind = 'upload' and r.status = 'done' and r.done_at is not null and r.total > 0 and (select kind from sources where id = r.source_id) = 'job_board'`, 'r.done_at desc')));
    case 'upload_limit': return one(`select max((details ->> 'total')::int) from events where name = 'run.finished' and client_id = ${cid}`);
    case 'read_length': return one(`select max(n) from (select sum(length(text)) AS n from cv_text where client_id = ${cid} group by cv_id) x`);
    case 'cost': return one(`select coalesce((select (details ->> 'cost_usd')::numeric from events e where e.run_id = r.id and e.name = 'run.finished' limit 1), 0) from runs r where r.client_id = ${cid} and r.kind = 'upload' and r.status = 'done' and r.total > 0 order by r.done_at desc limit 1`);
    case 'redaction_time': return sec(one(`select extract(epoch from (h.at - r0.at)) from runs r
      join lateral (select min(at) AS at from events where run_id = r.id and name = 'run.received') r0 on true
      join lateral (select max(at) AS at from events where run_id = r.id and name = 'cv.identity_hidden') h on true
      where r.client_id = ${cid} and r.hidden_at is not null and r.received_at is not null and r.total > 0 order by r.created_at desc limit 1`));
    case 'shortlist_review': return sec(one(`select extract(epoch from (min(a.at) - m.at)) from events m join events a on a.link_id = m.link_id and a.name = 'review.answered' and a.at >= m.at where m.name = 'link.made' and m.client_id = ${cid} group by m.id, m.at order by m.at desc limit 1`));
    case 'packet_time': return sec(one(`select extract(epoch from (m.at - min(s.at))) from events m join events s on s.job_id = m.job_id and s.name = 'shortlist.changed' and s.at <= m.at where m.name = 'link.made' and m.client_id = ${cid} group by m.id, m.at order by m.at desc limit 1`));
    default: return NaN;
  }
}

export async function stepP3(c: Ctx): Promise<string> {
  const { page } = c;
  await menu(page, 'Operations').click();
  await page.getByRole('link', { name: 'Numbers', exact: true }).click();
  await waitText(page, /Quoted: /, 20000, 'numbers panel');
  const items0 = ((await c.api('GET', '/api/numbers'))).items;
  if (items0.length) await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
  const items = ((await c.api('GET', '/api/numbers'))).items;
  if (c.client.code === 'northwind') { eq('lines for a client with no module', items.filter((i: Json) => i.pick !== 'anchor').length, 0); }
  if (c.client.code !== 'northwind') ok('the panel has lines', items.length >= 1, items.length);
  const rows = page.locator('tbody tr');
  eq('rows on the page', await rows.count(), items.length);

  let measured = 0, notMeasured = 0, projections = 0; const bad: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const row = rows.nth(i);
    const cells = row.locator('td');
    eq(`label of ${it.id}`, (await cells.nth(1).innerText()).trim(), it.label);
    const today = await cells.nth(2).innerText(); const target = await cells.nth(3).innerText(); const run = await cells.nth(4).innerText();
    ok(`${it.id}: today is labelled Quoted`, /Quoted/.test(today), today);
    ok(`${it.id}: target is labelled Target`, /Target/.test(target), target);
    if (it.today.value !== null) eq(`${it.id}: today number`, num(today), Math.round(it.today.value * 1000) / 1000);
    if (it.target.value !== null) eq(`${it.id}: target number`, num(target), Math.round(it.target.value * 1000) / 1000);
    // the projection sits under its own label, never taken for the measured number
    const proj = it.projection?.value != null;
    if (proj) {
      projections++;
      const measuredCell = run.split(/\n/)[0] ?? '';
      ok(`${it.id}: a projection is labelled Projection`, /Projection/.test(run), run);
      ok(`${it.id}: the measured line is not the projection`, !(/Projection/.test(measuredCell)), measuredCell);
    }
    if (it.measured.value === null) {
      notMeasured++;
      ok(`${it.id}: nothing measured says so`, /Not measured/.test(run) && !/\bMeasured\b(?! )/.test(run.replace(/Not measured/g, '')), run);
      continue;
    }
    measured++;
    ok(`${it.id}: the measured number is labelled Measured`, /Measured/.test(run), run);
    // a duration is shown in the unit that fits its size (seconds, minutes, hours, days): read the unit off the page and convert
    const shownNum = num(run);
    const firstLine = run.split(/\n/)[0] ?? '';
    const word = /\b(day|hour|minute|second)s?\b/i.exec(firstLine)?.[1]?.toLowerCase();
    const perShown = word ? (UNIT_SECONDS[word + 's'] ?? 1) : null;
    const perApi = UNIT_SECONDS[it.unit];
    if (perShown !== null && perApi !== undefined) ok(`${it.id}: measured number shown against the panel's value (in ${word}s)`, Math.abs(shownNum * perShown - it.measured.value * perApi) <= 0.005 * perShown + 1e-9, [firstLine, it.measured.value, it.unit]);
    else eq(`${it.id}: measured number shown against the panel's value`, shownNum, Math.round(it.measured.value * 1000) / 1000);
    // recomputed from the stored events
    const again = recompute(c, it);
    const unit = UNIT_SECONDS[it.unit] ?? 1;
    const tol = 2 / unit + 0.00006;
    if (again === null || Number.isNaN(again) || Math.abs(again - it.measured.value) > Math.max(tol, it.measured.value * 0.001)) bad.push(`${it.id}: shown ${it.measured.value}, recomputed ${again}`);
  }
  eq('measured numbers that differ from a recount of the stored events', bad.join('; '), '');
  ok('something was measured in this story', c.client.code === 'northwind' ? items.length === 0 : measured >= 4, { measured, notMeasured });
  return `${items.length} lines (${measured} measured, ${notMeasured} not measured yet, ${projections} with a projection under its own label); today is Quoted and target is Target in every line; each measured number equals a recount from stored events and rows`;
}
