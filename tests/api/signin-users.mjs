// The sign-in page and the session (DONE@d995f05 defaults 60, 62, 67, 68, 71): exactly one user per client, a recruiter
// with every unit and the top rank; every word for a unit comes from the client's settings; no "team", no "demo";
// no user type gates an action; each unit names who checks its shortlists.
import { Client, LEAD, md5id, test } from './lib.mjs';

test('sign-in users', async (check) => {
  const anon = new Client();
  const users = (await anon.ok('GET', '/api/session/users')).items;
  check(users.length === 3 && users.every((u) => u.primary) && new Set(users.map((u) => u.client.code)).size === 3,
    `the list holds exactly one user per client, each primary (${users.map((u) => `${u.client.code}: ${u.name}`).join(', ')})`);
  check(users.map((u) => u.code).sort().join() === [LEAD.carbon, LEAD.silico, 'u_nw_recruiter'].sort().join(), 'they are the three users the settings name (the pilots and the plain client)');
  check(users.every((u) => u.title && u.can && u.client.name && u.client.accent && u.client.logo), 'each has a title, a can line, the client name, accent and logo key');
  check(users.every((u) => !/demo|team/i.test(`${u.name} ${u.title} ${u.can}`)), `no "demo" and no "team" in a name, title or can line (${users.map((u) => u.can).join(' / ')})`);
  const cbUser = users.find((u) => u.client.code === 'carbon');
  check(/42 branches/.test(cbUser.can) && /6 main branches/.test(cbUser.can) && /8 departments/.test(cbUser.can) && /every pay band/.test(cbUser.can), `bank: the can line counts the units in the bank's words (${cbUser.can})`);
  const siUser = users.find((u) => u.client.code === 'silico');
  check(/18 client pods/.test(siUser.can), `silico: the can line says 18 client pods (${siUser.can})`);
  check(users.every((u) => u.units.length && u.units.every((k) => k.kind && k.kind_label && k.kind_label_plural && k.count > 0)), 'each lists its unit kinds with the word for one and for many');

  const cb = await Client.as(LEAD.carbon);
  const s = await cb.ok('GET', '/api/session');
  check(s.user.title && s.client.name && s.client.accent && s.client.logo, 'session: title, client name, accent, logo key');
  check(s.units.length === 56 && s.units.every((u) => u.kind && u.kind_label && u.kind_label_plural), `session: all 56 units, each with kind_label and kind_label_plural (${s.units.length})`);
  const td = s.units.find((u) => u.id === md5id('unit:carbon:ou_cb_retail_td'));
  check(td && td.kind_label === 'branch' && td.parent_id === md5id('unit:carbon:ou_cb_mb_hcm'), `a branch names the main branch it sits under (${td?.name})`);
  check(s.client.job_ref && s.client.job_ref.label && s.client.job_ref.required === true && s.client.job_ref.lookup === true, `bank: client.job_ref says the label, required, and that there is a list (${JSON.stringify(s.client.job_ref)})`);
  const ss = await (await Client.as(LEAD.silico)).ok('GET', '/api/session');
  check(ss.client.job_ref === null && ss.units.length === 18 && ss.units.every((u) => u.kind_label === 'client pod'), `silico: no job_ref, 18 units called client pod (${ss.units.length})`);

  const route = await cb.ok('GET', `/api/units/${md5id('unit:carbon:ou_cb_retail_td')}/review-route`);
  check(route.total === 2 && route.items[0].step === 1 && route.items[1].step === 2 && route.items.every((r) => r.reviewer.label && r.level === 'masked' && r.reviewer.role_label),
    `a branch's shortlists go to named people in order (${route.items.map((r) => `${r.step}: ${r.reviewer.label}`).join(' / ')})`);
  const none = await cb.call('GET', `/api/units/${md5id('unit:silico:pod_us_core')}/review-route`);
  check(none.status === 404, `another client's unit: not found (${none.status})`);

  // A user who is not on the page still signs in by code (the access tests use them); no user type gates a write.
  const bao = await Client.as('u_cb_branchmgr_bao');
  const bs = await bao.ok('GET', '/api/session');
  check(bs.units.length === 1 && bs.pay_top !== s.pay_top, `the branch manager has 1 unit and a lower top pay band (${bs.pay_top} against ${s.pay_top})`);
  const r = await bao.call('POST', '/api/tags', { name: `checked by branch ${Date.now() % 1000}` });
  check(r.status === 201, `a branch manager (role label manager) may write too: no user-type gate (${r.status} ${r.body?.error?.code || ''})`);
  const bad = await anon.call('POST', '/api/session', {});
  check(bad.status === 422 && bad.body.error.field === 'user_code', `a refusal about one field names it (${bad.body?.error?.field})`);
});
