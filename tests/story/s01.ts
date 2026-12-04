// Step 1: make a job from pasted text, from a template and from a file; check the criteria, edit them, confirm.
import fs from 'node:fs';
import path from 'node:path';
import type { Ctx, Json } from './lib.ts';
import { ROOT, fail, ok, eq, waitText, bodyText, sleep } from './lib.ts';
import { pickOption, menu } from './ui.ts';

export function jobText(c: Ctx, stamp: string): string {
  return fs.readFileSync(path.join(ROOT, 'fixtures', 'jobs', c.client.jobFile), 'utf8').trim() + `\n\nStory run ${stamp}.\n`;
}

async function openNewJob(c: Ctx): Promise<void> {
  const { page } = c;
  await menu(page, 'Jobs').click();
  await page.getByRole('link', { name: 'New job' }).or(page.getByRole('button', { name: 'New job' })).first().click();
  await page.getByRole('button', { name: /Pasted text/ }).waitFor();
}
async function pickPlace(c: Ctx, re: RegExp): Promise<string> {
  const sel = c.page.locator('select.input').first();
  await sel.waitFor();
  return pickOption(sel, re, 'unit or position');
}

/** New job, "Pasted text": the unit or position, the text, the title, Create job. Returns once the job page is open. */
export async function newJobFromText(c: Ctx, title: string, text: string, place: RegExp): Promise<string> {
  const { page } = c;
  await openNewJob(c);
  await page.getByRole('button', { name: /Pasted text/ }).click();
  const where = await pickPlace(c, place);
  await page.getByLabel('Job text').fill(text);
  await page.getByLabel('Job title').fill(title);
  await page.getByRole('button', { name: 'Create job' }).click();
  await page.waitForURL(/\/jobs\/[0-9a-f-]{36}/, { timeout: 20000 }).catch(async () => {
    const said = (await page.locator('.field-msg.bad, [role=alert], [class*="bad"], [class*="error"]').allInnerTexts()).join(' / ');
    fail(`the form did not make the job: ${said || 'no message on the page'}`);
  });
  return where;
}
/** New job, "Upload a file instead": the job text is a PDF or Word file from fixtures/jobs. Returns once the criteria are drafted. */
export async function newJobFromFile(c: Ctx, title: string, file: string, place: RegExp): Promise<string> {
  const { page } = c;
  await openNewJob(c);
  await page.getByRole('button', { name: /Pasted text/ }).click();
  const where = await pickPlace(c, place);
  await page.getByRole('button', { name: /Upload a file instead/ }).click();
  await page.locator('input[type=file]').setInputFiles(path.join(ROOT, 'fixtures', 'jobs', file));
  await page.getByLabel('Job title').fill(title);
  await page.getByRole('button', { name: 'Create job' }).click();
  await page.waitForURL(/\/jobs\/[0-9a-f-]{36}/);
  await page.getByRole('button', { name: 'Confirm criteria' }).waitFor({ timeout: 90000 });
  return where;
}
export const jobIdOf = (c: Ctx): string => /\/jobs\/([0-9a-f-]{36})/.exec(c.page.url())?.[1] ?? fail('not on a job page: ' + c.page.url());

/** The criteria lines on the page: the text of every "Criterion" box, per group. */
export async function readCriteria(c: Ctx): Promise<{ must: string[]; nice: string[] }> {
  const get = async (name: string): Promise<string[]> => {
    const g = c.page.getByRole('region', { name });
    if (!(await g.count())) return [];
    return g.getByLabel('Criterion').evaluateAll(els => els.map(e => ('value' in e ? String(e.value) : '')));
  };
  return { must: await get('Must-have'), nice: await get('Nice-to-have') };
}

