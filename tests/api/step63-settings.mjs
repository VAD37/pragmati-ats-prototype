// Settings that edit (DONE@d995f05 default 63): units and their managers, reviewers and review routes, sources with their
// default consent time, tags, job templates, the client's values. Each change shows at once on the next read and writes
// exactly one settings.changed event naming the user. Counts are exact.
import { Client, LEAD, eventTotal, letters, test } from './lib.mjs';

/** @param {Client} c @param {string} method @param {string} path @param {any} [body] */
const bad = async (c, method, path, body) => (await c.call(method, path, body)).body?.error?.code;

test('step 63 settings that edit', async (check) => {
  for (const who of /** @type {const} */ (['carbon', 'silico'])) {
    const c = await Client.as(LEAD[who]);
    const events = () => eventTotal(c, 'settings.changed');
    let n = await events();
    const step = async (/** @type {string} */ what) => { const m = await events(); check(m === n + 1, `${who}: ${what}: one settings.changed event (${m - n})`); n = m; };
    const s0 = await c.ok('GET', '/api/settings');
    check(s0.client.code === who && s0.units.length > 0 && Array.isArray(s0.reviewers) && s0.values.link_hours === 72, `${who}: settings read (${s0.units.length} units, ${s0.reviewers.length} reviewers)`);
    check(s0.values.cv_download === false, `${who}: cv_download is off`);

    // values
    const put = await c.ok('PUT', '/api/settings/link_hours', { value: 48 });
    check(put.value === 48, `${who}: link_hours saved`); await step('a value');
    check((await c.ok('GET', '/api/settings')).values.link_hours === 48, `${who}: and read back at once`);
    check(await bad(c, 'PUT', '/api/settings/link_hours', { value: 1441 }) === 'bad_request', `${who}: link_hours over 1,440 (the database's own limit) refused`);
    check((await c.call('PUT', '/api/settings/link_hours', { value: 1440 })).status === 200, `${who}: link_hours 1,440 accepted: screen and database agree`); await step('link_hours at its top');
    check(await bad(c, 'PUT', '/api/settings/link_default_level', { value: 'original' }) === 'level_not_offered', `${who}: a level not offered refused`);
    check(await bad(c, 'PUT', '/api/settings/brand', { value: { accent: 'red' } }) === 'bad_request', `${who}: a colour that is not #rrggbb refused`);
    check((await c.call('PUT', '/api/settings/sign_in_user', { value: 'x' })).status === 404, `${who}: a key that is not editable: 404`);
    check(n === await events(), `${who}: refusals wrote no event`);
    await c.ok('PUT', '/api/settings/link_hours', { value: 72 }); await step('the value put back');
    const accent = s0.values.brand.accent;
    await c.ok('PUT', '/api/settings/brand', { value: { accent: '#112233' } }); await step('brand');
    check((await c.ok('GET', '/api/session')).client.accent === '#112233', `${who}: the session carries the new colour`);
    await c.ok('PUT', '/api/settings/brand', { value: { accent } }); await step('brand put back');
    const used = s0.values.unit_kinds.map((/** @type {any} */ k) => k.kind);
    const kinds = s0.values.unit_kinds;
    check(await bad(c, 'PUT', '/api/settings/unit_kinds', { value: kinds.slice(1).length ? kinds.slice(1) : [{ kind: 'zz', word: 'z', plural: 'zs' }] }) === 'word_in_use', `${who}: a unit word still used cannot be dropped (${used})`);

    // units: add under the first unit, rename, move, delete
    const top = s0.units.find((/** @type {any} */ u) => !u.parent_id) || s0.units[0];
    const kind = kinds[0].kind;
    const u = await c.ok('POST', '/api/units', { name: `Test ${letters(5)}`, kind, parent_id: top.id }); await step('a unit added');
    check(u.parent_id === top.id && u.job_count === 0, `${who}: the unit sits under ${top.name}`);
    check((await c.ok('GET', '/api/settings')).units.some((/** @type {any} */ x) => x.id === u.id), `${who}: it is in the list at once`);
    const renamed = await c.ok('PATCH', `/api/units/${u.id}`, { name: 'Renamed unit' }); await step('a unit renamed');
    check(renamed.name === 'Renamed unit', `${who}: renamed`);
    check(await bad(c, 'PATCH', `/api/units/${top.id}`, { parent_id: u.id }) === 'unit_tree_loop', `${who}: a unit under its own child refused`);
    check(await bad(c, 'POST', '/api/units', { name: 'x', kind: 'nothing_like_it' }) === 'bad_request', `${who}: a kind the client has not named refused`);

    // manager and review route
    const mgr = await c.ok('PUT', `/api/units/${u.id}/manager`, { label: 'Test Manager', mock_address: 'test.manager@mock.example' }); await step('a manager');
    check(mgr.label === 'Test Manager' && !!mgr.reviewer_id, `${who}: manager named`);
    const route = await c.ok('GET', `/api/units/${u.id}/review-route`);
    check(route.total === 1 && route.items[0].reviewer.id === mgr.reviewer_id, `${who}: the manager is step 1 of the empty route`);
    const rv = await c.ok('POST', '/api/settings/reviewers', { label: 'Second Reviewer', role: mgr.role, mock_address: 'second@mock.example', unit_id: u.id }); await step('a reviewer');
    const level = s0.values.link_levels_offered[0];
    const put2 = await c.ok('PUT', `/api/units/${u.id}/review-route`, { items: [{ step: 1, reviewer_id: mgr.reviewer_id, level }, { step: 2, reviewer_id: rv.id, level }] }); await step('a route');
    check(put2.total === 2 && put2.items[1].reviewer.id === rv.id, `${who}: route of two steps`);
    check(await bad(c, 'PUT', `/api/units/${u.id}/review-route`, { items: [{ step: 1, reviewer_id: rv.id, level: 'original' }] }) === 'level_not_offered', `${who}: a level not offered in a route refused`);
    const rv2 = await c.ok('PATCH', `/api/settings/reviewers/${rv.id}`, { label: 'Second, renamed' }); await step('a reviewer renamed');
    check(rv2.label === 'Second, renamed', `${who}: reviewer renamed`);
    check(await bad(c, 'PUT', `/api/units/${u.id}/manager`, { label: '', mock_address: 'a@b.c' }) === 'bad_request', `${who}: a manager with no name refused`);
    await c.ok('PUT', `/api/units/${u.id}/review-route`, { items: [] }); await step('a route emptied');
    await c.ok('DELETE', `/api/settings/reviewers/${rv.id}`); await step('a reviewer removed');
    await c.ok('DELETE', `/api/settings/reviewers/${mgr.reviewer_id}`); await step('the manager removed');
    await c.ok('DELETE', `/api/units/${u.id}`); await step('a unit removed');
    check(!(await c.ok('GET', '/api/settings')).units.some((/** @type {any} */ x) => x.id === u.id), `${who}: gone from the list`);
    check(await bad(c, 'DELETE', `/api/units/${(s0.units.find((/** @type {any} */ x) => x.job_count > 0 || s0.units.some((/** @type {any} */ y) => y.parent_id === x.id)) || top).id}`) === 'unit_in_use', `${who}: a unit with units or jobs below cannot be removed`);

    // sources
    const src = await c.ok('POST', '/api/sources', { name: `Source ${letters(5)}`, kind: 'referral' }); await step('a source added');
    const withConsent = await c.ok('PATCH', `/api/sources/${src.id}`, { consent_default: '2026-01-15T09:00:00Z' }); await step('a source consent time');
    check(withConsent.consent_default?.startsWith('2026-01-15'), `${who}: consent default saved (${withConsent.consent_default})`);
    check((await c.ok('GET', '/api/sources')).items.find((/** @type {any} */ x) => x.id === src.id).uses === 0, `${who}: uses 0 in the list`);
    const busy = s0.sources.find((/** @type {any} */ x) => x.uses > 0);
    if (busy) check(await bad(c, 'DELETE', `/api/sources/${busy.id}`) === 'source_in_use', `${who}: a source in use cannot be removed`);
    await c.ok('DELETE', `/api/sources/${src.id}`); await step('a source removed');

    // tags
    const tag = await c.ok('POST', '/api/tags', { name: `Tag ${letters(6)}` });
    const tag2 = await c.ok('PATCH', `/api/tags/${tag.id}`, { name: `Renamed ${letters(5)}` }); await step('a tag renamed');
    check(tag2.id === tag.id, `${who}: tag renamed`);
    await c.ok('DELETE', `/api/tags/${tag.id}`); await step('a tag removed');
    check(!(await c.ok('GET', '/api/tags?limit=200')).items.some((/** @type {any} */ x) => x.id === tag.id), `${who}: tag gone`);

    // templates
    const t0 = (await c.ok('GET', '/api/job-templates')).total;
    const crit = [{ must: true, kind: 'skill', tag: 'excel', text: 'Works in Excel' }, { must: false, kind: 'years', tag: 'years', level: '3', text: '3 years of experience' }];
    const tpl = await c.ok('POST', '/api/job-templates', { title: `Template ${letters(4)}`, unit_id: top.id, level: 'junior', text: 'A role.', criteria: crit }); await step('a template added');
    check(tpl.criteria_count === 2 && tpl.unit.id === top.id, `${who}: template with 2 criteria`);
    check((await c.ok('GET', '/api/job-templates')).total === t0 + 1, `${who}: it is in the list at once`);
    const put3 = await c.ok('PUT', `/api/job-templates/${tpl.id}`, { title: 'Edited template', unit_id: top.id, criteria: [crit[0]] }); await step('a template edited');
    check(put3.criteria_count === 1 && put3.title === 'Edited template', `${who}: edited to 1 criterion`);
    const many = Array.from({ length: 9 }, (_, i) => ({ must: true, kind: 'skill', tag: `t${i}`, text: `Must ${i}` }));
    check(await bad(c, 'POST', '/api/job-templates', { title: 'x', unit_id: top.id, criteria: many }) === 'too_many_musts', `${who}: 9 must-haves refused`);
    const copy = await c.ok('POST', '/api/job-templates', { title: 'Copy of it', unit_id: top.id, from_job_id: undefined, criteria: crit }); await step('a template copy');
    await c.ok('DELETE', `/api/job-templates/${copy.id}`); await step('a template removed');
    await c.ok('DELETE', `/api/job-templates/${tpl.id}`); await step('the first template removed');
    check((await c.ok('GET', '/api/job-templates')).total === t0, `${who}: template count back to ${t0}`);
    check((await c.ok('GET', '/api/events?name=settings.changed&limit=1')).items[0].actor_name, `${who}: the event names the user`);
  }
});
