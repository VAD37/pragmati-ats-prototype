// Fresh local mock stack and generated Carbon pool (fixtures/cvs: node generate.mjs --only-pool).
// node tests/ux/bulk-intake.ts http://127.0.0.1:18974
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

assert(process.argv[2], 'Pass the URL of a local mock stack');
const base = new URL(process.argv[2]);
assert(['127.0.0.1', 'localhost'].includes(base.hostname), 'Use a fresh isolated local mock stack');
const fixtures = fileURLToPath(new URL('../../fixtures/', import.meta.url));
const pool = join(fixtures, 'pool/carbon');
const manifest: { files: { file: string }[] } = JSON.parse(await readFile(join(pool, 'manifest.json'), 'utf8'));
const files = manifest.files.filter((_, index) => index % 2 === 0).slice(0, 100).map(row => join(pool, row.file));
assert.equal(files.length, 100);
const evidence = await mkdtemp(join(tmpdir(), 'pragmati-carbon-bulk-'));
const duplicate = join(evidence, 'duplicate.pdf');
assert(files[2]);
await copyFile(files[2], duplicate);
const bad = join(fixtures, 'cvs/files/bank/cb-050_CV_final.pdf');
console.log('Evidence', evidence);
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1366, height: 768}});
page.setDefaultTimeout(45000);
const errors: string[] = [];
page.on('pageerror', e => errors.push(e.message));
page.on('response', r => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 400 && !(r.status() === 401 && path === '/api/session')) errors.push(r.status() + ' ' + path);
});
type Item = { no: number; outcome: string | null; stage: string; pages: number | null };
type Counts = { accepted: number; read: number; reused: number; duplicates: number; failed: number; ranked: number };
const runs: {source: string; id: string; progress: string; elapsedMs: number; counts: Counts}[] = [];
const stamp = Date.now();
let ranked = 0;
let job = '';

