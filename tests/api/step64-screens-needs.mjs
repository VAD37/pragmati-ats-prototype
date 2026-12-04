// What the screens asked of the server (wire, round 003): a pick for each import source, a unit on each job template,
// ISO times on the operations page, and one range for how long a link lives, read from one place.
import { Client, LEAD, test } from './lib.mjs';

test('step 64 what the screens need', async (check) => {
  for (const who of /** @type {const} */ (['carbon', 'silico'])) {
    const c = await Client.as(LEAD[who]);
    const src = (await c.ok('GET', '/api/sources/waiting')).items;
    check(src.length > 0 && src.every((/** @type {any} */ s) => s.pick === 'all' || s.pick === 'count'), `${who}: every import source says how a click picks (${src.map((/** @type {any} */ s) => `${s.module}:${s.pick}`).join(', ')})`);
    const li = src.find((/** @type {any} */ s) => s.module === 'linkedin');
    const mi = src.find((/** @type {any} */ s) => s.module === 'mock_import');
    check((!li || li.pick === 'all') && (!mi || mi.pick === 'count'), `${who}: LinkedIn takes all, the sample import takes a count`);
    const tpl = (await c.ok('GET', '/api/job-templates')).items;
    check(tpl.length > 0 && tpl.every((/** @type {any} */ t) => t.unit === null || (t.unit.id && t.unit.name)), `${who}: each template carries its unit or null (${tpl.filter((/** @type {any} */ t) => t.unit).length} of ${tpl.length} with one)`);
    const ops = await c.ok('GET', '/api/ops');
    check(typeof ops.at === 'string' && !Number.isNaN(Date.parse(ops.at)) && Math.abs(Date.now() - Date.parse(ops.at)) < 5 * 60 * 1000, `${who}: ops.at is an ISO time (${ops.at})`);
    const lim = (await c.ok('GET', '/api/session')).client.link_limits;
    check(lim && lim.hours_min === 1 && lim.hours_max === lim.days_max * 24 && lim.days_min === 1, `${who}: the session sends one link range (${JSON.stringify(lim)})`);
    const before = (await c.ok('GET', '/api/settings')).values.link_hours;
    check((await c.call('PUT', '/api/settings/link_hours', { value: lim.hours_max + 1 })).status === 422, `${who}: link_hours over the range refused`);
    check((await c.call('PUT', '/api/settings/link_hours', { value: lim.hours_max })).status === 200, `${who}: link_hours at the top accepted`);
    await c.ok('PUT', '/api/settings/link_hours', { value: before });
  }
});
