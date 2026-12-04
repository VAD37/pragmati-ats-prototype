// Step 17: erase one person on that person's request. Nothing of them is left in any table, an open link stops showing them, a receipt with numbers only remains.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { menu } from './ui.ts';
import { fold } from './data.ts';
import { sql } from './s15.ts';
import type { Sent } from './s13.ts';

type App = { id: string; card: { name: string; cv_id: string; person_id: string } };
type Answer = { name: string; value: string };

/** Rows of every table that hold any of these words (case ignored, accents kept): "table:n" per hit. Only the client under test: a table with a client_id column is read for that client's rows; the few tables with none are read whole. */
export function scan(c: Ctx, words: string[], only?: string): string[] {
  const BS = String.fromCharCode(92);
  const arr = '{' + words.map(w => `"%${w.split(BS).join(BS + BS).split('"').join(BS + '"')}%"`).join(',') + '}';
  const q = `select it.table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) AS c from %I t where t::text ilike any (%L::text[])%s', table_name, '${arr.replace(/'/g, "''")}', case when exists (select 1 from information_schema.columns k where k.table_schema = 'public' and k.table_name = it.table_name and k.column_name = 'client_id') then ' and t.client_id = (select id from clients where code = ''${c.client.code}'')' else '' end), false, true, '')))[1]::text from information_schema.tables it where table_schema = 'public' and table_type = 'BASE TABLE'${only ? ` and it.table_name = '${only}'` : ''} order by 1`;
  return sql(c, q).split(/\r?\n/).map(l => l.split('|')).filter(p => p.length === 2 && Number(p[1]) > 0).map(p => `${p[0]}:${p[1]}`);
}

export async function step17(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const sent = (c.state.sent);
  const answers = (c.state.answers);
  const apps = (await c.api('GET', `/api/jobs/${j.id}/applications?shortlisted=true&limit=20`)).items;
  const target = apps.find((a: Json) => answers?.find((x: Json) => x.name === a.card.name && x.value === 'no')) ?? apps[apps.length - 1] ?? fail('no shortlisted person to erase');
  const name = target.card.name;
  const personId = target.card.person_id;
  const ascii = fold(name);
  // the same CV held for another job too? every CV of this person
  const cvIds = ((await c.api('GET', `/api/cvs?q=${encodeURIComponent(name)}&limit=20`)).items).filter((x: Json) => x.name === name).map((x: Json) => x.cv_id);
  ok('the person has a CV to erase', cvIds.length >= 1, cvIds);

  // another person's reason names this person (a note, reason or comment of someone else)
  const other = ((await c.api('GET', `/api/jobs/${j.id}/applications?limit=50`)).items).find((a: Json) => a.card.person_id !== personId && !apps.some((s: Json) => s.id === a.id) && a.status !== 'in_review');
  if (other) await c.api('POST', `/api/applications/${other.id}/status`, { status: 'in_review', reason: `Asked after ${name} by phone, same agency, check together` });

  const receipts0 = (await c.api('GET', '/api/erasure-receipts')).total;
  const events0 = (await c.api('GET', '/api/events?name=person.erased&limit=1')).total;
  const holdsBefore = scan(c, [name, personId, ...cvIds]);
  ok('before the erase the database holds the person', holdsBefore.length >= 3, holdsBefore);

  // on the screens: CVs, find the person, quick look, erase
  await menu(page, 'CVs').click();
  await page.getByRole('searchbox', { name: 'Search CVs' }).fill(name);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const card = page.locator('ul.cards li').filter({ hasText: name }).first();
  await card.waitFor({ timeout: 15000 });
  await card.click();
  await page.getByRole('button', { name: 'Erase this person' }).click();
  await page.getByRole('dialog').getByText(`Erase ${name}?`).waitFor();
  const warn = await page.getByRole('dialog').innerText();
  ok('the dialog says what is gone and what stays', /cannot be undone/.test(warn) && /receipt with numbers only/.test(warn), warn.slice(0, 200));
  await page.getByRole('dialog').getByRole('button', { name: 'Erase for good' }).click();
  await page.getByRole('dialog').getByText('The person is gone.').waitFor({ timeout: 30000 });
  const receipt = await page.getByRole('dialog').innerText();
  ok('the receipt on screen holds no name', !receipt.includes(name) && !fold(receipt).includes(ascii), receipt.slice(0, 200));
  ok('the receipt lists rows by table', /CVs/.test(receipt) && /Rows in all/.test(receipt), receipt.slice(0, 300));
  const toReceipts = page.getByRole('dialog').getByRole('link', { name: 'Open receipts' });
  const reached = await toReceipts.click({ timeout: 4000 }).then(() => true, () => false);
  if (!reached) {
    const box = await page.getByRole('dialog').boundingBox();
    fail(`the erase receipt is taller than the screen (${Math.round(box?.height ?? 0)} px in a ${page.viewportSize()?.height} px window) and does not scroll: its buttons "Open receipts" and "Done" cannot be reached`);
  }
  await page.waitForURL(/\/erasures/);
  await sleep(600);
  const rt = await page.locator('main, .page').first().innerText();
  ok('the receipts page shows no name', !rt.includes(name) && !fold(rt).includes(ascii));

  // stored side
  const r = await c.api('GET', '/api/erasure-receipts');
  eq('one more receipt', r.total - receipts0, 1);
  ok('the receipt holds numbers only', !JSON.stringify(r.items[0]).includes(name), r.items[0].counts);
  eq('person.erased events added', ((await c.api('GET', '/api/events?name=person.erased&limit=1')).total) - events0, 1);
  eq('CVs found by name', ((await c.api('GET', `/api/cvs?q=${encodeURIComponent(name)}&limit=20`)).total), 0);
  const left = ((await c.api('GET', `/api/jobs/${j.id}/applications?limit=50`)).items).filter((a: Json) => a.card.person_id === personId).length;
  eq('places on the job left', left, 0);
  let linkNote = '';
  if (sent?.[0]) {
    const gctx = await c.browser.newContext({ locale: 'en-US' });
    const open = await gctx.request.post(c.base + '/api/guest/open', { headers: { 'X-Requested-With': 'app' }, data: { code: sent[0].code, password: sent[0].password } });
    if (open.status() === 204) {
      const list = (await gctx.request.get(c.base + '/api/guest/shortlist', { headers: { 'X-Requested-With': 'app' } }).then(x => x.json()));
      ok('the open link no longer shows the person', !list.items.some((i: Json) => i.label === name), list.items.length);
      linkNote = `, the open link shows ${list.items.length} people`;
    } else linkNote = ', the earlier link no longer opens';
    await gctx.close();
  }
  const holdsAfter = scan(c, [name, personId, ...cvIds]);
  eq('tables that still hold the person (name, id, CV ids)', holdsAfter.join(', '), '');
  const asciiLeft = fold(name) === name.toLowerCase() ? [] : scan(c, [ascii]);
  eq('tables that hold the name without accents', asciiLeft.join(', '), '');
  return `${name} erased from CVs: receipt on screen and on the receipts page with numbers only; before ${holdsBefore.join(' ')} rows held, after 0 in every table (name, person id, ${cvIds.length} CV id); 1 receipt, 1 erased event, 0 found by search, 0 places on the job${linkNote}${other ? '; a reason in another person\'s row that named them is replaced' : ''}`;
}
