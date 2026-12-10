-- db/tests/60_fix_now.sql: the three database fixes of the production review (gate 3, 4 Dec).
--   fix now 2: a queue row is claimed at most N times (setting work_claims_max, default 3), then ends as failed.
--   fix now 3: every event a user causes, and every erasure receipt, stores that user's id.
--   fix now 4: a user sets the AI limit of their own client only; the site's limit is not changed from a screen.
-- Runs after 30 and 40 in the same transaction, so it reads the events their calls wrote.

-- Fix now 3: the acting user ---------------------------------------------------
DO $$
DECLARE n bigint; t text; khanh uuid := md5('user:u_cb_recruiter_khanh')::uuid; bao uuid := md5('user:u_cb_branchmgr_bao')::uuid;
        r record;
BEGIN
  n := (SELECT count(*) FROM events WHERE actor_kind = 'user' AND actor_user IS NULL);
  PERFORM pg_temp.t_check('actor: events by a user with no user id = 0', n = 0, n::text);
  n := (SELECT count(*) FROM events WHERE actor_kind = 'user');
  PERFORM pg_temp.t_check('actor: the test run wrote user events to check (sanity, 10 or more)', n >= 10, n::text);
  n := (SELECT count(*) FROM events e WHERE e.actor_user IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = e.actor_user AND u.client_id = e.client_id));
  PERFORM pg_temp.t_check('actor: every event''s user is a user of the event''s client', n = 0, n::text);
  n := (SELECT count(*) FROM events WHERE actor_kind <> 'user' AND actor_user IS NOT NULL);
  PERFORM pg_temp.t_check('actor: system, guest and module events carry no user id', n = 0, n::text);

  t := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO events (client_id, name, actor_kind, actor_role) VALUES (md5('client:carbon')::uuid, 'job.made', 'user', 'recruiter')$q$);
  PERFORM pg_temp.t_check('actor: the table refuses a user event with no user id', t LIKE '23514%', t);
  t := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO events (client_id, name, actor_kind, actor_role, actor_user) VALUES (md5('client:carbon')::uuid, 'job.made', 'user', 'recruiter', md5('user:u_si_recruiter')::uuid)$q$);
  PERFORM pg_temp.t_check('actor: the table refuses a user of another client as the actor', t LIKE '23503%', t);

  -- the five actions every signed-in user may take: each wrote exactly its event, with the user who did it
  n := (SELECT count(*) FROM events WHERE name = 'person.split');
  PERFORM pg_temp.t_check('actor: split wrote one person.split event (30_functions splits once)', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'person.split' AND actor_user = khanh AND actor_role = 'recruiter'
        AND subject_key IS NOT NULL);
  PERFORM pg_temp.t_check('actor: person.split names the recruiter who split, and the new person''s key', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'run.stopped' AND run_id = pg_temp.id('t:run_cb2'));
  PERFORM pg_temp.t_check('actor: stop wrote one run.stopped event', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'run.stopped' AND run_id = pg_temp.id('t:run_cb2') AND actor_user = bao);
  PERFORM pg_temp.t_check('actor: run.stopped names the branch manager who stopped it', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'link.taken_back');
  PERFORM pg_temp.t_check('actor: take back wrote one link.taken_back event', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'link.taken_back' AND actor_user = khanh);
  PERFORM pg_temp.t_check('actor: link.taken_back names the recruiter who took it back', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'person.erased');
  PERFORM pg_temp.t_check('actor: erase wrote one person.erased event', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'person.erased' AND actor_user = khanh);
  PERFORM pg_temp.t_check('actor: person.erased names the recruiter who erased', n = 1, n::text);
  SELECT * INTO r FROM erasure_receipts;
  PERFORM pg_temp.t_check('actor: the erasure receipt names the same user', r.by_user = khanh AND r.by_role = 'recruiter', r.by_user::text);
  t := pg_temp.t_run(NULL, NULL, NULL, $q$INSERT INTO erasure_receipts (client_id, by_role) VALUES (md5('client:carbon')::uuid, 'recruiter')$q$);
  PERFORM pg_temp.t_check('actor: the table refuses a receipt with no user id', t LIKE '23502%', t);

  -- a user of the client reads who acted; the other client reads none of it
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, $q$SELECT count(*) FROM events e JOIN users u ON u.id = e.actor_user WHERE e.name = 'person.erased' AND u.name <> ''$q$);
  PERFORM pg_temp.t_check('actor: a user of the client reads the name of who erased', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter', NULL, $q$SELECT count(*) FROM events e JOIN users u ON u.id = e.actor_user WHERE e.name IN ('person.erased','run.stopped','link.taken_back','person.split') AND e.client_id = md5('client:carbon')::uuid$q$);
  PERFORM pg_temp.t_check('actor: a user of another client reads 0 of them', n = 0, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('actor block ran to the end', false, SQLERRM);
END $$;

-- Fix now 4: the AI limit is per client ---------------------------------------
DO $$
DECLARE n bigint; t text; ok boolean; cb uuid := md5('client:carbon')::uuid; si uuid := md5('client:silico')::uuid;
        khanh uuid := md5('user:u_cb_recruiter_khanh')::uuid;
BEGIN
  UPDATE keep.budget SET spent_usd = 1, held_usd = 0, limit_usd = 10 WHERE id = 1;
  DELETE FROM keep.client_limits;

  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT budget_set_limit(0, 10)::text');
  PERFORM pg_temp.t_check('budget: a bank user sets the bank''s limit to 0 (old limit 10 returned)', t::numeric = 10, t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter', NULL, 'SELECT limit_usd::text FROM budget_get()');
  PERFORM pg_temp.t_check('budget: the bank now reads a limit of 0', t::numeric = 0, t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter', NULL, 'SELECT limit_usd::text FROM budget_get()');
  PERFORM pg_temp.t_check('budget: the other client still reads its limit of 10', t::numeric = 10, t);
  t := pg_temp.t_val('r_user', 'u_nw_recruiter', NULL, 'SELECT limit_usd::text FROM budget_get()');
  PERFORM pg_temp.t_check('budget: so does the third client', t::numeric = 10, t);
  n := (SELECT limit_usd FROM keep.budget WHERE id = 1);
  PERFORM pg_temp.t_check('budget: the site''s own limit is untouched (10)', n = 10, n::text);

  PERFORM pg_temp.t_as('r_ai', NULL, 'silico');
  ok := budget_hold('ck-si-1', 0.01);
  RESET ROLE;
  PERFORM pg_temp.t_check('budget: an AI call of the other client is still held', ok, ok::text);
  PERFORM pg_temp.t_as('r_ai', NULL, 'carbon');
  ok := budget_hold('ck-cb-1', 0.01);
  RESET ROLE;
  PERFORM pg_temp.t_check('budget: an AI call of the bank is refused at its limit of 0', NOT ok, ok::text);

  n := (SELECT count(*) FROM events WHERE name = 'budget.changed' AND client_id = cb AND actor_kind = 'user'
        AND actor_user = khanh AND (details ->> 'old_usd')::numeric = 10 AND (details ->> 'new_usd')::numeric = 0);
  PERFORM pg_temp.t_check('budget: one budget.changed event in the bank, with the user and both amounts', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'budget.changed' AND client_id IS DISTINCT FROM cb);
  PERFORM pg_temp.t_check('budget: no budget.changed event in any other client', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter', NULL, $q$SELECT count(*) FROM events WHERE name = 'budget.changed'$q$);
  PERFORM pg_temp.t_check('budget: the other client reads 0 budget.changed events', n = 0, n::text);

  t := pg_temp.t_val('r_user', 'u_cb_recruiter', NULL, 'SELECT budget_set_limit(10, 10)::text');
  PERFORM pg_temp.t_check('budget: a second change in the bank inside a minute is refused (slow_down)', t LIKE 'error: 53400%', t);
  t := pg_temp.t_val('r_user', 'u_si_recruiter', NULL, 'SELECT budget_set_limit(5, 10)::text');
  PERFORM pg_temp.t_check('budget: the other client is not slowed by it and sets its own limit', t::numeric = 10, t);
  t := pg_temp.t_val('r_user', 'u_nw_recruiter', NULL, 'SELECT budget_set_limit(10.01, 10)::text');
  PERFORM pg_temp.t_check('budget: a limit above the cap is refused', t LIKE 'error: 22023%budget_over_max%', t);
  t := pg_temp.t_val('r_user', 'u_nw_recruiter', NULL, 'SELECT budget_set_limit(15, 20)::text');
  PERFORM pg_temp.t_check('budget: also when the caller passes a higher cap: the site''s limit is the hard stop', t LIKE 'error: 22023%budget_over_max%', t);
  t := pg_temp.t_val('r_user', 'u_nw_recruiter', NULL, 'SELECT budget_set_limit(-1, 10)::text');
  PERFORM pg_temp.t_check('budget: a limit below 0 is refused', t LIKE 'error: 22023%budget_over_max%', t);
  t := pg_temp.t_val('r_jobs', NULL, 'carbon', 'SELECT budget_set_limit(3, 10)::text');
  PERFORM pg_temp.t_check('budget: only a signed-in user may set a limit', t LIKE 'error: 42501%', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, 'UPDATE keep.budget SET limit_usd = 99');
  PERFORM pg_temp.t_check('budget: a user cannot write the site''s budget row', t LIKE '42501%', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, format('INSERT INTO keep.client_limits (client_id, limit_usd) VALUES (%L, 99)', si));
  PERFORM pg_temp.t_check('budget: a user cannot write a client''s limit row', t LIKE '42501%', t);
  n := (SELECT count(*) FROM keep.client_limits WHERE (client_id = cb AND limit_usd = 0 AND set_by = khanh)
                                                   OR (client_id = si AND limit_usd = 5));
  PERFORM pg_temp.t_check('budget: two limit rows, one per client that set one', n = 2 AND (SELECT count(*) FROM keep.client_limits) = 2, n::text);

  -- the site's limit still stops everyone: spent 9.995 of 10, the other client's own limit of 5 is lower and stops it first
  UPDATE keep.client_limits SET limit_usd = 10 WHERE client_id = si;
  UPDATE keep.budget SET spent_usd = 9.995, held_usd = 0 WHERE id = 1;
  PERFORM pg_temp.t_as('r_ai', NULL, 'silico');
  ok := budget_hold('ck-si-2', 0.01);
  RESET ROLE;
  PERFORM pg_temp.t_check('budget: the site''s limit of 10 stops a client whose own limit allows the call', NOT ok, ok::text);
  DELETE FROM keep.budget_holds WHERE call_key LIKE 'ck-%';
  DELETE FROM keep.client_limits;
  UPDATE keep.budget SET spent_usd = 0, held_usd = 0 WHERE id = 1;
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('budget block ran to the end', false, SQLERRM);
END $$;

-- Fix now 2: a row is claimed at most N times ----------------------------------
DO $$
DECLARE w record; n bigint; t text; cb uuid := md5('client:carbon')::uuid; si uuid := md5('client:silico')::uuid;
        r uuid := pg_temp.id('t:run_cb3'); up uuid := pg_temp.id('t:upload_cb3'); f2 bigint; f3 bigint;
BEGIN
  DELETE FROM work WHERE kind = 'noop';
  -- the worker died on every one of 3 claims: the lease ran out with attempts = 3
  INSERT INTO work (client_id, kind, key, state, attempts, locked_by, locked_until) VALUES
    (cb, 'noop', 't-died', 'running', 3, 'w-dead', now() - interval '1 second');
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT * INTO w FROM work_claim(ARRAY['noop'], 'worker-1', 120);
  RESET ROLE;
  PERFORM pg_temp.t_check('queue: a row whose lease ran out after 3 claims is not claimed again', w.id IS NULL, coalesce(w.key, 'none'));
  SELECT * INTO w FROM work WHERE key = 't-died';
  PERFORM pg_temp.t_check('queue: it ends as failed with the code worker_died',
    w.state = 'failed' AND w.last_error_code = 'worker_died' AND w.attempts = 3 AND w.locked_until IS NULL, row_to_json(w)::text);

  -- counted claim by claim: 3 claims are given, the 4th is not
  INSERT INTO work (client_id, kind, key) VALUES (cb, 'noop', 't-count');
  n := 0;
  FOR i IN 1..6 LOOP
    PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
    SELECT * INTO w FROM work_claim(ARRAY['noop'], 'worker-1', 120);
    RESET ROLE;
    EXIT WHEN w.id IS NULL;
    n := n + 1;
    UPDATE work SET locked_until = now() - interval '1 second' WHERE key = 't-count';   -- the worker dies: the lease runs out
  END LOOP;
  PERFORM pg_temp.t_check('queue: a row whose worker dies each time is claimed exactly 3 times', n = 3, n::text);
  SELECT * INTO w FROM work WHERE key = 't-count';
  PERFORM pg_temp.t_check('queue: then it is failed, worker_died', w.state = 'failed' AND w.last_error_code = 'worker_died', row_to_json(w)::text);

  -- a lease that is still running is left alone, whatever its count
  INSERT INTO work (client_id, kind, key, state, attempts, locked_by, locked_until) VALUES
    (cb, 'noop', 't-alive', 'running', 3, 'w-live', now() + interval '2 minutes');
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT * INTO w FROM work_claim(ARRAY['noop'], 'worker-1', 120);
  RESET ROLE;
  PERFORM pg_temp.t_check('queue: a row still inside its lease is neither claimed nor failed',
    w.id IS NULL AND (SELECT state FROM work WHERE key = 't-alive') = 'running', coalesce(w.key, 'none'));

  -- N is a setting of the client
  INSERT INTO settings (client_id, key, value) VALUES (si, 'work_claims_max', '1');
  INSERT INTO work (client_id, kind, key, state, attempts, locked_by, locked_until) VALUES
    (si, 'noop', 't-si-one', 'running', 1, 'w-dead', now() - interval '1 second'),
    (cb, 'noop', 't-cb-one', 'running', 1, 'w-dead', now() - interval '1 second');
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT * INTO w FROM work_claim(ARRAY['noop'], 'worker-1', 120);
  RESET ROLE;
  PERFORM pg_temp.t_check('queue: with work_claims_max = 1 a client''s row fails after one claim; the default client''s row is claimed again',
    w.key = 't-cb-one' AND w.attempts = 2 AND (SELECT state FROM work WHERE key = 't-si-one') = 'failed', coalesce(w.key, 'none'));
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  PERFORM pg_temp.t_check('queue: superseded attempts and wrong workers cannot acknowledge a replacement claim',
    NOT work_done(w.id, 1, 'worker-1') AND NOT work_done(w.id, 2, 'other')
    AND work_fail(w.id, 1, 'worker-1', 'late') IS NULL AND work_fail(w.id, 2, 'other', 'late') IS NULL, w.key);
  PERFORM pg_temp.t_check('queue: the current claim can finish once', work_done(w.id, 2, 'worker-1'), w.key);
  PERFORM pg_temp.t_check('queue: a late failure cannot requeue a completed row',
    work_fail(w.id, 2, 'worker-1', 'late') IS NULL AND NOT work_done(w.id, 2, 'worker-1'), w.key);
  RESET ROLE;
  t := pg_temp.t_run(NULL, NULL, NULL, format($q$UPDATE settings SET value = '0' WHERE client_id = %L AND key = 'work_claims_max'$q$, si));
  PERFORM pg_temp.t_check('queue: work_claims_max = 0 is refused', t LIKE '23514%setting_bad_shape%', t);
  t := pg_temp.t_run(NULL, NULL, NULL, format($q$UPDATE settings SET value = '"many"' WHERE client_id = %L AND key = 'work_claims_max'$q$, si));
  PERFORM pg_temp.t_check('queue: work_claims_max that is not a number is refused', t LIKE '23514%setting_bad_shape%', t);
  DELETE FROM settings WHERE client_id = si AND key = 'work_claims_max';

  -- a try that fails by itself counts the same way
  INSERT INTO work (client_id, kind, key, state, attempts, locked_by) VALUES
    (cb, 'noop', 't-f2', 'running', 2, 'worker-1'), (cb, 'noop', 't-f3', 'running', 3, 'worker-1');
  f2 := (SELECT id FROM work WHERE key = 't-f2'); f3 := (SELECT id FROM work WHERE key = 't-f3');
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  t := work_fail(f2, 2, 'worker-1', 'crash') || ' ' || work_fail(f3, 3, 'worker-1', 'crash');
  RESET ROLE;
  PERFORM pg_temp.t_check('queue: a failed try is retried after 2 claims and failed for good after 3', t = 'ready failed', t);

  -- an upload whose unpack row failed for good is listed for the sweep, with the code
  INSERT INTO runs (id, client_id, kind, job_id, unit_id, stage, status, total, made_by, by_role)
  VALUES (r, cb, 'upload', pg_temp.id('t:job_cb_td_teller'), md5('unit:carbon:ou_cb_retail_td')::uuid, 'receiving', 'running', 0, md5('user:u_cb_recruiter_khanh')::uuid, 'recruiter');
  INSERT INTO run_uploads (id, run_id, client_id, seq, spool_name, file_name, bytes_size, state) VALUES
    (up, r, cb, 1, 'sp-big', 'big.zip', 99000000, 'spooled'),
    (pg_temp.id('t:upload_cb3b'), r, cb, 2, 'sp-ok', 'ok.zip', 1000, 'spooled');
  INSERT INTO work (client_id, kind, key, payload, run_id, state, attempts, last_error_code) VALUES
    (cb, 'unpack', 'upload:' || up::text, jsonb_build_object('upload_id', up), r, 'failed', 3, 'worker_died'),
    (cb, 'unpack', 'upload:' || pg_temp.id('t:upload_cb3b')::text, '{}', r, 'ready', 0, NULL);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*), max(fail_code) INTO n, t FROM uploads_stuck(50) WHERE run_id = r;
  RESET ROLE;
  PERFORM pg_temp.t_check('queue: the upload whose unpack failed for good is listed with worker_died; the one still waiting is not',
    n = 1 AND t = 'worker_died', n || ' ' || coalesce(t, 'null'));
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, 'SELECT * FROM uploads_stuck(5)');
  PERFORM pg_temp.t_check('queue: a user cannot call uploads_stuck', t LIKE '42501%', t);
  DELETE FROM work WHERE key LIKE 't-%' OR run_id = r;
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('queue block ran to the end', false, SQLERRM);
END $$;

-- Crashed draft work only ends its own job input. Each accepted attachment has an independent cleanup row.
DO $$
DECLARE cb uuid := md5('client:carbon')::uuid; j uuid := pg_temp.id('t:job_cb_td_teller');
        old_file uuid := pg_temp.id('t:old-file'); new_file uuid := pg_temp.id('t:new-file');
        stale bigint; current_file bigint; old_ai bigint; current_ai bigint; st text;
BEGIN
  INSERT INTO job_texts(job_id, client_id, pending_file_id, criteria_state) VALUES(j, cb, new_file, 'drafting')
    ON CONFLICT (job_id) DO UPDATE SET pending_file_id = excluded.pending_file_id, criteria_state = 'drafting';
  INSERT INTO work(client_id,kind,key,payload,state,attempts,locked_by) VALUES
    (cb,'job_file','recovery-old',jsonb_build_object('job_id',j,'file_id',replace(old_file::text,'-','')),
     'running',1,'worker') RETURNING id INTO stale;
  PERFORM work_fail(stale, 1, 'worker', 'crash', false);
  PERFORM pg_temp.t_check('attachment: a stale worker failure keeps the replacement pending',
    (SELECT pending_file_id = new_file AND criteria_state = 'drafting' FROM job_texts WHERE job_id = j), j::text);
  INSERT INTO work(client_id,kind,key,payload,state,attempts,locked_by,locked_until) VALUES
    (cb,'job_file','recovery-new',jsonb_build_object('job_id',j,'file_id',replace(new_file::text,'-','')),
     'running',3,'worker',now()-interval '1 second') RETURNING id INTO current_file;
  PERFORM work_claim(ARRAY['job_file'], 'replacement-worker');
  PERFORM pg_temp.t_check('attachment: final worker death marks the current file failed and clears its pending ID',
    (SELECT pending_file_id IS NULL AND criteria_state = 'failed' FROM job_texts WHERE job_id = j), j::text);
  PERFORM pg_temp.t_check('attachment: both terminal job files have durable cleanup for their own paths',
    (SELECT count(*) = 2 FROM work WHERE kind = 'remove_job_file' AND key IN
      ('remove_job_file:' || stale, 'remove_job_file:' || current_file)), j::text);
  INSERT INTO work(client_id,kind,key,payload,state,attempts,locked_by) VALUES
    (cb,'ai_draft','recovery-old-ai',jsonb_build_object('job_id',j),'running',1,'worker') RETURNING id INTO old_ai;
  INSERT INTO work(client_id,kind,key,payload,state,attempts,locked_by) VALUES
    (cb,'ai_draft','recovery-new-ai',jsonb_build_object('job_id',j),'running',1,'worker') RETURNING id INTO current_ai;
  UPDATE job_texts SET criteria_state = 'drafting', draft_work_id = current_ai WHERE job_id = j;
  PERFORM work_fail(old_ai, 1, 'worker', 'crash', false);
  SELECT criteria_state INTO st FROM job_texts WHERE job_id = j;
  PERFORM work_fail(current_ai, 1, 'worker', 'crash', false);
  PERFORM pg_temp.t_check('draft: a terminal model failure only changes the currently assigned draft',
    st = 'drafting' AND (SELECT criteria_state = 'failed' FROM job_texts WHERE job_id = j), j::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('draft recovery block ran to the end', false, SQLERRM);
END $$;

-- ---------------------------------------------------------------- a user reads the masked text (round 002, server fix pass)
-- The masked lines are what the AI is sent. A user reads them (GET /api/cvs/{id}/text?view=masked) under the same
-- row filter as the CV itself: own client, a person the user may see. Read only.
DO $$
DECLARE n bigint; m bigint; t text;
BEGIN
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, 'SELECT count(DISTINCT cv_id) FROM cv_masked_lines');
  m := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, 'SELECT count(*) FROM cvs c WHERE EXISTS (SELECT 1 FROM cv_masked x WHERE x.cv_id = c.id)');
  PERFORM pg_temp.t_check('masked read: a user sees the masked lines of exactly the CVs they may see', n > 0 AND n = m, n || ' ' || m);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, 'SELECT count(*) FROM cv_masked_lines WHERE client_id = md5(''client:silico'')::uuid');
  m := pg_temp.t_count('r_user', 'u_cb_recruiter', NULL, 'SELECT count(*) FROM cv_masked WHERE client_id = md5(''client:silico'')::uuid');
  PERFORM pg_temp.t_check('masked read: a bank user sees 0 Silico masked lines and 0 Silico mask records', n = 0 AND m = 0, n || ' ' || m);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, 'UPDATE cv_masked_lines SET text = ''x''');
  PERFORM pg_temp.t_check('masked read: a user cannot change a masked line', t LIKE '42501%', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter', NULL, 'DELETE FROM cv_masked');
  PERFORM pg_temp.t_check('masked read: a user cannot remove a mask record', t LIKE '42501%', t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('masked read block ran to the end', false, SQLERRM);
END $$;

-- ---------------------------------------------------------------- no consent time is made up (gate 3 fix 3)
-- A run, a CV and a source row hold a consent time only with its basis; no time means no basis.
DO $$
DECLARE a boolean := false; b boolean := false; c boolean := false;
BEGIN
  BEGIN UPDATE runs SET consent_at = now(), consent_basis = NULL WHERE id = pg_temp.id('t:run_cb');
  EXCEPTION WHEN check_violation THEN a := true; END;
  BEGIN UPDATE runs SET consent_at = NULL, consent_basis = 'source_default' WHERE id = pg_temp.id('t:run_cb');
  EXCEPTION WHEN check_violation THEN b := true; END;
  c := (SELECT count(*) FROM pg_constraint WHERE conname IN ('runs_consent_pair', 'cvs_consent_pair', 'person_sources_consent_pair')) = 3;
  PERFORM pg_temp.t_check('consent: a run with a time and no basis is refused', a, 'accepted');
  PERFORM pg_temp.t_check('consent: a run with a basis and no time is refused', b, 'accepted');
  PERFORM pg_temp.t_check('consent: the same check holds on cvs and person_sources', c, 'missing');
EXCEPTION WHEN OTHERS THEN PERFORM pg_temp.t_check('consent block ran to the end', false, SQLERRM);
END $$;

-- In-flight calls compete only for their own client's monthly and personal limits, plus the shared site cap.
SAVEPOINT tenant_holds;
DO $$
DECLARE ok boolean; h numeric; monthly numeric; spent_before numeric;
BEGIN
  UPDATE keep.budget SET spent_usd = 0, held_usd = 0, limit_usd = 10;
  DELETE FROM keep.budget_holds;
  SELECT coalesce(sum(cost_usd), 0) INTO spent_before FROM keep.ai_usage
    WHERE client_id = md5('client:carbon')::uuid AND at >= date_trunc('month', now(), 'UTC');
  DELETE FROM keep.client_limits;
  INSERT INTO settings(client_id, key, value)
    VALUES (md5('client:carbon')::uuid, 'ai.budget_usd_month', to_jsonb(spent_before + 0.3)) ON CONFLICT (client_id, key)
    DO UPDATE SET value = excluded.value;
  PERFORM pg_temp.t_as('r_ai', NULL, 'carbon');
  ok := budget_hold('shared-request', 0.3) AND budget_hold('shared-request', 0.3);
  SELECT held INTO h FROM tenant_budget_usage();
  PERFORM pg_temp.t_check('Carbon reserves its monthly cap once; pending holds block another call',
                          ok AND h = 0.3 AND NOT budget_hold('second', 0.01), h::text);
  PERFORM pg_temp.t_as('r_ai', NULL, 'silico');
  SELECT held INTO h FROM tenant_budget_usage();
  ok := budget_hold('shared-request', 0.2);
  PERFORM pg_temp.t_check('Silico reserves independently even with an identical request key', h = 0 AND ok, h::text);
  PERFORM budget_settle('shared-request', '{"purpose":"draft_criteria","cost_usd":0.1}');
  PERFORM pg_temp.t_as('r_ai', NULL, 'carbon');
  SELECT held INTO h FROM tenant_budget_usage();
  PERFORM pg_temp.t_check('settling Silico cannot release Carbon money', h = 0.3, h::text);
  PERFORM budget_settle('shared-request', '{"purpose":"draft_criteria","cost_usd":0.15}');
  SELECT spent, held INTO monthly, h FROM tenant_budget_usage();
  PERFORM pg_temp.t_check('runless drafts count for this month; settlement releases unused budget',
    h = 0 AND monthly = spent_before + 0.15 AND budget_hold('next', 0.15), spent_before::text);
  PERFORM pg_temp.t_as('r_ai', NULL, 'silico');
  ok := budget_hold('site-limit', 0.7, 450, 1);
  PERFORM pg_temp.t_check('shared environment cap accounts for the other tenant reservations', NOT ok, ok::text);
  RESET ROLE;
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('tenant hold tests complete', false, SQLERRM);
END $$;
ROLLBACK TO SAVEPOINT tenant_holds;

-- Upgrade and crash recovery keep the worst case booked until the worker's receipt arrives.
SAVEPOINT lost_receipts;
DO $$
DECLARE b record; first_receipt uuid; repeated uuid; ok boolean;
BEGIN
  DELETE FROM keep.budget_holds;
  DELETE FROM keep.client_limits;
  UPDATE keep.budget SET spent_usd = 0, held_usd = 0.1;
  INSERT INTO keep.budget_holds (call_key, usd) VALUES ('legacy-request', 0.1);
  PERFORM _budget_reconcile();
  SELECT * INTO b FROM keep.budget;
  PERFORM pg_temp.t_check('upgrade books an unattributed legacy hold at its upper bound',
    b.spent_usd = 0.1 AND b.held_usd = 0 AND EXISTS
      (SELECT 1 FROM keep.budget_holds WHERE client_id IS NULL AND call_key = 'legacy-request' AND booked_at IS NOT NULL), b.spent_usd::text);
  PERFORM pg_temp.t_as('r_ai', NULL, 'carbon');
  PERFORM budget_settle('legacy-request', '{"purpose":"read_cv","cost_usd":0.03}');
  PERFORM budget_hold('lost-receipt', 0.20);
  RESET ROLE;
  UPDATE keep.budget_holds SET at = now() - interval '6 minutes';
  PERFORM pg_temp.t_as('r_ai', NULL, 'carbon');
  ok := budget_hold('after-restart', 0.01);
  RESET ROLE;
  SELECT * INTO b FROM keep.budget;
  PERFORM pg_temp.t_check('next worker accounts for a lost request before admitting a new call',
    ok AND b.spent_usd = 0.23 AND b.held_usd = 0.01, row_to_json(b)::text);
  PERFORM pg_temp.t_as('r_ai', NULL, 'carbon');
  first_receipt := budget_settle('lost-receipt', '{"cost_usd":0.12}');
  repeated := budget_settle('lost-receipt', '{"cost_usd":0.12}');
  RESET ROLE;
  SELECT * INTO b FROM keep.budget;
  PERFORM pg_temp.t_check('a late receipt replaces the estimate and a retry charges nothing again',
    first_receipt = repeated AND b.spent_usd = 0.15 AND b.held_usd = 0.01, row_to_json(b)::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('reservation recovery complete', false, SQLERRM);
END $$;
ROLLBACK TO SAVEPOINT lost_receipts;
