// Step 15: anyone with a bad link: a wrong password 5 times, a link past its 72 hours, a link the recruiter took back. Refused each time, in plain words.
import { execSync, execFileSync } from 'node:child_process';
import type { BrowserContext, Page } from '../ux/node_modules/playwright/index.js';
import type { Ctx } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { menu } from './ui.ts';
import { sendForReview } from './s13.ts';
import type { Sent } from './s13.ts';
import { linkUrl } from './s14.ts';

/** Run SQL on this stack's database: the only way to make a link 72 hours old. STORY_SQL_CMD reads the SQL on stdin; the local stack has a default. */
export function sql(c: Ctx, q: string): string {
  const env = process.env.STORY_SQL_CMD;
  if (env) return execSync(env, { input: q, encoding: 'utf8' }).trim();
  if (!/^http:\/\/localhost:8095/.test(c.base)) fail('no way to age a link past 72 hours here: set STORY_SQL_CMD to a command that runs SQL on this database from stdin');
  return execFileSync('docker', ['exec', '-i', 'stories-db-1', 'sh', '-c', 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA'], { input: q, encoding: 'utf8' }).trim();
}

const HEADERS = { 'X-Requested-With': 'app' };
type Ev = { name: string; link_id: string | null; details: { reason?: string }; actor_kind: string };

async function guestPage(c: Ctx, s: Sent): Promise<{ g: Page; gctx: BrowserContext }> {
  const gctx = await c.browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'en-US' });
  const g = await gctx.newPage();
  await g.goto(linkUrl(c, s.url));
  await g.getByLabel('Password', { exact: true }).waitFor();
  return { g, gctx };
}

async function tryPassword(g: Page, pw: string): Promise<string> {
  await g.getByLabel('Password', { exact: true }).fill(pw);
  let said = '';
  // the node slows quick repeats down ("Too many tries just now. Try again in 5 seconds."): wait, press again
  for (let i = 0; i < 4; i++) {
    await g.getByRole('button', { name: 'Open the shortlist', exact: true }).click();
    // a refused try shows a message under the box; a locked, ended or taken-back link shows the closed card (heading + line) in place of the box
    await g.locator('#g-pw-msg, .g-msg.bad, .g-closed').first().waitFor({ timeout: 15000 });
    await sleep(250);
    said = ((await g.locator('.g-closed').first().innerText().catch(() => '')) || (await g.locator('#g-pw-msg').first().innerText().catch(() => '')) || (await g.locator('.g-msg.bad').first().innerText())).trim();
    if (!/Too many tries/.test(said)) break;
    await sleep(6500);
  }
  return said;
}

