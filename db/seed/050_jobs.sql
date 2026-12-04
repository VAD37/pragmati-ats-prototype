-- Job templates and jobs already in the system when the demo starts, with their text and criteria.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

INSERT INTO jobs (id, client_id, unit_id, hr_position_id, title, level, place, pay_band, made_from, template_id, is_template, status, nice_half, confirmed_by, confirmed_role, confirmed_at, made_by, created_at) VALUES
  (md5('job:carbon:tpl_cb_teller')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, NULL, 'Giao dịch viên - Chi nhánh Quận 1', 'junior', 'Ho Chi Minh City', 'cb_band_staff', 'text', NULL, true, 'confirmed', 0.5, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_cb_recruiter_khanh')::uuid, '2026-09-01'::timestamptz),
  (md5('job:carbon:tpl_cb_risk')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, NULL, 'Chuyên viên Quản trị Rủi ro Tín dụng', 'mid', 'Ho Chi Minh City', 'cb_band_specialist', 'text', NULL, true, 'confirmed', 0.5, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_cb_recruiter_khanh')::uuid, '2026-09-01'::timestamptz),
  (md5('job:carbon:tpl_cb_ops')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_ops_pay')::uuid, NULL, 'Payment Operations Specialist', 'mid', 'Ho Chi Minh City', 'cb_band_specialist', 'text', NULL, true, 'confirmed', 0.5, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_cb_recruiter_khanh')::uuid, '2026-09-01'::timestamptz),
  (md5('job:carbon:tpl_cb_branch_mgr')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, NULL, 'Giám đốc Phòng giao dịch Thủ Đức', 'senior', 'Ho Chi Minh City', 'cb_band_manager', 'text', NULL, true, 'confirmed', 0.5, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_cb_recruiter_khanh')::uuid, '2026-09-01'::timestamptz),
  (md5('job:silico:tpl_si_backend_go')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_us_core')::uuid, NULL, 'Backend Engineer (Go, PostgreSQL)', 'senior', 'Ho Chi Minh City', NULL, 'text', NULL, true, 'confirmed', 0.5, md5('user:u_si_recruiter_us')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_si_recruiter_us')::uuid, '2026-09-01'::timestamptz),
  (md5('job:silico:tpl_si_frontend_react')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, NULL, 'Senior Frontend Engineer (React)', 'senior', 'Ho Chi Minh City', NULL, 'text', NULL, true, 'confirmed', 0.5, md5('user:u_si_recruiter_eu')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_si_recruiter_eu')::uuid, '2026-09-01'::timestamptz),
  (md5('job:silico:tpl_si_devops')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_sg_platform')::uuid, NULL, 'DevOps Engineer, Platform Team', 'senior', 'Ho Chi Minh City', NULL, 'text', NULL, true, 'confirmed', 0.5, md5('user:u_si_recruiter_sg')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_si_recruiter_sg')::uuid, '2026-09-01'::timestamptz),
  (md5('job:silico:tpl_si_data')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, NULL, 'Data Engineer', 'mid', 'Ho Chi Minh City', NULL, 'text', NULL, true, 'confirmed', 0.5, md5('user:u_si_recruiter_eu')::uuid, 'recruiter', '2026-09-01'::timestamptz + interval '2 days', md5('user:u_si_recruiter_eu')::uuid, '2026-09-01'::timestamptz),
  (md5('job:carbon:seed_cb_job_01')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid, 'POS-CB-1042', 'Giao dịch viên, Chi nhánh Quận 3', 'junior', 'Ho Chi Minh City', 'cb_band_staff', 'template', md5('job:carbon:tpl_cb_teller')::uuid, false, 'closed', 0.5, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter', '2026-03-18'::timestamptz + interval '2 days', md5('user:u_cb_recruiter_khanh')::uuid, '2026-03-18'::timestamptz),
  (md5('job:carbon:seed_cb_job_02')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, 'POS-CB-2211', 'Chuyên viên Mô hình hóa Rủi ro', 'senior', 'Ho Chi Minh City', 'cb_band_specialist', 'text', NULL, false, 'draft', 0.5, NULL, NULL, NULL, md5('user:u_cb_recruiter_khanh')::uuid, '2026-10-06'::timestamptz),
  (md5('job:carbon:seed_cb_job_03')::uuid, md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_compliance')::uuid, NULL, 'Nhân viên Kiểm soát Nội bộ', 'mid', 'Ho Chi Minh City', 'cb_band_specialist', 'text', NULL, false, 'draft', 0.5, NULL, NULL, NULL, md5('user:u_cb_recruiter_khanh')::uuid, '2026-11-19'::timestamptz),
  (md5('job:silico:seed_si_job_01')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_us_health')::uuid, NULL, 'Backend Engineer (Java), US Health', 'mid', 'Ho Chi Minh City', NULL, 'text', NULL, false, 'closed', 0.5, md5('user:u_si_recruiter_us')::uuid, 'recruiter', '2026-02-09'::timestamptz + interval '2 days', md5('user:u_si_recruiter_us')::uuid, '2026-02-09'::timestamptz),
  (md5('job:silico:seed_si_job_02')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_eu_fintech')::uuid, NULL, 'Mobile Engineer (Flutter)', 'mid', 'Ho Chi Minh City', NULL, 'text', NULL, false, 'draft', 0.5, NULL, NULL, NULL, md5('user:u_si_recruiter_eu')::uuid, '2026-11-12'::timestamptz),
  (md5('job:silico:seed_si_job_03')::uuid, md5('client:silico')::uuid, md5('unit:silico:pod_sg_platform')::uuid, NULL, 'SRE, SG Logistics', 'senior', 'Ho Chi Minh City', NULL, 'file', NULL, false, 'draft', 0.5, NULL, NULL, NULL, md5('user:u_si_recruiter_sg')::uuid, '2026-11-23'::timestamptz)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, unit_id = EXCLUDED.unit_id, hr_position_id = EXCLUDED.hr_position_id, title = EXCLUDED.title, level = EXCLUDED.level, place = EXCLUDED.place, pay_band = EXCLUDED.pay_band, made_from = EXCLUDED.made_from, template_id = EXCLUDED.template_id, is_template = EXCLUDED.is_template, status = EXCLUDED.status, nice_half = EXCLUDED.nice_half, confirmed_by = EXCLUDED.confirmed_by, confirmed_role = EXCLUDED.confirmed_role, confirmed_at = EXCLUDED.confirmed_at, made_by = EXCLUDED.made_by, created_at = EXCLUDED.created_at;
INSERT INTO job_texts (job_id, client_id, source_text, source_text_hash, criteria_state) VALUES
  (md5('job:carbon:tpl_cb_teller')::uuid, md5('client:carbon')::uuid, 'Giao dịch viên - Chi nhánh Quận 1
Must: 2 or more years as a teller
Must: Cash handling
Must: KYC
Must: Core banking system use
Must: Banking sector experience
Nice: Cross-selling
Nice: Customer service
Nice: AML screening
Nice: English, working level', encode(sha256(convert_to(lower(regexp_replace('Giao dịch viên - Chi nhánh Quận 1
Must: 2 or more years as a teller
Must: Cash handling
Must: KYC
Must: Core banking system use
Must: Banking sector experience
Nice: Cross-selling
Nice: Customer service
Nice: AML screening
Nice: English, working level', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:carbon:tpl_cb_risk')::uuid, md5('client:carbon')::uuid, 'Chuyên viên Quản trị Rủi ro Tín dụng
Must: 3 or more years in credit or risk analysis
Must: Credit risk analysis
Must: Basel III
Must: Python and SQL for risk data
Must: Banking sector experience
Nice: Stress testing
Nice: Model validation
Nice: FRM
Nice: English, working level', encode(sha256(convert_to(lower(regexp_replace('Chuyên viên Quản trị Rủi ro Tín dụng
Must: 3 or more years in credit or risk analysis
Must: Credit risk analysis
Must: Basel III
Must: Python and SQL for risk data
Must: Banking sector experience
Nice: Stress testing
Nice: Model validation
Nice: FRM
Nice: English, working level', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:carbon:tpl_cb_ops')::uuid, md5('client:carbon')::uuid, 'Payment Operations Specialist
Must: 2 or more years in banking operations
Must: Payment operations (SWIFT)
Must: Reconciliation
Must: Advanced Excel
Must: Banking sector experience
Nice: SQL
Nice: Process improvement
Nice: Trade finance
Nice: English, working level', encode(sha256(convert_to(lower(regexp_replace('Payment Operations Specialist
Must: 2 or more years in banking operations
Must: Payment operations (SWIFT)
Must: Reconciliation
Must: Advanced Excel
Must: Banking sector experience
Nice: SQL
Nice: Process improvement
Nice: Trade finance
Nice: English, working level', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:carbon:tpl_cb_branch_mgr')::uuid, md5('client:carbon')::uuid, 'Giám đốc Phòng giao dịch Thủ Đức
Must: 5 or more years managing a branch
Must: Team leadership
Must: Branch P&L
Must: Sales targets
Must: Credit approval
Nice: Cross-selling
Nice: KYC oversight
Nice: English, working level', encode(sha256(convert_to(lower(regexp_replace('Giám đốc Phòng giao dịch Thủ Đức
Must: 5 or more years managing a branch
Must: Team leadership
Must: Branch P&L
Must: Sales targets
Must: Credit approval
Nice: Cross-selling
Nice: KYC oversight
Nice: English, working level', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:silico:tpl_si_backend_go')::uuid, md5('client:silico')::uuid, 'Backend Engineer (Go, PostgreSQL)
Must: 4 or more years in backend development
Must: Go
Must: PostgreSQL
Must: REST APIs
Must: Docker
Must: English, working level
Nice: Kafka
Nice: Redis
Nice: AWS
Nice: gRPC
Nice: Automated testing', encode(sha256(convert_to(lower(regexp_replace('Backend Engineer (Go, PostgreSQL)
Must: 4 or more years in backend development
Must: Go
Must: PostgreSQL
Must: REST APIs
Must: Docker
Must: English, working level
Nice: Kafka
Nice: Redis
Nice: AWS
Nice: gRPC
Nice: Automated testing', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:silico:tpl_si_frontend_react')::uuid, md5('client:silico')::uuid, 'Senior Frontend Engineer (React)
Must: 3 or more years in frontend development
Must: React
Must: TypeScript
Must: Modern CSS
Must: English, working level
Nice: UI testing
Nice: Next.js
Nice: Accessibility
Nice: GraphQL', encode(sha256(convert_to(lower(regexp_replace('Senior Frontend Engineer (React)
Must: 3 or more years in frontend development
Must: React
Must: TypeScript
Must: Modern CSS
Must: English, working level
Nice: UI testing
Nice: Next.js
Nice: Accessibility
Nice: GraphQL', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:silico:tpl_si_devops')::uuid, md5('client:silico')::uuid, 'DevOps Engineer, Platform Team
Must: 4 or more years in DevOps
Must: Kubernetes
Must: Terraform
Must: CI/CD
Must: AWS
Must: Linux administration
Must: English, working level
Nice: Monitoring
Nice: Ansible
Nice: CKA', encode(sha256(convert_to(lower(regexp_replace('DevOps Engineer, Platform Team
Must: 4 or more years in DevOps
Must: Kubernetes
Must: Terraform
Must: CI/CD
Must: AWS
Must: Linux administration
Must: English, working level
Nice: Monitoring
Nice: Ansible
Nice: CKA', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:silico:tpl_si_data')::uuid, md5('client:silico')::uuid, 'Data Engineer
Must: 3 or more years in data engineering
Must: Python
Must: SQL
Must: Airflow
Must: English, working level
Nice: Spark
Nice: dbt
Nice: Cloud data warehouse
Nice: Kafka', encode(sha256(convert_to(lower(regexp_replace('Data Engineer
Must: 3 or more years in data engineering
Must: Python
Must: SQL
Must: Airflow
Must: English, working level
Nice: Spark
Nice: dbt
Nice: Cloud data warehouse
Nice: Kafka', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:carbon:seed_cb_job_01')::uuid, md5('client:carbon')::uuid, 'Giao dịch viên, Chi nhánh Quận 3
Must: 2 or more years as a teller
Must: Cash handling
Must: KYC
Must: Core banking system use
Must: Banking sector experience
Nice: Cross-selling
Nice: Customer service
Nice: AML screening
Nice: English, working level', encode(sha256(convert_to(lower(regexp_replace('Giao dịch viên, Chi nhánh Quận 3
Must: 2 or more years as a teller
Must: Cash handling
Must: KYC
Must: Core banking system use
Must: Banking sector experience
Nice: Cross-selling
Nice: Customer service
Nice: AML screening
Nice: English, working level', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:carbon:seed_cb_job_02')::uuid, md5('client:carbon')::uuid, 'Chuyên viên Mô hình hóa Rủi ro. Build and validate credit risk models (PD, LGD, EAD) for the retail book. 4+ years in model development at a bank. Python and SQL. IFRS 9 a plus.', encode(sha256(convert_to(lower(regexp_replace('Chuyên viên Mô hình hóa Rủi ro. Build and validate credit risk models (PD, LGD, EAD) for the retail book. 4+ years in model development at a bank. Python and SQL. IFRS 9 a plus.', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:carbon:seed_cb_job_03')::uuid, md5('client:carbon')::uuid, 'Nhân viên Kiểm soát Nội bộ. Test branch controls, follow up audit findings, report to the Compliance and AML Department. 2+ years in internal control or audit at a bank. Good Excel. English for reports.', encode(sha256(convert_to(lower(regexp_replace('Nhân viên Kiểm soát Nội bộ. Test branch controls, follow up audit findings, report to the Compliance and AML Department. 2+ years in internal control or audit at a bank. Good Excel. English for reports.', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'drafted'),
  (md5('job:silico:seed_si_job_01')::uuid, md5('client:silico')::uuid, 'Backend Engineer (Java), US Health Platform pod. Spring Boot services for claims data. 3+ years Java, PostgreSQL, REST APIs, Docker. Healthcare data a plus.', encode(sha256(convert_to(lower(regexp_replace('Backend Engineer (Java), US Health Platform pod. Spring Boot services for claims data. 3+ years Java, PostgreSQL, REST APIs, Docker. Healthcare data a plus.', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:silico:seed_si_job_02')::uuid, md5('client:silico')::uuid, 'Mobile Engineer (Flutter), EU Fintech pod. Stack list to follow from the client.', encode(sha256(convert_to(lower(regexp_replace('Mobile Engineer (Flutter), EU Fintech pod. Stack list to follow from the client.', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'none'),
  (md5('job:silico:seed_si_job_03')::uuid, md5('client:silico')::uuid, 'SRE, SG Logistics Platform pod. Run Kubernetes clusters on AWS, own on-call and incident review, build monitoring. 4+ years in SRE or DevOps. Terraform, Linux, CI/CD.', encode(sha256(convert_to(lower(regexp_replace('SRE, SG Logistics Platform pod. Run Kubernetes clusters on AWS, own on-call and incident review, build monitoring. 4+ years in SRE or DevOps. Terraform, Linux, CI/CD.', '\s+', ' ', 'g')), 'UTF8')), 'hex'), 'drafted')
ON CONFLICT (job_id) DO UPDATE SET client_id = EXCLUDED.client_id, source_text = EXCLUDED.source_text, source_text_hash = EXCLUDED.source_text_hash, criteria_state = EXCLUDED.criteria_state;
DELETE FROM criteria WHERE job_id IN (md5('job:carbon:tpl_cb_teller')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, md5('job:silico:tpl_si_devops')::uuid, md5('job:silico:tpl_si_data')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, md5('job:carbon:seed_cb_job_02')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, md5('job:silico:seed_si_job_01')::uuid, md5('job:silico:seed_si_job_02')::uuid, md5('job:silico:seed_si_job_03')::uuid)
  AND id NOT IN (md5('criterion:carbon:tpl_cb_teller:1')::uuid, md5('criterion:carbon:tpl_cb_teller:2')::uuid, md5('criterion:carbon:tpl_cb_teller:3')::uuid, md5('criterion:carbon:tpl_cb_teller:4')::uuid, md5('criterion:carbon:tpl_cb_teller:5')::uuid, md5('criterion:carbon:tpl_cb_teller:6')::uuid, md5('criterion:carbon:tpl_cb_teller:7')::uuid, md5('criterion:carbon:tpl_cb_teller:8')::uuid, md5('criterion:carbon:tpl_cb_teller:9')::uuid, md5('criterion:carbon:tpl_cb_risk:1')::uuid, md5('criterion:carbon:tpl_cb_risk:2')::uuid, md5('criterion:carbon:tpl_cb_risk:3')::uuid, md5('criterion:carbon:tpl_cb_risk:4')::uuid, md5('criterion:carbon:tpl_cb_risk:5')::uuid, md5('criterion:carbon:tpl_cb_risk:6')::uuid, md5('criterion:carbon:tpl_cb_risk:7')::uuid, md5('criterion:carbon:tpl_cb_risk:8')::uuid, md5('criterion:carbon:tpl_cb_risk:9')::uuid, md5('criterion:carbon:tpl_cb_ops:1')::uuid, md5('criterion:carbon:tpl_cb_ops:2')::uuid, md5('criterion:carbon:tpl_cb_ops:3')::uuid, md5('criterion:carbon:tpl_cb_ops:4')::uuid, md5('criterion:carbon:tpl_cb_ops:5')::uuid, md5('criterion:carbon:tpl_cb_ops:6')::uuid, md5('criterion:carbon:tpl_cb_ops:7')::uuid, md5('criterion:carbon:tpl_cb_ops:8')::uuid, md5('criterion:carbon:tpl_cb_ops:9')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:1')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:2')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:3')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:4')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:5')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:6')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:7')::uuid, md5('criterion:carbon:tpl_cb_branch_mgr:8')::uuid, md5('criterion:silico:tpl_si_backend_go:1')::uuid, md5('criterion:silico:tpl_si_backend_go:2')::uuid, md5('criterion:silico:tpl_si_backend_go:3')::uuid, md5('criterion:silico:tpl_si_backend_go:4')::uuid, md5('criterion:silico:tpl_si_backend_go:5')::uuid, md5('criterion:silico:tpl_si_backend_go:6')::uuid, md5('criterion:silico:tpl_si_backend_go:7')::uuid, md5('criterion:silico:tpl_si_backend_go:8')::uuid, md5('criterion:silico:tpl_si_backend_go:9')::uuid, md5('criterion:silico:tpl_si_backend_go:10')::uuid, md5('criterion:silico:tpl_si_backend_go:11')::uuid, md5('criterion:silico:tpl_si_frontend_react:1')::uuid, md5('criterion:silico:tpl_si_frontend_react:2')::uuid, md5('criterion:silico:tpl_si_frontend_react:3')::uuid, md5('criterion:silico:tpl_si_frontend_react:4')::uuid, md5('criterion:silico:tpl_si_frontend_react:5')::uuid, md5('criterion:silico:tpl_si_frontend_react:6')::uuid, md5('criterion:silico:tpl_si_frontend_react:7')::uuid, md5('criterion:silico:tpl_si_frontend_react:8')::uuid, md5('criterion:silico:tpl_si_frontend_react:9')::uuid, md5('criterion:silico:tpl_si_devops:1')::uuid, md5('criterion:silico:tpl_si_devops:2')::uuid, md5('criterion:silico:tpl_si_devops:3')::uuid, md5('criterion:silico:tpl_si_devops:4')::uuid, md5('criterion:silico:tpl_si_devops:5')::uuid, md5('criterion:silico:tpl_si_devops:6')::uuid, md5('criterion:silico:tpl_si_devops:7')::uuid, md5('criterion:silico:tpl_si_devops:8')::uuid, md5('criterion:silico:tpl_si_devops:9')::uuid, md5('criterion:silico:tpl_si_devops:10')::uuid, md5('criterion:silico:tpl_si_data:1')::uuid, md5('criterion:silico:tpl_si_data:2')::uuid, md5('criterion:silico:tpl_si_data:3')::uuid, md5('criterion:silico:tpl_si_data:4')::uuid, md5('criterion:silico:tpl_si_data:5')::uuid, md5('criterion:silico:tpl_si_data:6')::uuid, md5('criterion:silico:tpl_si_data:7')::uuid, md5('criterion:silico:tpl_si_data:8')::uuid, md5('criterion:silico:tpl_si_data:9')::uuid, md5('criterion:carbon:seed_cb_job_01:1')::uuid, md5('criterion:carbon:seed_cb_job_01:2')::uuid, md5('criterion:carbon:seed_cb_job_01:3')::uuid, md5('criterion:carbon:seed_cb_job_01:4')::uuid, md5('criterion:carbon:seed_cb_job_01:5')::uuid, md5('criterion:carbon:seed_cb_job_01:6')::uuid, md5('criterion:carbon:seed_cb_job_01:7')::uuid, md5('criterion:carbon:seed_cb_job_01:8')::uuid, md5('criterion:carbon:seed_cb_job_01:9')::uuid, md5('criterion:carbon:seed_cb_job_03:1')::uuid, md5('criterion:carbon:seed_cb_job_03:2')::uuid, md5('criterion:carbon:seed_cb_job_03:3')::uuid, md5('criterion:carbon:seed_cb_job_03:4')::uuid, md5('criterion:carbon:seed_cb_job_03:5')::uuid, md5('criterion:carbon:seed_cb_job_03:6')::uuid, md5('criterion:silico:seed_si_job_01:1')::uuid, md5('criterion:silico:seed_si_job_01:2')::uuid, md5('criterion:silico:seed_si_job_01:3')::uuid, md5('criterion:silico:seed_si_job_01:4')::uuid, md5('criterion:silico:seed_si_job_01:5')::uuid, md5('criterion:silico:seed_si_job_01:6')::uuid, md5('criterion:silico:seed_si_job_01:7')::uuid, md5('criterion:silico:seed_si_job_03:1')::uuid, md5('criterion:silico:seed_si_job_03:2')::uuid, md5('criterion:silico:seed_si_job_03:3')::uuid, md5('criterion:silico:seed_si_job_03:4')::uuid, md5('criterion:silico:seed_si_job_03:5')::uuid, md5('criterion:silico:seed_si_job_03:6')::uuid, md5('criterion:silico:seed_si_job_03:7')::uuid, md5('criterion:silico:seed_si_job_03:8')::uuid, md5('criterion:silico:seed_si_job_03:9')::uuid);
INSERT INTO criteria (id, client_id, job_id, position, must, kind, tag, level, text, drafted_by, edited, ai_draft) VALUES
  (md5('criterion:carbon:tpl_cb_teller:1')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 1, true, 'years', 'teller', '2', '2 or more years as a teller', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:2')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 2, true, 'skill', 'cash-handling', '', 'Cash handling', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:3')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 3, true, 'skill', 'aml-kyc', '', 'KYC', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:4')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 4, true, 'skill', 'core-banking', '', 'Core banking system use', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:5')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 5, true, 'field', 'commercial-banking', '', 'Banking sector experience', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:6')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 6, false, 'skill', 'cross-sell', '', 'Cross-selling', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:7')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 7, false, 'skill', 'customer-service', '', 'Customer service', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:8')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 8, false, 'skill', 'aml-basic', '', 'AML screening', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_teller:9')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_teller')::uuid, 9, false, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:1')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 1, true, 'years', 'credit-risk', '3', '3 or more years in credit or risk analysis', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:2')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 2, true, 'skill', 'credit-risk', '', 'Credit risk analysis', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:3')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 3, true, 'skill', 'basel', '', 'Basel III', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:4')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 4, true, 'skill', 'python-sql', '', 'Python and SQL for risk data', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:5')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 5, true, 'field', 'commercial-banking', '', 'Banking sector experience', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:6')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 6, false, 'skill', 'stress-testing', '', 'Stress testing', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:7')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 7, false, 'skill', 'model-validation', '', 'Model validation', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:8')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 8, false, 'certificate', 'frm', '', 'FRM', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_risk:9')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_risk')::uuid, 9, false, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:1')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 1, true, 'years', 'ops', '2', '2 or more years in banking operations', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:2')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 2, true, 'skill', 'payments-ops', '', 'Payment operations (SWIFT)', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:3')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 3, true, 'skill', 'reconciliation', '', 'Reconciliation', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:4')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 4, true, 'skill', 'excel-advanced', '', 'Advanced Excel', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:5')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 5, true, 'field', 'commercial-banking', '', 'Banking sector experience', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:6')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 6, false, 'skill', 'sql', '', 'SQL', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:7')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 7, false, 'skill', 'process-improvement', '', 'Process improvement', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:8')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 8, false, 'skill', 'trade-finance', '', 'Trade finance', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_ops:9')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_ops')::uuid, 9, false, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:1')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 1, true, 'years', 'branch-mgmt', '5', '5 or more years managing a branch', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:2')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 2, true, 'skill', 'team-lead', '', 'Team leadership', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:3')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 3, true, 'skill', 'branch-pnl', '', 'Branch P&L', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:4')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 4, true, 'skill', 'sales-target', '', 'Sales targets', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:5')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 5, true, 'skill', 'credit-approval', '', 'Credit approval', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:6')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 6, false, 'skill', 'cross-sell', '', 'Cross-selling', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:7')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 7, false, 'skill', 'aml-kyc', '', 'KYC oversight', 'person', false, NULL),
  (md5('criterion:carbon:tpl_cb_branch_mgr:8')::uuid, md5('client:carbon')::uuid, md5('job:carbon:tpl_cb_branch_mgr')::uuid, 8, false, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:1')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 1, true, 'years', 'backend', '4', '4 or more years in backend development', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:2')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 2, true, 'skill', 'golang', '', 'Go', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:3')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 3, true, 'skill', 'postgresql', '', 'PostgreSQL', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:4')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 4, true, 'skill', 'rest-api', '', 'REST APIs', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:5')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 5, true, 'skill', 'docker', '', 'Docker', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:6')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 6, true, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:7')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 7, false, 'skill', 'kafka', '', 'Kafka', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:8')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 8, false, 'skill', 'redis', '', 'Redis', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:9')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 9, false, 'skill', 'aws', '', 'AWS', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:10')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 10, false, 'skill', 'grpc', '', 'gRPC', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_backend_go:11')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_backend_go')::uuid, 11, false, 'skill', 'test-automation', '', 'Automated testing', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:1')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 1, true, 'years', 'frontend', '3', '3 or more years in frontend development', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:2')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 2, true, 'skill', 'react', '', 'React', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:3')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 3, true, 'skill', 'typescript', '', 'TypeScript', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:4')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 4, true, 'skill', 'css', '', 'Modern CSS', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:5')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 5, true, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:6')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 6, false, 'skill', 'testing-js', '', 'UI testing', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:7')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 7, false, 'skill', 'nextjs', '', 'Next.js', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:8')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 8, false, 'skill', 'accessibility', '', 'Accessibility', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_frontend_react:9')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_frontend_react')::uuid, 9, false, 'skill', 'graphql', '', 'GraphQL', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:1')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 1, true, 'years', 'devops', '4', '4 or more years in DevOps', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:2')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 2, true, 'skill', 'kubernetes', '', 'Kubernetes', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:3')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 3, true, 'skill', 'terraform', '', 'Terraform', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:4')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 4, true, 'skill', 'ci-cd', '', 'CI/CD', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:5')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 5, true, 'skill', 'aws', '', 'AWS', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:6')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 6, true, 'skill', 'linux', '', 'Linux administration', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:7')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 7, true, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:8')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 8, false, 'skill', 'prometheus', '', 'Monitoring', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:9')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 9, false, 'skill', 'ansible', '', 'Ansible', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_devops:10')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_devops')::uuid, 10, false, 'certificate', 'cka', '', 'CKA', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:1')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 1, true, 'years', 'data', '3', '3 or more years in data engineering', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:2')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 2, true, 'skill', 'python', '', 'Python', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:3')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 3, true, 'skill', 'sql', '', 'SQL', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:4')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 4, true, 'skill', 'airflow', '', 'Airflow', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:5')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 5, true, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:6')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 6, false, 'skill', 'spark', '', 'Spark', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:7')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 7, false, 'skill', 'dbt', '', 'dbt', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:8')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 8, false, 'skill', 'warehouse', '', 'Cloud data warehouse', 'person', false, NULL),
  (md5('criterion:silico:tpl_si_data:9')::uuid, md5('client:silico')::uuid, md5('job:silico:tpl_si_data')::uuid, 9, false, 'skill', 'kafka', '', 'Kafka', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:1')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 1, true, 'years', 'teller', '2', '2 or more years as a teller', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:2')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 2, true, 'skill', 'cash-handling', '', 'Cash handling', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:3')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 3, true, 'skill', 'aml-kyc', '', 'KYC', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:4')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 4, true, 'skill', 'core-banking', '', 'Core banking system use', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:5')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 5, true, 'field', 'commercial-banking', '', 'Banking sector experience', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:6')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 6, false, 'skill', 'cross-sell', '', 'Cross-selling', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:7')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 7, false, 'skill', 'customer-service', '', 'Customer service', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:8')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 8, false, 'skill', 'aml-basic', '', 'AML screening', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_01:9')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_01')::uuid, 9, false, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:carbon:seed_cb_job_03:1')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, 1, true, 'years', 'internal-control', '2', '2 or more years in internal control or audit', 'ai', false, '{"must":true,"kind":"years","tag":"internal-control","level":"2","text":"2 or more years in internal control or audit"}'::jsonb),
  (md5('criterion:carbon:seed_cb_job_03:2')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, 2, true, 'field', 'commercial-banking', '', 'Banking sector experience', 'ai', false, '{"must":true,"kind":"field","tag":"commercial-banking","level":"","text":"Banking sector experience"}'::jsonb),
  (md5('criterion:carbon:seed_cb_job_03:3')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, 3, true, 'skill', 'aml-kyc', '', 'AML and KYC rules', 'ai', false, '{"must":true,"kind":"skill","tag":"aml-kyc","level":"","text":"AML and KYC rules"}'::jsonb),
  (md5('criterion:carbon:seed_cb_job_03:4')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, 4, false, 'skill', 'excel-vba', '', 'Excel', 'ai', false, '{"must":false,"kind":"skill","tag":"excel-vba","level":"","text":"Excel"}'::jsonb),
  (md5('criterion:carbon:seed_cb_job_03:5')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, 5, false, 'skill', 'operational-risk', '', 'Operational risk', 'ai', false, '{"must":false,"kind":"skill","tag":"operational-risk","level":"","text":"Operational risk"}'::jsonb),
  (md5('criterion:carbon:seed_cb_job_03:6')::uuid, md5('client:carbon')::uuid, md5('job:carbon:seed_cb_job_03')::uuid, 6, false, 'language', 'english', 'working', 'English, working level', 'ai', false, '{"must":false,"kind":"language","tag":"english","level":"working","text":"English, working level"}'::jsonb),
  (md5('criterion:silico:seed_si_job_01:1')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 1, true, 'years', 'java', '3', '3 or more years of Java', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_01:2')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 2, true, 'skill', 'spring', '', 'Spring Boot', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_01:3')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 3, true, 'skill', 'postgresql', '', 'PostgreSQL', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_01:4')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 4, true, 'skill', 'rest-api', '', 'REST APIs', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_01:5')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 5, true, 'language', 'english', 'working', 'English, working level', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_01:6')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 6, false, 'skill', 'docker', '', 'Docker', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_01:7')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_01')::uuid, 7, false, 'field', 'healthcare', '', 'Healthcare data', 'person', false, NULL),
  (md5('criterion:silico:seed_si_job_03:1')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 1, true, 'years', 'devops', '4', '4 or more years in SRE or DevOps', 'ai', false, '{"must":true,"kind":"years","tag":"devops","level":"4","text":"4 or more years in SRE or DevOps"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:2')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 2, true, 'skill', 'kubernetes', '', 'Kubernetes', 'ai', false, '{"must":true,"kind":"skill","tag":"kubernetes","level":"","text":"Kubernetes"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:3')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 3, true, 'skill', 'aws', '', 'AWS', 'ai', false, '{"must":true,"kind":"skill","tag":"aws","level":"","text":"AWS"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:4')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 4, true, 'skill', 'terraform', '', 'Terraform', 'ai', false, '{"must":true,"kind":"skill","tag":"terraform","level":"","text":"Terraform"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:5')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 5, true, 'skill', 'linux', '', 'Linux administration', 'ai', false, '{"must":true,"kind":"skill","tag":"linux","level":"","text":"Linux administration"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:6')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 6, true, 'language', 'english', 'working', 'English, working level', 'ai', false, '{"must":true,"kind":"language","tag":"english","level":"working","text":"English, working level"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:7')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 7, false, 'skill', 'ci-cd', '', 'CI/CD', 'ai', false, '{"must":false,"kind":"skill","tag":"ci-cd","level":"","text":"CI/CD"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:8')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 8, false, 'skill', 'prometheus', '', 'Monitoring', 'ai', false, '{"must":false,"kind":"skill","tag":"prometheus","level":"","text":"Monitoring"}'::jsonb),
  (md5('criterion:silico:seed_si_job_03:9')::uuid, md5('client:silico')::uuid, md5('job:silico:seed_si_job_03')::uuid, 9, false, 'field', 'logistics', '', 'Logistics', 'ai', false, '{"must":false,"kind":"field","tag":"logistics","level":"","text":"Logistics"}'::jsonb)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, job_id = EXCLUDED.job_id, position = EXCLUDED.position, must = EXCLUDED.must, kind = EXCLUDED.kind, tag = EXCLUDED.tag, level = EXCLUDED.level, text = EXCLUDED.text, drafted_by = EXCLUDED.drafted_by, edited = EXCLUDED.edited, ai_draft = EXCLUDED.ai_draft;
