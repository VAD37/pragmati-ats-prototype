// A Carbon Bank session gets 404 or an empty list for every Silico id it tries (jobs, runs, CVs, people,
// applications, events, notes, tags), and the other way round.
import { Client, LEAD, test } from './lib.mjs';

async function idsOf(c) {
  const jobs = (await c.ok('GET', '/api/jobs?limit=20')).items.map((j) => j.id);
  const runs = (await c.ok('GET', '/api/runs?limit=20')).items.map((r) => r.id);
  const cards = (await c.ok('GET', '/api/cvs?limit=20')).items;
  const apps = [];
  for (const j of jobs.slice(0, 5)) apps.push(...(await c.ok('GET', `/api/jobs/${j}/applications?limit=5`)).items.map((a) => a.id));
  return { jobs, runs, cvs: cards.map((x) => x.cv_id), persons: cards.map((x) => x.person_id), apps };
}

async function tries(check, me, them, who) {
  let n = 0, bad = 0;
  const get = async (path, empty) => {
    n++;
    const r = await me.call('GET', path);
    const ok = empty ? r.status === 200 && r.body.total === 0 : r.status === 404;
    if (!ok) { bad++; console.log(`  leak: GET ${path} -> ${r.status}`); }
  };
  for (const id of them.jobs) {
    await get(`/api/jobs/${id}`);
    await get(`/api/jobs/${id}/applications`);
    await get(`/api/runs?job_id=${id}`, true);
    await get(`/api/events?job_id=${id}`, true);
    await get(`/api/notes?target_kind=job&target_id=${id}`, true);
  }
  for (const id of them.runs) { await get(`/api/runs/${id}`); await get(`/api/runs/${id}/items`); await get(`/api/events?run_id=${id}`, true); }
  for (const id of them.cvs) { await get(`/api/cvs/${id}`); await get(`/api/cvs/${id}/text`); await get(`/api/cvs/${id}/file`); }
  for (const id of them.persons) await get(`/api/persons/${id}`);
  for (const id of them.apps) await get(`/api/applications/${id}`);
  const post = await me.call('POST', `/api/applications/${them.apps[0]}/decisions`, { field: 'decision', value: 'reject', reason: 'This should never be allowed to happen' });
  n++; if (post.status !== 404) { bad++; console.log(`  leak: decision on the other client -> ${post.status}`); }
  check(n > 20 && bad === 0, `${who}: ${n} tries on the other client's ids, ${bad} answered`);
}

test('cross-client', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const si = await Client.as(LEAD.silico);
  const cbIds = await idsOf(cb), siIds = await idsOf(si);
  if (!siIds.jobs.length || !siIds.cvs.length || !cbIds.cvs.length) throw new Error('no data: run scripts/seed-demo.mjs first');
  await tries(check, cb, siIds, 'Carbon Bank session');
  await tries(check, si, cbIds, 'Silico session');
});