export async function step1(c: Ctx): Promise<string> {
  const { page } = c;
  const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const title = `Story ${stamp} ${c.client.jobTitle}`;
  const me = (await c.api('GET', '/api/session')).user.name;
  const bank = c.client.fixture === 'bank';

  // 1a. pasted text: the AI drafts, the recruiter checks, edits and confirms
  const where = await newJobFromText(c, title, jobText(c, stamp), c.client.picks.main);
  const jobId = jobIdOf(c);
  c.state.jobId = jobId; c.state.jobTitle = title;
  await page.getByRole('button', { name: 'Confirm criteria' }).waitFor({ timeout: 90000 });
  const head = await bodyText(page);
  ok('page says nothing is screened before confirm', /No CV is screened before you confirm/.test(head));
  const before = await readCriteria(c);
  ok('drafted criteria shown, one line each', before.must.length > 0 && before.nice.length > 0, before);
  ok('every line has text', [...before.must, ...before.nice].every(x => x.trim().length > 0));
  if (bank) ok('bank: job tied to a budgeted position', /Budgeted position POS-/.test(head), head.slice(0, 200));
  else ok('no HR system: no position on the page', !/Budgeted position/.test(head));
  const apps = await c.api('GET', `/api/jobs/${jobId}/applications?limit=1`);
  eq('CVs screened before confirm', apps.total, 0);
  const drafted = (await c.api('GET', `/api/events?job_id=${jobId}&limit=50`)).items.filter((e: Json) => e.name === 'criteria.drafted');
  eq('criteria.drafted events for the new text', drafted.length, 1);
  eq('first text is a fresh AI call (reused)', drafted[0].details.reused, false);

  // the recruiter's edit: the last must-have becomes a nice-to-have
  ok('at least two must-haves to edit', before.must.length >= 2);
  await page.getByRole('region', { name: 'Must-have' }).getByRole('button', { name: /nice-to-have/i }).last().click();
  const after = await readCriteria(c);
  eq('must-haves after the edit', after.must.length, before.must.length - 1);
  eq('nice-to-haves after the edit', after.nice.length, before.nice.length + 1);
  await page.getByRole('button', { name: 'Confirm criteria' }).click();
  await waitText(page, /Criteria confirmed/, 15000, 'confirmation');
  const job = await c.api('GET', `/api/jobs/${jobId}`);
  eq('job status', job.status, 'confirmed');
  eq('confirmed by', job.confirmed?.name, me);
  eq('stored must-haves', job.criteria.filter((x: Json) => x.must).length, after.must.length);
  eq('stored nice-to-haves', job.criteria.filter((x: Json) => !x.must).length, after.nice.length);
  if (bank) ok('job row keeps the position', typeof job.external_ref === 'string' && job.external_ref.startsWith('POS-'), job.external_ref);
  else ok('no HR position on the job', !job.external_ref, job.external_ref);

  // 1b. the same text again: no new AI call
  await newJobFromText(c, `${title} (same text again)`, jobText(c, stamp), c.client.picks.main);
  const id2 = jobIdOf(c);
  await page.getByRole('button', { name: 'Confirm criteria' }).waitFor({ timeout: 60000 });
  const again = (await c.api('GET', `/api/events?job_id=${id2}&limit=50`)).items.filter((e: Json) => e.name === 'criteria.drafted');
  eq('events for the same text', again.length, 1);
  eq('same text reused the stored result', again[0].details.reused, true);
  eq('same text reuses with no usage row', again[0].details.usage_id ?? null, null);

  let extra = '';
  // 1c. from a template (clients that keep templates)
  const tpls = (await c.api('GET', '/api/job-templates')).items;
  if (tpls.length) {
    await openNewJob(c);
    await page.getByRole('button', { name: /A template/ }).click();
    await pickPlace(c, c.client.picks.tpl);
    const make = page.getByRole('button', { name: /Make a job from .* now/ }).first();
    await make.click();
    await page.waitForURL(/\/jobs\/[0-9a-f-]{36}/);
    await page.getByRole('button', { name: 'Confirm criteria' }).waitFor({ timeout: 30000 });
    const tc = await readCriteria(c);
    ok('template job lists its criteria', tc.must.length + tc.nice.length > 0, tc);
    const ev = (await c.api('GET', `/api/events?job_id=${jobIdOf(c)}&limit=50`)).items.filter((e: Json) => e.name === 'criteria.drafted');
    eq('template job asks the AI nothing', ev.length, 0);
    extra += `, template job ${tc.must.length + tc.nice.length} lines`;
  }
  // 1d. from an uploaded file (PDF, Word)
  const fileJob = c.client.fixture === 'bank' ? 'cb_aml.pdf' : 'si_data.pdf';
  await newJobFromFile(c, `Story ${stamp} from file ${fileJob}`, fileJob, c.client.picks.file);
  const fc = await readCriteria(c);
  ok('file job lists its criteria', fc.must.length + fc.nice.length > 0, fc);
  extra += `, file job ${fc.must.length + fc.nice.length} lines`;
  await sleep(0);
  return `${where}: ${before.must.length} must, ${before.nice.length} nice drafted, edit to ${after.must.length}/${after.nice.length}, confirmed by ${me}, same text again reused${extra}`;
}
