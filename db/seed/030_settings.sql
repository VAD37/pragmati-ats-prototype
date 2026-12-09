-- Settings per client, upload sources, recruiter tags.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

INSERT INTO settings (id, client_id, key, value) VALUES
  (md5('setting:carbon:session_idle_minutes')::uuid, md5('client:carbon')::uuid, 'session_idle_minutes', '15'::jsonb),
  (md5('setting:carbon:link_levels_offered')::uuid, md5('client:carbon')::uuid, 'link_levels_offered', '["masked","anonymous"]'::jsonb),
  (md5('setting:carbon:link_default_level')::uuid, md5('client:carbon')::uuid, 'link_default_level', '"masked"'::jsonb),
  (md5('setting:carbon:link_hours')::uuid, md5('client:carbon')::uuid, 'link_hours', '72'::jsonb),
  (md5('setting:carbon:link_max_wrong')::uuid, md5('client:carbon')::uuid, 'link_max_wrong', '5'::jsonb),
  (md5('setting:carbon:level_hides')::uuid, md5('client:carbon')::uuid, 'level_hides', '{"masked":["email","phone","id_number","link","pay"],"anonymous":["name","email","phone","id_number","link","address","birth_date","pay","employer"]}'::jsonb),
  (md5('setting:carbon:next_stage_label')::uuid, md5('client:carbon')::uuid, 'next_stage_label', '"Ready for HR"'::jsonb),
  (md5('setting:carbon:brand')::uuid, md5('client:carbon')::uuid, 'brand', '{"accent":"#1F6F5C","logo":"carbon_bank"}'::jsonb),
  (md5('setting:carbon:job_ref')::uuid, md5('client:carbon')::uuid, 'job_ref', '{"label":"Budgeted position","required":true}'::jsonb),
  (md5('setting:carbon:connectors')::uuid, md5('client:carbon')::uuid, 'connectors', '{"job_refs":{"base":"mock","path":"/mock/hr/positions","label":"The HR system"}}'::jsonb),
  (md5('setting:carbon:unit_kinds')::uuid, md5('client:carbon')::uuid, 'unit_kinds', '[{"kind":"main_branch","word":"main branch","plural":"main branches"},{"kind":"branch","word":"branch","plural":"branches"},{"kind":"department","word":"department","plural":"departments"}]'::jsonb),
  (md5('setting:carbon:reviewer_roles')::uuid, md5('client:carbon')::uuid, 'reviewer_roles', '[{"role":"bank_manager","word":"manager"}]'::jsonb),
  (md5('setting:carbon:sign_in_user')::uuid, md5('client:carbon')::uuid, 'sign_in_user', '"u_cb_recruiter"'::jsonb),
  (md5('setting:carbon:nice_half')::uuid, md5('client:carbon')::uuid, 'nice_half', '0.5'::jsonb),
  (md5('setting:carbon:tag_list_version')::uuid, md5('client:carbon')::uuid, 'tag_list_version', '1'::jsonb),
  (md5('setting:carbon:upload_limits')::uuid, md5('client:carbon')::uuid, 'upload_limits', '{"file_mb":10,"file_pages":30,"request_mb":95,"zip_mb":95,"zip_files":1500,"zip_file_mb":10,"zip_unpacked_mb":1024,"zip_ratio":100,"run_files":1500,"open_runs":2,"spool_mb":2048,"stored_bytes_max":1610612736,"job_text_chars_max":20000,"drafts_per_hour":30,"run_open_minutes":30}'::jsonb),
  (md5('setting:carbon:daily_ai_cap_usd')::uuid, md5('client:carbon')::uuid, 'daily_ai_cap_usd', 'null'::jsonb),
  (md5('setting:silico:session_idle_minutes')::uuid, md5('client:silico')::uuid, 'session_idle_minutes', '30'::jsonb),
  (md5('setting:silico:link_levels_offered')::uuid, md5('client:silico')::uuid, 'link_levels_offered', '["anonymous"]'::jsonb),
  (md5('setting:silico:link_default_level')::uuid, md5('client:silico')::uuid, 'link_default_level', '"anonymous"'::jsonb),
  (md5('setting:silico:link_hours')::uuid, md5('client:silico')::uuid, 'link_hours', '72'::jsonb),
  (md5('setting:silico:link_max_wrong')::uuid, md5('client:silico')::uuid, 'link_max_wrong', '5'::jsonb),
  (md5('setting:silico:level_hides')::uuid, md5('client:silico')::uuid, 'level_hides', '{"anonymous":["name","email","phone","id_number","link","address","birth_date","pay","employer"]}'::jsonb),
  (md5('setting:silico:next_stage_label')::uuid, md5('client:silico')::uuid, 'next_stage_label', '"Interview"'::jsonb),
  (md5('setting:silico:brand')::uuid, md5('client:silico')::uuid, 'brand', '{"accent":"#3B5BDB","logo":"silico"}'::jsonb),
  (md5('setting:silico:unit_kinds')::uuid, md5('client:silico')::uuid, 'unit_kinds', '[{"kind":"pod","word":"client pod","plural":"client pods"}]'::jsonb),
  (md5('setting:silico:reviewer_roles')::uuid, md5('client:silico')::uuid, 'reviewer_roles', '[{"role":"client_manager","word":"client manager"}]'::jsonb),
  (md5('setting:silico:sign_in_user')::uuid, md5('client:silico')::uuid, 'sign_in_user', '"u_si_recruiter"'::jsonb),
  (md5('setting:silico:nice_half')::uuid, md5('client:silico')::uuid, 'nice_half', '0.5'::jsonb),
  (md5('setting:silico:tag_list_version')::uuid, md5('client:silico')::uuid, 'tag_list_version', '1'::jsonb),
  (md5('setting:silico:upload_limits')::uuid, md5('client:silico')::uuid, 'upload_limits', '{"file_mb":10,"file_pages":30,"request_mb":95,"zip_mb":95,"zip_files":1500,"zip_file_mb":10,"zip_unpacked_mb":1024,"zip_ratio":100,"run_files":1500,"open_runs":2,"spool_mb":2048,"stored_bytes_max":1610612736,"job_text_chars_max":20000,"drafts_per_hour":30,"run_open_minutes":30}'::jsonb),
  (md5('setting:silico:daily_ai_cap_usd')::uuid, md5('client:silico')::uuid, 'daily_ai_cap_usd', 'null'::jsonb)
