-- db/tests/85_ai_calls.sql (round 003, server-fix-2, group D): the AI call list and its totals. A failed try that a later
-- try of the same call made good reads `retried`; a failed call nothing made good reads `failed`; the client sees its own
-- calls only; the site's own spend (no client) is never in the list; no prompt or reply text is a column.
-- Rows are written as the owner (the AI part writes them through budget_settle).

DO $$
DECLARE v text; n bigint; run uuid := pg_temp.id('t:run_cb2'); cb uuid := md5('client:carbon')::uuid;
BEGIN
  INSERT INTO keep.ai_usage (client_id, run_id, purpose, call_key, model, input_tokens, output_tokens, cost_usd, ms, status, origin, fail_code)
  VALUES (cb, run, 'read_cv', 'tst-retry', 'tst-model', 100, 0, 0.0001, 900, 'failed', 'product', 'timeout'),
         (cb, run, 'read_cv', 'tst-retry', 'tst-model', 1000, 200, 0.002, 1100, 'ok', 'product', NULL),
         (cb, run, 'judge', 'tst-dead', 'tst-model', 50, 0, 0.0001, 30000, 'failed', 'product', 'down'),
         (cb, run, 'judge', 'tst-reuse', 'tst-model', 0, 0, 0, 0, 'reused', 'product', NULL),
         (NULL, NULL, 'read_cv', 'tst-ledger', 'tst-model', 10, 10, 0.5, 1, 'ok', 'evals_ledger', NULL);

  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
    $q$SELECT string_agg(call_key_or || ':' || outcome, ',' ORDER BY call_key_or COLLATE "C") FROM
       (SELECT outcome, coalesce(fail_code, '-') || '/' || purpose AS call_key_or FROM ai_calls_list(NULL, NULL, 500, 0) WHERE model = 'tst-model') x$q$);
  PERFORM pg_temp.t_check('ai_calls_list: failed then good reads retried, the dead one failed, a stored reply reused',
    v = '-/judge:reused,-/read_cv:ok,down/judge:failed,timeout/read_cv:retried', v);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, $q$SELECT count(*) FROM ai_calls_list(NULL, NULL, 500, 0) WHERE model = 'tst-model'$q$);
  PERFORM pg_temp.t_check('ai_calls_list: the site''s own spend is not in the list (4 of 5 rows)', n = 4, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, format($q$SELECT count(*) FROM ai_calls_list(%L, NULL, 2, 1)$q$, run));
  PERFORM pg_temp.t_check('ai_calls_list: limit 2 offset 1 gives 2 rows', n = 2, n::text);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format($q$SELECT max(total)::text FROM ai_calls_list(%L, NULL, 1, 0)$q$, run));
  PERFORM pg_temp.t_check('ai_calls_list: total counts every matching call, not the page', v::int >= 4, v);

  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
    format($q$SELECT calls || '/' || reused || '/' || failed || '/' || input_tokens || '/' || output_tokens || '/' || ms
              FROM ai_calls_totals(%L, NULL)$q$, run));
  PERFORM pg_temp.t_check('ai_calls_totals: the run adds its calls (ok, failed), reused, failed, tokens, ms',
    v ~ '^[0-9]+/[0-9]+/[0-9]+/' AND split_part(v, '/', 3)::int >= 2, v);

  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, $q$SELECT count(*) FROM ai_calls_list(NULL, NULL, 500, 0) WHERE model = 'tst-model'$q$);
  PERFORM pg_temp.t_check('ai_calls_list: another client sees none of them', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format($q$SELECT count(*) FROM ai_calls_totals(%L, NULL)$q$, run));
  PERFORM pg_temp.t_check('ai_calls_totals: another client gets no rows for this run', n = 0, n::text);
  v := pg_temp.t_val('r_jobs', NULL, 'carbon', $q$SELECT count(*)::text FROM ai_calls_list(NULL, NULL, 10, 0)$q$);
  PERFORM pg_temp.t_check('ai_calls_list: only a signed-in user', v LIKE 'error: 42501%', v);
END $$;
