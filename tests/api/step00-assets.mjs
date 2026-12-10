import { BASE, test } from './lib.mjs';

test('proxy serves assets and client-side routes', async (check) => {
  const missing = await fetch(BASE + '/assets/missing-saturday-chunk.js');
  check(missing.status === 404, 'a missing JavaScript bundle returns 404');
  check(!missing.headers.get('cache-control')?.includes('immutable'), 'a missing bundle can be retried');

  const page = await fetch(BASE + '/jobs');
  check(page.ok && page.headers.get('content-type')?.includes('text/html') === true, 'a job deep link serves the app');
  const html = await page.text();
  // CI's API shards use the placeholder page. A full stack also exercises the built asset.
  const bundle = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  if (bundle) {
    const asset = await fetch(BASE + bundle);
    check(asset.ok && asset.headers.get('cache-control')?.includes('immutable') === true, 'the built bundle is cached');
  }
});
