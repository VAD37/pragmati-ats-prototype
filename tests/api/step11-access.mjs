// Step 11: someone who should not see. Bank: a branch manager looks for a person in the executive band, and for
// the executive job: nothing, one blocked-access event per try. Silico: a person is kept to the US pod; a recruiter
// of the EU pod finds them before, and not after: nothing, one blocked-access event per try. Counts are exact.
import { Client, LEAD, eventTotal, freshCv, md5id, runOf, test } from './lib.mjs';

/** One try by `who` that must find nothing; exactly one access.blocked event with this reason, read by `lead`.
 * @param {(ok: any, what: string) => void} check @param {Client} lead @param {string} what @param {string} reason @param {() => Promise<boolean>} attempt */
async function refusedOnce(check, lead, what, reason, attempt) {
  const before = await eventTotal(lead, 'access.blocked');
  const nothing = await attempt();
  const after = await lead.ok('GET', '/api/events?name=access.blocked&limit=1');
  const ev = after.items[0];
  check(nothing, `${what}: nothing found`);
  check(after.total - before === 1 && ev?.details.reason === reason && ev?.actor_kind === 'user' && !!ev?.actor_name,
    `${what}: exactly one blocked-access event, reason ${reason}, with the user (${after.total - before}; ${ev?.details.reason}; ${ev?.actor_name})`);
}

