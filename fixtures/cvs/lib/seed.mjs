import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from './data.mjs';

// The unit list (pods.json), the user list (users.json) and the third client (third_client.json) are kept by hand in
// fixtures/seed/ (round 002, core pass). The generator reads them and never writes them, whatever --root says.
const KEPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'seed');
const readKept = (name) => JSON.parse(fs.readFileSync(path.join(KEPT, name), 'utf8'));

const w = (dir, name, obj) => fs.writeFileSync(path.join(dir, name), JSON.stringify(obj, null, 2) + '\n');

export function generateSeed(root) {
  const dir = path.join(root, 'seed');
  fs.mkdirSync(dir, { recursive: true });
  const CB = 'ten_carbon_bank', SI = 'ten_silico_vn';
  const pods = readKept('pods.json'), users = readKept('users.json');
  const unitIds = new Set([...pods.pods, ...pods.org_units].map((u) => u.id));
  const userIds = new Set(users.users.map((u) => u.id));
  const need = (ok, what) => { if (!ok) throw new Error(`fixtures/seed: ${what}`); };
  for (const c of [CB, SI]) need(users.users.filter((u) => u.client === c && u.sign_in).length === 1, `${c} needs exactly one sign_in user`);
  for (const u of [...pods.pods, ...pods.org_units]) { need(u.kind && u.manager, `unit ${u.id} has no kind or manager`); need(!u.parent || unitIds.has(u.parent), `unit ${u.id}: parent ${u.parent} is not a unit`); }

  w(dir, 'clients.json', { note: 'Two tenants, ids as in the data-room sandbox. Not tied to table names.', clients: [
    { id: CB, name: 'Carbon Bank Vietnam', mode: 'hr_system_coupled', employees: 3400, branches: 42, language: 'vi', link_default_level: 'masked', link_lifetime_hours: 72, wrong_password_limit: 5, regulations: ['Decree 13 (personal data)', 'State Bank circular 09'], pay_band_filter: true, pod_filter: false },
    { id: SI, name: 'Silico Offshore Engineering Hub', mode: 'standalone', employees: 1900, branches: 0, language: 'en', link_default_level: 'anonymous', link_lifetime_hours: 72, wrong_password_limit: 5, regulations: ['Client pod ring-fencing', 'GDPR chapter V'], pay_band_filter: false, pod_filter: true },
  ] });

  w(dir, 'pay_bands.json', { note: 'Carbon Bank bands in million VND per month. A user sees a CV only if the CV pay band is in the user list. Silico has no pay band filter.', bands: [
    { id: 'cb_band_staff', client: CB, name: 'Staff', min: 10, max: 20, unit: 'million VND per month' },
    { id: 'cb_band_specialist', client: CB, name: 'Specialist', min: 20, max: 45, unit: 'million VND per month' },
    { id: 'cb_band_manager', client: CB, name: 'Manager', min: 45, max: 95, unit: 'million VND per month' },
    { id: 'cb_band_executive', client: CB, name: 'Executive', min: 140, max: 400, unit: 'million VND per month', confidential: true },
  ], who_sees: {
    recruiter: ['cb_band_staff', 'cb_band_specialist', 'cb_band_manager'], hr_director: ['cb_band_staff', 'cb_band_specialist', 'cb_band_manager', 'cb_band_executive'],
    branch_manager: ['cb_band_staff', 'cb_band_specialist'], admin: ['cb_band_staff', 'cb_band_specialist', 'cb_band_manager', 'cb_band_executive'], presenter: ['cb_band_staff', 'cb_band_specialist', 'cb_band_manager'],
  } });

  const pos = (id, ou, title, grade, ledger, tier, budget, filled, status, opened) => ({ position_id: id, client: CB, org_unit_id: ou, title, grade, budget_ledger_id: ledger, confidentiality_tier: tier, headcount_budget: budget, headcount_filled: filled, status, opened_on: opened });
  w(dir, 'positions.json', { note: 'Budgeted positions held by the mock HR system. Carbon Bank only. Silico has no HR system: its jobs are saved with no position.', positions: [
    pos('POS-CB-1041', 'ou_cb_retail_q1', 'Teller, District 1 Branch', 'G3', 'BL-2026-RB-0412', 'standard', 2, 0, 'budgeted', '2026-09-14'),
    pos('POS-CB-1042', 'ou_cb_retail_q1', 'Teller, District 1 Branch', 'G3', 'BL-2026-RB-0413', 'standard', 1, 1, 'filled', '2026-04-02'),
    pos('POS-CB-2210', 'ou_cb_risk', 'Credit Risk Analyst', 'G5', 'BL-2026-RK-0108', 'standard', 2, 1, 'budgeted', '2026-08-21'),
    pos('POS-CB-2211', 'ou_cb_risk', 'Model Validation Specialist', 'G6', 'BL-2026-RK-0109', 'standard', 1, 0, 'frozen', '2026-10-05'),
    pos('POS-CB-3302', 'ou_cb_ops_pay', 'Payment Operations Specialist', 'G5', 'BL-2026-OP-0221', 'standard', 3, 1, 'budgeted', '2026-10-12'),
    pos('POS-CB-4120', 'ou_cb_retail_td', 'Branch Manager, Thu Duc', 'G8', 'BL-2026-RB-0501', 'standard', 1, 0, 'budgeted', '2026-10-27'),
    pos('POS-CB-5033', 'ou_cb_compliance', 'AML Specialist', 'G5', 'BL-2026-CP-0077', 'standard', 1, 0, 'budgeted', '2026-11-02'),
    pos('POS-CB-9001', 'ou_cb_treasury', 'Director of Treasury', 'E2', 'BL-2026-EX-0003', 'executive', 1, 0, 'budgeted', '2026-11-09'),
  ] });

  w(dir, 'sources.json', { note: 'Source labels per client. A batch carries one label. The first three are used by the three test batches.', sources: [
    ...['board_a:Job board A:job_board', 'board_b:Job board B:job_board', 'referral:Referral:referral', 'careers_page:Careers page:own_site', 'agency:Recruitment agency:agency'].map((s) => { const [id, label, kind] = s.split(':'); return { id, label, kind, client: CB }; }),
    { id: 'branch_walkin', label: 'Branch walk-in', kind: 'walk_in', client: CB },
    ...['board_a:Job board A:job_board', 'board_b:Job board B:job_board', 'referral:Referral:referral', 'careers_page:Careers page:own_site', 'agency:Recruitment agency:agency'].map((s) => { const [id, label, kind] = s.split(':'); return { id, label, kind, client: SI }; }),
  ] });

  w(dir, 'tags.json', { note: 'Tag list per client. Tags go on CVs, jobs and CV-to-job links. Never sent to the AI, never shown on a link.', tags: [
    ...['Ưu tiên phỏng vấn', 'Cần xác minh bằng cấp', 'Giới thiệu nội bộ', 'Đã gọi điện', 'Hẹn lại sau 6 tháng', 'Ứng viên cũ của chi nhánh'].map((t, i) => ({ id: `tag_cb_${i + 1}`, client: CB, label: t })),
    ...['Strong referral', 'Check availability', 'Needs English interview', 'Rehire candidate', 'Fits US hours', 'Contract only'].map((t, i) => ({ id: `tag_si_${i + 1}`, client: SI, label: t })),
  ] });

  w(dir, 'job_templates.json', { note: 'Templates seeded per client. A saved job can be copied as a template. Criteria are one line each: kind, tag, level.', templates: D.JOBS.filter((j) => ['cb_teller', 'cb_risk', 'cb_ops', 'cb_branch_mgr', 'si_backend_go', 'si_frontend_react', 'si_devops', 'si_data'].includes(j.id)).map((j) => ({ id: `tpl_${j.id}`, client: j.client, title: j.lang === 'vi' ? j.title_vi : j.title_en, level: j.level, pay_band: j.pay_band || null, criteria: j.criteria.map((c) => ({ kind: c.kind, tag: c.tag, level: c.level, must: c.must, text: c.en })) })) });

  const j = (id, client, title, state, pos, pod, created, note, extra = {}) => ({ id, client, title, state, position_id: pos || null, pod_id: pod || null, created_on: created, note, ...extra });
  w(dir, 'jobs_seed.json', { note: 'Jobs already in the system when the demo starts. Half-finished on purpose. None of the 12 demo jobs in fixtures/jobs is created yet, so step 1 can make them.', jobs: [
    j('seed_cb_job_01', CB, 'Giao dịch viên, Chi nhánh Quận 3', 'closed', 'POS-CB-1042', null, '2026-03-18', 'Position filled in April. Kept for history and as a template source.', { closed_on: '2026-04-28', cvs: 0 }),
    j('seed_cb_job_02', CB, 'Chuyên viên Mô hình hóa Rủi ro', 'draft', 'POS-CB-2211', null, '2026-10-06', 'Draft. Criteria not drafted yet: position frozen, waiting for the budget committee.'),
    j('seed_cb_job_03', CB, 'Nhân viên Kiểm soát Nội bộ', 'criteria_unconfirmed', null, null, '2026-11-19', 'Text pasted, criteria drafted, nobody has confirmed them. Nothing is screened.'),
    j('seed_si_job_01', SI, 'Backend Engineer (Java), US Health', 'closed', null, 'pod_us_health', '2026-02-09', 'Closed in June, two engineers placed.', { closed_on: '2026-06-17', cvs: 0 }),
    j('seed_si_job_02', SI, 'Mobile Engineer (Flutter)', 'draft', null, 'pod_eu_fintech', '2026-11-12', 'Draft. Client has not sent the stack list.'),
    j('seed_si_job_03', SI, 'SRE, SG Logistics', 'criteria_unconfirmed', null, 'pod_sg_platform', '2026-11-23', 'Criteria drafted from a PDF. Recruiter has not confirmed.'),
  ] });
  const written = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  for (const p of written('positions.json').positions) need(unitIds.has(p.org_unit_id), `position ${p.position_id}: unit ${p.org_unit_id} is not in pods.json`);
  for (const j of written('jobs_seed.json').jobs) need(!j.pod_id || unitIds.has(j.pod_id), `job ${j.id}: unit ${j.pod_id} is not in pods.json`);
  for (const u of users.users) for (const id of [].concat(u.org_units || [], u.pods || [])) need(id === 'all' || unitIds.has(id), `user ${u.id}: unit ${id} is not in pods.json`);
  void userIds;
}
