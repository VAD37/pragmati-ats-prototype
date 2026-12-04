// Step 16: the recruiter sees the answer in "Needs you", checks it and confirms. Nothing moves before the click.
import type { Ctx, Json } from './lib.ts';
import { fail, ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { menu } from './ui.ts';
import { fold } from './data.ts';
import { evCount } from './s13.ts';

type App = { id: string; status: string; card: { name: string; cv_id: string } };
type Answer = { application_id?: string; name: string; value: string };

export async function step16(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const answers = (c.state.answers) ?? fail('no answers from step 14 in this run: run steps 12 to 14 first');
  const yes = answers.filter((a: Json) => a.value === 'yes').map((a: Json) => a.name);
  const others = answers.filter((a: Json) => a.value !== 'yes').map((a: Json) => a.name);
  const apps = async (): Promise<App[]> => (await c.api('GET', `/api/jobs/${j.id}/applications?shortlisted=true&limit=20`)).items;
  const before = await apps();
  const status = (list: App[], n: string): string => list.find(a => a.card.name === n)?.status ?? '?';
  const cvOf = async (a: App): Promise<string> => { const t = await c.api('GET', `/api/cvs/${a.card.cv_id}/text`); return JSON.stringify(t); };
  const cvBefore = new Map<string, string>();
  for (const a of before) cvBefore.set(a.card.name, await cvOf(a));
  const dupBefore = await dupEvents(c, j.id);
  const movedBefore = await evCount(c, 'application.status_changed', j.id);
  const confirmedBefore = await evCount(c, 'review.confirmed', j.id);
  // Silico: the other pod (EU) can still find the people before the confirm
  const wall = c.client.code === 'silico' ? await podWall(c, yes.map((n: string) => before.find(a => a.card.name === n)?.card.cv_id ?? '')) : null;
  if (wall) eq('people the other pod finds before the confirm', wall.before, yes.length);

  // "Needs you" on the home page
  await menu(page, 'Home').click();
  const line = page.locator('li.need').filter({ hasText: j.title }).filter({ hasText: `${yes.length} yes, ${answers.filter((a: Json) => a.value === 'hold').length} hold, ${answers.filter((a: Json) => a.value === 'no').length} no` }).first();
  await line.waitFor({ timeout: 20000 });
  const lineText = (await line.innerText()).replace(/\s+/g, ' ');
  ok('the line says who answered, for which job, and the counts', /answered for/.test(lineText) && /5 of 5 people/.test(lineText), lineText);
  await line.getByRole('link').click();
  await page.getByRole('heading', { name: /^Answer from / }).waitFor();
  const check = await page.locator('main, .page').first().innerText();
  for (const a of answers) ok(`the answer of ${a.name} shows with its comment`, check.includes(a.name) && /Story comment \d from the reviewer/.test(check));
  const rule = (await page.locator('section.check p').first().innerText()).replace(/\s+/g, ' ');
  const stageRe = c.client.fixture === 'bank' ? /ready for hr/i : /interview/i;
  ok('the screen names the next stage', stageRe.test(rule), rule);
  const btn = page.getByRole('button', { name: /^Confirm: move/ });
  ok(`the button says how many move (${yes.length})`, new RegExp(`move ${yes.length} (person|people) to`).test(await btn.innerText()), await btn.innerText());

  // nothing has moved yet
  const mid = await apps();
  for (const a of before) eq(`status of ${a.card.name} before the click`, status(mid, a.card.name), a.status);
  eq('status events before the click', (await evCount(c, 'application.status_changed', j.id)) - movedBefore, 0);

  // the click
  await btn.click();
  const done = await waitText(page, /Confirmed\. 2 moved to/, 20000, 'the confirm line');
  ok('the line names the stage and the counts', stageRe.test(done) && /2 on hold|1 on hold/.test(done) || /on hold/.test(done), done.slice(0, 200));
  await sleep(800);
  const after = await apps();
  for (const n of yes) ok(`${n} moved on`, status(after, n) === 'moved_on', status(after, n));
  for (const n of others) eq(`${n} stays where they were`, status(after, n), status(before, n));
  const moved = (await evCount(c, 'application.status_changed', j.id)) - movedBefore;
  eq('status events after the click', moved, yes.length);
  const evs = (await c.api('GET', `/api/events?name=application.status_changed&job_id=${j.id}&limit=${yes.length}`)).items;
  ok('each status event carries the recruiter role', evs.every((e: Json) => !!e.actor_role && e.actor_kind === 'user'), evs[0]);
  ok('each status event names its link', evs.every((e: Json) => !!e.link_id || JSON.stringify(e.details).includes('link')), evs[0]);
  eq('confirm events', (await evCount(c, 'review.confirmed', j.id)) - confirmedBefore, 1);

  // the CV itself is unchanged and no duplicate check ran
  for (const a of after) eq(`the CV of ${a.card.name} is unchanged`, fold(await cvOf(a)) === fold(cvBefore.get(a.card.name) ?? ''), true);
  eq('duplicate checks run by the confirm', (await dupEvents(c, j.id)) - dupBefore, 0);

  // Silico: a module hides each accepted person from the other pods
  let wallNote = '';
  if (wall) {
    const w = await podWall(c, yes.map((n: string) => before.find(a => a.card.name === n)?.card.cv_id ?? ''));
    eq('people the other pod finds after the confirm', w.after, 0);
    wallNote = `; the other pod finds ${wall.before} before and 0 after`;
  }
  void evs;
  return `Needs you line "${lineText.slice(0, 90)}"; nothing moved before the click (${before.length} statuses, 0 events); confirm moved ${yes.length} (${yes.join(', ')}), ${others.length} stay; stage named; ${moved} status events with role, 1 confirm event, CVs unchanged, 0 duplicate checks${wallNote}`;
}

async function dupEvents(c: Ctx, jobId: string): Promise<number> {
  const a = (await c.api('GET', `/api/events?name=cv.duplicate_skipped&job_id=${jobId}&limit=1`)).total;
  const b = (await c.api('GET', `/api/events?name=cv.merged&job_id=${jobId}&limit=1`)).total;
  return a + b;
}

/** How many of these CVs (the ones on this story's job) a recruiter of the other pod can open. The person may also sit on a job of that pod, so the CV itself is asked for, not the name. Leaves that recruiter's session signed in. */
async function podWall(c: Ctx, cvIds: string[]): Promise<{ before: number; after: number }> {
  await c.api('POST', '/api/session', { user_code: 'u_si_recruiter_eu' });
  let n = 0;
  for (const id of cvIds) n += await c.api('GET', `/api/cvs/${id}`).then(() => 1, () => 0);
  await c.signIn();
  return { before: n, after: n };
}