ON CONFLICT (client_id, key) DO UPDATE SET id = EXCLUDED.id, value = EXCLUDED.value;
INSERT INTO sources (id, client_id, name, kind) VALUES
  (md5('source:carbon:board_a')::uuid, md5('client:carbon')::uuid, 'Job board A', 'job_board'),
  (md5('source:carbon:board_b')::uuid, md5('client:carbon')::uuid, 'Job board B', 'job_board'),
  (md5('source:carbon:referral')::uuid, md5('client:carbon')::uuid, 'Referral', 'referral'),
  (md5('source:carbon:careers_page')::uuid, md5('client:carbon')::uuid, 'Careers page', 'other'),
  (md5('source:carbon:agency')::uuid, md5('client:carbon')::uuid, 'Recruitment agency', 'other'),
  (md5('source:carbon:branch_walkin')::uuid, md5('client:carbon')::uuid, 'Branch walk-in', 'other'),
  (md5('source:silico:board_a')::uuid, md5('client:silico')::uuid, 'Job board A', 'job_board'),
  (md5('source:silico:board_b')::uuid, md5('client:silico')::uuid, 'Job board B', 'job_board'),
  (md5('source:silico:referral')::uuid, md5('client:silico')::uuid, 'Referral', 'referral'),
  (md5('source:silico:careers_page')::uuid, md5('client:silico')::uuid, 'Careers page', 'other'),
  (md5('source:silico:agency')::uuid, md5('client:silico')::uuid, 'Recruitment agency', 'other')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, name = EXCLUDED.name, kind = EXCLUDED.kind;
INSERT INTO tags (id, client_id, name) VALUES
  (md5('tag:carbon:tag_cb_1')::uuid, md5('client:carbon')::uuid, 'Ưu tiên phỏng vấn'),
  (md5('tag:carbon:tag_cb_2')::uuid, md5('client:carbon')::uuid, 'Cần xác minh bằng cấp'),
  (md5('tag:carbon:tag_cb_3')::uuid, md5('client:carbon')::uuid, 'Giới thiệu nội bộ'),
  (md5('tag:carbon:tag_cb_4')::uuid, md5('client:carbon')::uuid, 'Đã gọi điện'),
  (md5('tag:carbon:tag_cb_5')::uuid, md5('client:carbon')::uuid, 'Hẹn lại sau 6 tháng'),
  (md5('tag:carbon:tag_cb_6')::uuid, md5('client:carbon')::uuid, 'Ứng viên cũ của chi nhánh'),
  (md5('tag:silico:tag_si_1')::uuid, md5('client:silico')::uuid, 'Strong referral'),
  (md5('tag:silico:tag_si_2')::uuid, md5('client:silico')::uuid, 'Check availability'),
  (md5('tag:silico:tag_si_3')::uuid, md5('client:silico')::uuid, 'Needs English interview'),
  (md5('tag:silico:tag_si_4')::uuid, md5('client:silico')::uuid, 'Rehire candidate'),
  (md5('tag:silico:tag_si_5')::uuid, md5('client:silico')::uuid, 'Fits US hours'),
  (md5('tag:silico:tag_si_6')::uuid, md5('client:silico')::uuid, 'Contract only')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, name = EXCLUDED.name;
