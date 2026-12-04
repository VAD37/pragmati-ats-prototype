// Step 4: identity is hidden before any AI call; the activity log says which kinds of detail were replaced, per CV.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, allItems } from './lib.ts';
import { plantedOf, fold } from './data.ts';
import { menu } from './ui.ts';

const KINDS = ['name', 'name_ascii', 'email', 'phone', 'id_number', 'profile_link'];

export async function step4(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const runs = ((await c.api('GET', `/api/runs?job_id=${j.id}&kind=upload&limit=100`)).items);
  ok('runs of step 2 exist', runs.length === (c.client.code === 'northwind' ? 1 : 7), runs.length);

  // one event per CV read, with counts by kind; the AI sees the masked text only
  let cvs = 0; let scanned = 0; const left: string[] = []; const kinds = new Set<string>();
  for (const r of runs) {
    const ev = await allItems(c, `/api/events?run_id=${r.id}`);
    const hidden = ev.filter((e: Json) => e.name === 'cv.identity_hidden');
    const read = ev.filter((e: Json) => e.name === 'cv.read');
    eq(`identity-hidden events equal CVs read in run ${r.id.slice(0, 8)}`, hidden.length, read.length);
    const items = (await allItems(c, `/api/runs/${r.id}/items`)).filter((i: Json) => i.outcome === 'ok' && i.cv);
    const reading = items.filter((i: Json) => hidden.some((h: Json) => h.item_no === i.no));
    eq(`CVs read in run ${r.id.slice(0, 8)} each have one hidden event`, reading.length, hidden.length);
    for (const h of hidden) {
      cvs++;
      for (const k of ['name', 'email', 'phone', 'id_number', 'link', 'address']) if (typeof h.details[k] !== 'number') fail(`event of item ${h.item_no} has no count for ${k}`);
      for (const k of Object.keys(h.details)) if (typeof h.details[k] === 'number' && h.details[k] > 0) kinds.add(k);
      eq(`mask scan of item ${h.item_no}`, h.details.scan_ok, true);
    }
    // a scan of what is sent to the AI (the masked text) for every planted name, phone, email, ID number and link
    for (const it of reading) {
      const planted = plantedOf(it.cv.file_name).filter(p => KINDS.includes(p.kind));
      if (!planted.length) continue;
      const t = (await c.api('GET', `/api/cvs/${it.cv.id}/text?view=masked`));
      const text = t.pages.flatMap((p: Json) => p.lines.map((l: Json) => l.text)).join('\n');
      const f = fold(text); const digits = text.replace(/\D/g, '');
      for (const p of planted) {
        const v = fold(p.value);
        const hit = p.kind === 'phone' || p.kind === 'id_number' ? (() => { const d = p.value.replace(/\D/g, '').replace(/^84/, '').replace(/^0/, ''); return d.length >= 8 && digits.includes(d); })() : f.includes(v);
        scanned++;
        if (hit) left.push(`${it.cv.file_name}:${p.kind}`);
      }
    }
  }
  ok('CVs were read in the story runs', cvs > 0, cvs);
  eq('planted details left in what the AI is sent', left.length, 0);
  ok('the planted names, emails and phones were replaced (counted by kind)', ['name', 'email', 'phone'].every(k => kinds.has(k)), [...kinds]);

  // the activity log says it, per CV
  await menu(page, 'Activity log').click();
  await page.getByLabel('Stage', { exact: true }).selectOption({ label: 'Identity hidden' });
  const txt = await waitText(page, /Hidden before the AI: /, 15000, 'activity log lines');
  const rows = (txt.match(/Hidden before the AI: [^\n]+/g) ?? []);
  ok('log lines say which kinds were replaced', rows.length > 0 && rows.every(r => /\d+ (names?|emails?|phones?|ID numbers?|profile links?|addresses|addresses?|employers?)/.test(r) || /nothing/i.test(r)), rows.slice(0, 3));
  void fail;
  return `${cvs} CVs read, ${cvs} identity-hidden events with counts by kind (${[...kinds].join(', ')}), ${scanned} planted details scanned in the masked text, 0 left, log shows ${rows.length} lines`;
}
