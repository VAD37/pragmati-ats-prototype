-- db/tests/20_events.sql: events cannot be changed or deleted; the one writer refuses free text.

DO $$
DECLARE t text; r text; n bigint; eid bigint := (SELECT max(id) FROM events);
BEGIN
  FOREACH r IN ARRAY ARRAY['r_user','r_jobs','r_ai','r_module','r_gate','r_guest'] LOOP
    t := pg_temp.t_run(r, CASE WHEN r = 'r_user' THEN 'u_cb_admin_hoang' END, 'carbon', format('UPDATE events SET name = ''x'' WHERE id = %s', eid));
    IF t = 'ok' THEN PERFORM pg_temp.t_check(format('events: %s cannot update', r), false, t); END IF;
    t := pg_temp.t_run(r, CASE WHEN r = 'r_user' THEN 'u_cb_admin_hoang' END, 'carbon', format('DELETE FROM events WHERE id = %s', eid));
    IF t = 'ok' THEN PERFORM pg_temp.t_check(format('events: %s cannot delete', r), false, t); END IF;
    t := pg_temp.t_run(r, CASE WHEN r = 'r_user' THEN 'u_cb_admin_hoang' END, 'carbon',
           format($q$INSERT INTO events (client_id, name, actor_kind) VALUES (md5('client:carbon')::uuid, 'job.made', 'user')$q$));
    IF t = 'ok' THEN PERFORM pg_temp.t_check(format('events: %s cannot insert directly', r), false, t); END IF;
  END LOOP;
  PERFORM pg_temp.t_check('events: no role can update, delete or insert directly', true, NULL);

  BEGIN
    UPDATE events SET name = 'x' WHERE id = eid;
    PERFORM pg_temp.t_check('events: even the owner cannot update', false, 'updated');
  EXCEPTION WHEN insufficient_privilege THEN
    PERFORM pg_temp.t_check('events: even the owner cannot update', true, NULL);
  END;
  BEGIN
    DELETE FROM events WHERE id = eid;
    PERFORM pg_temp.t_check('events: even the owner cannot delete', false, 'deleted');
  EXCEPTION WHEN insufficient_privilege THEN
    PERFORM pg_temp.t_check('events: even the owner cannot delete', true, NULL);
  END;
  BEGIN
    UPDATE keep.ai_usage SET cost_usd = 0;
    PERFORM pg_temp.t_check('usage: AI usage rows cannot be changed', false, 'updated');
  EXCEPTION WHEN insufficient_privilege THEN
    PERFORM pg_temp.t_check('usage: AI usage rows cannot be changed', true, NULL);
  END;
  BEGIN
    UPDATE decisions SET reason = 'x';
    PERFORM pg_temp.t_check('decisions: add only, no update', false, 'updated');
  EXCEPTION WHEN insufficient_privilege THEN
    PERFORM pg_temp.t_check('decisions: add only, no update', true, NULL);
  END;
  t := pg_temp.t_run('r_user', 'u_cb_admin_hoang', NULL, 'DELETE FROM decisions');
  PERFORM pg_temp.t_check('decisions: a user cannot delete', t LIKE '42501%', t);

  -- the one writer
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT event_add('note.written', '{"target_kind":"person","chars":12}')::text$q$);
  PERFORM pg_temp.t_check('event_add: a listed name with listed keys is stored', t ~ '^\d+$', t);
  n := (SELECT count(*) FROM events WHERE id = t::bigint AND actor_kind = 'user' AND actor_role = 'recruiter' AND client_id = md5('client:carbon')::uuid);
  PERFORM pg_temp.t_check('event_add: actor and client come from the caller, not the request', n = 1, n::text);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT event_add('note.written', '{"target_kind":"person","body":"Called her"}')::text$q$);
  PERFORM pg_temp.t_check('event_add: a key not listed for the name is refused', t LIKE 'error:%unknown_key%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT event_add('note.written', '{"target_kind":"an.nguyen@example.test","chars":3}')::text$q$);
  PERFORM pg_temp.t_check('event_add: a value with @ is refused', t LIKE 'error:%bad_value%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT event_add('access.blocked', '{"reason":"pay band","target_kind":"job"}')::text$q$);
  PERFORM pg_temp.t_check('event_add: a value with a space is refused', t LIKE 'error:%bad_value%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT event_add('note.written', '{"target_kind":"person","chars":"12"}')::text$q$);
  PERFORM pg_temp.t_check('event_add: a count sent as text is refused', t LIKE 'error:%bad_value%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT event_add('candidate.liked', '{}')::text$q$);
  PERFORM pg_temp.t_check('event_add: a name not on the list is refused', t LIKE 'error:%unknown_name%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
        format($q$SELECT event_add('job.made', '{"made_from":"text"}', %L::uuid)::text$q$, pg_temp.id('t:job_si_eu')));
  PERFORM pg_temp.t_check('event_add: a job of another client is refused', t LIKE 'error:%job_not_found%', t);
  t := pg_temp.t_val('r_ai', NULL, 'carbon', $q$SELECT event_add('ai.call_refused', '{"reason":"budget","purpose":"read_cv"}')::text$q$);
  n := (SELECT count(*) FROM events WHERE id = t::bigint AND actor_kind = 'system' AND actor_role = 'ai');
  PERFORM pg_temp.t_check('event_add: the AI role writes as system/ai', n = 1, t);
  n := (SELECT count(*) FROM events WHERE details::text ~* '(planted|@|nguyễn|0901)');
  PERFORM pg_temp.t_check('events: planted names, emails and phones found in events = 0', n = 0, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;
