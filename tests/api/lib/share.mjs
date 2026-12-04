// Helpers for the slice B tests (steps 12 to 16): a job with screened CVs, a clean shortlist of exactly 5 people with
// identity hidden, a link sent through the product's own routes, and a reviewer with no account.
import { Client, LEAD, sleep } from '../lib.mjs';

/** @type {Array<'carbon' | 'silico'>} */
export const SIDES = ['carbon', 'silico'];
export const SHORT = 5;

/** The confirmed job with the most screened CVs (made by scripts/seed-demo.mjs). */
export async function jobWithCvs(/** @type {any} */ c, min = 8) {
  const jobs = (await c.ok('GET', '/api/jobs?status=confirmed&limit=50')).items;
  const job = jobs.sort((/** @type {any} */ a, /** @type {any} */ b) => b.counts.cvs - a.counts.cvs).find((/** @type {any} */ j) => j.counts.cvs >= min);
  if (!job) throw new Error(`no confirmed job with ${min} CVs: run scripts/seed-demo.mjs first`);
  return job;
}

/** Takes back every link of the job that is still out, so a test starts with none waiting. */
export async function clearLinks(/** @type {any} */ c, /** @type {any} */ job) {
  for (const l of (await c.ok('GET', `/api/links?job_id=${job.id}`)).items) if (l.state !== 'taken_back') await c.ok('POST', `/api/links/${l.id}/take-back`);
}

/** Exactly `n` people on the job's shortlist, each shown at the default level; everyone else off. -> {rows, level, hide} */
export async function freshShortlist(/** @type {any} */ c, /** @type {any} */ job, n = SHORT) {
  await clearLinks(c, job);
  const all = (await c.ok('GET', `/api/jobs/${job.id}/applications?limit=200`)).items;

  for (const r of all.filter((/** @type {any} */ x) => x.shortlisted)) await c.ok('PUT', `/api/applications/${r.id}/shortlist`, { on: false });
  const level = (await c.ok('GET', `/api/jobs/${job.id}/recipients`)).default_level;
  const on = [];
  let hide;
  for (const r of all) {
    if (on.length >= n) break;
    if (r.status === 'moved_on') continue;
    await c.ok('PUT', `/api/applications/${r.id}/shortlist`, { on: true });
    hide = await c.ok('POST', `/api/jobs/${job.id}/shortlist/hide-identity`, {});
    const view = await c.ok('GET', `/api/jobs/${job.id}/shortlist?level=${level}`);
    if (view.missing) await c.ok('PUT', `/api/applications/${r.id}/shortlist`, { on: false });
    else on.push(r);
  }
  if (on.length < n) throw new Error(`only ${on.length} of ${n} people could be shown`);
  return { rows: on, level, hide };
}

/** Sends the shortlist to the unit's people: -> the first link ({id, url, password, ...}) and the code in the url. */
export async function sendOne(/** @type {any} */ c, /** @type {any} */ job, extra = {}) {
  const sent = await c.ok('POST', `/api/jobs/${job.id}/links`, { reviewer_id: (await c.ok('GET', `/api/jobs/${job.id}/recipients`)).items[0].reviewer.id, ...extra });
  return { ...sent, code: sent.url.split('#')[1] };
}

/** A reviewer: a client with no sign-in. */
export async function reviewer(/** @type {any} */ link, password = link.password) {
  const g = new Client();
  const r = await g.call('POST', '/api/guest/open', { code: link.code, password });
  return { g, r };
}

export async function eventsOf(/** @type {any} */ c, /** @type {any} */ jobId, /** @type {any} */ name) {
  return allEvents(c, `job_id=${jobId}&name=${name}`);
}

/** Every event of a filter, newest first: pages of 200, so a count taken before and after a step stays exact. */
export async function allEvents(/** @type {any} */ c, /** @type {any} */ query) {
  const out = [];
  for (let offset = 0; ; offset += 200) {
    const page = (await c.ok('GET', `/api/events?${query}&limit=200&offset=${offset}`)).items;
    out.push(...page);
    if (page.length < 200) return out;
  }
}

/** Waits until fn() is true, up to `s` seconds. */
export async function until(/** @type {any} */ fn, s = 20) {
  const t = Date.now();
  while (Date.now() - t < s * 1000) {
    const v = await fn();
    if (v) return v;
    await sleep(1000);
  }
  return null;
}

export const own = async (/** @type {'carbon' | 'silico'} */ side) => Client.as(LEAD[side]);
