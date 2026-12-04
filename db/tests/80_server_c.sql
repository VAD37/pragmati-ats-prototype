-- db/tests/80_server_c.sql (round 003, server-c): the functions and rights of "Settings that edit", reuse of held CVs,
-- the operations counts and the held-file hashes. Every user of a client may edit that client's own lists; nobody
-- reaches another client's rows; the unit wall stays.

DO $$
DECLARE v text; n bigint; nid uuid; bad text := ''; cb_cvs bigint; si_cvs bigint; run uuid := pg_temp.id('t:run_reapply');
BEGIN
  -- units ---------------------------------------------------------------------------------------------------------
  v := pg_temp.t_val('r_user', 'u_si_recruiter_us', NULL, 'SELECT unit_make(''Test pod'', ''pod'', NULL)::text');
  PERFORM pg_temp.t_check('unit_make: a user makes a top unit and gets an id', v NOT LIKE 'error:%', v);
  nid := v::uuid;
  n := (SELECT count(*) FROM user_units WHERE unit_id = nid AND user_id = md5('user:u_si_recruiter_us')::uuid);
  PERFORM pg_temp.t_check('unit_make: the creator is given the new top unit', n = 1, n::text);
  v := pg_temp.t_val('r_user', 'u_si_recruiter_us', NULL, format('SELECT unit_make(''Sub'', ''pod'', %L)::text', nid));
  PERFORM pg_temp.t_check('unit_make: a unit under a unit the user has', v NOT LIKE 'error:%', v);
  v := pg_temp.t_val('r_user', 'u_si_recruiter_eu', NULL, 'SELECT unit_make(''Sub'', ''pod'', md5(''unit:silico:pod_us_core'')::uuid)::text');
  PERFORM pg_temp.t_check('unit_make: never under another user''s unit', v LIKE 'error: P0002%unit_not_found%', v);
  v := pg_temp.t_val('r_user', 'u_si_recruiter_us', NULL, 'SELECT unit_make(''   '', ''pod'', NULL)::text');
  PERFORM pg_temp.t_check('unit_make: an empty name is refused', v LIKE 'error: 22023%unit_name_bad%', v);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT unit_make(''X'', ''branch'', md5(''unit:silico:pod_us_core'')::uuid)::text');
  PERFORM pg_temp.t_check('unit_make: never under another client''s unit', v LIKE 'error: P0002%unit_not_found%', v);
  v := pg_temp.t_val('r_jobs', NULL, 'silico', 'SELECT unit_make(''X'', ''pod'', NULL)::text');
  PERFORM pg_temp.t_check('unit_make: only a signed-in user', v LIKE 'error: 42501%', v);

  v := pg_temp.t_run('r_user', 'u_si_recruiter_us', NULL, format('SELECT unit_edit(%L, ''Renamed'', NULL, NULL, false)', nid));
  PERFORM pg_temp.t_check('unit_edit: rename', v = 'ok' AND (SELECT name FROM units WHERE id = nid) = 'Renamed', v);
  v := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format('SELECT unit_edit(%L, ''Taken'', NULL, NULL, false)', nid));
  PERFORM pg_temp.t_check('unit_edit: a unit the user does not have is not found', v LIKE '%unit_not_found%', v);
  v := pg_temp.t_run('r_user', 'u_si_recruiter_us', NULL, format('SELECT unit_edit(%L, NULL, NULL, md5(''unit:silico:pod_eu_fintech'')::uuid, true)', nid));
  PERFORM pg_temp.t_check('unit_edit: a move under a unit the user has not is refused', v LIKE '%unit_not_found%', v);

  v := pg_temp.t_run('r_user', 'u_si_recruiter_us', NULL, 'SELECT unit_drop(md5(''unit:silico:pod_us_core'')::uuid)');
  PERFORM pg_temp.t_check('unit_drop: a unit with jobs stays', v LIKE '23503%unit_in_use%', v);
  v := pg_temp.t_run('r_user', 'u_si_recruiter_us', NULL, format('SELECT unit_drop(%L)', nid));
  PERFORM pg_temp.t_check('unit_drop: a unit with a unit below stays', v LIKE '23503%unit_in_use%', v);
  DELETE FROM units WHERE parent_id = nid;
  v := pg_temp.t_run('r_user', 'u_si_recruiter_us', NULL, format('SELECT unit_drop(%L)', nid));
  PERFORM pg_temp.t_check('unit_drop: an empty unit goes', v = 'ok' AND NOT EXISTS (SELECT 1 FROM units WHERE id = nid), v);

  -- the lists a client edits: own client only ------------------------------------------------------------------------
  v := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL,
    'INSERT INTO sources (client_id, name, kind, consent_default) VALUES (md5(''client:carbon'')::uuid, ''Edited source'', ''other'', now())');
  PERFORM pg_temp.t_check('sources: a user adds one for the own client, with a consent default', v = 'ok', v);
  v := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL,
    'INSERT INTO sources (client_id, name, kind) VALUES (md5(''client:silico'')::uuid, ''Smuggled'', ''other'')');
  PERFORM pg_temp.t_check('sources: not for another client', v LIKE '42501%', v);
  v := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL,
    'INSERT INTO reviewers (client_id, label, role, mock_address) VALUES (md5(''client:carbon'')::uuid, ''Test Person'', ''bank_manager'', ''t@mock.example'')');
  PERFORM pg_temp.t_check('reviewers: a user adds one', v = 'ok', v);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'UPDATE settings SET value = ''48''::jsonb WHERE key = ''link_hours'' RETURNING 1');
  PERFORM pg_temp.t_check('settings: a user changes the own client''s value (one row)', n = 1, n::text);
  n := (SELECT value::text::int FROM settings WHERE key = 'link_hours' AND client_id = md5('client:silico')::uuid);
  PERFORM pg_temp.t_check('settings: the other client''s value did not move', n = 72, n::text);
  v := pg_temp.t_run('r_jobs', NULL, 'carbon', 'UPDATE settings SET value = ''1''::jsonb WHERE key = ''link_hours''');
  PERFORM pg_temp.t_check('settings: the jobs role cannot write them', v LIKE '42501%', v);

  -- operations and held-file counts ---------------------------------------------------------------------------------
  v := pg_temp.t_val('r_jobs', NULL, 'carbon', 'SELECT count(*)::text FROM ops_work_counts()');
  PERFORM pg_temp.t_check('ops_work_counts: only a signed-in user', v LIKE 'error: 42501%', v);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*)::text FROM ops_work_counts()');
  PERFORM pg_temp.t_check('ops_work_counts: a user reads it', v NOT LIKE 'error:%', v);
  cb_cvs := (SELECT count(*) FROM cvs WHERE client_id = md5('client:carbon')::uuid);
  si_cvs := (SELECT count(*) FROM cvs WHERE client_id = md5('client:silico')::uuid);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM client_file_hashes()');
  PERFORM pg_temp.t_check('client_file_hashes: one hash per held file of the own client', n = cb_cvs, n || ' of ' || cb_cvs);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, 'SELECT count(*) FROM client_file_hashes()');
  PERFORM pg_temp.t_check('client_file_hashes: the other client has its own', n = si_cvs, n || ' of ' || si_cvs);
  n := pg_temp.t_count('r_jobs', NULL, 'carbon', 'SELECT count(*) FROM client_file_hashes()');
  PERFORM pg_temp.t_check('client_file_hashes: not for the jobs role', n = -2, n::text);

  -- reuse of held CVs: items of a reapply run ---------------------------------------------------------------------------
  INSERT INTO runs (id, client_id, kind, job_id, unit_id, stage, status, total, made_by, by_role)
  VALUES (run, md5('client:carbon')::uuid, 'reapply', pg_temp.id('t:job_cb_td_teller'), md5('unit:carbon:ou_cb_retail_td')::uuid,
          'identity_hidden', 'running', 0, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter');
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT run_add_items(%L, ARRAY[%L, %L]::uuid[])::text', run, pg_temp.id('t:cv:p3'), pg_temp.id('t:cv:p2')));
  PERFORM pg_temp.t_check('run_add_items: one item for the CV the user may see; the executive-band CV is not added', v = '1', v);
  n := (SELECT total FROM runs WHERE id = run);
  PERFORM pg_temp.t_check('run_add_items: the run''s total follows', n = 1, n::text);
  v := pg_temp.t_val('r_user', 'u_si_recruiter_us', NULL, format('SELECT run_add_items(%L, ARRAY[%L]::uuid[])::text', run, pg_temp.id('t:cv:p1')));
  PERFORM pg_temp.t_check('run_add_items: another client''s run is not found', v LIKE 'error: P0002%run_not_found%', v);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT run_add_items(%L, ARRAY[%L]::uuid[])::text', pg_temp.id('t:run_cb'), pg_temp.id('t:cv:p1')));
  PERFORM pg_temp.t_check('run_add_items: only into a run of kind reapply', v LIKE 'error: P0002%run_not_found%', v);

  -- the new event names take only their keys
  v := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT event_add(''settings.changed'', ''{"area":"units","change":"add","count":1}'')');
  PERFORM pg_temp.t_check('event settings.changed: area, change, count', v = 'ok', v);
  v := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT event_add(''settings.changed'', ''{"name":"A person Name"}'')');
  PERFORM pg_temp.t_check('event settings.changed: no free text key', v LIKE '22023%event_unknown_key%', v);
END $$;
