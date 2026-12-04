-- db/tests/87_fix4.sql (round 003, server-fix-4): the AI check. Golden pairs per client, a round per client, the two
-- functions that touch them, the two events.
DO $$
DECLARE cb uuid := md5('client:carbon')::uuid; si uuid := md5('client:silico')::uuid;
        cv uuid := pg_temp.id('t:cv:p3'); job uuid := pg_temp.id('t:job_cb_td_teller'); v text; n bigint; r record;
BEGIN
  v := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, format('SELECT golden_pair_set(%L, %L, ''strong'')::text', cv, job));
  PERFORM pg_temp.t_check('golden_pair_set: a user sets a pair of a CV and a job of the client and gets its id', v ~ '^[0-9a-f-]{36}$', v);
  SELECT * INTO r FROM keep.golden_pairs WHERE client_id = cb AND cv_file_hash = 'hash-p3' AND band = 'strong' AND set_by IS NOT NULL;
  PERFORM pg_temp.t_check('golden_pair_set: the pair holds the expected band, the user who set it, and the file hash of the CV',
    r.set_by = md5('user:u_cb_admin_hoang')::uuid AND r.person_id = pg_temp.id('t:p3') AND r.client_id = cb, to_jsonb(r)::text);
  v := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, format('SELECT golden_pair_set(%L, %L, ''low'')::text', cv, job));
  n := (SELECT count(*) FROM keep.golden_pairs WHERE client_id = cb AND cv_file_hash = 'hash-p3' AND set_by IS NOT NULL);
  PERFORM pg_temp.t_check('golden_pair_set: set again, the pair is changed and not doubled', n = 1 AND
    (SELECT band FROM keep.golden_pairs WHERE client_id = cb AND cv_file_hash = 'hash-p3' AND set_by IS NOT NULL) = 'low', n::text);
  v := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, format('SELECT golden_pair_set(%L, %L, ''great'')::text', cv, job));
  PERFORM pg_temp.t_check('golden_pair_set: a band outside the four is refused', v LIKE 'error: 22023%', v);
  v := pg_temp.t_val('r_user', 'u_si_admin_jason', NULL, format('SELECT golden_pair_set(%L, %L, ''strong'')::text', cv, job));
  PERFORM pg_temp.t_check('golden_pair_set: another client''s CV and job are not found', v LIKE 'error: P0002%', v);
  v := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, format('SELECT golden_pair_set(%L, %L, ''strong'')::text', cv, pg_temp.id('t:job_si_us')));
  PERFORM pg_temp.t_check('golden_pair_set: a job of another client is not found', v LIKE 'error: P0002%', v);
  v := pg_temp.t_val('r_ai', NULL, 'carbon', format('SELECT golden_pair_set(%L, %L, ''strong'')::text', cv, job));
  PERFORM pg_temp.t_check('golden_pair_set: not for the AI role', v LIKE 'error: 42501%', v);
  v := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'INSERT INTO keep.golden_pairs (client_id, cv_file_hash, job_text_hash, criteria_hash, band) SELECT ctx_client(), ''x'', ''y'', ''z'', ''low''');
  PERFORM pg_temp.t_check('keep.golden_pairs: a user writes no pair directly', v LIKE '42501%', v);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(set_by) FROM keep.golden_pairs');
  PERFORM pg_temp.t_check('keep.golden_pairs: a user does not read who set a pair', n = -2, n::text);

  -- eval_collect: the AI role reads its client's pairs with the band the product gave
  v := pg_temp.t_val('r_ai', NULL, 'carbon', 'SELECT string_agg(expected || ''>'' || coalesce(got, ''none''), '','' ORDER BY expected) FROM eval_collect()');
  PERFORM pg_temp.t_check('eval_collect: the AI role of Carbon Bank gets its pairs: the expected band and the band the product gave (good)',
    v LIKE '%low>good%', v);
  n := pg_temp.t_count('r_ai', NULL, 'silico', 'SELECT count(*) FROM eval_collect() WHERE pair_id IN (SELECT id FROM keep.golden_pairs WHERE client_id = md5(''client:carbon'')::uuid)');
  PERFORM pg_temp.t_check('eval_collect: the AI role of Silico gets none of Carbon Bank''s pairs', n = 0, n::text);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*)::text FROM eval_collect()');
  PERFORM pg_temp.t_check('eval_collect: not for a signed-in user', v LIKE 'error: 42501%', v);

  -- rounds belong to a client
  v := pg_temp.t_run('r_ai', NULL, 'carbon', format('INSERT INTO keep.eval_runs (client_id, round, pairs, same_band, within_one, mode) VALUES (%L, 1, 2, 1, 2, ''mock'')', cb));
  PERFORM pg_temp.t_check('keep.eval_runs: the AI role stores a round of its own client', v = 'ok', v);
  v := pg_temp.t_run('r_ai', NULL, 'carbon', format('INSERT INTO keep.eval_runs (client_id, round, pairs) VALUES (%L, 2, 2)', si));
  PERFORM pg_temp.t_check('keep.eval_runs: the AI role of one client cannot store a round for another', v LIKE '42501%', v);
  n := pg_temp.t_count('r_user', 'u_si_admin_jason', NULL, format('SELECT count(*) FROM keep.eval_runs WHERE client_id = %L', cb));
  PERFORM pg_temp.t_check('keep.eval_runs: a Silico user sees no round of Carbon Bank', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, format('SELECT count(*) FROM keep.eval_runs WHERE client_id = %L', cb));
  PERFORM pg_temp.t_check('keep.eval_runs: a Carbon Bank user sees its own round', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(*) FROM keep.eval_runs WHERE client_id IS NULL');
  PERFORM pg_temp.t_check('keep.eval_runs: a round of the site (no client) is read by every client''s user', n = 1, n::text);
  v := pg_temp.t_run('r_user', 'u_cb_admin_hoang', NULL, 'UPDATE keep.eval_runs SET same_band = 99');
  PERFORM pg_temp.t_check('keep.eval_runs: a user changes no round', v LIKE '42501%', v);
  v := pg_temp.t_run('r_ai', NULL, NULL, 'INSERT INTO keep.eval_runs (round, pairs) VALUES (9, 1)');
  PERFORM pg_temp.t_check('keep.eval_runs: with no client set the AI role stores a site round (evals/run.py --store)', v = 'ok', v);
  v := pg_temp.t_run('r_ai', NULL, 'carbon', format('INSERT INTO keep.eval_results (client_id, eval_run_id, golden_pair_id, band) SELECT client_id, %L, id, band FROM keep.golden_pairs WHERE client_id = %L LIMIT 1', pg_temp.id('t:eval_run'), cb));
  PERFORM pg_temp.t_check('keep.eval_results: the AI role stores a result per pair for its client', v = 'ok', v);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(*) FROM keep.eval_results');
  PERFORM pg_temp.t_check('keep.eval_results: a user reads no result', n = -2, n::text);

  -- the two events: the user's start names the user and holds a number only; the stored round is the system's
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT event_add(''eval.started'', ''{"pairs": 2}'')::text');
  PERFORM pg_temp.t_check('eval.started: a user writes it with the number of pairs', v ~ '^[0-9]+$', v);
  PERFORM pg_temp.t_check('eval.started: the event names the user and the client',
    EXISTS (SELECT 1 FROM events e WHERE e.name = 'eval.started' AND e.client_id = cb AND e.actor_kind = 'user'
            AND e.actor_user = md5('user:u_cb_recruiter_khanh')::uuid AND e.details = '{"pairs": 2}'), NULL);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT event_add(''eval.started'', ''{"pairs": 2, "note": "free text"}'')::text');
  PERFORM pg_temp.t_check('eval.started: no free text key is accepted', v LIKE 'error: 22023%', v);
  v := pg_temp.t_val('r_ai', NULL, 'carbon', 'SELECT event_add(''eval.run_stored'', ''{"round": 1, "pairs": 2, "same_band": 1, "within_one": 2, "cost_usd": 0}'')::text');
  PERFORM pg_temp.t_check('eval.run_stored: the AI role writes it as the system', v ~ '^[0-9]+$' AND
    EXISTS (SELECT 1 FROM events e WHERE e.name = 'eval.run_stored' AND e.actor_kind = 'system' AND e.actor_role = 'ai' AND e.actor_user IS NULL), v);

  -- a user may queue a round, for its own client only; a free-standing kind it may not
  v := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, 'SELECT work_add(''ai_eval'', ''ai_eval:t87'', ''{"pairs": 2}'')::text');
  PERFORM pg_temp.t_check('work_add: a user queues an ai_eval round for its client', v ~ '^[0-9]+$', v);
  n := (SELECT count(*) FROM work WHERE kind = 'ai_eval' AND key = 'ai_eval:t87' AND client_id = cb);
  PERFORM pg_temp.t_check('work_add: the round belongs to the caller''s client', n = 1, n::text);
  v := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, 'SELECT work_add(''ai_judge'', ''ai_judge:t87'', ''{}'')::text');
  PERFORM pg_temp.t_check('work_add: a user still cannot queue another AI kind', v LIKE 'error: 42501%', v);
END $$;
