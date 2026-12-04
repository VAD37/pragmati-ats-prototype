// Old CVs (default 75) and reuse of held CVs (default 76): every card has an age, the list hides CVs older than the
// client's age setting and says how many it hid; a CV's fits come from stored facts; "apply held" scores a job against
// the CVs already held as one run of kind reapply, with no new read. Counts are exact.
import { Client, LEAD, freshCv, md5id, runEvents, runOf, sleep, templateJob, test } from './lib.mjs';

test('step 75 and 76 library', async (check) => {
  const c = await Client.as(LEAD.silico);
  const pod = md5id('unit:silico:pod_sg_platform');

  // age on every card, the hide filter and its count
  const a = freshCv({});
  const jobA = await templateJob(c, pod);
  const { run } = await runOf(c, jobA.id, [a], { client: 'silico' });
  check(run.status === 'done' && run.total === 1, `one CV read for job A (${run.status}, ${run.total})`);
  const found = await c.ok('GET', `/api/cvs?q=${encodeURIComponent(a.given)}&older=show`);
  check(found.total === 1 && found.items[0].age_days === 0, `the new CV is 0 days old (${found.items[0]?.age_days})`);
  const hide = await c.ok('GET', '/api/cvs?limit=1');
  const show = await c.ok('GET', '/api/cvs?limit=1&older=show');
  check(hide.total + hide.hidden_old === show.total, `held ${show.total} = shown ${hide.total} + hidden ${hide.hidden_old}`);
  check(hide.max_age_months === 24, `the age setting is 24 months (${hide.max_age_months})`);
  const wide = await c.ok('GET', '/api/cvs?limit=1&max_age_months=1');
  check(wide.max_age_months === 1 && wide.total + wide.hidden_old === show.total, 'one request can narrow the age to 1 month');
  await c.ok('PUT', '/api/settings/cv_max_age_months', { value: 0 });
  const none = await c.ok('GET', '/api/cvs?limit=1');
  check(none.hidden_old === 0 && none.total === show.total && none.max_age_months === null, 'age 0 hides nothing');
  await c.ok('PUT', '/api/settings/cv_max_age_months', { value: 24 });

  // fits: from stored facts, no AI
  const calls0 = (await c.ok('GET', '/api/ops')).ai.calls;
  const fits = await c.ok('GET', `/api/cvs/${found.items[0].cv_id}/fits`);
  const mine = fits.items.find((/** @type {any} */ f) => f.job.id === jobA.id);
  check(mine && mine.on_job === true && !!mine.application_id, `the CV fits job A and is on it (${fits.total} jobs)`);
  check(fits.items.every((/** @type {any} */ f) => f.not_checked >= 0 && (f.band === null || typeof f.band === 'string')), 'every fit has a band or null and a not_checked count');
  check((await c.ok('GET', '/api/ops')).ai.calls === calls0, 'fits made no AI call');
  check((await c.call('GET', `/api/cvs/${md5id('no such cv')}/fits`)).status === 404, 'a CV that is not there: 404');

  // apply held: a second job scored against the held CVs
  const jobB = await templateJob(c, pod);
  const price = await c.ok('GET', `/api/jobs/${jobB.id}/apply-held`);
  const onB0 = (await c.ok('GET', `/api/jobs/${jobB.id}/applications?older=show`)).total;
  check(onB0 === 0, 'job B has no application yet');
  check(price.cvs > 0 && price.ai_calls_estimated >= 0 && price.cost_estimated_usd >= 0, `price before anything runs: ${price.cvs} CVs, ${price.ai_calls_estimated} AI calls`);
  if (price.ai_calls_estimated > 0) {
    const refused = await c.call('POST', `/api/jobs/${jobB.id}/apply-held`, {});
    check(refused.status === 409 && refused.body.error.code === 'price_not_accepted', 'a price above 0 must be accepted first');
  }
  const r = await c.ok('POST', `/api/jobs/${jobB.id}/apply-held`, { accept_price: true });
  check(r.kind === 'reapply' && r.job.id === jobB.id, `one run of kind ${r.kind}`);
  let st = r;
  for (let i = 0; i < 100 && st.status === 'running'; i++) { await sleep(1500); st = await c.ok('GET', `/api/runs/${r.id}`); }
  check(st.status === 'done' && st.total === price.cvs, `the run ends with ${st.total} of ${price.cvs} CVs (${st.status})`);
  const onB = await c.ok('GET', `/api/jobs/${jobB.id}/applications?older=show`);
  check(onB.total === price.cvs, `job B now holds ${onB.total} applications, one per CV priced`);
  const ev = await runEvents(c, r.id, 'held.applied');
  check(ev.length === 1 && ev[0].details.cvs === price.cvs && ev[0].actor_name, 'one held.applied event with the count and the user');
  const again = await c.ok('GET', `/api/jobs/${jobB.id}/apply-held`);
  check(again.cvs === 0, `the same call again has nothing left (${again.cvs})`);
  const hid = await c.ok('GET', `/api/jobs/${jobA.id}/applications?older=hide`);
  const all = await c.ok('GET', `/api/jobs/${jobA.id}/applications`);
  check(hid.max_age_months === 24 && hid.hidden_old === 0 && hid.total === all.total, `a job's list can hide older CVs too: nothing is old here (${hid.hidden_old} hidden, ${hid.total} of ${all.total})`);
  check((await c.call('GET', `/api/jobs/${jobA.id}/applications?older=maybe`)).status === 422, 'older is hide or show');
  const open = await c.call('POST', `/api/jobs/${md5id('no such job')}/apply-held`, {});
  check(open.status === 404, 'a job that is not there: 404');
});
