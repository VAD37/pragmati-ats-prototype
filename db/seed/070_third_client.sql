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
  (md5('setting:northwind:level_hides')::uuid, md5('client:northwind')::uuid, 'level_hides', '{"masked":["email","phone","id_number","link","pay"],"anonymous":["name","email","phone","id_number","link","address","birth_date","pay","employer"]}'::jsonb),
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
