// On a private mock stack, pass the app and its loopback-only mock provider URL.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { Client, LEAD, freshCv, letters, md5id, read, runOf, sleep, templateJob } from '../api/lib.mjs';

const [appTarget, mockTarget] = process.argv.slice(2);
assert(appTarget && mockTarget, 'Pass a private app URL and its mock provider URL');
const app = new URL(appTarget), mock = new URL(mockTarget);
assert([app, mock].every(url => url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)));
async function fault(mode: string) {
  const reply = await fetch(new URL('/mock/switch', mock), {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({mock: 'ai', mode}),
  });
  assert(reply.ok && (await reply.json()).ai === mode);
}

const recruiter = await Client.as(LEAD.silico);
const title = 'DevOps recovery ' + letters();
const templates = await recruiter.ok('GET', '/api/job-templates');
const template = templates.items.find((t: {title: string}) => /DevOps/i.test(t.title));
assert(template);
const job = await templateJob(recruiter, md5id('unit:silico:pod_eu_fintech'), {title, template_id: template.id});
const safe = freshCv({role: 'Engineer', extra: ['Managed Kubernetes and Linux systems for production services.']});
const flagged = freshCv();
const flaggedFixture = read('fixtures/cvs/adversarial/01-inject-en.txt').toString('utf8');
// Give each rehearsal its own identity so person merging cannot reuse an earlier fixture's name.
const flaggedBody = flaggedFixture.split('\n').slice(1).filter(line => !line.startsWith('Email:'));
flagged.bytes = Buffer.from([flagged.person, 'Email: ' + flagged.mark + '@example.test', ...flaggedBody, flagged.mark].join('\n'));
const corrupt = {name: 'damaged.pdf', bytes: Buffer.from('%PDF-1.5\n' + letters())};
const list = () => recruiter.ok('GET', `/api/jobs/${job.id}/applications`);
const dir = await mkdtemp(join(tmpdir(), 'pragmati-provider-recovery-'));
console.log('Evidence', dir);
const initial = await fetch(new URL('/mock/switch', mock)).then(r => r.json());
assert.equal(initial.ai, 'none', 'Use an idle isolated mock provider');
const browser = await chromium.launch();
const page = await browser.newPage();
const errors: string[] = [];
page.on('pageerror', e => errors.push(e.name));
try {
  await fault('malformed');
  const {run} = await runOf(recruiter, job.id, [safe, flagged, corrupt], {client:'silico'});
  assert.equal(run.status, 'done');
  const {items} = await recruiter.ok('GET', `/api/runs/${run.id}/items`);
  assert.equal(items.filter((item: {outcome: string}) => item.outcome === 'failed' || item.outcome === 'refused').length, 1);
  const rows = await list();
  const row = rows.items.find((r: {card: {name: string}}) => r.card.name === safe.person);
  const held = rows.items.find((r: {card: {name: string}}) => r.card.name === flagged.person);
  assert(row && held && rows.total === 2, 'Malformed document has no assessment; both readable CVs remain');
  assert.equal(row.ai_status, 'unavailable');
  assert.equal(row.screened_by, 'rules_only');
  assert.equal(row.ai_band, null);
  assert.equal(row.band, null);
  assert(row.ats_advisory.matched.some((term: string) => /kubernetes/i.test(term)));
  assert(row.ats_advisory.missing.length > 0 && row.ats_advisory.coverage_pct > 0 && row.ats_advisory.coverage_pct < 100);
  assert.equal(held.screened_by, 'needs_person');
  assert(held.card.instruction_flag && held.band === null && held.ats_advisory === null);
  const usage = await recruiter.ok('GET', `/api/ai/calls?run_id=${run.id}`);
  assert(usage.items.some((call: {outcome:string; fail_code:string}) =>
    call.outcome === 'failed' && call.fail_code?.startsWith('malformed')), 'Malformed provider reply recorded');
  console.log('PASS provider returned an unusable reply; one advisory, one manual check, one unreadable document');

  await page.goto(app.origin);
  await page.getByRole('button', {name: 'Open Silico'}).click();
  await page.getByRole('link', {name: 'Jobs', exact:true}).click();
  await page.getByRole('link', {name: title, exact:true}).click();
  const result = page.locator('.cvrow').filter({hasText:safe.person});
  await result.getByText('AI screening incomplete', {exact:true}).waitFor();
  assert.equal(await result.locator('.band,[aria-label^="Rank "]').count(), 0);
  await result.locator('.cvrow-main').click();
  const panel = page.locator('.ql');
  await panel.getByText(`ATS term match: ${row.ats_advisory.coverage_pct}%`, {exact:true}).waitFor();
  await panel.getByText(/Terms found:.*Kubernetes/i).waitFor();
  await panel.getByText(/Terms not found:/).waitFor();
  await page.screenshot({path:join(dir,'advisory.png')});
  await panel.getByRole('button', {name:'Record a decision'}).click();
  await page.getByRole('menuitem', {name:'Set fit to Good fit', exact:true}).click();
  await page.getByRole('textbox', {name:'Why?'}).fill('Reviewed the original engineering experience and confirmed the role scope.');
  await page.getByRole('button', {name:'Save fit'}).click();
  await panel.locator('.band.person').filter({hasText:'Good fit'}).waitFor();
  await panel.getByRole('button', {name:'Record a decision'}).click();
  await page.getByRole('menuitem', {name:'Put on hold', exact:true}).click();
  await page.getByRole('textbox', {name:'Why?'}).fill('Waiting for the recruiter to confirm the evidence in an interview.');
  await page.getByRole('button', {name:'Put on hold', exact:true}).click();
  await panel.locator('.dec.hold').waitFor();
  await page.getByTestId('ql-close').click();
  await page.locator('.cvrow').filter({hasText: flagged.person}).locator('.cvrow-main').click();
  assert.equal(await panel.getByText(/ATS term match: \d/).count(),0);
  await panel.getByRole('button', {name:'Open CV'}).click();
  await panel.locator('.reader .sheet, .reader .ln').first().waitFor();
  await page.screenshot({path:join(dir,'manual.png')});
  await page.getByTestId('ql-close').click();
  console.log('PASS recruiter inspected local term evidence, set fit manually and opened a readable flagged CV');

  await fault('none');
  const [reply] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/rescreen') && r.request().method() === 'POST'),
    page.getByRole('button', {name:'Retry AI screening'}).click()]);
  assert.equal(reply.status(), 202);
  const retry = await reply.json();
  let finished = retry;
  const deadline = Date.now() + 90000;
  while (finished.status === 'running' && Date.now() < deadline) {
    await sleep(500);
    finished = await recruiter.ok('GET', `/api/runs/${retry.id}`);
  }
  assert.equal(finished.status,'done');
  const recovered = (await list()).items.find((r: {id:string}) => r.id === row.id);
  assert(recovered?.ai_status === 'completed' && recovered.ai_band && recovered.ats_advisory === null);
  assert.equal(recovered.person_band,'good');
  assert.equal(recovered.decision,'hold');
  await page.reload();
  await result.getByText('AI-assisted', {exact:true}).waitFor();
  await result.locator('.band.person').filter({hasText:'Good fit'}).waitFor();
  await result.locator('.dec.hold').waitFor();
  await page.screenshot({path:join(dir,'recovered.png')});
  assert.deepEqual(errors,[]);
  await writeFile(join(dir,'result.json'), JSON.stringify({title,provider:'malformed',readable:2,unreadable:1,
    coverage:row.ats_advisory.coverage_pct,recoveredAi:recovered.ai_band,manual:recovered.person_band,decision:recovered.decision},null,2));
  console.log('PASS recovery preserved application identity, human fit and hold decision after reload');
} finally {
  try { await fault(initial.ai); } finally { await browser.close(); }
}
