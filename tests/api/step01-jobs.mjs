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
  const refs = (await cb.ok('GET', '/api/job-refs')).items;
  const pos = refs.find((p) => p.id === fx.position_id);
  check(!!pos, `bank: ${fx.position_id} is in the list of GET /api/job-refs, served by the client's module`);
  const old = (await cb.ok('GET', '/api/hr-positions')).items;
  check(old.length === refs.length, `the old route name still answers the same list (${old.length})`);
  const tpl = (await cb.ok('GET', '/api/job-templates')).items[0];
  check(tpl && tpl.text && tpl.criteria.length > 0, 'bank: saved jobs come with their text and criteria');
  const noPos = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id });
  check(noPos.status === 422 && noPos.body.error.field === 'external_ref', `bank: a job with no budgeted position is refused, and the refusal names the field (${noPos.status} ${noPos.body?.error?.field})`);
  const unknown = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, external_ref: 'POS-NOT-THERE' });
  check(unknown.status === 422 && unknown.body.error.field === 'external_ref', `bank: a position the HR system does not know is refused by the module, field named (${unknown.status})`);
  const long = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, external_ref: pos.id, title: 'T'.repeat(81) });
  check(long.status === 422 && long.body.error.field === 'title', `a title over 80 characters is refused, field named (${long.status} ${long.body?.error?.field})`);
  const noUnit = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, external_ref: pos.id });
  check(noUnit.status === 422 && noUnit.body.error.field === 'unit_id' && /branch/.test(noUnit.body.error.message) && !/team/i.test(noUnit.body.error.message), `no unit: the refusal uses the client's own unit words (${noUnit.body?.error?.message})`);
  const oldName = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, hr_position_id: pos.id });
  check(oldName.external_ref === pos.id, 'the old field name hr_position_id is still accepted on POST /api/jobs');
  let job = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, external_ref: pos.id });
  check(job.external_ref === pos.id && job.hr_position_id === pos.id, `bank: the job row holds the position (external_ref ${job.external_ref})`);
  check(job.id && job.criteria_state === 'drafted' && job.criteria.length === tpl.criteria.length, 'bank: from a saved job, criteria copied at once');
  check(!!job.pay_band, `bank: pay band taken from the position by the module (${job.pay_band})`);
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
  check(a.criteria_state === 'drafted' && a.criteria.length > 0 && a.external_ref === null, `silico: from text, no outside id, drafted ${a.criteria.length} criteria`);
  const noRefs = await si.ok('GET', '/api/job-refs');
  check(noRefs.total === 0, 'silico: GET /api/job-refs is empty for a client with no connector');
  let b = await draftWait(si, await si.ok('POST', '/api/jobs', { made_from: 'text', text, unit_id, title: sfx.title }));
  const ev = (await si.ok('GET', `/api/events?job_id=${b.id}&name=criteria.drafted`)).items[0];
  check(b.criteria_state === 'drafted' && ev && ev.details.reused === true, 'silico: the same text again reuses the draft (0 AI calls)');
  const jobs = (await si.ok('GET', '/api/jobs?limit=2')).items;
  check(jobs[0].id === b.id, 'jobs list is newest first');
});
