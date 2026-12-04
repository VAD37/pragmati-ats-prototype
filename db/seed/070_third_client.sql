-- A third client (Northwind Retail Group): rows and settings only. No module, no core code, no schema change. Not on the sign-in page.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

INSERT INTO clients (id, code, name, module) VALUES
  (md5('client:northwind')::uuid, 'northwind', 'Northwind Retail Group', 'none')
ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, name = EXCLUDED.name, module = EXCLUDED.module;
INSERT INTO units (id, client_id, code, name, kind, parent_id) VALUES
  (md5('unit:northwind:nw_region_north')::uuid, md5('client:northwind')::uuid, 'nw_region_north', 'North Region', 'region', NULL),
  (md5('unit:northwind:nw_region_south')::uuid, md5('client:northwind')::uuid, 'nw_region_south', 'South Region', 'region', NULL),
  (md5('unit:northwind:nw_store_harbour')::uuid, md5('client:northwind')::uuid, 'nw_store_harbour', 'Harbour Street Store', 'store', md5('unit:northwind:nw_region_north')::uuid),
  (md5('unit:northwind:nw_store_mill')::uuid, md5('client:northwind')::uuid, 'nw_store_mill', 'Mill Lane Store', 'store', md5('unit:northwind:nw_region_north')::uuid),
  (md5('unit:northwind:nw_store_orchard')::uuid, md5('client:northwind')::uuid, 'nw_store_orchard', 'Orchard Road Store', 'store', md5('unit:northwind:nw_region_south')::uuid),
  (md5('unit:northwind:nw_store_quay')::uuid, md5('client:northwind')::uuid, 'nw_store_quay', 'Quayside Store', 'store', md5('unit:northwind:nw_region_south')::uuid)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, code = EXCLUDED.code, name = EXCLUDED.name, kind = EXCLUDED.kind, parent_id = EXCLUDED.parent_id;
INSERT INTO pay_bands (id, client_id, code, name, rank) VALUES
  (md5('pay_band:northwind:nw_rank_store')::uuid, md5('client:northwind')::uuid, 'nw_rank_store', 'Store staff', 1),
  (md5('pay_band:northwind:nw_rank_management')::uuid, md5('client:northwind')::uuid, 'nw_rank_management', 'Management', 2)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, code = EXCLUDED.code, name = EXCLUDED.name, rank = EXCLUDED.rank;
INSERT INTO users (id, client_id, code, name, role, title, pay_top_rank) VALUES
  (md5('user:u_nw_recruiter')::uuid, md5('client:northwind')::uuid, 'u_nw_recruiter', 'Laura Benning', 'recruiter', 'Talent Partner', 2),
  (md5('user:u_nw_north')::uuid, md5('client:northwind')::uuid, 'u_nw_north', 'Tomas Reyes', 'recruiter', 'Recruiter, North Region', 1)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, code = EXCLUDED.code, name = EXCLUDED.name, role = EXCLUDED.role, title = EXCLUDED.title, pay_top_rank = EXCLUDED.pay_top_rank;
DELETE FROM user_units WHERE user_id IN (md5('user:u_nw_recruiter')::uuid, md5('user:u_nw_north')::uuid);
INSERT INTO user_units (user_id, unit_id, client_id) VALUES
  (md5('user:u_nw_recruiter')::uuid, md5('unit:northwind:nw_region_north')::uuid, md5('client:northwind')::uuid),
  (md5('user:u_nw_recruiter')::uuid, md5('unit:northwind:nw_region_south')::uuid, md5('client:northwind')::uuid),
  (md5('user:u_nw_north')::uuid, md5('unit:northwind:nw_region_north')::uuid, md5('client:northwind')::uuid)
