-- Demo users (one per user type), their units, reviewers with no account.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

INSERT INTO users (id, client_id, code, name, role, user_type, title, pay_top_rank) VALUES
  (md5('user:u_cb_demo_lead')::uuid, md5('client:carbon')::uuid, 'u_cb_demo_lead', 'Carbon Bank demo lead', 'admin', 'demo_lead', 'Demo lead: every team, every pay band, every action', 4),
  (md5('user:u_si_demo_lead')::uuid, md5('client:silico')::uuid, 'u_si_demo_lead', 'Silico demo lead', 'admin', 'demo_lead', 'Demo lead: every pod, every action', NULL),
  (md5('user:u_cb_recruiter_khanh')::uuid, md5('client:carbon')::uuid, 'u_cb_recruiter_khanh', 'Khanh Bui', 'recruiter', 'recruiter', 'Lead Recruitment Operations Coordinator', 3),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('client:carbon')::uuid, 'u_cb_hrdir_thao', 'Thao Vu', 'recruiter', 'hr_director', 'Director of Talent and HR Operations', 4),
  (md5('user:u_cb_admin_hoang')::uuid, md5('client:carbon')::uuid, 'u_cb_admin_hoang', 'Hoang Le', 'admin', 'admin', 'Chief Technology and Information Security Officer', 4),
  (md5('user:u_cb_branchmgr_bao')::uuid, md5('client:carbon')::uuid, 'u_cb_branchmgr_bao', 'Lê Quốc Bảo', 'manager', 'branch_manager', 'Branch Manager, Thu Duc Transaction Office', 2),
  (md5('user:u_cb_presenter')::uuid, md5('client:carbon')::uuid, 'u_cb_presenter', 'Demo Presenter', 'admin', 'presenter', 'Presenter', 4),
  (md5('user:u_si_recruiter_eu')::uuid, md5('client:silico')::uuid, 'u_si_recruiter_eu', 'Nguyễn Hà My', 'recruiter', 'pod_recruiter', 'Senior Technical Recruiter, EU pods', NULL),
  (md5('user:u_si_recruiter_us')::uuid, md5('client:silico')::uuid, 'u_si_recruiter_us', 'Trần Quang Huy', 'recruiter', 'pod_recruiter', 'Technical Recruiter, US pods', NULL),
  (md5('user:u_si_recruiter_sg')::uuid, md5('client:silico')::uuid, 'u_si_recruiter_sg', 'Lê Thanh Vân', 'recruiter', 'pod_recruiter', 'Technical Recruiter, SG pod', NULL),
  (md5('user:u_si_lead_mai')::uuid, md5('client:silico')::uuid, 'u_si_lead_mai', 'Mai Truong', 'recruiter', 'delivery_lead', 'Director of Offshore Talent Delivery', NULL),
  (md5('user:u_si_admin_jason')::uuid, md5('client:silico')::uuid, 'u_si_admin_jason', 'Jason Dang', 'admin', 'admin', 'Chief Technology Officer', NULL),
  (md5('user:u_si_presenter')::uuid, md5('client:silico')::uuid, 'u_si_presenter', 'Demo Presenter', 'admin', 'presenter', 'Presenter', NULL)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, code = EXCLUDED.code, name = EXCLUDED.name, role = EXCLUDED.role, user_type = EXCLUDED.user_type, title = EXCLUDED.title, pay_top_rank = EXCLUDED.pay_top_rank;
