// Step 15: a burst of guest opens from one address cannot take the api down (gate 3 fix 1). 40 opens at once with codes
// that do not exist: every one is answered (no dropped connection), the extra ones with 429 and Retry-After, and a
// signed-in request sent in the middle of the burst still answers 200. After 20 wrong codes from one address the
// address is refused for 10 minutes even though the per-minute count is far from 60.
import { test, Client, LEAD, BASE } from './lib.mjs';

const open = (/** @type {string} */ ip, /** @type {string} */ code) =>
  fetch(`${BASE}/api/guest/open`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'app', 'cf-connecting-ip': ip },
    body: JSON.stringify({ code, password: 'not-the-password' }),
  }).then(async (r) => ({ status: r.status, retry: r.headers.get('retry-after'), body: await r.json().catch(() => null) }), (e) => ({ status: `err:${e.cause?.code || e.message}`, retry: null, body: null }));

// Behind the Cloudflare tunnel (the live site) the address header is set by Cloudflare, so every open comes from the
// tester's own address and the gate is not filled by one burst: the checks that need a chosen address or a full gate run
// only against a server that takes the header as sent.
const LOCAL = /\/\/(localhost|127\.0\.0\.1)/.test(BASE);

test('step 15 guest burst', async (check) => {
  const c = await Client.as(LEAD.carbon);
  const ip = `10.77.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const burst = Array.from({ length: 40 }, (_, i) => open(ip, `zz${String(i).padStart(8, 'q')}`));
  const during = c.call('GET', '/api/jobs?limit=5');
  const rs = await Promise.all(burst);
  const signed = await during;
  const kinds = {};
  for (const r of rs) kinds[r.status] = (kinds[r.status] || 0) + 1;
  check(rs.every((r) => typeof r.status === 'number'), `no dropped connection: ${JSON.stringify(kinds)}`);
  check(rs.every((r) => r.status === 403 || r.status === 429), 'each open is refused with 403 or 429');
  if (LOCAL) check(rs.some((r) => r.status === 429), 'a full gate answers 429');
  check(rs.filter((r) => r.status === 429 && r.body?.error?.code === 'slow_down' && r.retry && /^\d+$/.test(r.retry)).length === (kinds[429] || 0), '429 carries slow_down and Retry-After');
  check(signed.status === 200, `a signed-in request during the burst answers 200 (${signed.status})`);
  check((await c.call('GET', '/api/jobs?limit=5')).status === 200, 'the api is still up after the burst');

  if (!LOCAL) return; // the rest needs addresses of our own choosing
  // the wrong-code rule: one at a time, so none is shed; the 21st wrong code from the address is refused with 429
  const ip2 = `10.78.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  let first429 = 0;
  for (let i = 1; i <= 25 && !first429; i++) {
    const r = await open(ip2, `yy${String(i).padStart(8, 'p')}`);
    if (r.status === 429 && r.body?.error?.code === 'slow_down' && r.retry === '600') first429 = i;
    else if (r.status !== 403) throw new Error(`try ${i}: ${r.status}`);
  }
  check(first429 === 21, `the 21st wrong code from one address is refused with a 10 minute Retry-After (stopped at ${first429})`);
  const other = await open(`10.79.1.1`, 'xx00000000');
  check(other.status === 403, 'another address is not affected');
});
