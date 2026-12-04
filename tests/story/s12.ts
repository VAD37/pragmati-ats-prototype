// Step 12: add five people to the job's shortlist; hide identity with one click.
import type { Ctx } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { manifestRows, fold } from './data.ts';
import type { ManifestRow } from './data.ts';
import { openJobList } from './s05.ts';

export const levelOf = (c: Ctx): 'masked' | 'anonymous' => (c.client.fixture === 'bank' ? 'masked' : 'anonymous');
/** The level the client sends a shortlist at: Silico's module sets the anonymous level; the bank and a client with no module send it masked. */
export const linkLevelOf = (c: Ctx): 'masked' | 'anonymous' => (c.client.code === 'silico' ? 'anonymous' : 'masked');
const word = (l: string): string => (l === 'masked' ? 'Masked' : 'Anonymous');

/** CVs of this client's tracked set by folded name, so a shortlisted person can be scanned for the details planted in their CV. */
export function knownPeople(c: Ctx): Map<string, ManifestRow> {
  const out = new Map<string, ManifestRow>();
  const prefix = c.client.fixture === 'bank' ? 'cb-' : 'si-';
  for (const r of manifestRows().values()) {
    if (!r.id.startsWith(prefix)) continue;
    for (const p of r.planted) if (p.kind === 'name' || p.kind === 'name_ascii') out.set(fold(p.value), r);
  }
  return out;
}

export async function step12(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  await openJobList(c);
  const known = knownPeople(c);
  const level = levelOf(c);
  // a rerun on the same stack starts from an empty shortlist
  for (const a of (await c.api('GET', `/api/jobs/${j.id}/applications?shortlisted=true&limit=50`)).items) await c.api('PUT', `/api/applications/${a.id}/shortlist`, { on: false });
  await openJobList(c);

  // five people from the list whose CV carries planted details
  const names = await page.locator('ul.cvlist li .cv-l1 b').allInnerTexts();
  const pick = names.filter(n => known.has(fold(n.trim()))).slice(0, 5);
  eq('people on the first page whose CV carries planted details', pick.length, 5);
  const cost0 = (await c.api('GET', '/api/cost')).spent_usd;
  for (const n of pick) {
    await page.locator('ul.cvlist li').filter({ has: page.locator('.cv-l1 b', { hasText: n }) }).first().getByRole('button', { name: `Add ${n} to the shortlist` }).click();
    await sleep(400);
  }
  await waitText(page, /5\s+people on the shortlist/, 10000, 'shortlist count');

  // one click hides identity at the level this client sends
  const seg = page.getByRole('button', { name: word(level), exact: true });
  if (await seg.count() && (await seg.first().getAttribute('aria-pressed')) !== 'true') await seg.first().click();
  await page.getByRole('button', { name: 'Hide identity' }).click();
  const done = await waitText(page, new RegExp(`Identity hidden for 5 people at the ${word(level)} level`), 90000, 'hide identity');
  ok('nobody is held back', !/held back/.test(done));
  const view = await c.api('GET', `/api/jobs/${j.id}/shortlist?level=${level}`);
  eq('people the reviewer would see', view.total, 5);
  eq('people held back', view.missing, 0);

  // a scan finds none of the planted details left at that level; the original stays stored
  const apps = (await c.api('GET', `/api/jobs/${j.id}/applications?shortlisted=true&limit=20`)).items;
  eq('shortlisted applications', apps.length, 5);
  const hideKinds = level === 'masked' ? ['phone', 'id_number', 'pay'] : ['name', 'name_ascii', 'email', 'phone', 'id_number', 'profile_link', 'employer'];
  let scanned = 0; const left: string[] = [];
  for (const a of apps) {
    const mf = known.get(fold(a.card.name.trim()));
    const sv = await c.api('GET', `/api/applications/${a.id}/shared-view?level=${level}`);
    const text = JSON.stringify(sv); const f = fold(text); const digits = text.replace(/\D/g, '');
    for (const p of mf?.planted ?? []) {
      if (!hideKinds.includes(p.kind)) continue;
      scanned++;
      const hit = ['phone', 'id_number', 'pay'].includes(p.kind) ? (() => { const d = p.value.replace(/\D/g, '').replace(/^84/, '').replace(/^0/, ''); return d.length >= 8 && digits.includes(d); })() : f.includes(fold(p.value));
      if (hit) left.push(`${a.card.name}:${p.kind}`);
    }
    if (level === 'masked') ok(`the name shows for ${a.card.name} at the masked level`, fold(text).includes(fold(a.card.name)) || fold(String(sv.label)).includes(fold(a.card.name)));
    else ok(`the name is gone for ${a.card.name} at the anonymous level`, !fold(text).includes(fold(a.card.name)));
    const original = await c.api('GET', `/api/cvs/${a.card.cv_id}/text`);
    ok(`the original CV of ${a.card.name} is still stored`, original.pages.length > 0);
  }
  eq('planted details left at the level', left.join(', '), '');
  const ev = ((await c.api('GET', `/api/events?name=share.view_made&job_id=${j.id}&limit=50`)).items);
  ok('one event per CV', ev.length >= 5, ev.length);
  const cost1 = (await c.api('GET', '/api/cost')).spent_usd;
  eq('AI cost added by hiding identity', Math.round((cost1 - cost0) * 1e6), 0);
  if (!(await page.getByRole('button', { name: 'Before and after' }).count())) fail('no "Before and after" view');
  return `5 people shortlisted (count shows 5), identity hidden in one click at the ${level} level, ${scanned} planted details scanned, 0 left, ${ev.length} view events, 0 AI cost, originals stored`;
}