ON CONFLICT (user_id, unit_id) DO UPDATE SET client_id = EXCLUDED.client_id;
INSERT INTO reviewers (id, client_id, unit_id, label, role, mock_address) VALUES
  (md5('reviewer:rv_nw_region_north')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_region_north')::uuid, 'Helen Castell, Regional Director, North Region', 'regional_director', 'helen.castell@northwind.example'),
  (md5('reviewer:rv_nw_region_south')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_region_south')::uuid, 'Omar Haddad, Regional Director, South Region', 'regional_director', 'omar.haddad@northwind.example'),
  (md5('reviewer:rv_nw_store_harbour')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_harbour')::uuid, 'Grace Whitlock, Store Manager, Harbour Street Store', 'store_manager', 'grace.whitlock@northwind.example'),
  (md5('reviewer:rv_nw_store_mill')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_mill')::uuid, 'Peter Lindqvist, Store Manager, Mill Lane Store', 'store_manager', 'peter.lindqvist@northwind.example'),
  (md5('reviewer:rv_nw_store_orchard')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_orchard')::uuid, 'Anita Deshmukh, Store Manager, Orchard Road Store', 'store_manager', 'anita.deshmukh@northwind.example'),
  (md5('reviewer:rv_nw_store_quay')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_quay')::uuid, 'Samuel Okafor, Store Manager, Quayside Store', 'store_manager', 'samuel.okafor@northwind.example')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, unit_id = EXCLUDED.unit_id, label = EXCLUDED.label, role = EXCLUDED.role, mock_address = EXCLUDED.mock_address;
INSERT INTO review_routes (id, client_id, unit_id, step, reviewer_id, level) VALUES
  (md5('route:northwind:nw_region_north:1')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_region_north')::uuid, 1, md5('reviewer:rv_nw_region_north')::uuid, 'masked'),
  (md5('route:northwind:nw_region_south:1')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_region_south')::uuid, 1, md5('reviewer:rv_nw_region_south')::uuid, 'masked'),
  (md5('route:northwind:nw_store_harbour:1')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_harbour')::uuid, 1, md5('reviewer:rv_nw_store_harbour')::uuid, 'masked'),
  (md5('route:northwind:nw_store_harbour:2')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_harbour')::uuid, 2, md5('reviewer:rv_nw_region_north')::uuid, 'masked'),
  (md5('route:northwind:nw_store_mill:1')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_mill')::uuid, 1, md5('reviewer:rv_nw_store_mill')::uuid, 'masked'),
  (md5('route:northwind:nw_store_mill:2')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_mill')::uuid, 2, md5('reviewer:rv_nw_region_north')::uuid, 'masked'),
  (md5('route:northwind:nw_store_orchard:1')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_orchard')::uuid, 1, md5('reviewer:rv_nw_store_orchard')::uuid, 'masked'),
  (md5('route:northwind:nw_store_orchard:2')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_orchard')::uuid, 2, md5('reviewer:rv_nw_region_south')::uuid, 'masked'),
  (md5('route:northwind:nw_store_quay:1')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_quay')::uuid, 1, md5('reviewer:rv_nw_store_quay')::uuid, 'masked'),
  (md5('route:northwind:nw_store_quay:2')::uuid, md5('client:northwind')::uuid, md5('unit:northwind:nw_store_quay')::uuid, 2, md5('reviewer:rv_nw_region_south')::uuid, 'masked')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, unit_id = EXCLUDED.unit_id, step = EXCLUDED.step, reviewer_id = EXCLUDED.reviewer_id, level = EXCLUDED.level;
INSERT INTO settings (id, client_id, key, value) VALUES
  (md5('setting:northwind:sign_in_user')::uuid, md5('client:northwind')::uuid, 'sign_in_user', '"u_nw_recruiter"'::jsonb),
  (md5('setting:northwind:session_idle_minutes')::uuid, md5('client:northwind')::uuid, 'session_idle_minutes', '30'::jsonb),
  (md5('setting:northwind:link_levels_offered')::uuid, md5('client:northwind')::uuid, 'link_levels_offered', '["masked","anonymous"]'::jsonb),
  (md5('setting:northwind:link_default_level')::uuid, md5('client:northwind')::uuid, 'link_default_level', '"masked"'::jsonb),
  (md5('setting:northwind:link_hours')::uuid, md5('client:northwind')::uuid, 'link_hours', '72'::jsonb),
  (md5('setting:northwind:link_max_wrong')::uuid, md5('client:northwind')::uuid, 'link_max_wrong', '5'::jsonb),
  (md5('setting:northwind:next_stage_label')::uuid, md5('client:northwind')::uuid, 'next_stage_label', '"Interview"'::jsonb),
  (md5('setting:northwind:brand')::uuid, md5('client:northwind')::uuid, 'brand', '{"accent":"#8A5A2B","logo":"northwind"}'::jsonb),
  (md5('setting:northwind:level_hides')::uuid, md5('client:northwind')::uuid, 'level_hides', '{"masked":["id_number","phone","pay"],"anonymous":["name","email","phone","id_number","link","address","birth_date","pay","employer"]}'::jsonb),
  (md5('setting:northwind:unit_kinds')::uuid, md5('client:northwind')::uuid, 'unit_kinds', '[{"kind":"region","word":"region","plural":"regions"},{"kind":"store","word":"store","plural":"stores"}]'::jsonb),
  (md5('setting:northwind:reviewer_roles')::uuid, md5('client:northwind')::uuid, 'reviewer_roles', '[{"role":"store_manager","word":"store manager"},{"role":"regional_director","word":"regional director"}]'::jsonb),
  (md5('setting:northwind:job_ref')::uuid, md5('client:northwind')::uuid, 'job_ref', '{"label":"Requisition number","required":false}'::jsonb),
  (md5('setting:northwind:nice_half')::uuid, md5('client:northwind')::uuid, 'nice_half', '0.5'::jsonb),
  (md5('setting:northwind:tag_list_version')::uuid, md5('client:northwind')::uuid, 'tag_list_version', '1'::jsonb),
  (md5('setting:northwind:upload_limits')::uuid, md5('client:northwind')::uuid, 'upload_limits', '{"file_mb":10,"file_pages":30,"request_mb":95,"zip_mb":95,"zip_files":1500,"zip_file_mb":10,"zip_unpacked_mb":1024,"zip_ratio":100,"run_files":1500,"open_runs":2,"spool_mb":2048,"stored_bytes_max":1610612736,"job_text_chars_max":20000,"drafts_per_hour":30,"run_open_minutes":30}'::jsonb),
  (md5('setting:northwind:daily_ai_cap_usd')::uuid, md5('client:northwind')::uuid, 'daily_ai_cap_usd', 'null'::jsonb)
ON CONFLICT (client_id, key) DO UPDATE SET id = EXCLUDED.id, value = EXCLUDED.value;
INSERT INTO sources (id, client_id, name, kind) VALUES
  (md5('source:northwind:careers_page')::uuid, md5('client:northwind')::uuid, 'Careers page', 'other'),
  (md5('source:northwind:walk_in')::uuid, md5('client:northwind')::uuid, 'Walk-in', 'other')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, name = EXCLUDED.name, kind = EXCLUDED.kind;
INSERT INTO tags (id, client_id, name) VALUES
  (md5('tag:northwind:tag_nw_1')::uuid, md5('client:northwind')::uuid, 'Weekend shifts')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, name = EXCLUDED.name;
INSERT INTO skill_tags (client_id, list_version, tag_id, kind, names, implies) VALUES
  (md5('client:northwind')::uuid, 1, 'golang', 'skill', ARRAY['Go','Golang']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'java', 'skill', ARRAY['Java','J2EE','Java EE']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'spring', 'skill', ARRAY['Spring','Spring Boot','SpringBoot']::text[], ARRAY['java']::text[]),
  (md5('client:northwind')::uuid, 1, 'kotlin', 'skill', ARRAY['Kotlin']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'python', 'skill', ARRAY['Python','Python3']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'django', 'skill', ARRAY['Django']::text[], ARRAY['python']::text[]),
  (md5('client:northwind')::uuid, 1, 'fastapi', 'skill', ARRAY['FastAPI']::text[], ARRAY['python']::text[]),
  (md5('client:northwind')::uuid, 1, 'nodejs', 'skill', ARRAY['Node.js','NodeJS','Node']::text[], ARRAY['javascript']::text[]),
  (md5('client:northwind')::uuid, 1, 'javascript', 'skill', ARRAY['JavaScript','JS','ECMAScript']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'typescript', 'skill', ARRAY['TypeScript','TS']::text[], ARRAY['javascript']::text[]),
  (md5('client:northwind')::uuid, 1, 'react', 'skill', ARRAY['React','ReactJS','React.js']::text[], ARRAY['javascript']::text[]),
  (md5('client:northwind')::uuid, 1, 'csharp', 'skill', ARRAY['C#','.NET','dotnet','ASP.NET']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'sql', 'skill', ARRAY['SQL','T-SQL','PL/SQL']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'postgresql', 'skill', ARRAY['PostgreSQL','Postgres','PG']::text[], ARRAY['sql']::text[]),
  (md5('client:northwind')::uuid, 1, 'mysql', 'skill', ARRAY['MySQL','MariaDB']::text[], ARRAY['sql']::text[]),
  (md5('client:northwind')::uuid, 1, 'oracle-db', 'skill', ARRAY['Oracle Database','Oracle DB']::text[], ARRAY['sql']::text[]),
  (md5('client:northwind')::uuid, 1, 'redis', 'skill', ARRAY['Redis']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'kafka', 'skill', ARRAY['Kafka','Apache Kafka']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'rabbitmq', 'skill', ARRAY['RabbitMQ']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'grpc', 'skill', ARRAY['gRPC']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'rest-api', 'skill', ARRAY['REST','RESTful API','REST API']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'microservices', 'skill', ARRAY['Microservices','micro-services','kiến trúc microservice']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'docker', 'skill', ARRAY['Docker','container']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'kubernetes', 'skill', ARRAY['Kubernetes','K8s','EKS','GKE']::text[], ARRAY['docker']::text[]),
  (md5('client:northwind')::uuid, 1, 'aws', 'skill', ARRAY['AWS','Amazon Web Services']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'gcp', 'skill', ARRAY['GCP','Google Cloud']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'azure', 'skill', ARRAY['Azure','Microsoft Azure']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'terraform', 'skill', ARRAY['Terraform']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'ci-cd', 'skill', ARRAY['CI/CD','GitHub Actions','GitLab CI','Jenkins']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'linux', 'skill', ARRAY['Linux','Ubuntu','CentOS']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'git', 'skill', ARRAY['Git']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'playwright', 'skill', ARRAY['Playwright']::text[], ARRAY['test-automation']::text[]),
  (md5('client:northwind')::uuid, 1, 'selenium', 'skill', ARRAY['Selenium','WebDriver']::text[], ARRAY['test-automation']::text[]),
  (md5('client:northwind')::uuid, 1, 'cypress', 'skill', ARRAY['Cypress']::text[], ARRAY['test-automation']::text[]),
  (md5('client:northwind')::uuid, 1, 'appium', 'skill', ARRAY['Appium']::text[], ARRAY['test-automation','mobile-testing']::text[]),
  (md5('client:northwind')::uuid, 1, 'test-automation', 'skill', ARRAY['Test automation','automated testing','kiểm thử tự động','automation test']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'manual-testing', 'skill', ARRAY['Manual testing','kiểm thử thủ công','manual test']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'api-testing', 'skill', ARRAY['API testing','Postman','REST Assured']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'performance-testing', 'skill', ARRAY['Performance testing','JMeter','k6','load testing','kiểm thử hiệu năng']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'mobile-testing', 'skill', ARRAY['Mobile testing','kiểm thử di động']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'test-management', 'skill', ARRAY['Test management','test planning','quản lý kiểm thử','test strategy']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'jira', 'skill', ARRAY['Jira','Zephyr','Xray']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'agile', 'skill', ARRAY['Agile','Scrum','Kanban']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'team-lead', 'skill', ARRAY['Team lead','led a team','trưởng nhóm','managed a team']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'credit-risk', 'skill', ARRAY['Credit risk','rủi ro tín dụng','credit risk management']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'market-risk', 'skill', ARRAY['Market risk','rủi ro thị trường']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'operational-risk', 'skill', ARRAY['Operational risk','rủi ro hoạt động']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'liquidity-risk', 'skill', ARRAY['Liquidity risk','rủi ro thanh khoản']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'basel', 'skill', ARRAY['Basel II','Basel III','Basel']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'ifrs9', 'skill', ARRAY['IFRS 9','IFRS9','ECL','expected credit loss']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'credit-scoring', 'skill', ARRAY['Credit scoring','scorecard','chấm điểm tín dụng','PD model']::text[], ARRAY['credit-risk']::text[]),
  (md5('client:northwind')::uuid, 1, 'stress-testing', 'skill', ARRAY['Stress testing','kiểm tra sức chịu đựng']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'sas', 'skill', ARRAY['SAS']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'r-lang', 'skill', ARRAY['R','RStudio']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'excel-vba', 'skill', ARRAY['Excel VBA','VBA','advanced Excel']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'power-bi', 'skill', ARRAY['Power BI','PowerBI']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'tableau', 'skill', ARRAY['Tableau']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'aml-kyc', 'skill', ARRAY['AML','KYC','anti-money laundering','phòng chống rửa tiền']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'core-banking', 'skill', ARRAY['Core banking','T24','Temenos','Flexcube','ngân hàng lõi']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'loan-appraisal', 'skill', ARRAY['Loan appraisal','thẩm định tín dụng','credit appraisal','thẩm định khoản vay']::text[], ARRAY['credit-risk']::text[]),
  (md5('client:northwind')::uuid, 1, 'financial-analysis', 'skill', ARRAY['Financial analysis','phân tích tài chính','financial statement analysis']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'frm', 'certificate', ARRAY['FRM','Financial Risk Manager']::text[], ARRAY['credit-risk','market-risk']::text[]),
  (md5('client:northwind')::uuid, 1, 'cfa', 'certificate', ARRAY['CFA','Chartered Financial Analyst']::text[], ARRAY['financial-analysis']::text[]),
  (md5('client:northwind')::uuid, 1, 'acca', 'certificate', ARRAY['ACCA']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'cpa', 'certificate', ARRAY['CPA']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'istqb-fl', 'certificate', ARRAY['ISTQB Foundation','ISTQB CTFL','ISTQB Foundation Level']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'istqb-atm', 'certificate', ARRAY['ISTQB Advanced Test Manager','ISTQB CTAL-TM','CTAL-TM']::text[], ARRAY['test-management','istqb-fl']::text[]),
  (md5('client:northwind')::uuid, 1, 'aws-saa', 'certificate', ARRAY['AWS Solutions Architect','AWS SAA','AWS Certified Solutions Architect']::text[], ARRAY['aws']::text[]),
  (md5('client:northwind')::uuid, 1, 'cka', 'certificate', ARRAY['CKA','Certified Kubernetes Administrator']::text[], ARRAY['kubernetes']::text[]),
  (md5('client:northwind')::uuid, 1, 'pmp', 'certificate', ARRAY['PMP','Project Management Professional']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'english', 'language', ARRAY['English','tiếng Anh','IELTS','TOEIC','TOEFL']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'vietnamese', 'language', ARRAY['Vietnamese','tiếng Việt']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'japanese', 'language', ARRAY['Japanese','tiếng Nhật','JLPT']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'korean', 'language', ARRAY['Korean','tiếng Hàn','TOPIK']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'commercial-banking', 'field', ARRAY['Commercial bank','ngân hàng thương mại','retail banking','commercial banking']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'fintech', 'field', ARRAY['Fintech','payments','e-wallet','ví điện tử','thanh toán']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'insurance', 'field', ARRAY['Insurance','bảo hiểm','insurtech']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'ecommerce', 'field', ARRAY['E-commerce','thương mại điện tử','online retail']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'outsourcing', 'field', ARRAY['IT outsourcing','software outsourcing','gia công phần mềm']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'saas', 'field', ARRAY['SaaS','B2B software']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'logistics', 'field', ARRAY['Logistics','supply chain','chuỗi cung ứng']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'healthcare', 'field', ARRAY['Healthcare','y tế','health tech']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'backend', 'skill', ARRAY['Backend development']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'frontend', 'skill', ARRAY['Frontend development']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'css', 'skill', ARRAY['Modern CSS']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'testing-js', 'skill', ARRAY['UI testing']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'nextjs', 'skill', ARRAY['Next.js']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'accessibility', 'skill', ARRAY['Accessibility']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'graphql', 'skill', ARRAY['GraphQL']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'devops', 'skill', ARRAY['DevOps']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'prometheus', 'skill', ARRAY['Monitoring']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'ansible', 'skill', ARRAY['Ansible']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'data', 'skill', ARRAY['Data engineering']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'airflow', 'skill', ARRAY['Airflow']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'spark', 'skill', ARRAY['Spark']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'dbt', 'skill', ARRAY['Dbt']::text[], '{}'::text[]),
  (md5('client:northwind')::uuid, 1, 'warehouse', 'skill', ARRAY['Cloud data warehouse']::text[], '{}'::text[])
ON CONFLICT (client_id, list_version, tag_id) DO UPDATE SET kind = EXCLUDED.kind, names = EXCLUDED.names, implies = EXCLUDED.implies;
