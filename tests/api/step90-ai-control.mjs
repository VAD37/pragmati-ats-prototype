// Step 90: the per-client AI switch and the demo fault switch (app/core/ops/ai_control.py).
// Off or a forced fault: screening goes on by rules only (never an AI verdict), one client's switch never reaches
// the other, only an admin can set it, each change is one structured event with no person in it, a fault ends alone.
import { Client, LEAD, md5id, sleep, templateJob, test } from './lib.mjs';

const ADMIN = { carbon: 'u_cb_admin_hoang', silico: 'u_si_admin_jason' };

/** @param {Client} c @param {string} jobId @param {string} client @param {{name: string, bytes: any}} file */
async function uploadOne(c, jobId, client, file) {
  let run = await c.ok('POST', '/api/runs', { job_id: jobId, source_id: md5id(`source:${client}:board_a`), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  await c.ok('PUT', `/api/runs/${run.id}/files`, undefined, file);
  run = await c.ok('POST', `/api/runs/${run.id}/close`);
  return finished(c, run);
}

/** @param {Client} c @param {any} run */
async function finished(c, run) {
  const t = Date.now();
  while (run.status === 'running' && Date.now() - t < 120_000) { await sleep(1000); run = await c.ok('GET', `/api/runs/${run.id}`); }
  return run;
}

const rnd = () => Array.from({ length: 12 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
/** @param {string} who */
function cv(who) {
  const mark = rnd();
  return { name: `ctl-${mark}.txt`, bytes: Buffer.from(`${who}\nSenior accountant\n\nExperience\nChief accountant at a trading firm, 2015 to 2024. Month-end close, tax filing, audit support.\nProject ${mark}: moved the ledger to a new system.\n\nEducation\nBachelor of Accounting, 2010\n`, 'utf8') };
}

test('step 90 ai control', async (check) => {
  const si = await Client.as(LEAD.silico);
  const cb = await Client.as(LEAD.carbon);
  const siAdmin = await Client.as(ADMIN.silico);
  const cbAdmin = await Client.as(ADMIN.carbon);
  const pos = (await cb.ok('GET', '/api/job-refs')).items[0];
  /** one fresh job per screening, so the list holds exactly the one CV this run made */
  const freshSi = () => templateJob(si, md5id('unit:silico:pod_eu_fintech'));
  const freshCb = () => templateJob(cb, pos.unit_id, { external_ref: pos.id });
  /** @param {Client} c @param {any} job @param {string} client @param {string} who */
  const screen = async (c, job, client, who) => {
    const run = await uploadOne(c, job.id, client, cv(who));
    const items = (await c.ok('GET', `/api/runs/${run.id}/items`)).items;
    const url = `/api/jobs/${job.id}/applications`;
    const { items: apps, by_screened: counts } = await c.ok('GET', url);
    const manual = await c.ok('GET', `${url}?screened_by=needs_person`);
    check(['ai', 'rules_only', 'needs_person'].every((mode) =>
      counts?.[mode] === apps.filter((/** @type {{screened_by: string}} */ a) => a.screened_by === mode).length),
    'each screening method has the same job total as its rows');
    check(manual.total === counts?.needs_person && manual.items.every((/** @type {{screened_by: string}} */ a) =>
      a.screened_by === 'needs_person'), 'check by hand shows only the applications that need a person');
    check(manual.by_screened?.ai === counts?.ai && manual.by_screened?.rules_only === counts?.rules_only,
      'filtering to manual checks keeps the job-wide counts');
    return { run, item: items[0], apps };
  };

  try {
    // 1. defaults and who may set it
    const d = await si.ok('GET', '/api/admin/ai-control');
    check(d.faults_allowed === true, 'the mock stack advertises its demo fault switch');
    check(d.enabled === true && d.fault === 'none' && d.screening === 'ai', `default: AI on, no fault (${JSON.stringify(d)})`);
    const nope = await si.call('PUT', '/api/admin/ai-control', { enabled: false });
    check(nope.status === 403 && nope.body.error.code === 'forbidden', `a recruiter cannot switch the AI (${nope.status})`);
    const nope2 = await si.call('PUT', '/api/admin/ai-control', { fault: 'timeout' });
    check(nope2.status === 403, `a recruiter cannot force a fault (${nope2.status})`);
    check((await si.ok('GET', '/api/admin/ai-control')).enabled === true, 'and nothing changed');
    const bad = await siAdmin.call('PUT', '/api/admin/ai-control', { fault: 'explode' });
    check(bad.status === 422 && bad.body.error.field === 'fault', `an unknown fault is refused beside its field (${bad.status})`);
    check((await siAdmin.call('PUT', '/api/admin/ai-control', {})).status === 422, 'an empty body is refused');
    check((await siAdmin.call('PUT', '/api/admin/ai-control', { fault: 'timeout', minutes: 500 })).status === 422, 'minutes over 60 are refused');

    // 2. off for Silico: Carbon Bank still on
    const ev0 = (await siAdmin.ok('GET', '/api/events?name=settings.changed&limit=1')).total;
    const cbEv0 = (await cbAdmin.ok('GET', '/api/events?name=settings.changed&limit=1')).total;
    const t0 = Date.now();
    const off = await siAdmin.ok('PUT', '/api/admin/ai-control', { enabled: false });
    const stateAfter = await si.ok('GET', '/api/ai/state');
    const ms = Date.now() - t0;
    check(off.enabled === false && off.screening === 'rules_only', `Silico AI is off (${JSON.stringify(off)})`);
    check(stateAfter.up === false && stateAfter.control.enabled === false && stateAfter.mode === 'off' && !!off.off_until, 'GET /api/ai/state shows it at once: up=false, mode off, with its end time');
    check(ms < 10_000, `time to trigger the fallback (switch call + state read): ${ms} ms, target under 10 s`);
    const cbState = await cb.ok('GET', '/api/ai/state');
    check(cbState.control.enabled === true && cbState.control.screening === 'ai', 'Carbon Bank is still on');
    const ev = await siAdmin.ok('GET', '/api/events?name=settings.changed&limit=5');
    const e = ev.items[0];
    check(ev.total === ev0 + 1 && e.details.area === 'ai' && e.details.change === 'off' && e.details.key === 'ai.enabled', `one settings.changed event: area ai, change off (${ev.total - ev0} new)`);
    check(e.actor_kind === 'user' && e.actor_user_id === md5id(`user:${ADMIN.silico}`), 'the event names the admin who did it');
    check(Object.keys(e.details).every((k) => ['area', 'change', 'key', 'count'].includes(k)) && !/@|Jason|Huy|\d{6,}/.test(JSON.stringify(e.details)), `no personal data in the event (${JSON.stringify(e.details)})`);
    check((await cbAdmin.ok('GET', '/api/events?name=settings.changed&limit=1')).total === cbEv0, "the other client's log did not move");

    const fallbackJob = await freshSi();
    const a = await screen(si, fallbackJob, 'silico', 'Trần Văn Bình');
    check(a.run.status === 'done' && a.item.outcome === 'ok', `Silico screens with the AI off (${a.run.status}, ${a.item.outcome} ${a.item.fail_code ?? ''})`);
    check(a.apps.length === 1 && a.apps[0].screened_by === 'rules_only', `its band says rules only (${a.apps.map((/** @type {any} */ x) => `${x.band}/${x.screened_by}`)})`);
    check(a.apps[0]?.ai_status === 'skipped' && a.apps[0]?.band === null && a.apps[0]?.ai_band === null
      && a.apps[0]?.ats_advisory?.method === 'ats-screener.exact.v1', 'disabled AI returns keyword coverage without a fit band');
    const calls = await si.ok('GET', `/api/ai/calls?run_id=${a.run.id}`);
    check(calls.totals.calls === 0 && calls.items.length === 0 && calls.totals.cost_usd === 0, `exactly 0 AI calls on this run, $${calls.totals.cost_usd}`);
    const b = await screen(cb, await freshCb(), 'carbon', 'Nguyễn Thị Mai');
    check(b.run.status === 'done' && b.apps.length === 1 && b.apps[0].screened_by === 'ai', `Carbon Bank still screens with the AI (${b.apps.map((/** @type {any} */ x) => x.screened_by)})`);

    // 3. back on
    const on = await siAdmin.ok('PUT', '/api/admin/ai-control', { enabled: true });
    check(on.enabled === true && on.screening === 'ai', 'Silico AI is on again');
    const retry = await finished(si, await si.ok('POST', `/api/jobs/${fallbackJob.id}/rescreen`));
    const retried = await si.ok('GET', `/api/jobs/${fallbackJob.id}/applications`);
    const receipts = await si.ok('GET', `/api/ai/calls?run_id=${retry.id}`);
    check(retry.status === 'done' && retried.items[0]?.id === a.apps[0].id && retried.items[0]?.screened_by === 'ai'
      && retried.items[0].ai_status === 'completed' && retried.items[0].ats_advisory === null
      && receipts.items.some((/** @type {any} */ r) => r.kind === 'read' && ['ok', 'reused'].includes(r.outcome)),
    'the same keyword-screened application becomes AI-screened after a recorded read on recovery');
    const repeatedEvent = await si.ok('GET', `/api/events?run_id=${retry.id}&name=run.repeated`);
    check(repeatedEvent.total === 1 && repeatedEvent.items[0].details.new_calls === retry.ai_calls,
      'the repeat audit counts actual AI calls after recovery');
    const stored = await finished(si, await si.ok('POST', `/api/jobs/${fallbackJob.id}/rescreen`));
    check(stored.status === 'done' && stored.ai_calls === 0 && stored.cost_usd === 0,
      'the next repeat uses the recovered evidence with no new AI call');
    const again = await screen(si, await freshSi(), 'silico', 'Phạm Quang Hải');
    check(again.apps.length === 1 && again.apps[0].screened_by === 'ai', `and its next CV is read by the AI (${again.apps.map((/** @type {any} */ x) => x.screened_by)})`);

    // 4. each fault mode, Silico only
    for (const mode of ['timeout', 'invalid', 'low_confidence']) {
      const tf = Date.now();
      const f = await siAdmin.ok('PUT', '/api/admin/ai-control', { fault: mode });
      check(f.fault === mode && !!f.fault_until, `fault ${mode} is on until ${f.fault_until} (${Date.now() - tf} ms)`);
      const fe = (await siAdmin.ok('GET', '/api/events?name=settings.changed&limit=1')).items[0];
      check(fe.details.change === `fault_${mode}` && fe.details.key === 'ai.fault', `its event says fault_${mode}`);
      const s = await screen(si, await freshSi(), 'silico', 'Lê Minh Châu');
      check(s.run.status === 'done' && s.item.outcome === 'ok', `${mode}: the CV is still screened (${s.run.status}, ${s.item.outcome})`);
      const want = mode === 'low_confidence' ? 'needs_person' : 'rules_only';
      check(s.apps.length === 1 && s.apps[0].screened_by === want, `${mode}: marked ${want} (${s.apps.map((/** @type {any} */ x) => x.screened_by)})`);
      if (mode === 'low_confidence') check(s.apps[0].band === null, 'low confidence: no band, a person decides');
      const st = await si.ok('GET', `/api/ai/state?run_id=${s.run.id}`);
      if (mode === 'timeout') check(st.up === false, 'timeout: the down notice state (up=false)');
      if (mode === 'invalid') check(st.failed >= 1, `invalid: the retry notice state (failed=${st.failed})`);
      const cbSt = await cb.ok('GET', '/api/ai/state');
      check(cbSt.up === true && cbSt.control.fault === 'none', `${mode}: Carbon Bank is not touched`);
      await siAdmin.ok('PUT', '/api/admin/ai-control', { fault: 'none' });
    }
    check((await si.ok('GET', '/api/admin/ai-control')).fault === 'none', 'fault cleared by hand');

    // 5. a fault and an off switch end by themselves
    await siAdmin.ok('PUT', '/api/admin/ai-control', { enabled: false, minutes: 1 });
    check((await si.ok('GET', '/api/ai/state')).mode === 'off', 'a 1-minute off is on');
    await siAdmin.ok('PUT', '/api/admin/ai-control', { fault: 'timeout', minutes: 1 });
    check((await si.ok('GET', '/api/admin/ai-control')).fault === 'timeout', 'a 1-minute fault is on');
    await sleep(62_000);
    const gone = await si.ok('GET', '/api/admin/ai-control');
    check(gone.fault === 'none' && gone.enabled === true && gone.screening === 'ai', `after its time the fault is gone (${gone.fault})`);
    const st2 = await si.ok('GET', '/api/ai/state');
    check(st2.up === true && st2.mode === 'ok', 'and the AI state is up again, mode ok');
  } finally {
    await siAdmin.call('PUT', '/api/admin/ai-control', { enabled: true });
    await siAdmin.call('PUT', '/api/admin/ai-control', { fault: 'none' });
  }
});
