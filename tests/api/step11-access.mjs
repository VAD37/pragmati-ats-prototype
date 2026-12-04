// Step 11: someone who should not see. Bank: a branch manager searches for an executive job: nothing, one blocked
// event. Silico: a recruiter of the EU pod opens a US pod job: nothing, one blocked event.
import { Client, LEAD, md5id, test } from './lib.mjs';

async function blockedCount(admin) {
  return (await admin.ok('GET', '/api/events?name=access.blocked&limit=1')).total;
}

test('step 11 access refused', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const pos = (await cb.ok('GET', '/api/hr-positions')).items.find((p) => p.grade && p.grade.startsWith('E'));
  check(!!pos, `an executive position is budgeted (${pos?.id})`);
  const title = `Director of Treasury ${Date.now() % 100000}`;
  const exec = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: (await cb.ok('GET', '/api/job-templates')).items[0].id, unit_id: pos.unit_id, hr_position_id: pos.id, title });
  check(/executive/.test(exec.pay_band || ''), `the job is in the executive band (${exec.pay_band})`);
  const b0 = await blockedCount(cb);
  const mgr = await Client.as('u_cb_branchmgr_bao');
  const found = await mgr.ok('GET', `/api/jobs?q=${encodeURIComponent(title)}`);
  check(found.total === 0 && found.items.length === 0, 'branch manager: rows returned 0');
  const direct = await mgr.call('GET', `/api/jobs/${exec.id}`);
  check(direct.status === 404 && direct.body.error.message, `branch manager: the job id gives a plain not found (${direct.status})`);
  const b1 = await blockedCount(cb);
  check(b1 - b0 >= 1, `blocked-access events stored (${b1 - b0})`);

  const si = await Client.as(LEAD.silico);
  const tpl = (await si.ok('GET', '/api/job-templates')).items[0];
  const us = await si.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: md5id('unit:silico:pod_us_core') });
  const s0 = await blockedCount(si);
  const eu = await Client.as('u_si_recruiter_eu');
  const r = await eu.call('GET', `/api/jobs/${us.id}`);
  check(r.status === 404, `EU pod recruiter: the US pod job is not found (${r.status})`);
  const s1 = await blockedCount(si);
  check(s1 - s0 === 1, `one blocked-access event (${s1 - s0})`);
});
