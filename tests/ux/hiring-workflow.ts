// A browser-only workflow on a seeded local stack. Run: node tests/ux/hiring-workflow.ts http://127.0.0.1:18872
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from 'playwright';
import { letters } from '../api/lib.mjs';

const base = new URL(process.argv[2] || 'http://localhost:8080');
assert(['127.0.0.1', 'localhost'].includes(base.hostname), 'Choose a local test stack');
const manifestUrl = new URL('../../fixtures/cvs/manifest.json', import.meta.url);
type Fixture = { file: string; client: string; flags: string[] };
const manifest: {files: Fixture[]} = JSON.parse(await readFile(manifestUrl, 'utf8'));
const batch = manifest.files.filter(file => file.client === 'silico' && !file.flags.includes('bad_file'));
const files = (process.argv.includes('--full-batch') ? batch : batch.slice(0, 3))
  .map(file => fileURLToPath(new URL(file.file, manifestUrl)));
assert(files.length > 0);
const dir = await mkdtemp(join(tmpdir(), 'pragmati-hiring-workflow-'));
console.log('Evidence', dir);
const browser = await chromium.launch();
const recruiter = await browser.newPage({viewport: {width: 1366, height: 768}});
const guest = await browser.newPage({viewport: {width: 1366, height: 768}});
let clicks = 0;
const errors: string[] = [];
const reloading = new Set<Page>();
async function reload(page: Page) {
  reloading.add(page);
  try { await page.reload(); } finally { reloading.delete(page); }
}

for (const page of [recruiter, guest]) {
  let signedIn = false;
  page.on('pageerror', error => errors.push('Page error: ' + error.name));
  page.on('response', response => {
    const {origin, pathname} = new URL(response.url());
    if (origin !== base.origin) return;
    const method = response.request().method();
    if (response.ok() && method === 'POST' && ['/api/session', '/api/guest/open'].includes(pathname)) signedIn = true;
    if (response.status() < 400 || (!signedIn && method === 'GET' && response.status() === 401 &&
        ['/api/session', '/api/guest/shortlist'].includes(pathname))) return;
    errors.push('HTTP ' + response.status() + ' ' + method + ' ' + (pathname.startsWith('/api/ai/') ? pathname : pathname.split('/').slice(0, 3).join('/')));
  });
  page.on('requestfailed', request => {
    if (!request.url().startsWith(base.origin + '/')) return;
    const error = request.failure()?.errorText;
    if (error === 'net::ERR_ABORTED' && (request.isNavigationRequest() || reloading.has(page))) return;
    errors.push('Failed request: ' + request.method() + ' ' + error);
  });
  await page.exposeFunction('countWorkflowClick', () => { clicks++; });
  await page.addInitScript(() => {
    window.addEventListener('click', event => { if (event.isTrusted) Reflect.get(window, 'countWorkflowClick')(); }, true);
  });
}
const steps: { name: string; passed: boolean; ms: number; clicks: number; screenshot: string }[] = [];
let candidate = '', guestUrl = '', password = '';
const observed: Record<string, string | string[]> = {};
const title = 'DevOps Engineer – ' + letters(10);

