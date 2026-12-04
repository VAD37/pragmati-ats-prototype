// Step 63: the numbers that guard the data have floors and ceilings in code (gate 3, next 2). A lock after fewer than 3
// or more than 10 wrong passwords, a session idle for under 5 or over 240 minutes, and an on-off that is not on or off
// are refused with the field named; the allowed edges are accepted and put back.
import { Client, LEAD, test } from './lib.mjs';

test('step 63 numbers with floors', async (check) => {
  for (const who of /** @type {const} */ (['carbon', 'silico'])) {
    const c = await Client.as(LEAD[who]);
    const before = (await c.ok('GET', '/api/settings')).values;
    /** @type {[string, any[], any[]][]} */
    const cases = [['link_max_wrong', [2, 11, 0], [3, 10]], ['session_idle_minutes', [4, 241], [5, 240]], ['cv_download', ['yes', 1], [true, false]]];
    for (const [key, bads, goods] of cases) {
      for (const v of bads) {
        const r = await c.call('PUT', `/api/settings/${key}`, { value: v });
        check(r.status === 422 && r.body?.error?.field === 'value', `${who}: ${key} ${JSON.stringify(v)} refused, field named (${r.status})`);
      }
      for (const v of goods) check((await c.call('PUT', `/api/settings/${key}`, { value: v })).status === 200, `${who}: ${key} ${JSON.stringify(v)} accepted`);
      await c.ok('PUT', `/api/settings/${key}`, { value: before[key] });
    }
    const hides = await c.call('PUT', '/api/settings/level_hides', { value: 'name' });
    check(hides.status === 422 && hides.body?.error?.field?.startsWith('value'), `${who}: level_hides of the wrong shape refused with the field (${hides.status} ${hides.body?.error?.field})`);
  }
});
