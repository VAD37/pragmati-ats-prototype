// Step 12: identity hiding has a floor (gate 3 fix 2, DONE default 24). A level may hide more than the platform's
// floor, never less: the empty list is refused naming what is missing, and the reviewer's view still hides.
import { test } from './lib.mjs';
import { SIDES, own, jobWithCvs, freshShortlist, sendOne, reviewer } from './lib/share.mjs';

test('step 12 hide floor', async (check) => {
  for (const side of SIDES) {
    const c = await own(side);
    const before = (await c.ok('GET', '/api/settings')).values?.level_hides ?? (await c.ok('GET', '/api/settings')).level_hides;
    const levels = Object.keys(before);
    check(levels.length > 0, `${side}: the client has levels with hides (${levels})`);
    try {
      const empty = Object.fromEntries(levels.map((l) => [l, []]));
      const r = await c.call('PUT', '/api/settings/level_hides', { value: empty });
      check(r.status === 422 && r.body.error.code === 'level_below_floor', `${side}: the empty list is refused (${r.status} ${r.body?.error?.code})`);
      check(/phone/.test(r.body?.error?.message || '') && r.body.error.field === 'value' && r.body.error.missing?.length >= 3, `${side}: the refusal names what is missing: "${r.body?.error?.message}"`);
      const one = await c.call('PUT', '/api/settings/level_hides', { value: { ...before, anonymous: ['name'] } });
      check(one.status === 422 || !levels.includes('anonymous'), `${side}: anonymous with only the name hidden is refused (${one.status})`);
      const junk = await c.call('PUT', '/api/settings/level_hides', { value: { ...before, masked: [...before.masked || [], 'shoe_size'] } });
      check(junk.status === 422 || !levels.includes('masked'), `${side}: a kind that does not exist is refused (${junk.status})`);
      const more = { ...before }; if (levels.includes('masked')) more.masked = [...new Set([...before.masked, 'name'])];
      check((await c.call('PUT', '/api/settings/level_hides', { value: more })).status === 200, `${side}: hiding more than the floor is allowed`);
      check(JSON.stringify((await c.ok('GET', '/api/settings')).values?.level_hides ?? null) !== JSON.stringify(empty), `${side}: the refused list was not stored`);

      // the reviewer's view still hides what the floor names
      await c.ok('PUT', '/api/settings/level_hides', { value: before });
      const job = await jobWithCvs(c);
      const { rows } = await freshShortlist(c, job);
      const link = await sendOne(c, job);
      const { g, r: opened } = await reviewer(link);
      check(opened.status === 204, `${side}: the reviewer opens the link`);
      const page = await g.ok('GET', '/api/guest/shortlist');
      let leaks = 0;
      for (const [i, row] of rows.entries()) {
        const person = await c.ok('GET', `/api/persons/${row.card.person_id}`);
        const shown = JSON.stringify(await g.ok('GET', `/api/guest/people/${page.items[i].token}`));
        if (person.email && shown.includes(person.email)) leaks++;
        if (person.phone && shown.replace(/\D/g, '').includes(String(person.phone).replace(/\D/g, ''))) leaks++;
        if (!/\[?(EMAIL|PHONE|hidden)/i.test(shown) && /[\w.]+@[\w.]+\.\w+/.test(shown)) leaks++;
      }
      check(leaks === 0, `${side}: ${leaks} emails or phones in the ${rows.length} reviewer views (want 0)`);
    } finally {
      await c.call('PUT', '/api/settings/level_hides', { value: before });
    }
  }
});
