-- db/tests/55_modules.sql: several modules per client (DONE@d995f05 default 83): the rows, who may read them, the order,
-- the one event a person's "continue anyway" writes, and the plain client with no row.
-- Every check name starts "modules:", so CI and the check command can count this file on its own.

DO $$
DECLARE r text; n bigint; v text;
BEGIN
  -- 1. The pilots' lists, and the plain client has none.
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, $q$SELECT count(*) FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: Carbon Bank has 6 modules', n = 6, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter', NULL, $q$SELECT count(*) FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: Silico has 7 modules', n = 7, n::text);
  n := pg_temp.t_count('r_user', 'u_nw_recruiter', NULL, $q$SELECT count(*) FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: the plain client has none', n = 0, n::text);

  -- 2. A client sees only its own rows (the row filter), in both directions.
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, $q$SELECT count(*) FROM client_modules WHERE client_id <> md5('client:carbon')::uuid$q$);
  PERFORM pg_temp.t_check('modules: a Carbon Bank user sees no row of another client', n = 0, n::text);
  n := pg_temp.t_count('r_module', NULL, 'silico', $q$SELECT count(*) FROM client_modules WHERE client_id = md5('client:carbon')::uuid$q$);
  PERFORM pg_temp.t_check('modules: a module of Silico reads no row of Carbon Bank', n = 0, n::text);
  n := pg_temp.t_count('r_module', NULL, 'carbon', $q$SELECT count(*) FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: a module reads its own client''s list', n = 6, n::text);

  -- 3. The order the loader runs them in: the position, from 1, no gap, no repeat.
  v := pg_temp.t_val('r_user', 'u_cb_recruiter', NULL, $q$SELECT string_agg(module, ',' ORDER BY position) FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: Carbon Bank order', v = 'hcm,light_screen,carbon_numbers,linkedin,mock_import,mock_notify', v);
  v := pg_temp.t_val('r_user', 'u_si_recruiter', NULL, $q$SELECT string_agg(module, ',' ORDER BY position) FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: Silico order', v = 'silico_pod_wall,silico_client_review,silico_placed_person,silico_numbers,linkedin,mock_import,mock_notify', v);
  r := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO client_modules (client_id, module, position) VALUES (md5('client:carbon')::uuid, 'extra', 1)$q$);
  PERFORM pg_temp.t_check('modules: two modules of one client cannot share a position', r LIKE '23505%', r);
  r := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO client_modules (client_id, module, position) VALUES (md5('client:carbon')::uuid, 'hcm', 99)$q$);
  PERFORM pg_temp.t_check('modules: a client has a module once', r LIKE '23505%', r);
  r := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO client_modules (client_id, module, position) VALUES (md5('client:carbon')::uuid, 'Bad Name', 99)$q$);
  PERFORM pg_temp.t_check('modules: a module name is a code', r LIKE '23514%', r);

  -- 4. Settings: the light-screen module carries the one setting the core reads for the session.
  v := pg_temp.t_val('r_user', 'u_cb_recruiter', NULL, $q$SELECT settings #>> '{ui,motion}' || '/' || (settings #>> '{ui,density}') FROM client_modules WHERE module = 'light_screen'$q$);
  PERFORM pg_temp.t_check('modules: Carbon Bank light screens are motion off, density compact', v = 'off/compact', v);
  n := pg_temp.t_count('r_user', 'u_si_recruiter', NULL, $q$SELECT count(*) FROM client_modules WHERE settings ? 'ui'$q$);
  PERFORM pg_temp.t_check('modules: Silico sets no ui', n = 0, n::text);

  -- 5. A user cannot change the list; a module cannot either (it is seed and operations, not a write by a person here).
  r := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, $q$UPDATE client_modules SET enabled = false$q$);
  PERFORM pg_temp.t_check('modules: a user cannot switch a module off with a table write', r LIKE '42501%', r);
  r := pg_temp.t_run('r_module', NULL, 'carbon', $q$DELETE FROM client_modules$q$);
  PERFORM pg_temp.t_check('modules: a module cannot delete the list', r LIKE '42501%', r);

  -- 6. "Continue anyway": one event, naming the person, with the module and the reason as codes.
  r := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, $q$SELECT event_add('module.confirmed', '{"module":"hcm","reason":"position_missing","action":"job.make"}')$q$);
  PERFORM pg_temp.t_check('modules: module.confirmed is written by a person', r = 'ok', r);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, $q$SELECT count(*) FROM events WHERE name = 'module.confirmed' AND actor_kind = 'user' AND actor_user = md5('user:u_cb_recruiter')::uuid AND details->>'module' = 'hcm'$q$);
  PERFORM pg_temp.t_check('modules: the event names the person who clicked', n = 1, n::text);
  r := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, $q$SELECT event_add('module.confirmed', '{"module":"hcm","note":"free text"}')$q$);
  PERFORM pg_temp.t_check('modules: the event takes no field that is not registered', r LIKE '22023%', r);
  r := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, $q$SELECT event_add('module.confirmed', '{"module":"two words"}')$q$);
  PERFORM pg_temp.t_check('modules: the event takes codes only, no free text', r LIKE '22023%', r);
END $$;