DELETE FROM user_units WHERE user_id IN (md5('user:u_cb_demo_lead')::uuid, md5('user:u_si_demo_lead')::uuid, md5('user:u_cb_recruiter_khanh')::uuid, md5('user:u_cb_hrdir_thao')::uuid, md5('user:u_cb_admin_hoang')::uuid, md5('user:u_cb_branchmgr_bao')::uuid, md5('user:u_cb_presenter')::uuid, md5('user:u_si_recruiter_eu')::uuid, md5('user:u_si_recruiter_us')::uuid, md5('user:u_si_recruiter_sg')::uuid, md5('user:u_si_lead_mai')::uuid, md5('user:u_si_admin_jason')::uuid, md5('user:u_si_presenter')::uuid);
INSERT INTO user_units (user_id, unit_id, client_id) VALUES
  (md5('user:u_cb_demo_lead')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_demo_lead')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_demo_lead')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_demo_lead')::uuid, md5('unit:carbon:ou_cb_ops_pay')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_demo_lead')::uuid, md5('unit:carbon:ou_cb_treasury')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_demo_lead')::uuid, md5('unit:carbon:ou_cb_compliance')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_si_demo_lead')::uuid, md5('unit:silico:pod_us_core')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_demo_lead')::uuid, md5('unit:silico:pod_us_health')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_demo_lead')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_demo_lead')::uuid, md5('unit:silico:pod_sg_platform')::uuid, md5('client:silico')::uuid),
  (md5('user:u_cb_recruiter_khanh')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_recruiter_khanh')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_recruiter_khanh')::uuid, md5('unit:carbon:ou_cb_ops_pay')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_recruiter_khanh')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_recruiter_khanh')::uuid, md5('unit:carbon:ou_cb_compliance')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('unit:carbon:ou_cb_ops_pay')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('unit:carbon:ou_cb_treasury')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_hrdir_thao')::uuid, md5('unit:carbon:ou_cb_compliance')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_admin_hoang')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_admin_hoang')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_admin_hoang')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_admin_hoang')::uuid, md5('unit:carbon:ou_cb_ops_pay')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_admin_hoang')::uuid, md5('unit:carbon:ou_cb_treasury')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_admin_hoang')::uuid, md5('unit:carbon:ou_cb_compliance')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_branchmgr_bao')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_presenter')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_presenter')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_presenter')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_presenter')::uuid, md5('unit:carbon:ou_cb_ops_pay')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_presenter')::uuid, md5('unit:carbon:ou_cb_treasury')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_cb_presenter')::uuid, md5('unit:carbon:ou_cb_compliance')::uuid, md5('client:carbon')::uuid),
  (md5('user:u_si_recruiter_eu')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_recruiter_us')::uuid, md5('unit:silico:pod_us_core')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_recruiter_us')::uuid, md5('unit:silico:pod_us_health')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_recruiter_sg')::uuid, md5('unit:silico:pod_sg_platform')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_lead_mai')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_lead_mai')::uuid, md5('unit:silico:pod_sg_platform')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_lead_mai')::uuid, md5('unit:silico:pod_us_core')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_admin_jason')::uuid, md5('unit:silico:pod_us_core')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_admin_jason')::uuid, md5('unit:silico:pod_us_health')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_admin_jason')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_admin_jason')::uuid, md5('unit:silico:pod_sg_platform')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_presenter')::uuid, md5('unit:silico:pod_us_core')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_presenter')::uuid, md5('unit:silico:pod_us_health')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_presenter')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, md5('client:silico')::uuid),
  (md5('user:u_si_presenter')::uuid, md5('unit:silico:pod_sg_platform')::uuid, md5('client:silico')::uuid)
ON CONFLICT (user_id, unit_id) DO UPDATE SET client_id = EXCLUDED.client_id;
INSERT INTO reviewers (id, client_id, label, role, mock_address) VALUES
  (md5('reviewer:rv_cb_bankmgr')::uuid, md5('client:carbon')::uuid, 'Phạm Thu Hà, Bank manager, Retail Banking', 'bank_manager', 'ha.pham@carbonbank.example'),
  (md5('reviewer:rv_si_clientmgr')::uuid, md5('client:silico')::uuid, 'Hannah Lindgren, Engineering manager, Nordlicht Payments (end client)', 'client_manager', 'hannah.lindgren@nordlicht.example')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, label = EXCLUDED.label, role = EXCLUDED.role, mock_address = EXCLUDED.mock_address;
