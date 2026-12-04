-- db/tests/88_erase_shared.sql (last: erase leaves a person.erased event that 60_fix_now counts): erasing one person never rewrites another's name (gate 3 r2, N2). Two people of one client
-- share the family and middle name; erasing one erases that full name as a phrase and the one word only they carry.
DO $$
DECLARE lan uuid := pg_temp.id('t:lan'); hoa uuid := pg_temp.id('t:hoa'); c uuid := md5('client:carbon')::uuid;
        u uuid := md5('unit:carbon:ou_cb_retail_td')::uuid; j uuid := pg_temp.id('t:job_cb_td_teller');
        pats text[]; r text; rid text; n bigint; t record; bad text := '';
BEGIN
  INSERT INTO persons (id, client_id, name, email, phone) VALUES
    (lan, c, 'Nguyễn Thị Lan', 'lan.n@example.test', '0907 111 222'),
    (hoa, c, 'Nguyễn Thị Hoa', 'hoa.n@example.test', '0907 333 444');
  INSERT INTO notes (client_id, unit_id, target_kind, person_id, body, by_role) VALUES
    (c, u, 'person', hoa, 'Nguyễn Thị Hoa was strong; Nguyễn Thị Lan was weak; Thị Hoa and Hoa Nguyễn again', 'recruiter');
  INSERT INTO notes (client_id, target_kind, job_id, body, by_role)
    VALUES (c, 'job', j, 'Shortlist Nguyễn Thị Lan (lan.n@example.test) over Nguyễn Thị Hoa', 'recruiter');
  INSERT INTO overrules (client_id, person_id, cv_id, target_table, target_id, field, ai_value, person_value, reason, by_role)
    VALUES (c, hoa, NULL, 'facts', 'x', 'status', '"found"', '"not_found"', 'Nguyễn Thị Hoa knows more than Nguyễn Thị Lan', 'recruiter');
  INSERT INTO events (client_id, name, details, actor_kind, actor_role) VALUES (c, 'test.note', '{"text":"Nguyễn Thị Hoa vs Nguyễn Thị Lan"}', 'system', 'recruiter');

  rid := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT erase_person(%L)::text', lan));
  PERFORM pg_temp.t_check('erase shared: erasing one of two "Nguyễn Thị" persons gives a receipt', rid ~ '^[0-9a-f-]{36}$', rid);

  n := (SELECT count(*) FROM notes WHERE body LIKE '%Nguyễn Thị Hoa was strong; [erased] was weak; Thị Hoa and Hoa Nguyễn again');
  PERFORM pg_temp.t_check('erase shared: the other person''s name stands whole in a note, the erased name is [erased]', n = 1, n::text);
  n := (SELECT count(*) FROM notes WHERE body = 'Shortlist [erased] ([erased]) over Nguyễn Thị Hoa');
  PERFORM pg_temp.t_check('erase shared: the job note keeps the other name, the email is erased', n = 1, n::text);
  n := (SELECT count(*) FROM overrules WHERE reason = 'Nguyễn Thị Hoa knows more than [erased]');
  PERFORM pg_temp.t_check('erase shared: the overrule reason keeps the other name', n = 1, n::text);
  n := (SELECT count(*) FROM events WHERE details::text LIKE '%Nguyễn Thị Hoa vs [erased]%');
  PERFORM pg_temp.t_check('erase shared: the event text keeps the other name', n = 1, n::text);

  FOR t IN SELECT n2.nspname AS s, c2.relname AS rel FROM pg_class c2 JOIN pg_namespace n2 ON n2.oid = c2.relnamespace
           WHERE n2.nspname IN ('public','keep') AND c2.relkind = 'r' AND c2.relname NOT IN ('cv_files') LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I x WHERE x::text ILIKE ANY ($1)', t.s, t.rel) INTO n
      USING ARRAY['%Nguyễn Thị Lan%', '%lan.n@example.test%', '%0907 111 222%'];
    IF n > 0 THEN bad := bad || t.s || '.' || t.rel || '=' || n || ' '; END IF;
  END LOOP;
  PERFORM pg_temp.t_check('erase shared: the erased person''s full name, email and phone are in no table', bad = '', bad);
  n := (SELECT count(*) FROM persons WHERE id = hoa AND name = 'Nguyễn Thị Hoa');
  PERFORM pg_temp.t_check('erase shared: the other person is untouched', n = 1, n::text);

  -- the pattern list: the shared words are no pattern, the whole name and the unique word are
  pats := _erase_patterns('Nguyễn Thị Lan', NULL, NULL, ARRAY['nguyen', 'thi', 'hoa']);
  r := _erase_text('Nguyễn Thị Hoa was strong; Nguyễn Thị Lan weak; Lan again; Thị Hoa', pats);
  PERFORM pg_temp.t_check('erase shared: the shared words stay, the whole name and the own word go',
    r = 'Nguyễn Thị Hoa was strong; [erased] weak; [erased] again; Thị Hoa', r);

  -- clean up for the tests after this one
  DELETE FROM notes WHERE body LIKE '%Nguyễn Thị Hoa%';
  DELETE FROM overrules WHERE person_id = hoa;
  DELETE FROM persons WHERE id = hoa;
EXCEPTION WHEN OTHERS THEN PERFORM pg_temp.t_check('erase shared block ran to the end', false, SQLERRM);
END $$;
