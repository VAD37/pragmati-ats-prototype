-- db/tests/86_fix3.sql (round 003, server-fix-3): the AI role reads a job's nice_half by function and nothing else of jobs.
DO $$
DECLARE v text; job uuid := pg_temp.id('t:job_cb_td_teller');
BEGIN
  UPDATE jobs SET nice_half = 0.75 WHERE id = job;
  v := pg_temp.t_val('r_ai', NULL, 'carbon', format('SELECT job_nice_half(%L)::text', job));
  PERFORM pg_temp.t_check('job_nice_half: the AI role of the job''s client reads the job''s own half (0.75, not the 0.5 fallback)', v = '0.75', v);
  v := pg_temp.t_val('r_ai', NULL, 'silico', format('SELECT coalesce(job_nice_half(%L)::text, ''none'')', job));
  PERFORM pg_temp.t_check('job_nice_half: another client''s AI role gets nothing for it', v = 'none', v);
  v := pg_temp.t_val('r_ai', NULL, 'carbon', format('SELECT title FROM jobs WHERE id = %L', job));
  PERFORM pg_temp.t_check('job_nice_half: the AI role still reads no column of jobs', v LIKE 'error: 42501%', v);
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT job_nice_half(%L)::text', job));
  PERFORM pg_temp.t_check('job_nice_half: not for a signed-in user', v LIKE 'error: 42501%', v);
  UPDATE jobs SET nice_half = 0.5 WHERE id = job;
END $$;

-- Row 36: one person of one client is erased; a person of another client who happens to share the name is not theirs to
-- erase. A scan for the name over the whole database then finds the other client's row and no row of the erased client.
DO $$
DECLARE cb uuid := md5('client:carbon')::uuid; si uuid := md5('client:silico')::uuid; mine uuid; theirs uuid; v text; n bigint;
BEGIN
  INSERT INTO persons (client_id, name) VALUES (cb, 'Namesake Tester Fixthree') RETURNING id INTO mine;
  INSERT INTO persons (client_id, name) VALUES (si, 'Namesake Tester Fixthree') RETURNING id INTO theirs;
  v := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT erase_person(%L)::text', mine));
  PERFORM pg_temp.t_check('erase: the person is erased and a receipt id comes back', v ~ '^[0-9a-f-]{36}$', v);
  n := (SELECT count(*) FROM persons WHERE client_id = cb AND (id = mine OR name = 'Namesake Tester Fixthree'));
  PERFORM pg_temp.t_check('erase: no row of the erased person''s client holds the id or the name', n = 0, n::text);
  n := (SELECT count(*) FROM persons WHERE id = theirs);
  PERFORM pg_temp.t_check('erase: another client''s person of the same name is left alone', n = 1, n::text);
  DELETE FROM persons WHERE id = theirs;
END $$;
