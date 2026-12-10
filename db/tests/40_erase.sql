-- db/tests/40_erase.sql: erasing one person leaves 0 rows for them in every table of the step 17 paper walk.
-- p1 has a CV file, read text, masked text, search data (facts, roles), stored AI results (keep), notes,
-- tags, decisions, a place on an open link with an answer, a recent view, module data, queue work, run items.

DO $$
DECLARE p uuid := pg_temp.id('t:p1'); cv uuid := pg_temp.id('t:cv:p1'); pkey uuid; cvkey uuid;
        t record; n bigint; bad text := ''; rid text; r record; before bigint; walk text[];
BEGIN
  SELECT event_key INTO pkey FROM persons WHERE id = p;
  SELECT event_key INTO cvkey FROM cvs WHERE id = cv;

  -- every table named in the paper walk holds a row for p1 before the erase
  walk := ARRAY['person_keys','person_sources','cvs','cv_files','cv_pages','cv_text','mask_spans','cv_masked','cv_masked_lines',
                'cv_reads','cv_roles','facts','overrules','applications','verdicts','decisions','notes','tag_links',
                'shared_views','guest_pages','link_answers','recent_views','module_data','keep.ai_calls','keep.golden_pairs','keep.eval_results'];
  FOR i IN 1 .. cardinality(walk) LOOP
    EXECUTE format('SELECT count(*) FROM %s WHERE person_id = $1', walk[i]) INTO n USING p;
    IF n = 0 THEN bad := bad || walk[i] || ' '; END IF;
  END LOOP;
  PERFORM pg_temp.t_check('erase: before, p1 has rows in all 26 tables of the walk', bad = '', bad);

  -- any signed-in user may erase a person they can see (DONE@d995f05 default 68); the walls still hold
  rid := pg_temp.t_val('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT erase_person(%L)::text', pg_temp.id('t:p2')));
  PERFORM pg_temp.t_check('erase: a person above the user''s pay rank is refused as not found', rid LIKE 'error:%person_not_found%', rid);
  rid := pg_temp.t_val('r_jobs', NULL, 'carbon', format('SELECT erase_person(%L)::text', p));
  PERFORM pg_temp.t_check('erase: only a signed-in user may erase', rid LIKE 'error: 42501%', rid);
  rid := pg_temp.t_val('r_user', 'u_si_admin_jason', NULL, format('SELECT erase_person(%L)::text', p));
  PERFORM pg_temp.t_check('erase: another client''s user is refused', rid LIKE 'error:%person_not_found%', rid);

  before := (SELECT count(*) FROM run_items WHERE cv_id = cv);
  rid := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT erase_person(%L)::text', p));
  PERFORM pg_temp.t_check('erase: a recruiter who sees the person erases and gets a receipt id', rid ~ '^[0-9a-f-]{36}$', rid);
  SELECT count(*) INTO n FROM pg_locks
   WHERE pid = pg_backend_pid() AND locktype = 'advisory' AND granted AND mode = 'ExclusiveLock' AND objsubid = 1
     AND (classid::bigint << 32 | objid::bigint) = hashtextextended('erase:' || md5('client:carbon')::uuid::text, 0);
  PERFORM pg_temp.t_check('erase: the tenant quota lock is held through the transaction that records the erase', n = 1, n::text);

  -- (a) 0 rows for the person, per table, in both schemas
  bad := '';
  FOR t IN
    SELECT n2.nspname AS s, c.relname AS rel FROM pg_class c JOIN pg_namespace n2 ON n2.oid = c.relnamespace
    WHERE n2.nspname IN ('public','keep') AND c.relkind = 'r'
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'person_id' AND NOT a.attisdropped)
  LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I WHERE person_id = $1', t.s, t.rel) INTO n USING p;
    IF n > 0 THEN bad := bad || t.s || '.' || t.rel || '=' || n || ' '; END IF;
  END LOOP;
  n := (SELECT count(*) FROM persons WHERE id = p);
  IF n > 0 THEN bad := bad || 'persons=' || n; END IF;
  PERFORM pg_temp.t_check('erase: 0 rows with the person id in every table', bad = '', bad);

  -- the CV id
  bad := '';
  FOR t IN
    SELECT n2.nspname AS s, c.relname AS rel FROM pg_class c JOIN pg_namespace n2 ON n2.oid = c.relnamespace
    WHERE n2.nspname IN ('public','keep') AND c.relkind = 'r'
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'cv_id' AND NOT a.attisdropped)
  LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I WHERE cv_id = $1', t.s, t.rel) INTO n USING cv;
    IF n > 0 THEN bad := bad || t.s || '.' || t.rel || '=' || n || ' '; END IF;
  END LOOP;
  n := (SELECT count(*) FROM cvs WHERE id = cv);
  IF n > 0 THEN bad := bad || 'cvs=' || n; END IF;
  PERFORM pg_temp.t_check('erase: 0 rows with the CV id in every table', bad = '', bad);

  -- the planted name, email and phone, and both event keys, anywhere as text (events included)
  bad := '';
  FOR t IN
    SELECT n2.nspname AS s, c.relname AS rel FROM pg_class c JOIN pg_namespace n2 ON n2.oid = c.relnamespace
    WHERE n2.nspname IN ('public','keep') AND c.relkind = 'r' AND c.relname NOT IN ('cv_files')
  LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I x WHERE x::text ILIKE ANY ($1)', t.s, t.rel) INTO n
      USING ARRAY['%Nguyễn Thị Planted%', '%planted.p1@example.test%', '%0901 234 567%', '%' || cv::text || '%'];
    IF n > 0 THEN bad := bad || t.s || '.' || t.rel || '=' || n || ' '; END IF;
  END LOOP;
  n := (SELECT count(*) FROM cv_files WHERE convert_from(bytes, 'UTF8') ILIKE '%p1_cv%');
  IF n > 0 THEN bad := bad || 'cv_files=' || n; END IF;
  PERFORM pg_temp.t_check('erase: planted name, email, phone and CV id found as text in any table = 0', bad = '', bad);
  n := (SELECT count(*) FROM persons WHERE event_key = pkey) + (SELECT count(*) FROM cvs WHERE event_key = cvkey);
  PERFORM pg_temp.t_check('erase: the event keys point at nothing', n = 0, n::text);

  -- kept on purpose
  n := (SELECT count(*) FROM run_items WHERE cv_id IS NULL AND run_id = pg_temp.id('t:run_cb'));
  PERFORM pg_temp.t_check('erase: run items are kept with the CV link emptied', before = 1 AND n >= 1, before || '/' || n);
  n := (SELECT count(*) FROM keep.ai_usage WHERE call_key = 'ck-p1');
  PERFORM pg_temp.t_check('erase: AI usage (money, no person) is kept', n = 1, n::text);
  n := (SELECT count(*) FROM notes WHERE job_id = pg_temp.id('t:job_cb_td_teller') AND body LIKE '%[erased]%');
  PERFORM pg_temp.t_check('erase: the note on the job has the name and email blanked', n = 1, n::text);

  n := (SELECT count(*) FROM notes WHERE person_id = pg_temp.id('t:p3') AND body LIKE '%[erased]%' AND body NOT ILIKE '%planted%')
     + (SELECT count(*) FROM decisions WHERE application_id = pg_temp.id('t:a2') AND reason = 'Weaker than [erased]')
     + (SELECT count(*) FROM link_answers WHERE application_id = pg_temp.id('t:a5') AND comment LIKE '%[erased]%');
  PERFORM pg_temp.t_check('erase: the planted name is replaced in another person''s note, a decision reason and an answer comment', n = 3, n::text);
  n := (SELECT count(*) FROM keep.eval_results WHERE person_id = p);
  PERFORM pg_temp.t_check('erase: keep.eval_results has 0 rows for the person', n = 0, n::text);
  n := (SELECT count(*) FROM keep.eval_results);
  PERFORM pg_temp.t_check('erase: the other client''s eval result is kept (sanity, 1)', n = 1, n::text);

  -- (b) one receipt, (c) no personal field in it
  SELECT * INTO r FROM erasure_receipts WHERE id::text = rid;
  PERFORM pg_temp.t_check('erase: one receipt', (SELECT count(*) FROM erasure_receipts) = 1, NULL);
  PERFORM pg_temp.t_check('erase: the receipt holds counts only (no name, email, phone, id)',
    r.counts::text !~* ('(planted|@|0901|' || p::text || ')'), r.counts::text);
  n := (SELECT count(*) FROM events WHERE name = 'person.erased' AND details ->> 'receipt_id' = rid);
  PERFORM pg_temp.t_check('erase: one person.erased event with the receipt id', n = 1, n::text);

  -- (d) the open link no longer shows the person
  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', pg_temp.id('t:link_cb')::text, true);
  SET LOCAL ROLE r_guest;
  SELECT count(*) INTO n FROM guest_shortlist();
  RESET ROLE;
  PERFORM pg_temp.t_check('erase: the open link lists 0 people for that job now', n = 0, n::text);
  PERFORM set_config('app.link_id', '', true);
  n := (SELECT count(*) FROM work WHERE payload ->> 'cv_id' = cv::text);
  PERFORM pg_temp.t_check('erase: queue rows for the CV removed', n = 0, n::text);
  n := (SELECT count(*) FROM persons WHERE id IN (pg_temp.id('t:p2'), pg_temp.id('t:s1'), pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('erase: other people are untouched', n = 3, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('erase block ran to the end', false, SQLERRM);
END $$;

SAVEPOINT erase_at_quota;
INSERT INTO events (client_id, name, actor_kind, actor_role)
SELECT md5('client:carbon')::uuid, 'person.erased', 'system', 'test' FROM generate_series(1, 9);
DO $$
DECLARE p uuid := pg_temp.id('t:p2'); result text;
BEGIN
  result := pg_temp.t_val('r_user', 'u_cb_admin_hoang', NULL, format('SELECT erase_person(%L)::text', p));
  PERFORM pg_temp.t_check('erase: ten events refuse a further erase and preserve the person',
    result LIKE 'error: 53400%' AND EXISTS (SELECT 1 FROM persons WHERE id = p), result);
END $$;
ROLLBACK TO SAVEPOINT erase_at_quota;
