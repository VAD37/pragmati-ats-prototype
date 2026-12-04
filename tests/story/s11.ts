// Step 11: someone who should not see: a branch manager searches executive pay (bank); a recruiter in the EU pod looks for a person fenced to the US pod (Silico).
import type { Ctx, Json } from './lib.ts';
import { Skip, ok, eq, waitText, sleep } from './lib.ts';
import { menu } from './ui.ts';
import { PEOPLE } from './data.ts';

type Who = { user: string; searches: string[]; hiddenName: string; control?: { user: string; search: string } };

export async function step11(c: Ctx): Promise<string> {
  const { page } = c;
  if (c.client.code === 'northwind') throw new Skip('the plain client keeps no pay band and no pod fence');
  const bank = c.client.fixture === 'bank';
  const hidden = PEOPLE[c.client.fixture].fenced;
  const who: Who = bank
    ? { user: 'u_cb_branchmgr_bao', searches: ['Giám đốc Khối Nguồn vốn', hidden, 'regulatory capital'], hiddenName: hidden, control: { user: 'u_cb_hrdir_thao', search: hidden } }
    : { user: 'u_si_recruiter_eu', searches: [hidden, 'whitfieldrachel87@postbox.example', 'Go PostgreSQL'], hiddenName: hidden, control: { user: 'u_si_recruiter_us', search: hidden } };

  const blockedNow = async (): Promise<number> => (await c.api('GET', '/api/events?name=access.blocked&limit=1')).total;
  const blocked0 = await blockedNow();
  // sign in for this person (the sign-in page lists one person per client; the session route takes any user of the client)
  await c.api('POST', '/api/session', { user_code: who.user });
  await page.goto(c.base + '/');
  await menu(page, 'CVs').click();
  let searches = 0; let expected = 0;
  for (const q of who.searches) {
    const b0 = await blockedNow();
    await page.getByRole('searchbox', { name: 'Search CVs' }).fill(q);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.waitForTimeout(1200);
    const byPage = (await blockedNow()) - b0;
    const cards = await page.locator('ul.cards').allInnerTexts();
    const txt = cards.join(' | ');
    ok(`search "${q}" lists nobody named ${hidden}`, !txt.includes(hidden), txt.slice(0, 200));
    if (q === who.searches[0] || q === hidden) {
      await waitText(page, /No CVs found for/, 10000, `plain message for "${q}"`);
      ok('the page lists no CV', txt === '', txt.slice(0, 100));
    }
    searches++;
    const b1 = await blockedNow();
    const api = await c.api('GET', `/api/cvs?q=${encodeURIComponent(q)}&limit=50`);
    const byApi = (await blockedNow()) - b1;
    // one search leaves one blocked-access event or none; the page and the step's own call make the same search, so the same count each
    ok(`the page's search for "${q}" left at most one blocked-access event`, byPage === 0 || byPage === 1, byPage);
    eq(`blocked-access events of the step's own search for "${q}" (the page's count)`, byApi, byPage);
    if (q === who.searches[0] || q === hidden) eq(`blocked-access events of the search for "${q}"`, byPage, 1);
    expected += byPage + byApi;
    ok(`rows returned for "${q}" hold nobody named ${hidden}`, !(api.items).some((x: Json) => x.name === hidden), api.total);
    if (q === who.searches[0] || q === hidden) eq(`rows returned for "${q}"`, api.total, 0);
  }
  // the control: the person who may see finds the person
  let controlNote = '';
  if (who.control) {
    await c.api('POST', '/api/session', { user_code: who.control.user });
    await page.goto(c.base + '/cvs');
    await page.getByRole('searchbox', { name: 'Search CVs' }).fill(who.control.search);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await waitText(page, new RegExp(hidden), 15000, 'the person who may see finds them');
    controlNote = ', the person who may see finds them';
  }
  // back with the recruiter: the blocked searches are events
  await c.signIn();
  await sleep(500);
  const blocked1 = ((await c.api('GET', '/api/events?name=access.blocked&limit=50')));
  const added = blocked1.total - blocked0;
  eq('blocked-access events added by the searches (page and own call, one each per blocked search)', added, expected);
  ok('at least the two searches for the person left an event each time', added >= 4, added);
  ok('the events hold no personal data', !blocked1.items.slice(0, added).some((e: Json) => JSON.stringify(e.details).includes(hidden)));
  return `${searches} searches as ${who.user}: 0 rows with ${hidden}, plain "No CVs found" message, ${added} blocked-access events, no name in them${controlNote}`;
}