export async function step15(c: Ctx): Promise<string> {
  const j = await storyJob(c);
  const events = async (): Promise<Ev[]> => (await c.api('GET', `/api/events?job_id=${j.id}&limit=200`)).items;
  const count = (evs: Ev[], name: string, reason?: string): number => evs.filter(e => e.name === name && (!reason || e.details.reason === reason)).length;
  const e0 = await events();

  const a = (await sendForReview(c))[0]!, b = (await sendForReview(c))[0]!, d = (await sendForReview(c))[0]!;

  // 1. five wrong passwords
  const A = await guestPage(c, a);
  const said: string[] = [];
  for (let i = 1; i <= 5; i++) said.push(await tryPassword(A.g, `wrong-password-${i}-x`));
  ok('tries 1 to 4 say the link or password did not work', said.slice(0, 4).every(m => /did not work/.test(m)), said);
  ok('the 5th try says the link is locked', /locked/.test(said[4] ?? ''), said[4]);
  ok('after the 5th try the closed card shows and there is no password box', (await A.g.locator('.g-closed').isVisible()) && (await A.g.getByLabel('Password', { exact: true }).count()) === 0);
  const rr = await A.gctx.request.post(c.base + '/api/guest/open', { headers: HEADERS, data: { code: a.code, password: a.password } });
  eq('the right password after 5 wrong ones: status', rr.status(), 403);
  const right = String(((await rr.json())).error.message);
  ok('the right password after 5 wrong ones is refused: locked', /locked/.test(right), right);
  ok('the messages are plain: no code, no stack', said.concat(right).every(m => m.length < 160 && !/error|exception|traceback|\b[0-9a-f]{8}-/i.test(m)), said);
  const listA = await gListRows(A.gctx, c);
  eq('rows returned for the locked link', listA, 0);
  await A.gctx.close();

  // 2. a link past its 72 hours
  const links = (await c.api('GET', `/api/links?job_id=${j.id}&limit=50`)).items;
  // newest first: the third link (d), the second (b), the first (a)
  const lb2 = links[1];
  const hours = (Date.parse(lb2.ends_at) - Date.parse(lb2.sent_at)) / 3600000;
  ok('a link made with the default lasts 72 hours', Math.abs(hours - 72) < 1, hours);
  sql(c, `update links set sent_at = now() - interval '73 hours', ends_at = now() - interval '1 hour' where id = '${lb2.id}'`);
  const B = await guestPage(c, b);
  const ended = await tryPassword(B.g, b.password);
  ok('an ended link says it has ended', /ended/.test(ended), ended);
  eq('rows returned for the ended link', await gListRows(B.gctx, c), 0);
  await B.gctx.close();

  // 3. a link the recruiter took back: open, then take back, then try again
  const D = await guestPage(c, d);
  await D.g.getByLabel('Password', { exact: true }).fill(d.password);
  await D.g.getByRole('button', { name: 'Open the shortlist', exact: true }).click();
  await waitText(D.g, /0\/5 answered/, 20000, 'the third link opens');
  await menu(c.page, 'Links').click();
  const row = c.page.locator('.lk-rows > li').filter({ hasText: j.title }).filter({ has: c.page.getByRole('button', { name: /^Take back the link/ }) }).first();
  await row.getByRole('button', { name: /^Take back the link/ }).click();
  await c.page.getByRole('dialog').getByRole('button', { name: 'Take back', exact: true }).click();
  await waitText(c.page, /Link taken back/, 10000, 'taken back toast');
  await sleep(500);
  const open = await D.gctx.request.get(c.base + '/api/guest/shortlist', { headers: HEADERS });
  eq('the open page after take back: status', open.status(), 403);
  ok('the open page returns no person after take back', !JSON.stringify(await open.json().catch(() => ({}))).includes('"card"'));
  await D.g.reload();
  const gone = await D.g.locator('body').innerText();
  ok('the reviewer sees that the link was taken back, or must type the password again', /taken (this link )?back|type the password again|Open the shortlist/i.test(gone), gone.slice(0, 200));
  const D2 = await guestPage(c, d);
  const back = await tryPassword(D2.g, d.password);
  ok('a taken-back link says the recruiter took it back', /Link taken back|closed it/.test(back), back);
  eq('rows returned for the taken-back link', await gListRows(D2.gctx, c), 0);
  await D.gctx.close(); await D2.gctx.close();

  // the recruiter's list and the stored refusals
  await sleep(600);
  const e1 = await events();
  const dl = (name: string, reason?: string): number => count(e1, name, reason) - count(e0, name, reason);
  eq('link.refused events with reason locked (5th try and the right one after)', dl('link.refused', 'locked'), 2);
  eq('link.refused events with reason ended', dl('link.refused', 'ended'), 1);
  eq('link.refused events with reason taken_back', dl('link.refused', 'taken_back'), 1);
  eq('wrong-password events', dl('link.wrong_password'), 5);
  ok('the refusal events hold no password', !JSON.stringify(e1).includes('wrong-password-1-x') && !JSON.stringify(e1).includes(a.password));
  await menu(c.page, 'Links').click();
  const rows = (await c.page.locator('.lk-rows > li').filter({ hasText: j.title }).allInnerTexts()).join('\n');
  for (const st of ['Locked', 'Ended', 'Taken back']) ok(`the Links page shows a link as ${st}`, rows.includes(st), rows.slice(0, 200));
  return `5 wrong passwords: tries 1-4 "did not work", 5th and the right one "locked"; a link past 72 hours ("ended"); a link taken back; each refused in plain words, 0 rows returned, events locked 2, ended 1, taken back 1, wrong password 5; the Links page shows Locked, Ended, Taken back`;
}

async function gListRows(gctx: BrowserContext, c: Ctx): Promise<number> {
  const r = await gctx.request.get(c.base + '/api/guest/shortlist', { headers: HEADERS });
  if (r.status() === 200) return ((await r.json())).items.length;
  const body = JSON.stringify(await r.json().catch(() => ({})));
  return /"items"|"card"|"label"/.test(body) ? 1 : 0;
}
