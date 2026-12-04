-- db/tests/50_third_client.sql: a made-up third client fits with rows and settings only (gate 3 row 6, DONE.md 59 and 70).
-- Mercy Health Group (made up): one hospital with departments under it, its own unit words, department heads
-- who check shortlists, a 2-step grade ladder, and a job id from its own credentialing system.
-- No DDL and no code: every line below is a row or a setting. A FAIL here names the core's next general change
-- (.agents/runs/002-skeleton-and-slice-a/core-schema-review.md, sections 4 to 6). Expected to FAIL until that schema pass.
-- Every check name starts "third client:", so CI and the check command can count this file on its own.

DO $$
DECLARE r text; n bigint; mh uuid := md5('client:mercy')::uuid;
BEGIN
  -- 1. The client row.
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO clients (id, code, name, module) VALUES (%L, 'mercy', 'Mercy Health Group (made up)', 'none')$q$, mh));
  PERFORM pg_temp.t_check('third client: client row', r = 'ok', r);

  -- 2. Its own unit kinds: a hospital and its departments.
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO units (id, client_id, code, name, kind) VALUES
      (md5('unit:mercy:central')::uuid, %1$L, 'central', 'Mercy Central Hospital', 'hospital'),
      (md5('unit:mercy:cardio')::uuid, %1$L, 'cardio', 'Cardiology', 'department'),
      (md5('unit:mercy:emergency')::uuid, %1$L, 'emergency', 'Emergency', 'department')$q$, mh));
  PERFORM pg_temp.t_check('third client: units of its own kinds (hospital, department)', r = 'ok', r);

  -- 3. Units inside units: departments under the hospital.
  SELECT count(*) INTO n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'units' AND column_name = 'parent_id';
  IF n = 1 THEN
    r := pg_temp.t_run(NULL, NULL, NULL, $q$UPDATE units SET parent_id = md5('unit:mercy:central')::uuid WHERE id IN (md5('unit:mercy:cardio')::uuid, md5('unit:mercy:emergency')::uuid)$q$);
  ELSE r := 'no units.parent_id column'; END IF;
  PERFORM pg_temp.t_check('third client: departments sit under the hospital (unit tree)', r = 'ok', r);

  -- 4. Settings: its words, reviewer roles, idle time, link levels, stage label, look.
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO settings (client_id, key, value) VALUES
      (%1$L, 'unit_kinds', '[{"kind":"hospital","word":"Hospital","plural":"Hospitals"},{"kind":"department","word":"Department","plural":"Departments"}]'),
      (%1$L, 'reviewer_roles', '["department_head","medical_director"]'),
      (%1$L, 'session_idle_minutes', '20'),
      (%1$L, 'link_levels_offered', '["masked","anonymous"]'),
      (%1$L, 'link_default_level', '"masked"'),
      (%1$L, 'next_stage_label', '"Ready for credentialing"'),
      (%1$L, 'job_ref', '{"label":"Credentialing id","required":true}'),
      (%1$L, 'brand', '{"accent":"#2B5C8A","logo":"mercy_health"}')$q$, mh));
  PERFORM pg_temp.t_check('third client: settings rows', r = 'ok', r);

  -- 5. A 2-step grade ladder (hides consultant jobs from clinical-staff recruiters).
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO pay_bands (id, client_id, code, name, rank) VALUES
      (md5('pay_band:mercy:clinical')::uuid, %1$L, 'clinical', 'Clinical staff', 1),
      (md5('pay_band:mercy:consultant')::uuid, %1$L, 'consultant', 'Consultant', 2)$q$, mh));
  PERFORM pg_temp.t_check('third client: grade ladder rows', r = 'ok', r);

  -- 6. Staff: a recruiter for two departments, an admin.
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO users (id, client_id, code, name, role, user_type, title, pay_top_rank) VALUES
      (md5('user:u_mh_recruiter')::uuid, %1$L, 'u_mh_recruiter', 'Made-up Recruiter', 'recruiter', 'recruiter', 'Clinical recruiter', 1),
      (md5('user:u_mh_admin')::uuid, %1$L, 'u_mh_admin', 'Made-up Admin', 'admin', 'admin', 'Talent lead', 2)$q$, mh));
  PERFORM pg_temp.t_check('third client: user rows', r = 'ok', r);
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO user_units (user_id, unit_id, client_id) VALUES
      (md5('user:u_mh_recruiter')::uuid, md5('unit:mercy:cardio')::uuid, %1$L),
      (md5('user:u_mh_recruiter')::uuid, md5('unit:mercy:emergency')::uuid, %1$L),
      (md5('user:u_mh_admin')::uuid, md5('unit:mercy:central')::uuid, %1$L)$q$, mh));
  PERFORM pg_temp.t_check('third client: users belong to departments', r = 'ok', r);

  -- 7. Who checks a shortlist: a department head.
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO reviewers (id, client_id, label, role, mock_address) VALUES
      (md5('reviewer:rv_mh_cardio_head')::uuid, %1$L, 'Head of Cardiology', 'department_head', 'cardio.head@mercy.example.test')$q$, mh));
  PERFORM pg_temp.t_check('third client: reviewer with its own role (department_head)', r = 'ok', r);

  -- 8. A job in Cardiology, with the id it has in the client's own system, in a general column.
  r := pg_temp.t_run(NULL, NULL, NULL, format($q$INSERT INTO jobs (id, client_id, unit_id, title, level, place, pay_band, made_from, status) VALUES
      (md5('job:mercy:cardio_nurse')::uuid, %1$L, md5('unit:mercy:cardio')::uuid, 'Cardiac Nurse, Cardiology', 'senior', 'Da Nang', 'clinical', 'text', 'confirmed')$q$, mh));
  PERFORM pg_temp.t_check('third client: job row in a department', r = 'ok', r);
  SELECT count(*) INTO n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'external_ref';
  IF n = 1 THEN
    r := pg_temp.t_run(NULL, NULL, NULL, $q$UPDATE jobs SET external_ref = 'CRD-2026-014' WHERE id = md5('job:mercy:cardio_nurse')::uuid$q$);
  ELSE r := 'no jobs.external_ref column (the outside id lives in hr_position_id)'; END IF;
  PERFORM pg_temp.t_check('third client: job keeps its outside id in a general column', r = 'ok', r);

  -- 9. Isolation basics: it sees only its own rows, and the pilots see none of its rows.
  n := pg_temp.t_count('r_user', 'u_mh_recruiter', NULL, $q$SELECT count(*) FROM clients$q$);
  PERFORM pg_temp.t_check('third client: its user sees only its own client row', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_mh_recruiter', NULL,
        $q$SELECT (SELECT count(*) FROM jobs WHERE client_id <> md5('client:mercy')::uuid) + (SELECT count(*) FROM persons WHERE client_id <> md5('client:mercy')::uuid) + (SELECT count(*) FROM units WHERE client_id <> md5('client:mercy')::uuid)$q$);
  PERFORM pg_temp.t_check('third client: its user sees no pilot jobs, persons or units', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL,
        $q$SELECT (SELECT count(*) FROM jobs WHERE client_id = md5('client:mercy')::uuid) + (SELECT count(*) FROM units WHERE client_id = md5('client:mercy')::uuid) + (SELECT count(*) FROM settings WHERE client_id = md5('client:mercy')::uuid)$q$);
  PERFORM pg_temp.t_check('third client: a pilot admin sees none of its rows', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_mh_recruiter', NULL, $q$SELECT count(*) FROM jobs$q$);
  PERFORM pg_temp.t_check('third client: its recruiter sees the Cardiology job (1)', n = 1, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('third client: test block ran to the end', false, SQLERRM);
END $$;
