-- db/tests/30_functions.sql: the functions the backend calls: sign-in, links, queue, budget, split.

-- Sign-in: the gate turns a seeded user into the facts of r_user
DO $$
DECLARE f record; t text;
BEGIN
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  SELECT * INTO f FROM session_start('u_cb_branchmgr_bao', 'tok-bao');
  RESET ROLE;
  PERFORM pg_temp.t_check('session: start returns client, role, units and pay rank',
    f.client_code = 'carbon' AND f.role = 'manager' AND f.pay_rank = 2 AND cardinality(f.unit_ids) = 1 AND f.idle_minutes = 15,
    row_to_json(f)::text);
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  SELECT * INTO f FROM session_get('tok-bao');
  RESET ROLE;
  PERFORM pg_temp.t_check('session: get returns the same facts', f.user_code = 'u_cb_branchmgr_bao', coalesce(f.user_code, 'none'));
  UPDATE sessions SET last_seen_at = now() - interval '5 minutes' WHERE token_hash = 'tok-bao';
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  SELECT * INTO f FROM session_get('tok-bao', false);
  RESET ROLE;
  PERFORM pg_temp.t_check('session: a poll (renew false) does not move last_seen_at',
    f.user_code IS NOT NULL AND (SELECT last_seen_at < now() - interval '4 minutes' FROM sessions WHERE token_hash = 'tok-bao'), coalesce(f.user_code, 'none'));
  UPDATE sessions SET last_seen_at = now() - interval '16 minutes' WHERE token_hash = 'tok-bao';
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  SELECT * INTO f FROM session_get('tok-bao');
  RESET ROLE;
  PERFORM pg_temp.t_check('session: idle past the client limit (15 min) ends it', f.user_code IS NULL, coalesce(f.user_code, 'none'));
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT count(*)::text FROM session_start('u_cb_admin_hoang', 'x')$q$);
  PERFORM pg_temp.t_check('session: a signed-in user cannot call the sign-in functions', t LIKE 'error: 42501%', t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('session block ran to the end', false, SQLERRM);
END $$;

-- Links: wrong password 5 times locks; ended and taken back are refused, each with its event
DO $$
DECLARE r text; i int; n bigint; l uuid := pg_temp.id('t:link_cb'); g record;
BEGIN
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  SELECT * INTO g FROM link_gate('code-cb');
  RESET ROLE;
  PERFORM pg_temp.t_check('link: gate finds a live link by its code hash', g.link_id = l AND g.state = 'live', row_to_json(g)::text);
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  r := link_result(l, true, 'gtok-1');
  RESET ROLE;
  PERFORM pg_temp.t_check('link: right password opens it and makes a guest session', r = 'opened', r);
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  SELECT * INTO g FROM guest_session_get('gtok-1');
  RESET ROLE;
  PERFORM pg_temp.t_check('link: the guest session names the link', g.link_id = l AND g.state = 'live', row_to_json(g)::text);
  FOR i IN 1..50 LOOP
    PERFORM pg_temp.t_as('r_gate', NULL, NULL);
    r := link_result(l, false, NULL);
    RESET ROLE;
  END LOOP;
  PERFORM pg_temp.t_check('link: 50 wrong passwords: locked, wrong_tries is 5', r = 'locked' AND (SELECT wrong_tries FROM links WHERE id = l) = 5,
    r || ' ' || (SELECT wrong_tries FROM links WHERE id = l));
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  r := link_result(l, true, 'gtok-late');
  RESET ROLE;
  PERFORM pg_temp.t_check('link: the right password on a locked link is refused', r = 'locked', r);
  n := (SELECT count(*) FROM events WHERE link_id = l AND name = 'link.refused' AND details ->> 'reason' = 'locked');
  PERFORM pg_temp.t_check('link: a link.refused event, reason locked, for each refused try (47)', n = 47, n::text);
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  r := link_result(pg_temp.id('t:link_cb_ended'), true, 'gtok-2');
  RESET ROLE;
  PERFORM pg_temp.t_check('link: an ended link is refused', r = 'ended', r);
  UPDATE links SET state = 'taken_back', taken_back_at = now() WHERE id = pg_temp.id('t:link_si');
  PERFORM pg_temp.t_as('r_gate', NULL, NULL);
  r := link_result(pg_temp.id('t:link_si'), true, 'gtok-3');
  RESET ROLE;
  PERFORM pg_temp.t_check('link: a taken-back link is refused', r = 'taken_back', r);
  n := (SELECT count(DISTINCT details ->> 'reason') FROM events WHERE name = 'link.refused' AND details ->> 'reason' IN ('locked','ended','taken_back'));
  PERFORM pg_temp.t_check('link: refusal events for locked, ended, taken back (3 of 3)', n = 3, n::text);
  n := (SELECT count(*) FROM links WHERE code_hash ~ 'code-cb$' AND pw_hash = 'pw');
  -- restore for the erase test
  UPDATE links SET state = 'live', wrong_tries = 0 WHERE id = l;
  UPDATE links SET state = 'live', taken_back_at = NULL WHERE id = pg_temp.id('t:link_si');
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('link block ran to the end', false, SQLERRM);
END $$;

-- Guest answers: one per person per link
DO $$
DECLARE r text; n bigint; tok text;
BEGIN
  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', pg_temp.id('t:link_si')::text, true);
  SET LOCAL ROLE r_guest;
  SELECT token INTO tok FROM guest_shortlist() LIMIT 1;
  r := guest_answer(tok, 'yes', 'Strong Kotlin');
  RESET ROLE;
  PERFORM pg_temp.t_check('guest: answer by token stored', r = 'ok' AND tok ~ '^[0-9a-f]{16}$', r || ' ' || tok);
  BEGIN
    SET LOCAL ROLE r_guest;
    r := guest_answer(tok, 'no', 'changed my mind');
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; r := SQLERRM;
  END;
  PERFORM pg_temp.t_check('guest: a second answer for the same person raises already_answered', r = 'already_answered', r);
  BEGIN
    SET LOCAL ROLE r_guest;
    r := guest_answer('0000000000000000', 'yes', NULL);
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; r := SQLERRM;
  END;
  PERFORM pg_temp.t_check('guest: an unknown token is refused', r = 'person_not_found', r);
  n :=(SELECT count(*) FROM events WHERE name = 'review.answered' AND actor_kind = 'guest' AND actor_role = 'client_manager');
  PERFORM pg_temp.t_check('guest: review.answered event with the reviewer role', n = 1, n::text);
  PERFORM set_config('app.link_id', '', true);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('guest block ran to the end', false, SQLERRM);
END $$;

-- Queue and budget
DO $$
DECLARE w record; a bigint; b bigint; ok boolean; uid uuid; bud record; t text;
BEGIN
  t := pg_temp.t_val('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT work_add('rescreen', 'rescreen:t0', '{"job_id":"%s"}')::text$q$, pg_temp.id('t:job_si_eu')));
  PERFORM pg_temp.t_check('work: a user cannot add a kind outside unpack, job_file, ai_draft, mask, score', t LIKE 'error: 42501%', t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT work_add('job_file', 'job_file:t0', '{"job_id":"%s"}')::text$q$, pg_temp.id('t:job_si_us')));
  PERFORM pg_temp.t_check('work: a user cannot add work for a job of another pod', t LIKE 'error:%job_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT work_add('mask', 'mask:t0', '{"person_id":"%s"}')::text$q$, pg_temp.id('t:s1')));
  PERFORM pg_temp.t_check('work: a user cannot add work for a person outside their scope', t LIKE 'error:%person_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter_eu', NULL, $q$SELECT work_add('score', 'score:t0', '{}')::text$q$);
  PERFORM pg_temp.t_check('work: a user''s work must name a run, job or person', t LIKE 'error:%work_names_nothing%', t);
  PERFORM pg_temp.t_as('r_user', 'u_si_recruiter_eu', NULL);
  a := work_add('job_file', 'job_file:t1', jsonb_build_object('job_id', pg_temp.id('t:job_si_eu')));
  b := work_add('job_file', 'job_file:t1', jsonb_build_object('job_id', pg_temp.id('t:job_si_eu')));
  RESET ROLE;
  PERFORM pg_temp.t_check('work: the same kind and key twice is one row', a = b, a || '/' || b);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT * INTO w FROM work_claim(ARRAY['job_file'], 'worker-1');
  RESET ROLE;
  PERFORM pg_temp.t_check('work: claim takes the row and names its client',
    w.id = a AND w.state = 'running' AND w.client_id = md5('client:silico')::uuid, row_to_json(w)::text);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT * INTO w FROM work_claim(ARRAY['job_file'], 'worker-2');
  RESET ROLE;
  PERFORM pg_temp.t_check('work: a claimed row is not claimed twice', w.id IS NULL, coalesce(w.id::text, 'none'));
  -- turns: run_cb has one running score row; run_si has none. The next claim serves run_si, though its row is newer.
  INSERT INTO work (client_id, kind, key, payload, run_id, state, locked_until) VALUES
    (md5('client:carbon')::uuid, 'score', 'score:t-a1', '{}', pg_temp.id('t:run_cb'), 'running', now() + interval '5 minutes'),
    (md5('client:carbon')::uuid, 'score', 'score:t-a2', '{}', pg_temp.id('t:run_cb'), 'ready', NULL),
    (md5('client:silico')::uuid, 'score', 'score:t-b1', '{}', pg_temp.id('t:run_si'), 'ready', NULL);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT * INTO w FROM work_claim(ARRAY['score'], 'worker-3');
  RESET ROLE;
  PERFORM pg_temp.t_check('work: runs take turns (the run with fewer running rows goes first)', w.key = 'score:t-b1', coalesce(w.key, 'none'));
  DELETE FROM work WHERE key LIKE 'score:t-%';

  UPDATE keep.budget SET spent_usd = 9.99, held_usd = 0 WHERE id = 1;
  PERFORM pg_temp.t_as('r_ai', NULL, 'silico');
  ok := budget_hold('ck-over', 0.02);
  RESET ROLE;
  PERFORM pg_temp.t_check('budget: a hold past the $10 limit is refused', NOT ok, ok::text);
  PERFORM pg_temp.t_as('r_ai', NULL, 'silico');
  ok := budget_hold('ck-under', 0.005);
  uid := budget_settle('ck-under', '{"purpose":"read_cv","model":"mock","input_tokens":10,"output_tokens":5,"cost_usd":0.004}');
  RESET ROLE;
  SELECT * INTO bud FROM keep.budget WHERE id = 1;
  PERFORM pg_temp.t_check('budget: hold then settle moves the cost to spent and stores one usage row',
    ok AND bud.held_usd = 0 AND bud.spent_usd = 9.994
    AND EXISTS (SELECT 1 FROM keep.ai_usage WHERE id = uid AND client_id = md5('client:silico')::uuid), row_to_json(bud)::text);
  UPDATE keep.budget SET spent_usd = 0, held_usd = 0 WHERE id = 1;
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('queue and budget block ran to the end', false, SQLERRM);
END $$;

-- Split a wrong merge: every row with that cv_id moves to a new person
DO $$
DECLARE np text; n bigint;
BEGIN
  np := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT split_person(%L)::text', pg_temp.id('t:cv:p3b')));
  n := (SELECT count(*) FROM cv_text WHERE cv_id = pg_temp.id('t:cv:p3b') AND person_id::text <> np)
     + (SELECT count(*) FROM cv_masked_lines WHERE cv_id = pg_temp.id('t:cv:p3b') AND person_id::text <> np)
     + (SELECT count(*) FROM facts WHERE cv_id = pg_temp.id('t:cv:p3b') AND person_id::text <> np)
     + (SELECT count(*) FROM cvs WHERE id = pg_temp.id('t:cv:p3b') AND person_id::text <> np);
  PERFORM pg_temp.t_check('split: the CV and every row with its cv_id move to a new person', np ~ '^[0-9a-f-]{36}$' AND n = 0, np || ' left ' || n);
  n := (SELECT count(*) FROM cvs WHERE person_id = pg_temp.id('t:p3'));
  PERFORM pg_temp.t_check('split: the first CV stays with the old person', n = 1, n::text);
  np := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT split_person(%L)::text', pg_temp.id('t:cv:p1')));
  PERFORM pg_temp.t_check('split: a person with one CV is not split', np LIKE 'error:%split_single_cv%', np);
  np := pg_temp.t_val('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT split_person(%L)::text', pg_temp.id('t:cv:p2')));
  PERFORM pg_temp.t_check('split: a CV of a person above the user''s pay rank is refused as not found', np LIKE 'error:%cv_not_found%', np);
  np := pg_temp.t_val('r_jobs', NULL, 'carbon', format('SELECT split_person(%L)::text', pg_temp.id('t:cv:p3')));
  PERFORM pg_temp.t_check('split: only a signed-in user may split', np LIKE 'error: 42501%', np);
  np := pg_temp.t_val('r_user', 'u_si_admin_jason', NULL, format('SELECT split_person(%L)::text', pg_temp.id('t:cv:p3')));
  PERFORM pg_temp.t_check('split: a CV of another client is refused', np LIKE 'error:%cv_not_found%', np);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('split block ran to the end', false, SQLERRM);
END $$;
-- Links made, taken back and confirmed through functions only
DO $$
DECLARE t text; l uuid; n bigint; tok text; ans text; j uuid := pg_temp.id('t:job_cb_td_teller'); rv uuid := md5('reviewer:rv_cb_bankmgr')::uuid;
BEGIN
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, format($q$INSERT INTO links (client_id, job_id, level, reviewer_role, code_hash, pw_hash, pw_salt, ends_at) VALUES (md5('client:carbon')::uuid, %L, 'masked', 'bank_manager', 'c', 'p', 's', now())$q$, j));
  PERFORM pg_temp.t_check('link: a user cannot insert a link directly', t LIKE '42501%', t);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(people_key) FROM links');
  t := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(code_hash) + count(pw_hash) + count(pw_salt) FROM links')::text;
  PERFORM pg_temp.t_check('link: a user cannot read people_key, code_hash, pw_hash or pw_salt', n = -2 AND t = '-2', n || '/' || t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT link_make(%L, %L, 'masked', 'c1', 'p', 's')::text$q$, pg_temp.id('t:job_si_eu'), md5('reviewer:rv_si_clientmgr')::uuid));
  PERFORM pg_temp.t_check('link: Silico cannot make a masked link (level not offered)', t LIKE 'error:%level_not_offered%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format($q$SELECT link_make(%L, %L, 'original', 'c2', 'p', 's')::text$q$, j, rv));
  PERFORM pg_temp.t_check('link: nobody can make an original link', t LIKE 'error:%level_not_offered%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format($q$SELECT link_make(%L, %L, 'masked', 'c3', 'p', 's')::text$q$, pg_temp.id('t:job_si_eu'), rv));
  PERFORM pg_temp.t_check('link: a job of another client is refused', t LIKE 'error:%job_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format($q$SELECT link_make(%L, %L, 'masked', 'c4', 'p', 's')::text$q$, pg_temp.id('t:job_cb_td_exec'), rv));
  PERFORM pg_temp.t_check('link: a job above the user''s pay rank is refused', t LIKE 'error:%job_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format($q$SELECT link_make(%L, %L, 'masked', 'c5', 'p', 's')::text$q$, j, md5('reviewer:rv_si_clientmgr')::uuid));
  PERFORM pg_temp.t_check('link: a reviewer of another client is refused', t LIKE 'error:%reviewer_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_cb_branchmgr_bao', NULL, format($q$SELECT link_make(%L, %L, 'masked', 'c6', 'p', 's')::text$q$, pg_temp.id('t:job_cb_td_exec'), rv));
  PERFORM pg_temp.t_check('link: a user below the job''s pay rank cannot make a link for it', t LIKE 'error:%job_not_found%', t);
  t := pg_temp.t_val('r_jobs', NULL, 'carbon', format($q$SELECT link_make(%L, %L, 'masked', 'c7', 'p', 's')::text$q$, j, rv));
  PERFORM pg_temp.t_check('link: only a signed-in user may make a link', t LIKE 'error: 42501%', t);
  -- no staff-role gate: the branch manager (role label "manager") makes the link for a job he can see
  t := pg_temp.t_val('r_user', 'u_cb_branchmgr_bao', NULL, format($q$SELECT link_make(%L, %L, 'masked', 'c-new', 'p', 's')::text$q$, j, rv));
  l := t::uuid;
  PERFORM pg_temp.t_check('link: any user who sees the job makes a masked link (here the branch manager): people_key set, ends in 72 hours, link.made written',
    (SELECT length(people_key) = 16 AND ends_at BETWEEN now() + interval '71 hours' AND now() + interval '73 hours' AND sent_at IS NOT NULL FROM links WHERE id = l)
    AND EXISTS (SELECT 1 FROM events WHERE name = 'link.made' AND link_id = l AND details ->> 'level' = 'masked'), t);

  -- a guest answer after the shortlist changed lands on the same person
  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', l::text, true);
  SET LOCAL ROLE r_guest;
  SELECT token INTO tok FROM guest_shortlist() LIMIT 1;
  RESET ROLE;
  UPDATE applications SET shortlisted = true, shortlisted_at = now() - interval '1 day' WHERE id = pg_temp.id('t:a5');
  SET LOCAL ROLE r_guest;
  SELECT count(*) INTO n FROM guest_shortlist();
  ans := guest_answer(tok, 'yes', 'Good');
  RESET ROLE;
  PERFORM pg_temp.t_check('guest: after a new person joins the shortlist ahead, the old token answers the same person',
    n = 2 AND EXISTS (SELECT 1 FROM link_answers WHERE link_id = l AND application_id = pg_temp.id('t:a1') AND value = 'yes')
    AND NOT EXISTS (SELECT 1 FROM link_answers WHERE link_id = l AND application_id = pg_temp.id('t:a5')), n || ' ' || ans);

  -- a level the client no longer offers is refused on an open link
  UPDATE settings SET value = '["anonymous"]' WHERE client_id = md5('client:carbon')::uuid AND key = 'link_levels_offered';
  BEGIN
    SET LOCAL ROLE r_guest;
    SELECT count(*) INTO n FROM guest_shortlist();
    RESET ROLE; t := 'listed ' || n;
  EXCEPTION WHEN OTHERS THEN RESET ROLE; t := SQLERRM;
  END;
  PERFORM pg_temp.t_check('guest: a link whose level is no longer offered is refused', t = 'link_level_refused', t);
  UPDATE settings SET value = '["masked","anonymous"]' WHERE client_id = md5('client:carbon')::uuid AND key = 'link_levels_offered';
  PERFORM set_config('app.link_id', '', true);

  -- confirm: each yes moves the person on, with one decision and one event
  t := pg_temp.t_val('r_user', 'u_si_admin_jason', NULL, format('SELECT link_confirm(%L)::text', l));
  PERFORM pg_temp.t_check('link: another client cannot confirm', t LIKE 'error:%link_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT link_confirm(%L)::text', l));
  PERFORM pg_temp.t_check('link: confirm moves the yes on: status, one decision, one event',
    t::jsonb ->> 'accepted' = '1'
    AND (SELECT status FROM applications WHERE id = pg_temp.id('t:a1')) = 'moved_on'
    AND (SELECT count(*) FROM decisions WHERE application_id = pg_temp.id('t:a1') AND new = 'moved_on') = 1
    AND (SELECT count(*) FROM events WHERE link_id = l AND name = 'application.status_changed') = 1
    AND (SELECT count(*) FROM events WHERE link_id = l AND name = 'review.confirmed') = 1, t);
  t := pg_temp.t_val('r_user', 'u_si_admin_jason', NULL, format('SELECT link_take_back(%L)::text', l));
  PERFORM pg_temp.t_check('link: another client cannot take the link back', t LIKE 'error:%link_not_found%', t);
  INSERT INTO guest_sessions (link_id, client_id, token_hash, last_seen_at, expires_at) VALUES (l, md5('client:carbon')::uuid, 'gtok-tb', now(), now() + interval '1 hour');
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT link_take_back(%L)', l));
  PERFORM pg_temp.t_check('link: take back ends the link and its guest sessions',
    t = 'ok' AND (SELECT state FROM links WHERE id = l) = 'taken_back' AND NOT EXISTS (SELECT 1 FROM guest_sessions WHERE link_id = l)
    AND EXISTS (SELECT 1 FROM events WHERE link_id = l AND name = 'link.taken_back'), t);

  -- clean up for the erase test
  UPDATE applications SET shortlisted = false, shortlisted_at = NULL WHERE id = pg_temp.id('t:a5');
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('link function block ran to the end', false, SQLERRM);
END $$;

-- Stop a run
DO $$
DECLARE t text; r uuid := pg_temp.id('t:run_cb2');
BEGIN
  INSERT INTO runs (id, client_id, kind, job_id, unit_id, stage, status, total, made_by, by_role)
  VALUES (r, md5('client:carbon')::uuid, 'upload', pg_temp.id('t:job_cb_td_teller'), md5('unit:carbon:ou_cb_retail_td')::uuid, 'receiving', 'running', 3, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter');
  INSERT INTO run_uploads (run_id, client_id, seq, spool_name, file_name, state) VALUES
    (r, md5('client:carbon')::uuid, 1, 'sp1', 'a.zip', 'spooled'), (r, md5('client:carbon')::uuid, 2, 'sp2', 'b.pdf', 'unpacked');
  INSERT INTO run_items (run_id, client_id, no, stage) VALUES (r, md5('client:carbon')::uuid, 1, 'received'), (r, md5('client:carbon')::uuid, 2, 'receiving');
  INSERT INTO work (client_id, kind, key, payload, run_id) VALUES
    (md5('client:carbon')::uuid, 'unpack', 'unpack:t-stop1', '{}', r), (md5('client:carbon')::uuid, 'read_cv', 'read_cv:t-stop2', '{}', r);
  t := pg_temp.t_val('r_jobs', NULL, 'carbon', format('SELECT run_stop(%L)::text', r));
  PERFORM pg_temp.t_check('run: only a signed-in user may stop a run', t LIKE 'error: 42501%', t);
  t := pg_temp.t_val('r_user', 'u_si_admin_jason', NULL, format('SELECT run_stop(%L)::text', r));
  PERFORM pg_temp.t_check('run: another client cannot stop it', t LIKE 'error:%run_not_found%', t);
  t := pg_temp.t_val('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT run_stop(%L)::text', r));
  PERFORM pg_temp.t_check('run: any user who sees the run stops it (here the branch manager): stop drops waiting work, fails open items, refuses spooled uploads, empties file names, writes run.stopped',
    t = '2' AND (SELECT status FROM runs WHERE id = r) = 'stopped'
    AND NOT EXISTS (SELECT 1 FROM work WHERE run_id = r)
    AND (SELECT count(*) FROM run_items WHERE run_id = r AND outcome = 'failed' AND fail_code = 'run_stopped') = 2
    AND (SELECT count(*) FROM run_uploads WHERE run_id = r AND state = 'refused') = 1
    AND NOT EXISTS (SELECT 1 FROM run_uploads WHERE run_id = r AND file_name IS NOT NULL)
    AND EXISTS (SELECT 1 FROM events WHERE run_id = r AND name = 'run.stopped' AND (details ->> 'dropped')::int = 2), t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('run stop block ran to the end', false, SQLERRM);
END $$;

-- The general core: words from settings, units inside units, the sign-in list, a run that cannot end
DO $$
DECLARE t text; n bigint; r uuid := pg_temp.id('t:run_stuck'); cv1 uuid := pg_temp.id('t:cv:p2'); cv2 uuid := pg_temp.id('t:cv:p3');
BEGIN
  -- the sign-in page: one user per client, named by the client's setting, never by a user type
  n := (SELECT count(*) FROM session_users());
  PERFORM pg_temp.t_check('sign-in: the list holds exactly one user per client (3: the two pilots and the plain client)', n = 3, n::text);
  n := (SELECT count(*) FROM session_users() s JOIN settings st ON st.key = 'sign_in_user' AND st.value #>> '{}' = s.code
        WHERE s.unit_count = s.client_unit_count AND s.pay_top IS NOT DISTINCT FROM s.pay_max);
  PERFORM pg_temp.t_check('sign-in: each listed user has every unit and the top rank', n = 3, n::text);
  t := (SELECT string_agg(e ->> 'kind_label_plural' || '=' || (e ->> 'count'), ', ' ORDER BY e ->> 'kind')
        FROM session_users() s, jsonb_array_elements(s.units) e WHERE s.code = 'u_cb_recruiter');
  PERFORM pg_temp.t_check('sign-in: unit counts carry the client''s own words', t = 'branches=42, departments=8, main branches=6', t);
  n := (SELECT count(*) FROM session_users() WHERE name ~* 'demo|team' OR title ~* 'demo|team');
  PERFORM pg_temp.t_check('sign-in: no "demo" and no "team" in a name or title', n = 0, n::text);
  n := (SELECT count(*) FROM units WHERE name ~* 'demo|team') + (SELECT count(*) FROM users WHERE name ~* 'demo|team' OR title ~* 'demo|team')
     + (SELECT count(*) FROM reviewers WHERE label ~* 'demo|team');
  PERFORM pg_temp.t_check('seed: no "demo" and no "team" in any unit, user or reviewer', n = 0, n::text);

  -- units inside units
  n := (SELECT count(*) FROM user_units WHERE user_id = md5('user:u_cb_recruiter')::uuid);
  PERFORM pg_temp.t_check('tree: the bank''s recruiter is given 14 units (6 main branches, 8 departments)', n = 14, n::text);
  SELECT cardinality(user_unit_ids(md5('user:u_cb_recruiter')::uuid)) INTO n;
  PERFORM pg_temp.t_check('tree: at sign-in that user has all 56 units (the 42 branches come through their main branches)', n = 56, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, 'SELECT count(*) FROM jobs WHERE unit_id = md5(''unit:carbon:ou_cb_retail_td'')::uuid');
  PERFORM pg_temp.t_check('tree: that user sees jobs of a branch under a main branch', n >= 2, n::text);
  n := (SELECT count(*) FROM units u WHERE u.client_id = md5('client:carbon')::uuid AND u.kind = 'branch'
        AND EXISTS (SELECT 1 FROM units p WHERE p.id = u.parent_id AND p.kind = 'main_branch'));
  PERFORM pg_temp.t_check('seed: 42 branches, each under a main branch', n = 42, n::text);
  n := (SELECT count(*) FROM units WHERE client_id = md5('client:silico')::uuid AND kind = 'pod');
  PERFORM pg_temp.t_check('seed: 18 client pods', n = 18, n::text);
  n := (SELECT count(*) FROM units u WHERE u.client_id IN (md5('client:carbon')::uuid, md5('client:silico')::uuid)
        AND (NOT EXISTS (SELECT 1 FROM reviewers rv WHERE rv.unit_id = u.id) OR NOT EXISTS (SELECT 1 FROM review_routes rr WHERE rr.unit_id = u.id AND rr.step = 1)));
  PERFORM pg_temp.t_check('seed: every unit names its manager and has a review route', n = 0, n::text);

  -- words from settings
  t := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO units (client_id, code, name, kind) VALUES (md5('client:silico')::uuid, 'x1', 'X', 'branch')$q$);
  PERFORM pg_temp.t_check('words: a unit kind the client does not list is refused', t LIKE '23514%unit_kind_unknown%', t);
  t := pg_temp.t_run(NULL, NULL, NULL, $q$UPDATE reviewers SET role = 'client_manager' WHERE id = md5('reviewer:rv_cb_bankmgr')::uuid$q$);
  PERFORM pg_temp.t_check('words: a reviewer role the client does not list is refused', t LIKE '23514%reviewer_role_unknown%', t);
  t := pg_temp.t_run(NULL, NULL, NULL, $q$UPDATE settings SET value = '["pod"]' WHERE client_id = md5('client:silico')::uuid AND key = 'unit_kinds'$q$);
  PERFORM pg_temp.t_check('words: a unit_kinds setting in the wrong shape is refused', t LIKE '23514%setting_bad_shape%', t);
  t := pg_temp.t_run(NULL, NULL, NULL, $q$UPDATE settings SET value = '{"label":"x"}' WHERE client_id = md5('client:carbon')::uuid AND key = 'job_ref'$q$);
  PERFORM pg_temp.t_check('words: a job_ref setting in the wrong shape is refused', t LIKE '23514%setting_bad_shape%', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, format($q$INSERT INTO jobs (client_id, unit_id, title, pay_band, made_from) VALUES (md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_risk')::uuid, %L, 'cb_band_staff', 'text')$q$, repeat('x', 81)));
  PERFORM pg_temp.t_check('job: a title over 80 characters is refused', t LIKE '23514%', t);

  -- a run that cannot end: an item whose work failed for good is found by work_stuck
  INSERT INTO runs (id, client_id, kind, job_id, unit_id, stage, status, total, made_by, by_role)
  VALUES (r, md5('client:carbon')::uuid, 'upload', pg_temp.id('t:job_cb_td_teller'), md5('unit:carbon:ou_cb_retail_td')::uuid, 'identity_hidden', 'running', 2, md5('user:u_cb_recruiter')::uuid, 'recruiter');
  INSERT INTO run_items (run_id, client_id, no, cv_id, stage) VALUES (r, md5('client:carbon')::uuid, 1, cv1, 'identity_hidden'), (r, md5('client:carbon')::uuid, 2, cv2, 'identity_hidden');
  INSERT INTO work (client_id, kind, key, payload, run_id, state, attempts, last_error_code) VALUES
    (md5('client:carbon')::uuid, 'read_cv', 'read_cv:t-stuck1', jsonb_build_object('cv_id', cv1), r, 'failed', 3, 'ai_reply_malformed'),
    (md5('client:carbon')::uuid, 'read_cv', 'read_cv:t-stuck2', jsonb_build_object('cv_id', cv2), r, 'failed', 1, 'ai_unavailable'),
    (md5('client:carbon')::uuid, 'read_cv', 'read_cv:t-stuck2b', jsonb_build_object('cv_id', cv2), r, 'ready', 0, NULL);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*), max(s.fail_code) INTO n, t FROM work_stuck(50) s WHERE s.run_id = r;
  RESET ROLE;
  PERFORM pg_temp.t_check('stuck: the item whose work failed for good is listed with its code; the one still waiting is not', n = 1 AND t = 'ai_reply_malformed', n || ' ' || coalesce(t, 'null'));
  -- tokens and cost for the events: summed inside the caller's client only
  t := pg_temp.t_val('r_user', 'u_cb_recruiter', NULL, format($q$SELECT calls || ' ' || input_tokens || ' ' || output_tokens || ' ' || cost_usd FROM ai_usage_sum(NULL, %L)$q$, pg_temp.id('t:cv:p1')));
  PERFORM pg_temp.t_check('usage: the calls, tokens and cost of one CV are summed for its client (1 call, 100 in, 50 out, $0.001)', t = '1 100 50 0.001000', t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter', NULL, format($q$SELECT calls || ' ' || cost_usd FROM ai_usage_sum(NULL, %L)$q$, pg_temp.id('t:cv:p1')));
  PERFORM pg_temp.t_check('usage: another client gets 0 for that CV', t = '0 0', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, 'SELECT count(*) FROM work_stuck(50)');
  PERFORM pg_temp.t_check('stuck: a user cannot call work_stuck', t LIKE '42501%', t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('general core block ran to the end', false, SQLERRM);
END $$;
