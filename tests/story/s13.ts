// Step 13: pick who checks the shortlist and what the link shows; send it. A short link and a random password, shown once, in two messages.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { menu } from './ui.ts';
import { openJobList } from './s05.ts';
import { linkLevelOf } from './s12.ts';

export type Sent = { label: string; level: string; url: string; password: string; code: string };
const LEVEL_WORD: Record<string, string> = { masked: 'Masked', anonymous: 'Anonymous', original: 'Original' };

/** From the job page: Send for review, pick the level the client sends, send; read the link and the password shown once. */
export async function sendForReview(c: Ctx): Promise<Sent[]> {
  const { page } = c;
  await openJobList(c);
  await page.getByRole('button', { name: /^Send (updated )?shortlist/ }).first().click();
  const dlg = page.getByRole('dialog');
  await dlg.getByText('Who gets it').waitFor();
  // the reviewers come filled in from the unit's review route; set what each one sees
  const want = LEVEL_WORD[linkLevelOf(c)] ?? 'Masked';
  const selects = dlg.locator('select').filter({ has: page.locator('option', { hasText: want }) });
  for (let i = 0; i < (await selects.count()); i++) {
    const s = selects.nth(i);
    const opts = await s.locator('option').allInnerTexts();
    if (opts.some(o => o.includes(want))) await s.selectOption({ label: opts.find(o => o.includes(want))});
  }
  await dlg.getByRole('button', { name: /^Send to \d+ (person|people)$/ }).click();
  await dlg.getByRole('heading', { name: /^Sent to / }).waitFor({ timeout: 30000 });
  const blocks = dlg.locator('.secret');
  await blocks.first().waitFor({ timeout: 15000 });
  await sleep(300);
  const out: Sent[] = [];
  for (let i = 0; i < (await blocks.count()); i++) {
    const b = blocks.nth(i);
    const label = (await b.locator('.secret-h b').innerText()).trim();
    const level = (await b.locator('.secret-h .hint').innerText()).trim();
    const vals = await b.locator('.secret-v').allInnerTexts();
    const url = (vals[0] ?? '').trim(); const password = (vals[1] ?? '').trim();
    out.push({ label, level, url, password, code: url.split(/#|\/r\//).pop() ?? '' });
  }
  await dlg.getByRole('button', { name: 'Done' }).click();
  return out;
}

export async function step13(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const level = linkLevelOf(c);
  const boxBefore = await messageCount(c);
  const linksBefore = ((await c.api('GET', `/api/links?job_id=${j.id}`)).items).length;
  c.state.openedBefore = await evCount(c, 'link.opened', j.id);
  c.state.answeredBefore = await evCount(c, 'review.answered', j.id);
  const sent = await sendForReview(c);
  ok('at least one reviewer got a link', sent.length >= 1, sent.length);
  c.state.sent = sent;
  for (const s of sent) {
    eq(`level shown for ${s.label}`, s.level, LEVEL_WORD[level]);
    ok(`a short link for ${s.label}`, /\/r\/#?[A-Za-z0-9_-]{6,}/.test(s.url) && s.url.length < 80, s.url);
    ok(`a random password for ${s.label}`, s.password.length >= 8, s.password.length);
  }
  ok('every password differs', new Set(sent.map(s => s.password)).size === sent.length);

  // the stored link: its level and end time; the password and the code are in no answer
  const all = (await c.api('GET', `/api/links?job_id=${j.id}&limit=50`)).items;
  eq('links stored for this send', all.length - linksBefore, sent.length);
  const links = all.slice(0, sent.length);
  const raw = JSON.stringify(links);
  for (const s of sent) ok('neither the password nor the link code is kept readable', !raw.includes(s.password) && !raw.includes(s.code), s.label);
  for (const l of links) {
    eq('stored level', l.level, level);
    ok('an end time', Date.parse(l.ends_at) > Date.now(), l.ends_at);
    const h = (Date.parse(l.ends_at) - Date.parse(l.sent_at)) / 3600000;
    ok('the link lasts the 72 hours the client sets', Math.abs(h - 72) < 1, h);
  }
  const evs = ((await c.api('GET', `/api/events?job_id=${j.id}&limit=100`)).items);
  const made = evs.filter((e: Json) => /^link\.(made|sent)$/.test(e.name));
  ok('a link-made event with its level and end time', made.length >= sent.length && made.every((e: Json) => e.details.level === level && !!e.details.ends_at), made.map((e: Json) => [e.name, e.details]));
  ok('no file was exported or emailed', !evs.some((e: Json) => /export|email/.test(e.name)));

  // two separate messages in the sender's own message box
  await menu(page, 'Links').click();
  const boxAfter = await messageCount(c);
  eq('messages added to the message box (a link and a password per reviewer)', boxAfter - boxBefore, sent.length * 2);
  const txt = await waitText(page, /Link message/, 15000, 'message box on the Links page');
  ok('the box holds a link message and a password message', /Password message/.test(txt));

  // the Waiting list: per reviewer: sent, opened, answered, when it ends
  // the Links page is a list of rows (overhaul): one row per link, its facts in words instead of table columns
  const row = page.locator('.lk-rows > li').filter({ hasText: j.title }).first();
  const rt = (await row.innerText()).replace(/\s+/g, ' ');
  ok('the Links page lists the link, state Waiting, with its end', /Waiting/.test(rt) && /not opened/i.test(rt), rt);
  for (const [h, re] of [['Reviewer', new RegExp(sent[0]?.label.split(',')[0] ?? '.')], ['Sent', /sent \d/], ['Opened', /not opened|opened /], ['Answered', /\d+ of \d+ answered/], ['Ends', /ends \d/]] as const) ok(`the Links page row shows ${h}`, re.test(rt), rt);
  await sleep(0);
  void fail;
  return `${sent.length} link(s) at the ${level} level to ${sent.map(s => s.label).join(', ')}; link and password shown once; ${sent.length * 2} messages in the box; stored link holds neither password nor code; Waiting list shows sent, opened, answered, ends`;
}

/** How many messages the sender's box holds, read from the Links page's message box. */
export async function messageCount(c: Ctx): Promise<number> {
  const r = await c.bctx.request.fetch(c.base + '/mock/messages', { headers: { 'X-Requested-With': 'app' } });
  if (!r.ok()) return 0;
  try { const d = (await r.json()); return (d.items ?? d.messages ?? []).length; } catch { return 0; }
}

/** How many stored events of one name this job has. */
export async function evCount(c: Ctx, name: string, jobId: string): Promise<number> {
  return (await c.api('GET', `/api/events?name=${name}&job_id=${jobId}&limit=1`)).total;
}
