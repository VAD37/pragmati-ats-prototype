// The plain client: a third client that is rows and settings only (fixtures/seed/third_client.json ->
// db/seed/070_third_client.sql): no module, no line of core code, no schema change. It is on the sign-in page. Its user
// walks steps 1, 2, 5 and 9 on the mock AI, with its own unit words, unit tree, rank ladder, review route and job
// reference, and GET /api/modules is empty for it (the core runs alone).
import { Client, LEAD, json, md5id, manifest, runOf, sleep, test } from './lib.mjs';

const fx = json('fixtures/seed/third_client.json');
const T = fx.client.code;
const USER = fx.users[0].id;
const TEXT = `Store Operations Analyst

We are hiring an analyst for store operations reporting.

Must have:
- 2 or more years of SQL
- Excel for weekly reports
- English, working level

Nice to have:
- Python
- Experience in retail`;

test('plain client', async (check) => {
  const users = (await new Client().ok('GET', '/api/session/users')).items;
  const card = users.find((u) => u.client.code === T);
  check(users.length === 3 && card && card.code === USER && card.client.name === fx.client.name && /Sees all 2 regions and all 4 stores/.test(card.can), `it is the third card on the sign-in page, from data (${users.map((u) => u.client.code).join(', ')}; "${card?.can}")`);

  const c = await Client.as(USER);
  const s = await c.ok('GET', '/api/session');
  check(s.client.code === T && s.client.name === fx.client.name, `signed in to ${s.client.name}`);
  const words = [...new Set(s.units.map((u) => u.kind_label))].sort().join(', ');
  check(s.units.length === fx.units.length && words === 'region, store', `its user is given 2 regions and has all ${s.units.length} units through the tree, in its own words (${words})`);
  check(s.client.job_ref && s.client.job_ref.label === fx.job_ref.label && s.client.job_ref.required === false && s.client.job_ref.lookup === false, `its job reference is a setting (${JSON.stringify(s.client.job_ref)})`);
  const mods = await c.ok('GET', '/api/modules');
  check(mods.total === 0 && mods.items.length === 0, `GET /api/modules is empty for it (${mods.total})`);
  check(s.client.ui.motion === 'full' && s.client.ui.density === 'normal', `client.ui is the plain look (${JSON.stringify(s.client.ui)})`);
  // What scripts/seed-demo.mjs left for it: 2 jobs with confirmed criteria and a run of 20 CVs.
  const seededTitles = json('fixtures/jobs/northwind.json').jobs.map((/** @type {any} */ j) => j.title);
  const seeded = (await c.ok('GET', '/api/jobs?limit=200')).items.filter((/** @type {any} */ j) => seededTitles.includes(j.title));
  check(seeded.length === 2 && seeded.every((/** @type {any} */ j) => j.status === 'confirmed'), `seeded: 2 jobs with confirmed criteria (${seeded.length}: ${seeded.map((/** @type {any} */ j) => j.status).join(', ')}); run scripts/seed-demo.mjs first when it is not so`);
  const seededRuns = (await c.ok('GET', '/api/runs?limit=200')).items.filter((/** @type {any} */ r) => r.total === 20);
  check(seededRuns.length === 1 && seededRuns[0].status === 'done', `seeded: one run of 20 CVs, done (${seededRuns.length})`);
  const refs = await c.ok('GET', '/api/job-refs');
  check(refs.total === 0, 'GET /api/job-refs is empty: no connector, no module');

  const store = md5id(`unit:${T}:nw_store_quay`);
  const route = await c.ok('GET', `/api/units/${store}/review-route`);
  check(route.total === 2 && route.items[0].reviewer.role === 'store_manager' && route.items[1].reviewer.role === 'regional_director' && route.items[1].reviewer.role_label === 'regional director',
    `a store's shortlists go to its store manager, then the regional director (${route.items.map((r) => r.reviewer.label).join(' / ')})`);

  // Step 1: a job from pasted text, with the client's own reference and rank.
  // Row 51: no band named (no module, no form field): the job takes the maker's own band, never the lowest of the ladder
  // (the recruiter's top rank is 2: management; the lowest, store, would open the job to every rank of the unit).
  const noBand = await c.call('POST', '/api/jobs', { made_from: 'text', text: TEXT, unit_id: store, title: 'Store Operations Analyst', external_ref: 'REQ-1042' });
  check(noBand.status === 201 && noBand.body.pay_band === 'nw_rank_management' && noBand.body.pay_band === s.pay_top, `step 1: a job with no pay band is made at its maker's own band (${noBand.status} ${noBand.body?.pay_band ?? noBand.body?.error?.message})`);
  const badBand = await c.call('POST', '/api/jobs', { made_from: 'text', text: TEXT, unit_id: store, title: 'x', pay_band: 'no_such_rank' });
  check(badBand.status === 422 && badBand.body.error.field === 'pay_band', `step 1: a rank that is not on the ladder is still refused (${badBand.status} ${badBand.body?.error?.field})`);
  const noUnit = await c.call('POST', '/api/jobs', { made_from: 'text', text: TEXT, title: 'x', pay_band: 'nw_rank_store' });
  check(noUnit.status === 422 && /region or store/.test(noUnit.body.error.message), `step 1: a refusal uses its unit words (${noUnit.body?.error?.message})`);
  let job = await c.ok('POST', '/api/jobs', { made_from: 'text', text: TEXT, unit_id: store, title: 'Store Operations Analyst 2', external_ref: 'REQ-1043' });
  const t = Date.now();
  while (job.criteria_state === 'drafting' && Date.now() - t < 120000) { await sleep(1000); job = await c.ok('GET', `/api/jobs/${job.id}`); }
  check(job.criteria_state === 'drafted' && job.criteria.length > 0, `step 1: criteria drafted from the text (${job.criteria.length})`);
  check(job.external_ref === 'REQ-1043' && job.unit.id === store, `step 1: the job keeps its reference (${job.external_ref})`);
  let n = 0;
  const checked = job.criteria.map((x) => ({ ...x, must: x.must && !String(x.tag).startsWith('new:') && ++n <= 8 }));
  job = await c.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: checked });
  job = await c.ok('POST', `/api/jobs/${job.id}/confirm`);
  check(job.status === 'confirmed' && job.pay_band === 'nw_rank_management', `step 1: confirmed (${job.status}, rank ${job.pay_band})`);

  // Step 2: an upload run from one of its own sources.
  const files = manifest().filter((f) => f.client === 'silico' && f.role === 'data' && !(f.flags || []).includes('bad_file')).slice(0, 4);
  const { run } = await runOf(c, job.id, files, { client: T, source: fx.sources[0].id });
  check(run.status === 'done' && run.total === files.length, `step 2: the run of ${files.length} CVs ends (${run.status}, failed ${run.failed}, skipped ${run.skipped})`);

  // "Recent" is core (default 73): the bell works with no module. The feed is built from the events by a core listener.
  let recent = { items: [], unread: 0, total: 0 };
  for (let i = 0; i < 30; i++) {
    recent = await c.ok('GET', '/api/notifications?limit=100');
    if (recent.items.some((x) => x.kind === 'run_done' && x.run_id === run.id)) break;
    await sleep(1000);
  }
  const kinds = new Set(recent.items.filter((x) => x.job?.id === job.id).map((x) => x.kind));
  check(kinds.has('job_made') && kinds.has('run_done') && recent.unread > 0, `Recent: the plain client's bell shows its job and its finished run, with no module (${[...kinds].join(', ')}; ${recent.unread} unread)`);
  check((await c.ok('POST', '/api/notifications/seen')).unread === 0 && (await c.ok('GET', '/api/notifications?limit=1')).unread === 0, 'Recent: seen empties the count');

  // Step 5: the screened list.
  const list = await c.ok('GET', `/api/jobs/${job.id}/applications?limit=200`);
  check(list.total > 0 && ['strong', 'good', 'partial', 'low'].every((b) => typeof list.bands[b] === 'number'), `step 5: the screened list has ${list.total} rows in four bands (${JSON.stringify(list.bands)})`);
  check(list.items.every((r) => r.results.length === job.criteria.length), 'step 5: a result for each criterion on every row');

  // Step 9: a decision with a reason.
  const row = list.items[0];
  const short = await c.call('POST', `/api/applications/${row.id}/decisions`, { field: 'decision', value: 'hold', reason: 'too short' });
  check(short.status === 422 && short.body.error.code === 'reason_too_short' && short.body.error.field === 'reason', 'step 9: a reason under 20 characters is refused, field named');
  const held = await c.ok('POST', `/api/applications/${row.id}/decisions`, { field: 'decision', value: 'hold', reason: 'Waiting for the store manager to confirm the shift pattern' });
  check(held.decision === 'hold', `step 9: decision stored with its reason (${held.decision})`);
  const ev = (await c.ok('GET', `/api/events?job_id=${job.id}&name=application.decided&limit=5`)).items[0];
  check(ev && ev.details.new === 'hold' && !('reason' in ev.details), 'step 9: one event, no free text');

  // The walls hold for it as for the pilots.
  const north = await Client.as(fx.users[1].id);
  const hidden = await north.call('GET', `/api/jobs/${job.id}`);
  check(hidden.status === 404, `its North Region user does not see a job of a South Region store (${hidden.status})`);
  const pilot = await Client.as(LEAD.carbon);
  const other = await pilot.call('GET', `/api/jobs/${job.id}`);
  check(other.status === 404, `a pilot client's user does not see its job (${other.status})`);
  const mine = (await c.ok('GET', '/api/jobs?limit=200')).items;
  check(mine.length > 0 && mine.every((j) => fx.units.some((u) => md5id(`unit:${T}:${u.id}`) === j.unit.id)), 'its user lists only its own jobs');
});
