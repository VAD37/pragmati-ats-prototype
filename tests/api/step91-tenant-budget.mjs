// Step 91: the per-tenant monthly AI budget (app/ai/tenant_budget.py), beside the site cap.
// A client at its own budget is refused and screened by rules only; the other client keeps its AI; the site's
// cap (keep.client_limits / keep.budget) still wins over a roomy tenant budget; spend is read per client; the
// event carries a code and a purpose, no person.
import { Client, LEAD, md5id, sleep, templateJob, test } from './lib.mjs';

const ADMIN = { carbon: 'u_cb_admin_hoang', silico: 'u_si_admin_jason' };

/** @param {Client} c @param {string} jobId @param {string} client @param {{name: string, bytes: any}} file */
async function uploadOne(c, jobId, client, file) {
  let run = await c.ok('POST', '/api/runs', { job_id: jobId, source_id: md5id(`source:${client}:board_a`), consent_at: '2026-11-20T09:00:00+07:00', kind: 'upload' });
  await c.ok('PUT', `/api/runs/${run.id}/files`, undefined, file);
  run = await c.ok('POST', `/api/runs/${run.id}/close`);
  const t = Date.now();
  while (run.status === 'running' && Date.now() - t < 120_000) { await sleep(1000); run = await c.ok('GET', `/api/runs/${run.id}`); }
  return run;
}
const rnd = () => Array.from({ length: 12 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
/** @param {string} who */
function cv(who) {
  const mark = rnd();
  return { name: `tb-${mark}.txt`, bytes: Buffer.from(`${who}\nSenior accountant\n\nExperience\nChief accountant at a trading firm, 2015 to 2024. Month-end close, tax filing, audit support.\nProject ${mark}: moved the ledger to a new system.\n\nEducation\nBachelor of Accounting, 2010\n`, 'utf8') };
}
/** @param {Client} c @param {number} usd @returns {Promise<any>} */
async function setLimit(c, usd) {
  for (let i = 0; i < 16; i++) {
    const r = await c.call('PUT', '/api/budget', { limit_usd: usd });
    if (r.status !== 429) return r;
    await sleep(5000);
  }
  throw new Error('PUT /api/budget still answers slow_down after 80 s');
}

test('step 91 tenant budget', async (check) => {
  const si = await Client.as(LEAD.silico);
  const cb = await Client.as(LEAD.carbon);
  const siAdmin = await Client.as(ADMIN.silico);
  const cbAdmin = await Client.as(ADMIN.carbon);
  const pos = (await cb.ok('GET', '/api/job-refs')).items[0];
  const freshSi = () => templateJob(si, md5id('unit:silico:pod_eu_fintech'));
  const freshCb = () => templateJob(cb, pos.unit_id, { external_ref: pos.id });
  /** @param {Client} c @param {any} job @param {string} client @param {string} who */
  const screen = async (c, job, client, who) => {
    const run = await uploadOne(c, job.id, client, cv(who));
    const items = (await c.ok('GET', `/api/runs/${run.id}/items`)).items;
    const apps = (await c.ok('GET', `/api/jobs/${job.id}/applications`)).items;
    return { run, item: items[0], apps };
  };
  /** @type {number | null} */
  let siLimit = null;
  const tb = async (/** @type {Client} */ c) => (await c.ok('GET', '/api/admin/ai-control')).tenant_budget;

  try {
    await siAdmin.call('PUT', '/api/admin/ai-control', { enabled: true, fault: 'none' });
    // 1. the default, who may set it, bad values
    const d0 = await tb(si);
    check(d0.budget_usd === 450 && d0.spent_usd >= 0, `default budget is a safe constant $450 (${JSON.stringify(d0)})`);
    const nope = await si.call('PUT', '/api/admin/ai-control', { budget_usd_month: 1 });
    check(nope.status === 403, `a recruiter cannot set the budget (${nope.status})`);
    check((await siAdmin.call('PUT', '/api/admin/ai-control', { budget_usd_month: -1 })).status === 422, 'a negative budget is refused');
    check((await siAdmin.call('PUT', '/api/admin/ai-control', { budget_usd_month: 'lots' })).status === 422, 'a word is refused');

    // 2. Carbon at its budget: refused and rules only; Silico keeps its AI
    const ev0 = (await cbAdmin.ok('GET', '/api/events?name=ai.call_refused&limit=1')).total;
    const siEv0 = (await siAdmin.ok('GET', '/api/events?name=ai.call_refused&limit=1')).total;
    const cbCalls0 = (await tb(cb)).calls, siCalls0 = (await tb(si)).calls;
    const set = await cbAdmin.ok('PUT', '/api/admin/ai-control', { budget_usd_month: 0 });
    check(set.tenant_budget.budget_usd === 0 && set.tenant_budget.source === 'setting' && set.screening === 'rules_only', `Carbon budget set to $0: screening says rules_only (${set.screening})`);
    check((await tb(si)).budget_usd === 450, "Silico's budget did not move");
    const a = await screen(cb, await freshCb(), 'carbon', 'Nguyễn Thị Mai');
    check(a.run.status === 'done' && a.item.outcome === 'ok' && a.apps.length === 1 && a.apps[0].screened_by === 'rules_only', `Carbon at budget: screened by rules only (${a.run.status}, ${a.apps.map((/** @type {any} */ x) => x.screened_by)})`);
    const calls = await cb.ok('GET', `/api/ai/calls?run_id=${a.run.id}`);
    check(calls.totals.cost_usd === 0 && calls.items.every((/** @type {any} */ x) => x.outcome !== 'ok'), 'no AI call made for Carbon');
    const b = await screen(si, await freshSi(), 'silico', 'Trần Văn Bình');
    check(b.run.status === 'done' && b.apps.length === 1 && b.apps[0].screened_by === 'ai', `Silico still gets the AI (${b.apps.map((/** @type {any} */ x) => x.screened_by)})`);

    // 3. attribution: each client's calls land on its own row
    const cbCalls1 = (await tb(cb)).calls, siCalls1 = (await tb(si)).calls;
    check(cbCalls1 === cbCalls0, `Carbon's ok calls did not grow (${cbCalls0} -> ${cbCalls1})`);
    check(siCalls1 > siCalls0, `Silico's ok calls grew (${siCalls0} -> ${siCalls1})`);
    const st = await cb.ok('GET', '/api/ai/state');
    check(st.control.tenant_budget.budget_usd === 0 && st.control.screening === 'rules_only', '/api/ai/state shows the tenant budget too');

    // 4. the event: a code and a purpose, no person
    const ev = await cbAdmin.ok('GET', '/api/events?name=ai.call_refused&limit=5');
    const e = ev.items[0];
    check(ev.total > ev0 && e.details.reason === 'tenant_budget', `an ai.call_refused event with reason tenant_budget (${ev.total - ev0} new)`);
    check(Object.keys(e.details).every((k) => ['reason', 'purpose'].includes(k)) && !/@|Mai|\d{6,}/.test(JSON.stringify(e.details)), `no personal data in it (${JSON.stringify(e.details)})`);
    check((await siAdmin.ok('GET', '/api/events?name=ai.call_refused&limit=1')).total === siEv0, "Silico's log has no new refusal");

    // 5. the site cap still wins over a roomy tenant budget
    await cbAdmin.ok('PUT', '/api/admin/ai-control', { budget_usd_month: 5000 });
    siLimit = (await si.ok('GET', '/api/cost')).limit_usd;
    const lim = await setLimit(si, 0);
    check(lim.status === 200, `Silico cap set to $0 (${lim.status})`);
    check((await tb(si)).budget_usd === 450, 'its tenant budget is still $450');
    const c = await screen(si, await freshSi(), 'silico', 'Lê Minh Châu');
    check(c.item.outcome === 'failed' && c.item.fail_code === 'ai_budget_reached', `cap $0 beats tenant budget $450: refused (${c.item.outcome} ${c.item.fail_code})`);
    const cbOk = await screen(cb, await freshCb(), 'carbon', 'Phạm Quang Hải');
    check(cbOk.apps.length === 1 && cbOk.apps[0].screened_by === 'ai', 'Carbon, with room in both, screens with the AI');
  } finally {
    if (siLimit !== null) await setLimit(si, siLimit);
    await cbAdmin.call('PUT', '/api/admin/ai-control', { budget_usd_month: 450 });
    await siAdmin.call('PUT', '/api/admin/ai-control', { budget_usd_month: 450 });
  }
});
