// Round 004: the CV itself as pages. A signed-in user sees page images of the uploaded PDF (original, and identity
// hidden as the AI is sent it); a second client's user gets nothing. A reviewer on a link sees the same pages with
// identity hidden at the link's level, made when the views are made: pending, then ready or withheld; nothing past
// the last page and nothing after the link is taken back.
import { Client, BASE, test, sleep } from './lib.mjs';
import { SIDES, own, freshShortlist, sendOne, reviewer } from './lib/share.mjs';

const PNG = [0x89, 0x50, 0x4e, 0x47];

/** A page image with the client's cookies: {status, type, headers, bytes}. @param {any} c @param {string} path */
async function img(c, path) {
  /** @type {Record<string, string>} */
  const headers = { 'X-Requested-With': 'app' };
  if (c.jar.size) headers.Cookie = [...c.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const res = await fetch(BASE + path, { headers });
  const bytes = new Uint8Array(await res.arrayBuffer());
  let body = null;
  try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { /* an image */ }
  /** @type {Record<string, string>} */
  const head = Object.fromEntries(res.headers);
  return { status: res.status, type: res.headers.get('content-type') || '', headers: head, bytes, body };
}
const isPng = (/** @type {Uint8Array} */ b) => PNG.every((x, i) => b[i] === x);
const same = (/** @type {Uint8Array} */ a, /** @type {Uint8Array} */ b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Waits until no page of the person is pending (up to 30 s). -> the person. */
async function settled(/** @type {any} */ g, /** @type {string} */ token) {
  let p;
  for (let i = 0; i < 30; i++) {
    p = await g.ok('GET', `/api/guest/people/${token}`);
    if (!p.pages.some((/** @type {any} */ x) => x.state === 'pending')) return p;
    await sleep(1000);
  }
  return p;
}

test('step 05 the CV as pages', async (check) => {
  const others = { carbon: await own('silico'), silico: await own('carbon') };
  for (const side of SIDES) {
    const c = await own(side);
    // the seeded job with uploaded PDFs (other tests add jobs of text CVs): a PDF CV whose first page shows with
    // identity hidden
    const jobs = (await c.ok('GET', '/api/jobs?status=confirmed&limit=50')).items.filter((/** @type {any} */ j) => j.counts.cvs >= 8);
    /** @type {any} */
    let cv = null, orig = null, /** @type {any} */ masked = null, /** @type {any} */ job = null;
    for (const j of jobs) {
      for (const a of (await c.ok('GET', `/api/jobs/${j.id}/applications?limit=30`)).items) {
        const q = await c.ok('GET', `/api/cvs/${a.card.cv_id}`);
        if (!q.page_view) continue;
        const m = await img(c, `/api/cvs/${a.card.cv_id}/pages/1?view=masked`);
        if (m.status !== 200) continue;
        cv = { id: a.card.cv_id, pages: q.pages.length }, masked = m, job = j;
        break;
      }
      if (cv) break;
    }
    check(cv, `${side}: a PDF CV with page_view true and a masked first page`);
    if (!cv) continue;
    const ev0 = (await c.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
    orig = await img(c, `/api/cvs/${cv.id}/pages/1`);
    check(orig.status === 200 && orig.type === 'image/png' && isPng(orig.bytes), `${side}: original page 1 is a PNG (${orig.status} ${orig.type}, ${orig.bytes.length} bytes)`);
    check(/no-store/.test(orig.headers['cache-control'] || '') && orig.headers['content-disposition'] === 'inline' && orig.headers['x-content-type-options'] === 'nosniff',
      `${side}: no-store, inline, nosniff`);
    const ev1 = (await c.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
    check(ev1 - ev0 === 1, `${side}: one cv.original_opened event for page 1 (${ev1 - ev0})`);
    check(masked.type === 'image/png' && isPng(masked.bytes) && !same(masked.bytes, orig.bytes), `${side}: the masked page is a PNG that differs from the original`);
    const ev2 = (await c.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
    check(ev2 === ev1, `${side}: the masked page writes no open event (${ev2 - ev1})`);
    if (cv.pages > 1) {
      const p2 = await img(c, `/api/cvs/${cv.id}/pages/2`);
      const ev3 = (await c.ok('GET', '/api/events?name=cv.original_opened&limit=1')).total;
      check(p2.status === 200 && ev3 === ev2, `${side}: page 2 shows and writes no event (${p2.status}, ${ev3 - ev2})`);
    }
    const past = await img(c, `/api/cvs/${cv.id}/pages/${cv.pages + 1}`);
    check(past.status === 404 && past.body?.error?.code === 'not_found', `${side}: a page past the last is not found (${past.status})`);
    const bad = await img(c, `/api/cvs/${cv.id}/pages/1?view=raw`);
    check(bad.status === 422 && bad.body?.error?.code === 'bad_request', `${side}: an unknown view is refused (${bad.status})`);
    const other = await img(others[side], `/api/cvs/${cv.id}/pages/1`);
    check(other.status === 404 && !isPng(other.bytes), `${side}: the other client's user gets 404 (${other.status})`);
    const anon = await img(new Client(), `/api/cvs/${cv.id}/pages/1`);
    check(anon.status === 401, `${side}: no sign-in, no page (${anon.status})`);

    // the reviewer: a link at the anonymous level
    const { rows } = await freshShortlist(c, job);
    await c.ok('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, { level: 'anonymous' });
    const link = await sendOne(c, job, { level: 'anonymous' });
    const { g, r } = await reviewer(link);
    check(r.status === 204 && link.level === 'anonymous', `${side}: the reviewer opens an anonymous link (${r.status} ${link.level})`);
    const page = await g.ok('GET', '/api/guest/shortlist');
    let ready = 0, withheld = 0, pending = 0, notPng = 0, sameAsOriginal = 0, pdfPeople = 0;
    for (const [i, item] of page.items.entries()) {
      const p = await settled(g, item.token);
      const q = await c.ok('GET', `/api/cvs/${rows[i].card.cv_id}`);
      check(Array.isArray(p.pages) && (q.page_view ? p.pages.length === q.pages.length : p.pages.length === 0),
        `${side}: person ${i + 1}: ${p.pages.length} pages listed (${q.page_view ? 'a PDF' : 'not a PDF'})`);
      if (q.page_view) pdfPeople++;
      for (const pg of p.pages) {
        const got = await img(g, `/api/guest/people/${item.token}/pages/${pg.page}`);
        if (pg.state === 'ready') {
          ready++;
          if (got.status !== 200 || !isPng(got.bytes) || !/no-store/.test(got.headers['cache-control'] || '')) notPng++;
          if (pg.page === 1 && same((await img(c, `/api/cvs/${rows[i].card.cv_id}/pages/1`)).bytes, got.bytes)) sameAsOriginal++;
        } else if (pg.state === 'withheld') {
          withheld++;
          if (got.status !== 403 || got.body?.error?.code !== 'page_withheld') notPng++;
        } else pending++;
      }
      if (p.pages.length) {
        const after = await img(g, `/api/guest/people/${item.token}/pages/${p.pages.length + 1}`);
        if (after.status !== 404) check(false, `${side}: person ${i + 1}: a page past the last gives ${after.status}`);
      }
    }
    check(pdfPeople > 0 && ready > 0, `${side}: ${pdfPeople} people with a PDF; ${ready} pages ready, ${withheld} withheld`);
    check(pending === 0, `${side}: ${pending} pages still pending after 30 s (want 0)`);
    check(notPng === 0, `${side}: every ready page is a PNG and every withheld page a 403 (${notPng} wrong)`);
    check(sameAsOriginal === 0, `${side}: no first page on the link is the original first page (${sameAsOriginal})`);
    const ghost = await img(g, '/api/guest/people/0123456789abcdef/pages/1');
    check(ghost.status === 404, `${side}: a token that matches nobody gives 404 (${ghost.status})`);

    // taken back: nothing
    await c.ok('POST', `/api/links/${link.id}/take-back`);
    const gone = await img(g, `/api/guest/people/${page.items[0].token}/pages/1`);
    check(gone.status === 403 && !isPng(gone.bytes), `${side}: after take-back the page is refused (${gone.status})`);
  }
});
