// Step 1: a job from a saved job, from pasted text; criteria drafted, edited, confirmed. Bank: tied to a budgeted
// HR position, pay band from it. Silico: no HR position, no error. The same text again: 0 AI calls.
import { Client, LEAD, md5id, read, jobFixture, sleep, test } from './lib.mjs';

async function draftWait(c, job) {
  const t = Date.now();
  while (job.criteria_state === 'drafting' && Date.now() - t < 120000) { await sleep(1000); job = await c.ok('GET', `/api/jobs/${job.id}`); }
  return job;
}

test('step 1 jobs and criteria', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const fx = jobFixture('cb_ops');
  const pos = (await cb.ok('GET', '/api/hr-positions')).items.find((p) => p.id === fx.position_id);
  check(!!pos, `bank: ${fx.position_id} is in the budgeted HR positions`);
  const tpl = (await cb.ok('GET', '/api/job-templates')).items[0];
  check(tpl && tpl.text && tpl.criteria.length > 0, 'bank: saved jobs come with their text and criteria');
  const noPos = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id });
  check(noPos.status === 422, `bank: a job with no HR position is refused (${noPos.status})`);
  let job = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, hr_position_id: pos.id });
  check(job.id && job.criteria_state === 'drafted' && job.criteria.length === tpl.criteria.length, 'bank: from a saved job, criteria copied at once');
  check(!!job.pay_band, `bank: pay band taken from the HR position (${job.pay_band})`);
  const edited = job.criteria.map((x, i) => (i === 0 ? { ...x, text: `${x.text}`.slice(0, 80) + ' (edited)' } : x));
  job = await cb.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: [...edited, { must: false, kind: 'skill', text: 'Added by the recruiter' }] });
  check(job.criteria.some((x) => x.edited) && job.criteria.some((x) => x.drafted_by === 'person'), 'bank: edits are marked, new lines are the person\'s');
  const nine = await cb.call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: Array.from({ length: 9 }, (_, i) => ({ must: true, kind: 'skill', text: `Must ${i}` })) });
  const tooMany = await cb.call('POST', `/api/jobs/${job.id}/confirm`);
  check(nine.status === 200 && tooMany.body?.error?.code === 'too_many_musts', 'bank: 9 must-haves cannot be confirmed');
  await cb.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: edited });
  job = await cb.ok('POST', `/api/jobs/${job.id}/confirm`);
  check(job.status === 'confirmed' && job.confirmed && job.confirmed.role, `bank: confirmed, with who (${job.confirmed?.role})`);
  const locked = await cb.call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: edited });
  check(locked.body?.error?.code === 'job_locked', 'bank: a confirmed job cannot change');

  const si = await Client.as(LEAD.silico);
  const sfx = jobFixture('si_devops');
  const text = read(`fixtures/jobs/${sfx.file}`).toString('utf8');
  const unit_id = md5id(`unit:silico:${sfx.pod}`);
  let a = await draftWait(si, await si.ok('POST', '/api/jobs', { made_from: 'text', text, unit_id, title: sfx.title }));
  check(a.criteria_state === 'drafted' && a.criteria.length > 0, `silico: from text, no HR position, drafted ${a.criteria.length} criteria`);
  let b = await draftWait(si, await si.ok('POST', '/api/jobs', { made_from: 'text', text, unit_id, title: sfx.title }));
  const ev = (await si.ok('GET', `/api/events?job_id=${b.id}&name=criteria.drafted`)).items[0];
  check(b.criteria_state === 'drafted' && ev && ev.details.reused === true, 'silico: the same text again reuses the draft (0 AI calls)');
  const jobs = (await si.ok('GET', '/api/jobs?limit=2')).items;
  check(jobs[0].id === b.id, 'jobs list is newest first');
});
