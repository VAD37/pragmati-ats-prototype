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
  check(pos.detail === `Grade ${pos.grade}, ${pos.open} open`, `bank: the module sends one plain detail line for the form ("${pos.detail}")`);
  const old = await cb.call('GET', '/api/hr-positions');
  check(old.status === 404, `the old route name GET /api/hr-positions is gone (${old.status})`);
  const tpl = (await cb.ok('GET', '/api/job-templates')).items[0];
  check(tpl && tpl.text && tpl.criteria.length > 0, 'bank: saved jobs come with their text and criteria');
  const noPos = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id });
  check(noPos.status === 409 && noPos.body.error.code === 'confirm_needed' && noPos.body.error.reason === 'position_none' && noPos.body.error.field === 'external_ref', `bank: a job with no position is a question from HCM, not a refusal (${noPos.status} ${noPos.body?.error?.code} ${noPos.body?.error?.reason})`);
  const goOn = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, confirmed: true });
  const goOnLog = (await cb.ok('GET', `/api/events?name=module.confirmed&job_id=${goOn.id}&limit=5`)).items;
  check(goOn.external_ref === null && goOnLog.length === 1 && goOnLog[0].details.reason === 'position_none' && goOnLog[0].actor_kind === 'user', `bank: "continue anyway" makes the job and the log names the user (${goOnLog.length} module.confirmed)`);
  const unknown = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, external_ref: 'POS-NOT-THERE' });
  check(unknown.status === 409 && unknown.body.error.code === 'confirm_needed' && unknown.body.error.field === 'external_ref', `bank: a position the HR system does not know is asked about by the module, not refused (${unknown.status} ${unknown.body?.error?.code}; tests/api/modules.mjs walks "continue anyway")`);
  const long = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, external_ref: pos.id, title: 'T'.repeat(81) });
  check(long.status === 422 && long.body.error.field === 'title', `a title over 80 characters is refused, field named (${long.status} ${long.body?.error?.field})`);
  const noUnit = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, external_ref: pos.id });
  check(noUnit.status === 422 && noUnit.body.error.field === 'unit_id' && /branch/.test(noUnit.body.error.message) && !/team/i.test(noUnit.body.error.message), `no unit: the refusal uses the client's own unit words (${noUnit.body?.error?.message})`);
  const oldName = await cb.call('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, hr_position_id: pos.id });
  check(oldName.status === 409 && oldName.body.error.field === 'external_ref' && oldName.body.error.reason === 'position_none', `the old field name hr_position_id is no longer read: the job has no position, HCM asks (${oldName.status} ${oldName.body?.error?.field})`);
  let job = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: pos.unit_id, external_ref: pos.id });
  check(job.external_ref === pos.id && !('hr_position_id' in job), `bank: the job row holds the position as external_ref only (${job.external_ref})`);
  // The job description: the full text the job was made from. Kept, returned, editable until the job is confirmed.
  check(typeof job.description === 'string' && job.description === tpl.text && job.description.length > 100, `bank: the job carries the full text it was made from (${job.description?.length} characters)`);
  const newText = `${job.description}
Shift work on two Saturdays a month.
Salary 25,000,000 VND a month.
Contact hr@example.com`;
  const patched = await cb.ok('PATCH', `/api/jobs/${job.id}`, { description: newText });
  check(patched.description.includes('Shift work on two Saturdays a month.'), 'bank: PATCH stores the changed description and returns it');
  check(!/25,000,000|hr@example\.com/.test(patched.description), 'bank: a pay line and a contact line are dropped before the text is stored');
  const reread = await cb.ok('GET', `/api/jobs/${job.id}`);
  check(reread.description === patched.description && reread.criteria.length === job.criteria.length, 'bank: GET returns the same description; the criteria did not change');
  const listed = (await cb.ok('GET', '/api/jobs?limit=5')).items.find((/** @type {any} */ x) => x.id === job.id);
  check(listed && !('description' in listed), 'bank: a list row does not carry the description');
  const wrong = await cb.call('PATCH', `/api/jobs/${job.id}`, { description: 7 });
  check(wrong.status === 422 && wrong.body.error.field === 'description', `bank: a description that is not text is refused beside its field (${wrong.status})`);
  const tooLong = await cb.call('PATCH', `/api/jobs/${job.id}`, { description: 'x'.repeat(20001) });
  check(tooLong.status === 422 && tooLong.body.error.code === 'text_too_long' && tooLong.body.error.field === 'description', `bank: a description over 20,000 characters is refused (${tooLong.status} ${tooLong.body?.error?.code})`);
  check(job.id && job.criteria_state === 'drafted' && job.criteria.length === tpl.criteria.length, 'bank: from a saved job, criteria copied at once');
  check(!!job.pay_band, `bank: pay band taken from the position by the module (${job.pay_band})`);
  const edited = job.criteria.map((x, i) => (i === 0 ? { ...x, text: `${x.text}`.slice(0, 80) + ' (edited)' } : x));
  job = await cb.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: [...edited, { must: false, kind: 'skill', text: 'Added by the recruiter' }] });
  check(job.criteria.some((x) => x.edited) && job.criteria.some((x) => x.drafted_by === 'person'), 'bank: edits are marked, new lines are the person\'s');
  const early = await cb.call('POST', '/api/runs', { job_id: job.id, source_id: md5id('source:carbon:board_a'), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  check(early.status === 409 && early.body.error.code === 'criteria_not_confirmed' && !!early.body.error.message, `bank: a run on a job whose criteria are not confirmed is refused (${early.status} ${early.body?.error?.code})`);
  const noRuns = await cb.ok('GET', `/api/runs?job_id=${job.id}`);
  check(noRuns.items.length === 0, `bank: and no run was made (${noRuns.items.length})`);
  const nine = await cb.call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: Array.from({ length: 9 }, (_, i) => ({ must: true, kind: 'skill', text: `Must ${i}` })) });
  const tooMany = await cb.call('POST', `/api/jobs/${job.id}/confirm`);
  check(nine.status === 200 && tooMany.body?.error?.code === 'too_many_musts', 'bank: 9 must-haves cannot be confirmed');
  await cb.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: edited });
  job = await cb.ok('POST', `/api/jobs/${job.id}/confirm`);
  check(job.status === 'confirmed' && job.confirmed && job.confirmed.role, `bank: confirmed, with who (${job.confirmed?.role})`);
  const locked = await cb.call('PUT', `/api/jobs/${job.id}/criteria`, { criteria: edited });
  check(locked.body?.error?.code === 'job_locked', 'bank: a confirmed job cannot change');
  const lockedText = await cb.call('PATCH', `/api/jobs/${job.id}`, { description: 'Another text for this job, long enough to be one.' });
  check(lockedText.status === 409 && lockedText.body.error.code === 'job_locked' && lockedText.body.error.field === 'description',
    `bank: the description of a confirmed job is locked, and the refusal names the field (${lockedText.status} ${lockedText.body?.error?.field})`);
  check((await cb.ok('GET', `/api/jobs/${job.id}`)).description === patched.description, 'bank: and the stored description is unchanged');

  // Row 51: a job with no band named is stored at its maker's own band, not the lowest, which every rank of the unit sees.
  const tr = await Client.as('u_cb_recruiter_khanh');
  const trSession = await tr.ok('GET', '/api/session');
  const noBand = await tr.ok('POST', '/api/jobs', { made_from: 'text', text: read(`fixtures/jobs/${jobFixture('si_devops').file}`).toString('utf8'), unit_id: trSession.units[0].id, title: 'No band named', confirmed: true });
  check(trSession.pay_top === 'cb_band_manager' && noBand.pay_band === trSession.pay_top, `bank: a job with no band named is made at the maker's own band, not the lowest (${noBand.pay_band}; maker's top ${trSession.pay_top})`);

  const si = await Client.as(LEAD.silico);
  const sfx = jobFixture('si_devops');
  const text = read(`fixtures/jobs/${sfx.file}`).toString('utf8');
  const unit_id = md5id(`unit:silico:${sfx.pod}`);
  let a = await draftWait(si, await si.ok('POST', '/api/jobs', { made_from: 'text', text, unit_id, title: sfx.title }));
  check(a.criteria_state === 'drafted' && a.criteria.length > 0 && a.external_ref === null, `silico: from text, no outside id, drafted ${a.criteria.length} criteria`);
  check(a.pay_band === null, `silico: a client with no pay ladder still makes the job, with no band (${a.pay_band})`);
  const noRefs = await si.ok('GET', '/api/job-refs');
  check(noRefs.total === 0, 'silico: GET /api/job-refs is empty for a client with no connector');
  let b = await draftWait(si, await si.ok('POST', '/api/jobs', { made_from: 'text', text, unit_id, title: sfx.title }));
  const ev = (await si.ok('GET', `/api/events?job_id=${b.id}&name=criteria.drafted`)).items[0];
  check(b.criteria_state === 'drafted' && ev && ev.details.reused === true, 'silico: the same text again reuses the draft (0 AI calls)');
  const jobs = (await si.ok('GET', '/api/jobs?limit=2')).items;
  check(jobs[0].id === b.id, 'jobs list is newest first');
});
