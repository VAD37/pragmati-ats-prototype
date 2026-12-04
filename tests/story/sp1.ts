// P1: the presenter opens the activity log: every step left a line, by run and by stage; only this client shows; no personal data in any event.
import type { Ctx, Json } from './lib.ts';
import { ok, eq, storyJob, waitText, sleep } from './lib.ts';
import { menu } from './ui.ts';
import { manifestRows } from './data.ts';
import { sql } from './s15.ts';
import { scan } from './s17.ts';

// What each step leaves behind, by the event name the product stores for it.
const LEFT: [string, string[]][] = [
  ['1', ['job.made', 'criteria.drafted', 'criteria.confirmed']],
  ['2', ['run.received', 'cv.read', 'run.finished']],
  ['3', ['cv.duplicate_skipped']],
  ['4', ['cv.identity_hidden']],
  ['5', ['cv.scored']],
  ['6', ['budget.changed', 'ai.call_refused']],
  ['7', ['list.filtered']],
  ['9', ['application.decided']],
  ['10', ['tag.set']],
  ['11', ['access.blocked']],
  ['12', ['shortlist.changed', 'share.view_made']],
  ['13', ['link.made', 'message.sent']],
  ['14', ['link.opened', 'review.answered']],
  ['15', ['link.refused', 'link.wrong_password', 'link.taken_back']],
  ['16', ['review.confirmed', 'application.status_changed']],
  ['17', ['person.erased']],
];

type Ev = { at: string; name: string; stage: string | null; run_id: string | null };

export async function stepP1(c: Ctx): Promise<string> {
  const { page } = c;
  const j = await storyJob(c);
  const made = ((await c.api('GET', `/api/events?name=job.made&job_id=${j.id}&limit=1`)).items)[0];
  const from = Date.parse(made?.at ?? '1970-01-01');
  const missing: string[] = [];
  let lines = 0;
  for (const [step, names] of LEFT) {
    if (step === '11' && c.client.code === 'northwind') continue; // step 11 is skipped for the plain client
    for (const n of names) {
      const first = ((await c.api('GET', `/api/events?name=${n}&limit=1`)).items)[0];
      if (!first || Date.parse(first.at) < from) missing.push(`${step}:${n}`); else lines++;
    }
  }
  eq('events a step should have left that are missing from this story', missing.join(', '), '');

  // the page: lines in words, newest first, with who
  await menu(page, 'Activity log').click();
  await page.locator('tbody tr').first().waitFor({ timeout: 20000 });
  const rows = page.locator('tbody tr');
  const shown = await rows.count();
  ok('the log shows lines', shown >= 20, shown);
  const text = (await page.locator('tbody').innerText()).replace(/\s+/g, ' ');
  ok('lines are in words, not event codes', !/\b(cv|link|run|share|review)\.[a-z_]+\b/.test(text), text.slice(0, 200));
  const whoCol = await page.locator('tbody tr td:nth-child(3)').allInnerTexts();
  ok('each line says who did it: a user by name, the system, the AI or a reviewer', whoCol.every(w => w.trim().length > 0), whoCol.slice(0, 4));
  const firstTime = await page.locator('tbody tr td:nth-child(1)').first().innerText();
  ok('the newest line carries a time', firstTime.trim().length > 0, firstTime);

  // by stage: the filter, against the stored stage counts
  const byStage = (await c.api('GET', '/api/activity?by=stage')).items;
  const db = new Map(sql(c, `select stage, count(*) from events where client_id = (select id from clients where code = '${c.client.code}') and stage is not null group by 1`).split(/\r?\n/).filter(Boolean).map((l): [string, string] => [l.split('|')[0] ?? '', l.split('|')[1] ?? '0']));
  for (const s of byStage) eq(`events in stage ${s.stage}: screen route against the database`, s.events, Number(db.get(s.stage) ?? 0));
  const stageSel = page.getByLabel('Stage', { exact: true });
  await stageSel.selectOption({ label: 'Identity hidden' });
  await sleep(1200);
  const idRows = await page.locator('tbody tr').count();
  const idWant = Math.min(50, byStage.find((s: Json) => s.stage === 'identity_hidden')?.events ?? 0);
  eq('rows with the stage "Identity hidden"', idRows, idWant);
  await stageSel.selectOption({ index: 0 });

  // by run: one run only
  const runs = (await c.api('GET', '/api/activity?by=run&limit=5')).items;
  ok('runs are listed with their five stage counts', runs.length > 0 && ['received', 'read', 'identity_hidden', 'screened', 'done'].every(k => k in runs[0]!.stages), runs[0]);
  await page.goto(`${c.base}/activity?run=${runs[0]!.run.id}`);
  await page.locator('tbody tr').first().waitFor({ timeout: 15000 });
  await waitText(page, /One run only/, 10000, 'one run chip');
  const oneRun = await page.locator('tbody tr').count();
  const runEvents = (await c.api('GET', `/api/events?run_id=${runs[0]!.run.id}&limit=50`)).items;
  eq('rows for one run', oneRun, runEvents.length);
  eq('events of that run: the run list against the events', Math.min(50, runs[0]!.events), runEvents.length);

  // only this client and pod
  const mine = Number(sql(c, `select count(*) from events where client_id = (select id from clients where code = '${c.client.code}')`));
  const api = await c.api('GET', '/api/events?limit=1');
  ok('the log never holds more than this client has', api.total <= mine, [api.total, mine]);
  const others = sql(c, `select coalesce(string_agg(id::text, ','), '') from jobs where client_id <> (select id from clients where code = '${c.client.code}')`).split(',').filter(Boolean);
  const listed = ((await c.api('GET', '/api/events?limit=200')).items).filter((e: Json) => e.job_id && others.includes(e.job_id)).length;
  eq('lines about another client\'s jobs', listed, 0);

  // no personal data in a stored event: nothing planted in this client's CVs is in the events table
  const prefix = c.client.fixture === 'bank' ? 'cb-' : 'si-';
  const words = new Set<string>();
  for (const r of manifestRows().values()) {
    if (!r.id.startsWith(prefix)) continue;
    for (const p of r.planted) if (['name', 'email', 'phone', 'id_number', 'profile_link', 'address'].includes(p.kind) && p.value.length >= 7) words.add(p.value);
  }
  const hits = scan(c, [...words], 'events');
  eq('stored events that hold a planted personal detail', hits.join(', '), '');
  return `${lines} event kinds from ${LEFT.length} steps are in the log since the job was made, ${shown} lines on the page in words with who; stage filter and counts equal the database (identity hidden ${idWant}); one run shows ${oneRun} lines; nothing of another client; ${words.size} planted details searched in the events table, 0 found`;
}