async function createJob(title: string) {
  await page.getByRole('navigation', {name: 'Main'}).getByRole('link', {name: 'Jobs', exact: true}).click();
  await page.getByRole('link', {name: 'New job', exact: true}).click();
  await page.locator('#nj-ref').selectOption('POS-CB-4120');
  await page.locator('.tplcard').filter({hasText: 'Giám đốc Phòng giao dịch Thủ Đức'}).click();
  await page.getByLabel('Job title', {exact: true}).fill(title);
  await page.getByTestId('create-job').click();
  await page.getByTestId('confirm-criteria').click();
  await page.getByTestId('import-linkedin').waitFor();
  const id = new URL(page.url()).pathname.split('/')[2];
  assert(id);
  job = id;
  ranked = 0;
}
async function reconcile(id: string, source: string, accepted: number, repeats?: number) {
  const started = Date.now();
  await page.waitForURL(new URL('/jobs/' + job, base).href);
  const progress = await page.locator('.readline-text').first().innerText();
  await page.screenshot({path: join(evidence, runs.length + '-progress.png')});
  const inspectFiles = source === 'Uploaded by hand' && accepted > 100;
  if (inspectFiles) await page.getByRole('link', {name: 'See each file'}).click();
  const path = new URL('/api/runs/' + id, base).href;
  const get = async (url: string) => {
    const response = await page.request.get(url);
    assert.equal(response.status(), 200);
    return response.json();
  };
  let run = await get(path);
  while (run.status === 'running' && Date.now() - started < 900000) {
    await sleep(2500);
    run = await get(path);
  }
  assert.equal(run.status, 'done', 'run did not finish');
  assert.equal(run.ai.mode, 'mock');
  assert.equal(run.source.name, source);
  assert.equal(run.total, accepted);
  const items: Item[] = [];
  for (let offset = 0; offset < accepted; offset += 50) {
    const batch = await get(path + '/items?limit=50&offset=' + offset);
    assert.equal(batch.total, accepted);
    items.push(...batch.items);
  }
  assert.equal(new Set(items.map(i => i.no)).size, accepted);
  const duplicates = items.filter(i => i.outcome === 'skipped_duplicate').length;
  const reused = items.filter(i => i.outcome === 'already_held').length;
  const failed = items.filter(i => ['failed', 'refused'].includes(i.outcome || '')).length;
  const read = items.filter(i => (i.pages || 0) > 0 && i.stage === 'done').length;
  assert.equal(read + reused + duplicates + failed, accepted);
  assert.equal(run.skipped, duplicates + reused);
  assert.equal(run.failed, failed);
  if (repeats !== undefined) assert.equal(duplicates, repeats);
  if (inspectFiles) {
    await page.reload();
    const states: string[] = [];
    for (let offset = 0; offset < accepted; offset += 50) {
      if (offset) await page.getByRole('button', {name: 'Next', exact: true}).click();
      const rows = page.locator('.tablewrap tbody tr');
      await rows.first().locator('td').first().filter({hasText: new RegExp('^' + (offset + 1) + '$')}).waitFor();
      states.push(...await rows.locator('td:nth-child(5)').allTextContents());
    }
    assert.equal(states.length, accepted);
    assert.equal(states.filter(s => s === 'Already in your library').length, duplicates + reused);
    assert.equal(states.filter(s => s === 'Ready').length, read);
    await page.getByRole('button', {name: 'Could not be read (' + failed + ')'}).click();
    await page.getByText(/Type the name to go on/).waitFor();
    await page.getByRole('button', {name: 'Save the name'}).waitFor();
    await page.waitForFunction(count => document.querySelectorAll('.tablewrap tbody tr').length === count, failed);
    await page.screenshot({path: join(evidence, 'unread-file-next-step.png')});
    await page.getByRole('link', {name: 'Open the list'}).click();
  }
  ranked += read + reused;
  await page.locator('.bandbar .all .n').filter({hasText: new RegExp('^' + ranked + '$')}).waitFor();
  await page.locator('.cvrow-main').first().waitFor();
  const counts = {accepted, read, reused, duplicates, failed, ranked};
  runs.push({source, id, elapsedMs: Date.now() - started, progress, counts});
  await page.screenshot({path: join(evidence, runs.length + '-ranked.png')});
  console.log('PASS', source, counts);
  return counts;
}
async function upload(paths: string[]) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'), page.getByText('Choose files', {exact: true}).click(),
  ]);
  await chooser.setFiles(paths);
  const response = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/runs');
  await page.getByTestId('upload-submit').click();
  const r = await response;
  assert.equal(r.status(), 201);
  return reconcile((await r.json()).id, 'Uploaded by hand', paths.length);
}
try {
  await page.goto(base.origin);
  await page.getByRole('button', {name: 'Open Carbon'}).click();
  await page.getByRole('link', {name: 'New job', exact: true}).waitFor();
  const mode = await page.request.get(new URL('/api/ai/calls?limit=1', base).href);
  assert.equal(mode.status(), 200);
  assert.equal((await mode.json()).ai.mode, 'mock', 'Bulk rehearsal requires mock AI');
  await createJob('Carbon prior application ' + stamp);
  const prior = await upload(files.slice(0, 1));
  assert.equal(prior.read + prior.reused, 1);
  await createJob('Carbon multi-source intake ' + stamp);
  const manual = await upload([...files, duplicate, bad]);
  assert.deepEqual(manual, {accepted: 102, read: 99, reused: 1, duplicates: 1, failed: 1, ranked: 100});
  for (const [module, source] of new Map([['linkedin', 'LinkedIn'], ['mock_import', 'Sample CVs']])) {
    await page.locator('a[href$="/upload"]').first().click();
    const button = page.getByTestId('import-' + module);
    const advertised = Number((await button.innerText()).match(/\d+/)?.[0]);
    assert(advertised > 0);
    await page.screenshot({path: join(evidence, module + '-before-import.png')});
    const response = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/' + module + '/import'));
    await button.click();
    const r = await response;
    assert.equal(r.status(), 202);
    const result = await r.json();
    assert.equal(result.files, advertised);
    const counts = await reconcile(result.run.id, source, advertised, result.repeats);
    assert.equal(counts.failed, 0);
  }
  await page.reload();
  await page.locator('.bandbar .all .n').filter({hasText: new RegExp('^' + ranked + '$')}).waitFor();
  await page.getByRole('button', {name: 'Filter', exact: true}).click();
  assert.equal(await page.getByRole('button', {name: 'Best fit first'}).getAttribute('aria-pressed'), 'true');
  for (const {source, counts} of runs.slice(1)) {
    const response = page.waitForResponse(r => {
      const url = new URL(r.url());
      return url.pathname.endsWith('/applications') && url.searchParams.has('source_id');
    });
    await page.getByRole('combobox', {name: 'Source', exact: true}).selectOption({label: source});
    const filtered = await (await response).json();
    const expected = counts.read + counts.reused;
    assert.equal(filtered.total, expected);
    if (expected > filtered.items.length) {
      await page.locator('.pager').getByText(new RegExp('of ' + expected + '$')).waitFor();
    } else {
      await page.waitForFunction(count => document.querySelectorAll('.cvrow-main').length === count, expected);
    }
    console.log('PASS source filter', source, expected);
  }
  await page.locator('.cvrow-main').first().click();
  await page.getByTestId('ql-tab-cv').click();
  await page.locator('.ql .reader .sheet').first().waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS ranked results persisted and candidate CV opened');
} catch (e) {
  await page.screenshot({path: join(evidence, 'failure.png')});
  console.error(e);
  process.exitCode = 1;
} finally {
  await writeFile(join(evidence, 'results.json'), JSON.stringify({target: base.origin, job, runs, errors, passed: !process.exitCode}, null, 2));
  await browser.close();
}
