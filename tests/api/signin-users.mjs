// Owner feedback 1 and 9: one demo lead per client, marked primary, who sees every unit and every pay band; every
// user's line says what data they see. No user type gates an action.
import { Client, LEAD, test } from './lib.mjs';

test('sign-in users', async (check) => {
  const anon = new Client();
  const users = (await anon.ok('GET', '/api/session/users')).items;
  const leads = users.filter((u) => u.primary);
  check(leads.length === 2 && new Set(leads.map((u) => u.client.code)).size === 2, `one primary user per client (${leads.map((u) => u.code).join(', ')})`);
  check(users.every((u) => u.title && u.can && u.client.name), 'every user has a title, a client and a can line');
  check(leads.every((u) => u.client.accent && u.client.logo), 'each client comes with its accent and logo key');
  check(leads.every((u) => /every (team|pod)/i.test(u.can)), `demo leads see every unit (${leads.map((u) => u.can).join(' / ')})`);
  const mgr = users.find((u) => u.code === 'u_cb_branchmgr_bao');
  check(mgr && /Cannot see pay above/.test(mgr.can), `the branch manager's line names the pay limit (${mgr?.can})`);
  const s = await (await Client.as(LEAD.carbon)).ok('GET', '/api/session');
  check(s.user.title && s.client.name && s.client.accent && s.client.logo && s.units.every((u) => u.kind), 'session: title, client name, accent, logo key, unit kinds');
  const bao = await Client.as('u_cb_branchmgr_bao');
  const r = await bao.call('POST', '/api/tags', { name: `checked by branch ${Date.now() % 1000}` });
  check(r.status === 201, `a branch manager (role manager) may write too: no user-type gate (${r.status} ${r.body?.error?.code || ''})`);
});