test('step 11 access refused', async (check) => {
  // ---- the bank: a person whose only job is in the executive band
  const cb = await Client.as(LEAD.carbon);
  const pos = (await cb.ok('GET', '/api/job-refs')).items.find((/** @type {any} */ p) => p.grade && p.grade.startsWith('E'));
  check(!!pos, `an executive position is budgeted (${pos?.id})`);
  const title = `Director of Treasury ${Date.now() % 100000}`;
  const tplId = (await cb.ok('GET', '/api/job-templates')).items[0].id;
  let exec = await cb.ok('POST', '/api/jobs', { made_from: 'template', template_id: tplId, unit_id: pos.unit_id, external_ref: pos.id, title });
  check(/executive/.test(exec.pay_band || ''), `the job is in the executive band (${exec.pay_band})`);
  exec = await cb.ok('POST', `/api/jobs/${exec.id}/confirm`);
  const cv = freshCv({ family: 'Đinh Thị' });
  const { run } = await runOf(cb, exec.id, [cv], { client: 'carbon', source: 'board_a' });
  const item = (await cb.ok('GET', `/api/runs/${run.id}/items`)).items[0];
  check(run.status === 'done' && item?.outcome === 'ok', `a CV is screened on the executive job (${run.status}; ${item?.outcome})`);
  const seen = await cb.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.given)}`);
  check(seen.total === 1 && seen.items[0].cv_id === item.cv.id, `the recruiter with the top band finds the person by name (${seen.total})`);

  const mgr = await Client.as('u_cb_branchmgr_bao');
  await refusedOnce(check, cb, 'branch manager, the person by name', 'pay_band', async () => {
    const r = await mgr.ok('GET', `/api/cvs?q=${encodeURIComponent(cv.given)}`);
    return r.total === 0 && r.items.length === 0;
  });
  await refusedOnce(check, cb, 'branch manager, the CV by id', 'pay_band', async () => {
    const r = await mgr.call('GET', `/api/cvs/${item.cv.id}`);
    return r.status === 404 && !!r.body.error.message && !JSON.stringify(r.body).includes(cv.given);
  });
  await refusedOnce(check, cb, 'branch manager, the CV text by id', 'pay_band', async () => (await mgr.call('GET', `/api/cvs/${item.cv.id}/text?view=masked`)).status === 404);
  await refusedOnce(check, cb, 'branch manager, the person by id', 'pay_band', async () => (await mgr.call('GET', `/api/persons/${item.cv.person_id}`)).status === 404);
  await refusedOnce(check, cb, 'branch manager, the job by title', 'unit', async () => {
    const r = await mgr.ok('GET', `/api/jobs?q=${encodeURIComponent(title)}`);
    return r.total === 0 && r.items.length === 0;
  });
  await refusedOnce(check, cb, 'branch manager, the job by id', 'unit', async () => (await mgr.call('GET', `/api/jobs/${exec.id}`)).status === 404);
  const mine = await mgr.ok('GET', '/api/events?name=access.blocked&limit=1');
  check(mine.total === 0, `the refused user reads none of the blocked-access events (${mine.total})`);

  // ---- Silico: a person kept to the US pod
  const si = await Client.as(LEAD.silico);
  const usPod = md5id('unit:silico:pod_us_core');
  const tpl = (await si.ok('GET', '/api/job-templates')).items[0];
  let us = await si.ok('POST', '/api/jobs', { made_from: 'template', template_id: tpl.id, unit_id: usPod });
  const eu = await Client.as('u_si_recruiter_eu');
  await refusedOnce(check, si, 'EU pod recruiter, the US pod job by id', 'unit', async () => (await eu.call('GET', `/api/jobs/${us.id}`)).status === 404);

  if (us.criteria.filter((/** @type {any} */ x) => x.must).length > 8) {
    let n = 0;
    us = await si.ok('PUT', `/api/jobs/${us.id}/criteria`, { criteria: us.criteria.map((/** @type {any} */ x) => ({ ...x, must: x.must && ++n <= 8 })) });
  }
  await si.ok('POST', `/api/jobs/${us.id}/confirm`);
  const dev = freshCv({ family: 'Phạm Văn', role: 'Backend engineer' });
  const usRun = await runOf(si, us.id, [dev], { client: 'silico', source: 'board_a' });
  const usItem = (await si.ok('GET', `/api/runs/${usRun.run.id}/items`)).items[0];
  check(usRun.run.status === 'done' && usItem?.outcome === 'ok', `a CV is screened on the US pod job (${usRun.run.status}; ${usItem?.outcome})`);
  const personId = usItem.cv.person_id;
  const before = await eu.ok('GET', `/api/cvs?q=${encodeURIComponent(dev.given)}`);
  check(before.total === 1, `before: the EU pod recruiter finds the person (${before.total})`);

  const notTheirs = await eu.call('PUT', `/api/persons/${personId}/units`, { unit_ids: [usPod] });
  check(notTheirs.status === 422 && notTheirs.body.error.field === 'unit_ids', `a user cannot keep a person to a unit that is not theirs (${notTheirs.status})`);
  const restricted0 = await eventTotal(si, 'person.restricted');
  const kept = await si.ok('PUT', `/api/persons/${personId}/units`, { unit_ids: [usPod], reason: 'client_exclusive' });
  const rev = await si.ok('GET', '/api/events?name=person.restricted&limit=1');
  check(kept.unit_ids.length === 1 && rev.total === restricted0 + 1 && rev.items[0].actor_user_id === md5id(`user:${LEAD.silico}`) && rev.items[0].details.reason === 'client_exclusive',
    `the person is kept to the US pod: one person.restricted event with the user (${rev.total - restricted0}; ${rev.items[0]?.actor_name})`);

  await refusedOnce(check, si, 'EU pod recruiter, the kept person by name', 'person_scope', async () => {
    const r = await eu.ok('GET', `/api/cvs?q=${encodeURIComponent(dev.given)}`);
    return r.total === 0 && r.items.length === 0;
  });
  await refusedOnce(check, si, 'EU pod recruiter, the kept person\'s CV by id', 'person_scope', async () => (await eu.call('GET', `/api/cvs/${usItem.cv.id}`)).status === 404);
  await refusedOnce(check, si, 'EU pod recruiter, the kept person by id', 'person_scope', async () => (await eu.call('GET', `/api/persons/${personId}`)).status === 404);
  const reopen = await eu.call('PUT', `/api/persons/${personId}/units`, { unit_ids: [] });
  check(reopen.status === 404, `the EU pod recruiter cannot open the person again (${reopen.status})`);
  const still = await si.ok('GET', `/api/cvs?q=${encodeURIComponent(dev.given)}`);
  check(still.total === 1, `a user with the US pod still finds the person (${still.total})`);
});
