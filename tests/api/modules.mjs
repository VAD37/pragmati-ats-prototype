// Modules (DONE@d995f05 defaults 83 to 86): each pilot's list, HCM asks instead of refusing and "continue anyway" goes
// through with an event naming the person, the light-screen module sets client.ui, a client with none gets the plain look.
// Exact counts: a change in what a client has breaks this test on purpose.
import { Client, LEAD, test } from './lib.mjs';

const CARBON = ['hcm', 'light_screen', 'carbon_numbers', 'linkedin', 'mock_import', 'mock_notify'];
const SILICO = ['silico_pod_wall', 'silico_client_review', 'silico_placed_person', 'silico_numbers', 'linkedin', 'mock_import', 'mock_notify'];

/** @param {Client} c @param {any} job @returns {Promise<any>} */
async function trimmed(c, job) {
  let n = 0;
  return c.ok('PUT', `/api/jobs/${job.id}/criteria`, { criteria: job.criteria.map((/** @type {any} */ x) => ({ ...x, must: x.must && ++n <= 8 })) });
}

test('modules', async (check) => {
  const cb = await Client.as(LEAD.carbon);
  const si = await Client.as(LEAD.silico);

  // The lists.
  const mc = await cb.ok('GET', '/api/modules');
  check(mc.total === 6 && mc.items.map((/** @type {any} */ m) => m.name).join() === CARBON.join(), `Carbon Bank has 6 modules in order (${mc.items.map((/** @type {any} */ m) => m.name).join(', ')})`);
  check(mc.items.every((/** @type {any} */ m) => typeof m.title === 'string' && m.title && typeof m.description === 'string' && m.description.length > 20 && !/not installed/.test(m.description) && m.on === true), 'each has a title, a plain description and is on');
  check(mc.items.every((/** @type {any} */ m, /** @type {number} */ i) => m.position === i + 1), 'positions run 1 to 6');
  check(mc.items.every((/** @type {any} */ m) => m.translations?.vi?.title && m.translations.vi.description.length > 20), 'every module sends its Vietnamese title and line under translations.vi');
  const ms = await si.ok('GET', '/api/modules');
  check(ms.total === 7 && ms.items.map((/** @type {any} */ m) => m.name).join() === SILICO.join(), `Silico has 7 modules in order (${ms.items.map((/** @type {any} */ m) => m.name).join(', ')})`);
  check(ms.items.every((/** @type {any} */ m) => m.description && !/not installed/.test(m.description) && m.on === true), 'each of Silico\'s has a plain description and is on');
  check(!ms.items.some((/** @type {any} */ m) => /hcm|light_screen/.test(m.name)) && !mc.items.some((/** @type {any} */ m) => /^silico_/.test(m.name)), 'no module of the other pilot is listed');
  const hcmBefore = mc.items[0];

  // The look.
  const sc = await cb.ok('GET', '/api/session');
  const ss = await si.ok('GET', '/api/session');
  check(sc.client.ui.motion === 'off' && sc.client.ui.density === 'compact', `Carbon Bank: client.ui is ${JSON.stringify(sc.client.ui)}`);
  check(ss.client.ui.motion === 'full' && ss.client.ui.density === 'normal', `Silico: client.ui is ${JSON.stringify(ss.client.ui)}`);

  // HCM asks.
  const refs = (await cb.ok('GET', '/api/job-refs')).items;
  const good = refs.find((/** @type {any} */ p) => p.id === 'POS-CB-1041');
  const tpl = (await cb.ok('GET', '/api/job-templates')).items[0];
  const base = { made_from: 'template', template_id: tpl.id, unit_id: good.unit_id };
  const jobsBefore = (await cb.ok('GET', '/api/jobs?limit=1')).total;

  const missing = await cb.call('POST', '/api/jobs', { ...base, external_ref: 'POS-NOT-THERE' });
  check(missing.status === 409 && missing.body.error.code === 'confirm_needed' && missing.body.error.message === 'This position is not in HCM. Continue anyway?' && missing.body.error.field === 'external_ref' && missing.body.error.module === 'hcm' && missing.body.error.reason === 'position_missing',
    `unknown position: 409 confirm_needed with the question (${missing.status} ${missing.body?.error?.message})`);
  check((await cb.ok('GET', '/api/jobs?limit=1')).total === jobsBefore, 'and no job was stored');

  const noBudget = await cb.call('POST', '/api/jobs', { ...base, external_ref: 'POS-CB-2211' });
  check(noBudget.status === 409 && noBudget.body.error.message === 'This position has no budget in HCM. Continue anyway?' && noBudget.body.error.reason === 'position_no_budget' && noBudget.body.error.module === 'hcm', `frozen position: the no-budget question (${noBudget.status} ${noBudget.body?.error?.message})`);
  const filled = await cb.call('POST', '/api/jobs', { ...base, external_ref: 'POS-CB-1042' });
  check(filled.status === 409 && filled.body.error.reason === 'position_no_budget', `filled position: the same question (${filled.status})`);

  const fine = await cb.ok('POST', '/api/jobs', { ...base, external_ref: 'POS-CB-1041', confirmed: true });
  check(fine.external_ref === 'POS-CB-1041' && !!fine.pay_band, 'a budgeted position goes through, and "confirmed: true" with nothing asked is a normal request');
  check((await cb.ok('GET', `/api/events?job_id=${fine.id}&name=module.confirmed`)).total === 0, 'and writes no module.confirmed event');

  // "Continue anyway".
  const frozen = await cb.ok('POST', '/api/jobs', { ...base, external_ref: 'POS-CB-2211', confirmed: true });
  check(frozen.external_ref === 'POS-CB-2211' && frozen.status === 'draft' && !!frozen.pay_band, `frozen position with confirmed: true: job made, pay band from its grade (${frozen.pay_band})`);
  const ev = (await cb.ok('GET', `/api/events?job_id=${frozen.id}&name=module.confirmed`)).items;
  check(ev.length === 1 && ev[0].actor_kind === 'user' && ev[0].actor_name === 'Khanh Bui' && ev[0].details.module === 'hcm' && ev[0].details.reason === 'position_no_budget' && ev[0].details.action === 'job.make',
    `one module.confirmed event on the job naming the person (${ev[0]?.actor_name}, ${JSON.stringify(ev[0]?.details)})`);

  const anyway = await cb.ok('POST', '/api/jobs', { ...base, external_ref: 'POS-NOT-THERE', confirmed: true });
  check(anyway.external_ref === 'POS-NOT-THERE' && anyway.status === 'draft', 'unknown position, confirmed: the job is made with the reference the person typed');

  // The confirm step asks too.
  await trimmed(cb, anyway);
  const ask2 = await cb.call('POST', `/api/jobs/${anyway.id}/confirm`);
  check(ask2.status === 409 && ask2.body.error.code === 'confirm_needed' && ask2.body.error.reason === 'position_missing', `confirm step: asks again (${ask2.status} ${ask2.body?.error?.reason})`);
  check((await cb.ok('GET', `/api/jobs/${anyway.id}`)).status === 'draft', 'and the job is still a draft');
  const done = await cb.ok('POST', `/api/jobs/${anyway.id}/confirm`, { confirmed: true });
  check(done.status === 'confirmed', 'confirm with confirmed: true goes through');
  const evs = (await cb.ok('GET', `/api/events?job_id=${anyway.id}&name=module.confirmed`)).items;
  check(evs.length === 2 && evs.map((/** @type {any} */ e) => e.details.action).sort().join() === 'job.confirm,job.make' && evs.every((/** @type {any} */ e) => e.actor_name === 'Khanh Bui'), `two events on that job, make and confirm, both naming the person (${evs.map((/** @type {any} */ e) => e.details.action).join()})`);
  const quiet = await cb.ok('POST', '/api/jobs', { ...base, external_ref: 'POS-CB-1041' });
  await trimmed(cb, quiet);
  const calm = await cb.call('POST', `/api/jobs/${quiet.id}/confirm`);
  check(calm.status === 200 && calm.body.status === 'confirmed', `a budgeted position confirms with no question (${calm.status})`);

  // The modules page says what HCM last did.
  const after = (await cb.ok('GET', '/api/modules')).items.find((/** @type {any} */ m) => m.name === 'hcm');
  check(hcmBefore.last === null || hcmBefore.last.event === 'module.confirmed', 'before: nothing, or an older answer');
  check(after.last && after.last.event === 'module.confirmed' && /continue/i.test(after.last.text) && !!after.last.at, `after: HCM's last action is the answer given (${after.last?.text})`);
  check(after.last.code === 'module.confirmed' && after.last.values?.reason === 'position_missing' && after.last.values?.action === 'job.confirm' && !('module' in after.last.values), `after: the last line comes with a stable code and its values (${after.last.code} ${JSON.stringify(after.last.values)})`);
  const none = (await si.ok('GET', '/api/modules')).items.find((/** @type {any} */ m) => m.name === 'silico_placed_person');
  check(none.last === null || none.last.event === 'person.restricted', 'Silico: the placed-person module has nothing from HCM in its line');

  // Silico asks nothing: a job there has no HR position to ask about.
  const stpl = (await si.ok('GET', '/api/job-templates')).items[0];
  const unit = (await si.ok('GET', '/api/units')).items[0];
  const sj = await si.call('POST', '/api/jobs', { made_from: 'template', template_id: stpl.id, unit_id: unit.id, confirmed: true });
  check(sj.status === 201, `Silico: a job is made with no question (${sj.status})`);
});