// Click counts are trusted DOM click events. A native chooser or select can also take keyboard input.
async function step(page: Page, name: string, run: () => Promise<void>) {
  const start = Date.now();
  const startClicks = clicks;
  let passed = false;
  try {
    await run();
    passed = true;
  } finally {
    const screenshot = (steps.length + 1) + '.png';
    steps.push({ name, passed, ms: Date.now() - start, clicks: clicks - startClicks, screenshot });
    await page.screenshot({ path: join(dir, screenshot), mask: [page.locator('.secret-v, #g-pw')] });
    console.log(passed ? 'PASS' : 'FAIL', name, Date.now() - start, 'ms');
  }
}
try {
  await step(recruiter, 'Create a job from a saved template', async () => {
    await recruiter.goto(base.origin);
    await recruiter.getByRole('button', {name: 'Open Silico'}).click();
    await recruiter.getByRole('link', {name: 'New job'}).click();
    await recruiter.locator('#nj-unit').selectOption({label: 'AU Field Data (Redgum Resources)'});
    await recruiter.locator('.tplcard').filter({hasText: /DevOps/i}).first().click();
    await recruiter.getByLabel('Job title', {exact: true}).fill(title);
    await recruiter.getByTestId('create-job').click();
    await recruiter.getByRole('button', {name: 'Confirm criteria'}).waitFor();
  });
  await step(recruiter, `Confirm criteria, upload ${files.length} CVs and wait for ranked results`, async () => {
    await recruiter.getByRole('button', {name: 'Confirm criteria'}).click();
    const [chooser] = await Promise.all([recruiter.waitForEvent('filechooser'), recruiter.getByText('Choose files', {exact:true}).click()]);
    await chooser.setFiles(files);
    await recruiter.getByRole('button', {name: `Upload ${files.length} files`}).click();
    await recruiter.locator('.bandbar .all .n').filter({hasText: new RegExp('^' + files.length + '$')}).waitFor({timeout: 300000});
    await recruiter.waitForFunction(goal => {
      const bands = Array.from(document.querySelectorAll('.bandbar button:not(.all) .n'));
      return bands.length >= 4 && bands.reduce((total, band) => total + Number(band.textContent), 0) === goal;
    }, files.length, {timeout: 300000});
    observed.fitCounts = await recruiter.locator('.bandbar button:not(.all)').allInnerTexts();
    await recruiter.locator('.cvrow-main').first().waitFor();
  });
  await step(recruiter, 'Download the ranked list', async () => {
    const [download] = await Promise.all([
      recruiter.waitForEvent('download'),
      recruiter.getByRole('button', {name: `Export list (${files.length})`}).click(),
    ]);
    const path = await download.path();
    assert(path && download.suggestedFilename().endsWith('.csv'));
    const csv = await readFile(path, 'utf8');
    assert(csv.startsWith('\uFEFFRank,Name,'));
    const rows = csv.trimEnd().split(/\r?\n/).slice(1);
    assert.equal(rows.length, files.length);
    assert(rows.every((row, index) => row.startsWith((index + 1) + ',')));
    observed.exportedRows = String(rows.length);
  });
  await step(recruiter, 'Read the top ranked candidate and source evidence', async () => {
    const row = recruiter.locator('.cvrow').first();
    observed.rank = await row.getByLabel('Rank 1', {exact: true}).innerText();
    assert.equal(observed.rank, '#1');
    observed.source = await row.locator('.who-band .hint').innerText();
    assert.match(observed.source, /^(AI-assisted|Keyword check)$/);
    observed.fit = await row.locator('.band').innerText();
    observed.why = await row.locator('.cv-l2').innerText();
    assert(observed.fit && observed.why);
    await recruiter.locator('.cvrow-main').first().click();
    candidate = await recruiter.locator('.ql h2').innerText();
    observed.topCandidate = candidate;
    const evidence = recruiter.locator('.ql .ev-item').filter({has: recruiter.locator('.ev-q')}).first();
    observed.criterion = await evidence.locator('.ev-c').innerText();
    observed.quote = await evidence.locator('.ev-q').innerText();
    assert(observed.quote.length > 10);
    observed.page = await evidence.locator('.ev-q .pg').innerText();
    assert.match(observed.page, /^p\. \d+$/);
    observed.sharedEvidence = await evidence.innerText();
  });
  await step(recruiter, 'Shortlist the candidate and send an anonymous review', async () => {
    await recruiter.getByTestId('ql-tab-cv').click();
    await recruiter.locator('.ql .reader .sheet').first().waitFor();
    await recruiter.getByTestId('ql-shortlist').click();
    await recruiter.locator('[data-testid="ql-shortlist"][aria-pressed=true]').waitFor();
    await recruiter.getByTestId('ql-close').click();
    const held: string[] = [];
    for (let rank = 1; ; rank++) {
      assert(rank <= files.length, 'No shortlisted CV is eligible for anonymous sharing');
      await recruiter.getByTestId('send-open').click();
      assert.equal(await recruiter.locator('.pick-level select').first().inputValue(), 'anonymous');
      const warnings = recruiter.locator('.send-body .held-list li b');
      if (!(await warnings.allInnerTexts()).includes(candidate)) break;
      held.push(candidate);
      await recruiter.getByRole('button', {name: 'Cancel'}).click();
      const next = recruiter.locator('.cvrow').nth(rank);
      candidate = await next.locator('.cv-l1 b').innerText();
      await next.locator('.cvrow-main').click();
      const panel = recruiter.locator('.ql');
      await panel.locator('h2').filter({hasText: candidate}).waitFor();
      const quote = panel.locator('.ev-item').filter({has: recruiter.locator('.ev-q')}).first();
      observed.sharedEvidence = await quote.innerText();
      assert.match(observed.sharedEvidence, /p\. \d+/);
      await recruiter.getByTestId('ql-shortlist').click();
      await recruiter.locator('[data-testid="ql-shortlist"][aria-pressed=true]').waitFor();
      await recruiter.getByTestId('ql-close').click();
    }
    observed.heldFromGuest = held;
    observed.sharedCandidate = candidate;
    await recruiter.getByTestId('send-confirm').click();
    const receipt = recruiter.locator('.secret').first();
    guestUrl = await receipt.locator('.secret-v').first().innerText();
    password = await receipt.locator('.secret-v.mono').innerText();
    assert.equal(new URL(guestUrl).origin, base.origin);
    await recruiter.getByTestId('sent-done').click();
    const waiting = recruiter.locator('.sb-status').filter({hasText:/0 of 1 answered/});
    await waiting.waitFor();
    observed.waiting = await waiting.innerText();
    await waiting.getByRole('link').click();
    await recruiter.locator('.check .hint').filter({hasText: /No answers yet/i}).waitFor();
    assert.equal(await recruiter.getByRole('button', {name: /^Confirm/i}).count(), 0);
  });
  await step(guest, 'Open the guest link and submit Yes for the anonymous candidate', async () => {
    await guest.goto(guestUrl);
    await guest.locator('#g-pw').fill(password);
    await guest.getByTestId('guest-open').click();
    const card = guest.locator('.g-person');
    assert.equal(await card.locator('h2').innerText(), 'Person 1');
    assert.equal(await guest.locator('h1').innerText(), title);
    const guestText = await guest.locator('body').innerText();
    assert(!guestText.includes(candidate));
    assert(Array.isArray(observed.heldFromGuest) && observed.heldFromGuest.every(name => !guestText.includes(name)));
    assert(!/@|(?:\+84|\+1)[\s().-]*\d[\d\s().-]{7,}/.test(guestText));
    await card.getByRole('radio', {name: /^Yes/i}).click();
    await card.getByTestId('guest-send').waitFor();
    assert.equal(await card.locator('.g-answered').count(), 0);
    await card.getByTestId('guest-send').click();
    await card.locator('.g-answered.yes').waitFor();
  });
  await step(recruiter, 'Reload, match the saved answer and confirm the next stage', async () => {
    await recruiter.getByRole('button', {name: 'Check for answers'}).click();
    const answer = recruiter.locator('.answer').filter({hasText: candidate}).locator('.ans.yes');
    await answer.waitFor();
    await reload(recruiter);
    await answer.waitFor();
    await recruiter.getByRole('button', {name:/^Confirm/i}).click();
    await recruiter.locator('.check .notice.good').waitFor();
    observed.nextStage = await recruiter.locator('.check .notice.good').innerText();
    assert.match(observed.nextStage, /1 moved to/i);
    await reload(recruiter);
    await recruiter.locator('.check .notice.good').waitFor();
  });
  assert.deepEqual(errors, []);
} catch (error) {
  // Playwright call logs can contain the issued credentials. Keep only the stage and error type in saved evidence.
  console.error('Workflow failed:', error instanceof Error ? [error.name, error.stack?.match(/hiring-workflow\.ts:\d+:\d+/)?.[0]] : 'Error');
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(dir, 'results.json'), JSON.stringify({target: base.origin, title, files: files.length, clicks, observed, errors, steps}, null, 2));
}
