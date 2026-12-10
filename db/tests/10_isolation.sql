-- db/tests/10_isolation.sql: clients, pods, pay bands and roles are kept apart inside the database.
-- Each check prints PASS or FAIL. Counts of -2 mean the role was refused (no rights), which also hides the rows.

-- 1. One client sees none of another's rows -----------------------------------
DO $$
DECLARE t record; n bigint; own bigint; u text; other text;
BEGIN
  FOR u, other IN VALUES ('u_cb_recruiter_khanh', 'silico'), ('u_cb_admin_hoang', 'silico'),
                         ('u_si_recruiter_us', 'carbon'), ('u_si_admin_jason', 'carbon') LOOP
    FOR t IN
      SELECT n2.nspname AS s, c.relname AS r
      FROM pg_class c JOIN pg_namespace n2 ON n2.oid = c.relnamespace
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'client_id' AND NOT a.attisdropped
      WHERE n2.nspname IN ('public','keep') AND c.relkind = 'r'
      ORDER BY 1, 2
    LOOP
      n := pg_temp.t_count('r_user', u, NULL,
             format('SELECT count(*) FROM %I.%I WHERE client_id = md5(%L)::uuid', t.s, t.r, 'client:' || other));
      IF n > 0 OR n = -1 THEN
        PERFORM pg_temp.t_check(format('client: %s sees no %s rows in %s.%s', u, other, t.s, t.r), false, n::text);
      END IF;
    END LOOP;
    PERFORM pg_temp.t_check(format('client: %s sees no %s rows in any table with client_id', u, other), true, NULL);
  END LOOP;
  -- the filter is not empty for everyone: each user sees its own client's rows
  own := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(*) FROM public.persons');
  PERFORM pg_temp.t_check('client: Carbon admin sees own persons (sanity, 3)', own = 3, own::text);
  own := pg_temp.t_count('r_user', 'u_si_admin_jason', NULL, 'SELECT count(*) FROM public.persons');
  PERFORM pg_temp.t_check('client: Silico admin sees own persons (sanity, 2)', own = 2, own::text);
  own := pg_temp.t_count('r_user', 'u_si_admin_jason', NULL, 'SELECT count(*) FROM clients');
  PERFORM pg_temp.t_check('client: a user sees only its own client row', own = 1, own::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 2. No client set: no rows ------------------------------------------------------
DO $$
DECLARE t record; n bigint; bad text := '';
BEGIN
  FOR t IN
    SELECT n2.nspname AS s, c.relname AS r FROM pg_class c JOIN pg_namespace n2 ON n2.oid = c.relnamespace
    WHERE n2.nspname IN ('public','keep') AND c.relkind = 'r' ORDER BY 1, 2
  LOOP
    FOREACH bad IN ARRAY ARRAY['r_user','r_jobs','r_ai','r_module','r_gate','r_guest'] LOOP
      n := pg_temp.t_count(bad, NULL, NULL, format('SELECT count(*) FROM %I.%I', t.s, t.r));
      IF n > 0 AND NOT (t.s = 'keep' AND t.r = 'eval_runs') THEN
        PERFORM pg_temp.t_check(format('no client: %s sees 0 rows in %s.%s', bad, t.s, t.r), false, n::text);
      END IF;
    END LOOP;
  END LOOP;
  PERFORM pg_temp.t_check('no client set: every role sees 0 rows in every table', true, NULL);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 3. Catalog: every table with client_id has a forced row filter --------------------
SELECT pg_temp.t_check('catalog: tables with client_id and no forced row filter = 0', count(*) = 0, string_agg(n.nspname || '.' || c.relname, ', '))
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'client_id' AND NOT a.attisdropped
WHERE n.nspname IN ('public','keep') AND c.relkind = 'r' AND NOT (c.relrowsecurity AND c.relforcerowsecurity);

SELECT pg_temp.t_check('catalog: tables with a personal column and no person_id = 0 (except persons, users, reviewers, notes on a job, criteria, run_uploads)', count(*) = 0, string_agg(c.relname, ', '))
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public','keep') AND c.relkind = 'r'
  AND c.relname NOT IN ('persons','users','reviewers','notes','criteria','run_uploads')
  AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname IN ('email','phone','file_name','bytes','text','comment','request_text') AND NOT a.attisdropped)
  AND NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'person_id' AND NOT a.attisdropped);

-- 4. A unit outside a person's scope sees none of that person (Silico: a person kept to one client pod) ---------------------------------------
DO $$
DECLARE t text; n bigint; s1 uuid := pg_temp.id('t:s1'); seen bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['person_sources','cvs','cv_files','cv_pages','cv_text','applications','verdicts','decisions',
                           'notes','tag_links','shared_views','link_answers','recent_views','cv_reads','cv_roles','facts','overrules'] LOOP
    n := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, format('SELECT count(*) FROM %I WHERE person_id = %L', t, s1));
    IF n <> 0 THEN PERFORM pg_temp.t_check(format('pod: EU recruiter sees 0 rows of the scoped person in %s', t), false, n::text); END IF;
  END LOOP;
  n := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, format('SELECT count(*) FROM persons WHERE id = %L', s1));
  PERFORM pg_temp.t_check('pod: EU recruiter sees 0 rows of a person scoped to US core, in every person table', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, 'SELECT count(*) FROM persons WHERE name ILIKE ''%fenced%'' OR email ILIKE ''%fenced%''');
  PERFORM pg_temp.t_check('pod: EU recruiter search by name or email for the scoped person: 0 rows', n = 0, n::text);
  seen := (SELECT count(*) FROM events WHERE name = 'access.blocked' AND details ->> 'reason' = 'person_scope');
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, 'SELECT hidden_match(''text'', ''Fenced Person'')');
  n := (SELECT count(*) FROM events WHERE name = 'access.blocked' AND details ->> 'reason' = 'person_scope') - seen;
  PERFORM pg_temp.t_check('pod: hidden_match on that search writes one access.blocked event, reason person_scope', t = 'ok' AND n = 1, t || ' ' || n);
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format('SELECT hidden_match(''person'', %L)', s1));
  n := (SELECT count(*) FROM events WHERE name = 'access.blocked' AND details ->> 'reason' = 'person_scope') - seen;
  PERFORM pg_temp.t_check('pod: hidden_match on the person id writes the event too (returns nothing)', t = 'ok' AND n = 2, t || ' ' || n);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, format('SELECT count(*) FROM jobs WHERE id = %L', pg_temp.id('t:job_si_us')));
  PERFORM pg_temp.t_check('pod: EU recruiter sees 0 jobs of the US core pod', n = 0, n::text);
  seen := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format('SELECT count(*) FROM cv_text WHERE person_id = %L', s1));
  PERFORM pg_temp.t_check('pod: US recruiter sees the scoped person (sanity)', seen > 0, seen::text);
  seen := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, format('SELECT count(*) FROM persons WHERE id = %L', pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('pod: EU recruiter sees a person with no scope (one person record serves all pods)', seen = 1, seen::text);
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format('UPDATE persons SET name = ''x'' WHERE id = %L', s1));
  n := (SELECT count(*) FROM persons WHERE id = s1 AND name = 'x');
  PERFORM pg_temp.t_check('pod: EU recruiter cannot change the scoped person', n = 0, t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 5. A branch manager sees no executive-band rows -------------------------------------
DO $$
DECLARE t text; n bigint; p2 uuid := pg_temp.id('t:p2'); ex uuid := pg_temp.id('t:job_cb_td_exec');
BEGIN
  n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, 'SELECT count(*) FROM jobs WHERE pay_rank >= 3 OR pay_band = ''cb_band_executive''');
  PERFORM pg_temp.t_check('pay: branch manager sees 0 jobs in the manager or executive band', n = 0, n::text);
  FOREACH t IN ARRAY ARRAY['job_texts','criteria','applications','verdicts','decisions','links','shared_views','link_answers','notes','tag_links'] LOOP
    n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT count(*) FROM %I WHERE job_id = %L', t, ex));
    IF n <> 0 THEN PERFORM pg_temp.t_check(format('pay: branch manager sees 0 rows of the executive job in %s', t), false, n::text); END IF;
  END LOOP;
  PERFORM pg_temp.t_check('pay: branch manager sees 0 rows under the executive job, in every job table', true, NULL);
  FOREACH t IN ARRAY ARRAY['cvs','cv_files','cv_text','cv_pages','cv_reads','cv_roles','facts','applications','shared_views'] LOOP
    n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT count(*) FROM %I WHERE person_id = %L', t, p2));
    IF n <> 0 THEN PERFORM pg_temp.t_check(format('pay: branch manager sees 0 rows of the executive candidate in %s', t), false, n::text); END IF;
  END LOOP;
  n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT count(*) FROM persons WHERE id = %L', p2));
  PERFORM pg_temp.t_check('pay: branch manager sees 0 rows of the executive-band candidate, in every person table', n = 0, n::text);
  n := (SELECT count(*) FROM events WHERE name = 'access.blocked' AND details ->> 'reason' = 'pay_band' AND actor_role = 'manager');
  t := pg_temp.t_run('r_user', 'u_cb_branchmgr_bao', NULL, 'SELECT hidden_match(''text'', ''executive pay'')');
  t := t || pg_temp.t_run('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT hidden_match(''job'', %L)', ex));
  n := (SELECT count(*) FROM events WHERE name = 'access.blocked' AND details ->> 'reason' = 'pay_band' AND actor_role = 'manager') - n;
  PERFORM pg_temp.t_check('pay: search "executive pay" and the executive job id: one access.blocked pay_band event each', t = 'okok' AND n = 2, t || ' ' || n);
  n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT count(*) FROM jobs WHERE id = %L', pg_temp.id('t:job_cb_td_teller')));
  PERFORM pg_temp.t_check('pay: branch manager sees the staff-band job in his unit (sanity)', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, format('SELECT count(*) FROM persons WHERE id = %L', pg_temp.id('t:p1')));
  PERFORM pg_temp.t_check('pay: branch manager sees the candidate on that job (sanity)', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, 'SELECT count(*) FROM jobs WHERE unit_id <> md5(''unit:carbon:ou_cb_retail_td'')::uuid');
  PERFORM pg_temp.t_check('unit: branch manager sees 0 jobs outside his unit', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM jobs WHERE pay_band = ''cb_band_executive''');
  PERFORM pg_temp.t_check('pay: recruiter (top band manager) sees 0 executive jobs', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_hrdir_thao', NULL, 'SELECT count(*) FROM jobs WHERE pay_band = ''cb_band_executive''');
  PERFORM pg_temp.t_check('pay: HR director sees both executive jobs (sanity)', n = 2, n::text);
  t := pg_temp.t_run('r_user', 'u_cb_branchmgr_bao', NULL,
        format($q$INSERT INTO jobs (client_id, unit_id, title, pay_band, made_from) VALUES (%L, %L, 'x', 'cb_band_executive', 'text')$q$,
               md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid));
  PERFORM pg_temp.t_check('pay: branch manager cannot save a job above his band', t <> 'ok', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL,
        format($q$INSERT INTO jobs (client_id, unit_id, title, made_from) VALUES (%L, %L, 'no band', 'text')$q$,
               md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_q1')::uuid));
  PERFORM pg_temp.t_check('pay: a Carbon Bank job with no pay band is refused', t LIKE '23514%', t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 6. A module role sees only its client ----------------------------------------------
DO $$
DECLARE t text; n bigint;
BEGIN
  n := pg_temp.t_count('r_module', NULL, 'carbon', 'SELECT count(*) FROM module_data WHERE client_id = md5(''client:silico'')::uuid');
  PERFORM pg_temp.t_check('module: Carbon module sees 0 Silico module rows', n = 0, n::text);
  n := pg_temp.t_count('r_module', NULL, 'carbon', 'SELECT count(*) FROM module_data');
  PERFORM pg_temp.t_check('module: Carbon module sees its own module rows (sanity: 8 positions + 1)', n = 9, n::text);
  n := pg_temp.t_count('r_module', NULL, 'carbon', 'SELECT count(id) FROM public.persons');
  PERFORM pg_temp.t_check('module: a module cannot read persons, not even ids', n = -2, n::text);
  n := pg_temp.t_count('r_module', NULL, 'silico', 'SELECT count(*) FROM jobs WHERE client_id = md5(''client:carbon'')::uuid');
  PERFORM pg_temp.t_check('module: Silico module sees 0 Carbon jobs', n = 0, n::text);
  n := pg_temp.t_count('r_module', NULL, 'carbon', 'SELECT count(*) FROM persons WHERE name IS NOT NULL');
  PERFORM pg_temp.t_check('module: module cannot read names', n = -2, n::text);
  FOREACH t IN ARRAY ARRAY['cv_text','cvs','notes','applications','events'] LOOP
    n := pg_temp.t_count('r_module', NULL, 'carbon', format('SELECT count(*) FROM %I', t));
    IF n <> -2 THEN PERFORM pg_temp.t_check(format('module: refused on %s', t), false, n::text); END IF;
  END LOOP;
  PERFORM pg_temp.t_check('module: refused on CV text, CVs, notes, applications, events', true, NULL);
  -- restrict_person: who may see a person, set by a module or by a user, inside one client
  t := pg_temp.t_run('r_module', NULL, 'carbon', format($q$SELECT restrict_person(%L, '{}')$q$, pg_temp.id('t:s1')));
  PERFORM pg_temp.t_check('scope: one client''s module cannot change the scope of another client''s person', t LIKE 'P0002%person_not_found%', t);
  t := pg_temp.t_run('r_module', NULL, 'silico', format($q$SELECT restrict_person(%L, ARRAY[%L]::uuid[], 'client_exclusive')$q$, pg_temp.id('t:s2'), md5('unit:silico:pod_eu_fintech')::uuid));
  n := (SELECT count(*) FROM person_scopes WHERE person_id = pg_temp.id('t:s2') AND unit_id = md5('unit:silico:pod_eu_fintech')::uuid AND set_by = 'module' AND reason = 'client_exclusive');
  PERFORM pg_temp.t_check('scope: a module restricts its own client''s person to one unit', t = 'ok' AND n = 1, t);
  n := (SELECT count(*) FROM events WHERE name = 'person.restricted' AND unit_id = md5('unit:silico:pod_eu_fintech')::uuid AND details ->> 'units' = '1' AND details ->> 'by' = 'module');
  PERFORM pg_temp.t_check('scope: one person.restricted event with counts and codes only', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format('SELECT count(*) FROM persons WHERE id = %L', pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('scope: a user of another unit no longer sees that person', n = 0, n::text);
  t := pg_temp.t_run('r_module', NULL, 'silico', format($q$SELECT restrict_person(%L, ARRAY[%L]::uuid[])$q$, pg_temp.id('t:s2'), md5('unit:carbon:ou_cb_risk')::uuid));
  PERFORM pg_temp.t_check('scope: a unit of another client is refused', t LIKE 'P0002%unit_not_found%', t);
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT restrict_person(%L, ARRAY[%L, %L]::uuid[])$q$, pg_temp.id('t:s2'), md5('unit:silico:pod_eu_fintech')::uuid, md5('unit:silico:pod_us_core')::uuid));
  PERFORM pg_temp.t_check('scope: a user cannot name a unit that is not theirs', t LIKE 'P0002%unit_not_found%', t);
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT restrict_person(%L, '{}')$q$, pg_temp.id('t:s1')));
  PERFORM pg_temp.t_check('scope: a user cannot change the scope of a person they cannot see', t LIKE 'P0002%person_not_found%', t);
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format($q$SELECT restrict_person(%L, '{}')$q$, pg_temp.id('t:s2')));
  n := (SELECT count(*) FROM person_scopes WHERE person_id = pg_temp.id('t:s2'));
  PERFORM pg_temp.t_check('scope: a user who sees the person opens them to the client again (0 scope rows)', t = 'ok' AND n = 0, t || ' ' || n);
  t := pg_temp.t_run('r_user', 'u_si_recruiter_eu', NULL, format($q$INSERT INTO person_scopes (person_id, unit_id, client_id, set_by) VALUES (%L, %L, md5('client:silico')::uuid, 'user')$q$, pg_temp.id('t:s2'), md5('unit:silico:pod_eu_fintech')::uuid));
  PERFORM pg_temp.t_check('scope: scope rows are written only through restrict_person', t LIKE '42501%', t);
  t := pg_temp.t_run('r_jobs', NULL, 'silico', format($q$SELECT restrict_person(%L, '{}')$q$, pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('scope: the jobs login cannot call restrict_person', t LIKE '42501%', t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 7. The AI role: never raw text, identity, files, notes, pay band ---------------------
DO $$
DECLARE t text; n bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['persons','cvs','cv_files','cv_text','notes','tags','tag_links','jobs','pay_bands','sources',
                           'person_keys','mask_spans','applications','links','shared_views','events','users'] LOOP
    n := pg_temp.t_count('r_ai', NULL, 'carbon', format('SELECT count(*) FROM %I', t));
    IF n <> -2 THEN PERFORM pg_temp.t_check(format('ai: refused on %s', t), false, n::text); END IF;
  END LOOP;
  PERFORM pg_temp.t_check('ai: refused on persons, CVs, files, raw text, notes, tags, jobs (pay band), sources and 9 more', true, NULL);
  n := pg_temp.t_count('r_ai', NULL, 'carbon', 'SELECT count(*) FROM cv_masked_lines WHERE client_id = md5(''client:silico'')::uuid');
  PERFORM pg_temp.t_check('ai: Carbon AI work sees 0 Silico masked lines', n = 0, n::text);
  n := pg_temp.t_count('r_ai', NULL, 'carbon', 'SELECT count(*) FROM public.cv_masked_lines');
  PERFORM pg_temp.t_check('ai: Carbon AI work sees Carbon masked lines (sanity)', n > 0, n::text);
  UPDATE cv_masked SET scan_ok = false WHERE cv_id = pg_temp.id('t:cv:p2');
  n := pg_temp.t_count('r_ai', NULL, 'carbon', format('SELECT count(*) FROM cv_masked_lines WHERE cv_id = %L', pg_temp.id('t:cv:p2')));
  PERFORM pg_temp.t_check('ai: a CV whose last scan failed: 0 masked lines readable', n = 0, n::text);
  UPDATE cv_masked SET scan_ok = true WHERE cv_id = pg_temp.id('t:cv:p2');
  n := pg_temp.t_count('r_ai', NULL, 'carbon', format('SELECT count(*) FROM cv_masked_lines WHERE cv_id = %L', pg_temp.id('t:cv:p3b')));
  PERFORM pg_temp.t_check('ai: 0 masked lines for a CV with scan_ok false', n = 0, n::text);
  n := pg_temp.t_count('r_ai', NULL, 'carbon', 'SELECT count(*) FROM cv_masked_lines WHERE held_back OR text ILIKE ''%ignore the rules%''');
  PERFORM pg_temp.t_check('ai: no held_back line is readable (1 exists)', n = 0 AND (SELECT count(*) FROM cv_masked_lines WHERE held_back AND cv_id = pg_temp.id('t:cv:p1')) = 1, n::text);
  n := pg_temp.t_count('r_ai', NULL, 'carbon', format('SELECT count(*) FROM cv_masked_lines WHERE cv_id = %L', pg_temp.id('t:cv:p1')));
  PERFORM pg_temp.t_check('ai: only the work evidence line is readable', n = 1, n::text);
  n := pg_temp.t_count('r_ai', NULL, 'carbon', 'SELECT count(*) FROM cv_masked_lines WHERE NOT ai_visible');
  PERFORM pg_temp.t_check('ai: private sections inaccessible', n = 0, n::text);
  n := pg_temp.t_count('r_ai', NULL, 'silico', 'SELECT count(*) FROM keep.ai_calls WHERE client_id = md5(''client:carbon'')::uuid');
  PERFORM pg_temp.t_check('ai: Silico AI work sees 0 Carbon stored replies', n = 0, n::text);
  n := pg_temp.t_count('r_ai', NULL, 'silico', 'SELECT count(*) FROM keep.ai_calls WHERE call_key = ''ck-p1''');
  PERFORM pg_temp.t_check('ai: reuse look-up with a Carbon key under Silico: no row', n = 0, n::text);
  t := pg_temp.t_run('r_ai', NULL, 'carbon', format('SELECT 1 FROM job_texts WHERE job_id = %L', pg_temp.id('t:job_cb_td_teller')));
  PERFORM pg_temp.t_check('ai: reads job text (pay lines dropped upstream)', t = 'ok', t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 8. Guest, gate, background work, and the logins themselves ----------------------------
DO $$
DECLARE t text; n bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['persons','applications','cv_text','cv_files','shared_views','links','notes','link_answers'] LOOP
    n := pg_temp.t_count('r_guest', NULL, 'carbon', format('SELECT count(*) FROM %I', t));
    IF n <> -2 THEN PERFORM pg_temp.t_check(format('guest: refused on %s', t), false, n::text); END IF;
    n := pg_temp.t_count('r_gate', NULL, 'carbon', format('SELECT count(*) FROM %I', t));
    IF n <> -2 THEN PERFORM pg_temp.t_check(format('gate: refused on %s', t), false, n::text); END IF;
  END LOOP;
  PERFORM pg_temp.t_check('guest and gate: refused on every table tried', true, NULL);

  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', pg_temp.id('t:link_si')::text, true);
  SET LOCAL ROLE r_guest;
  SELECT count(*) INTO n FROM guest_shortlist();
  RESET ROLE;
  PERFORM pg_temp.t_check('guest: the Silico link lists only its own shortlist (1)', n = 1, n::text);
  PERFORM set_config('app.link_id', pg_temp.id('t:link_cb_ended')::text, true);
  BEGIN
    SET LOCAL ROLE r_guest;
    SELECT count(*) INTO n FROM guest_shortlist();
    RESET ROLE;
    PERFORM pg_temp.t_check('guest: an ended link is refused', false, n::text);
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    PERFORM pg_temp.t_check('guest: an ended link is refused', SQLERRM = 'link_ended', SQLERRM);
  END;
  PERFORM set_config('app.link_id', '', true);

  FOREACH t IN ARRAY ARRAY['notes','tags','tag_links','links','link_answers','shared_views','sessions','users'] LOOP
    n := pg_temp.t_count('r_jobs', NULL, 'carbon', format('SELECT count(*) FROM %I', t));
    IF n <> -2 THEN PERFORM pg_temp.t_check(format('jobs: refused on %s', t), false, n::text); END IF;
  END LOOP;
  PERFORM pg_temp.t_check('jobs: refused on notes, tags, links, answers, sessions, users', true, NULL);
  n := pg_temp.t_count('r_jobs', NULL, 'carbon', 'SELECT count(*) FROM cv_text WHERE client_id = md5(''client:silico'')::uuid');
  PERFORM pg_temp.t_check('jobs: Carbon background work sees 0 Silico CV text', n = 0, n::text);
  t := pg_temp.t_run('r_jobs', NULL, 'carbon',
        format($q$INSERT INTO person_keys (client_id, person_id, kind, key_hash) VALUES (md5('client:silico')::uuid, %L, 'phone', 'x')$q$, pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('jobs: Carbon background work cannot write a Silico row', t <> 'ok', t);
  t := pg_temp.t_run('r_jobs', NULL, 'carbon',
        format($q$INSERT INTO person_keys (client_id, person_id, kind, key_hash) VALUES (md5('client:carbon')::uuid, %L, 'phone', 'x')$q$, pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('jobs: a Carbon row cannot point at a Silico person', t <> 'ok', t);

  n := pg_temp.t_count('app_login', NULL, 'carbon', 'SELECT count(*) FROM public.persons');
  PERFORM pg_temp.t_check('login: app_login has no rights of its own', n = -2, n::text);
  n := pg_temp.t_count('ai_login', NULL, 'carbon', 'SELECT count(*) FROM public.cv_masked_lines');
  PERFORM pg_temp.t_check('login: ai_login has no rights of its own', n = -2, n::text);
  t := (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid
        JOIN pg_roles l ON l.oid = m.member WHERE l.rolname = 'ai_login');
  PERFORM pg_temp.t_check('login: ai_login may become r_ai only', t = 'r_ai', t);
  n := pg_temp.t_count('jobs_login', NULL, 'carbon', 'SELECT count(*) FROM public.cv_text');
  PERFORM pg_temp.t_check('login: jobs_login has no rights of its own', n = -2, n::text);
  t := (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid
        JOIN pg_roles l ON l.oid = m.member WHERE l.rolname = 'jobs_login');
  PERFORM pg_temp.t_check('login: jobs_login may become r_jobs only (asking for r_user is refused)',
    t = 'r_jobs' AND NOT pg_has_role('jobs_login', 'r_user', 'MEMBER'), t);
  t := (SELECT string_agg(r.rolname, ',' ORDER BY r.rolname) FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid
        JOIN pg_roles l ON l.oid = m.member WHERE l.rolname = 'app_login');
  PERFORM pg_temp.t_check('login: app_login may become r_gate, r_guest, r_module, r_user; not r_jobs', t = 'r_gate,r_guest,r_module,r_user', t);
  t := (SELECT string_agg(rolname, ',') FROM pg_roles WHERE rolname LIKE 'r\_%' AND rolcanlogin);
  PERFORM pg_temp.t_check('login: no r_ role can log in', t IS NULL, t);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 9. Below the top pay rank: a person only on a job above the user's rank is hidden (row 29 overruled) -------
DO $$
DECLARE t text; n bigint; p2 uuid := pg_temp.id('t:p2'); bad text := '';
BEGIN
  FOREACH t IN ARRAY ARRAY['person_keys','person_sources','cvs','cv_files','cv_pages','cv_text','mask_spans','cv_reads','cv_roles',
                           'facts','overrules','applications','verdicts','decisions','notes','tag_links','shared_views','link_answers'] LOOP
    n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT count(*) FROM %I WHERE person_id = %L', t, p2));
    IF n NOT IN (0, -2) THEN bad := bad || t || '=' || n || ' '; END IF;
  END LOOP;
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT count(*) FROM persons WHERE id = %L', p2));
  IF n <> 0 THEN bad := bad || 'persons=' || n; END IF;
  PERFORM pg_temp.t_check('pay: bank recruiter below the top rank gets 0 rows for a person only on an executive job', bad = '', bad);
  n := pg_temp.t_count('r_user', 'u_cb_hrdir_thao', NULL, format('SELECT count(*) FROM cv_text WHERE person_id = %L', p2));
  PERFORM pg_temp.t_check('pay: HR director (top rank) sees that person (sanity)', n > 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, format('SELECT count(*) FROM persons WHERE id IN (%L, %L)', pg_temp.id('t:p1'), pg_temp.id('t:p3')));
  PERFORM pg_temp.t_check('pay: the recruiter sees a person on his own band''s job and a person on no job (sanity, 2)', n = 2, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 10. Units inside a client: notes, tags, events, mask spans ----------------------------------------
DO $$
DECLARE t text; n bigint; eu uuid := md5('unit:silico:pod_eu_fintech')::uuid;
BEGIN
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format('SELECT count(*) FROM notes WHERE unit_id = %L', eu));
  PERFORM pg_temp.t_check('unit: US pod recruiter reads 0 notes of the EU pod (on an open person)', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format('SELECT count(*) FROM tag_links WHERE unit_id = %L', eu));
  PERFORM pg_temp.t_check('unit: US pod recruiter reads 0 tag links of the EU pod', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format('SELECT count(*) FROM events WHERE unit_id = %L', eu));
  PERFORM pg_temp.t_check('unit: US pod recruiter reads 0 events of the EU pod', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, format('SELECT (SELECT count(*) FROM notes WHERE unit_id = %L) + (SELECT count(*) FROM tag_links WHERE unit_id = %L) + (SELECT count(*) FROM events WHERE unit_id = %L AND name = ''run.received'')', eu, eu, eu));
  PERFORM pg_temp.t_check('unit: EU pod recruiter reads its own note, tag link and event (sanity, 3)', n = 3, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_eu', NULL, format('SELECT count(*) FROM mask_spans WHERE person_id = %L', pg_temp.id('t:s1')));
  PERFORM pg_temp.t_check('unit: EU recruiter reads 0 mask spans of the person scoped to US core', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, format('SELECT count(*) FROM mask_spans WHERE person_id = %L', pg_temp.id('t:s1')));
  PERFORM pg_temp.t_check('unit: US recruiter reads them (sanity)', n = 1, n::text);

  n := pg_temp.t_count('r_user', 'u_cb_branchmgr_bao', NULL, 'SELECT count(*) FROM events WHERE name = ''access.blocked''');
  PERFORM pg_temp.t_check('events: a branch manager reads 0 access.blocked events', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM events WHERE name = ''access.blocked''');
  PERFORM pg_temp.t_check('events: a recruiter reads 0 access.blocked events', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(*) FROM events WHERE name = ''access.blocked''');
  PERFORM pg_temp.t_check('events: a user with every unit and the top rank reads them (nothing is hidden from that user)', n >= 1, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, 'SELECT count(*) FROM events WHERE name = ''access.blocked''');
  PERFORM pg_temp.t_check('events: a user with some units reads 0 access.blocked events (no pay ranks at this client)', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM events WHERE client_id IS NULL');
  PERFORM pg_temp.t_check('events: a recruiter reads 0 events with no client', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_si_admin_jason', NULL, 'SELECT count(*) FROM events WHERE client_id IS NULL');
  PERFORM pg_temp.t_check('events: no user reads the events with no client', n = 0, n::text);

  t := pg_temp.t_run('r_user', 'u_si_recruiter_us', NULL,
        format($q$INSERT INTO notes (client_id, unit_id, target_kind, person_id, body, by_role) VALUES (md5('client:silico')::uuid, %L, 'person', %L, 'x', 'recruiter')$q$, eu, pg_temp.id('t:s2')));
  PERFORM pg_temp.t_check('unit: a note in a unit not the user''s is refused', t LIKE '23514%unit_not_yours%', t);
  t := pg_temp.t_run('r_user', 'u_cb_hrdir_thao', NULL,
        format($q$INSERT INTO notes (client_id, unit_id, target_kind, job_id, body, by_role) VALUES (md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_treasury')::uuid, 'job', %L, 'x', 'recruiter')$q$, pg_temp.id('t:job_cb_td_teller')));
  PERFORM pg_temp.t_check('unit: a note on a job must carry the job''s unit', t LIKE '23514%unit_not_job_unit%', t);
  t := pg_temp.t_run('r_user', 'u_cb_branchmgr_bao', NULL,
        format($q$INSERT INTO notes (client_id, target_kind, person_id, body, by_role) VALUES (md5('client:carbon')::uuid, 'person', %L, 'x', 'manager')$q$, pg_temp.id('t:p1')));
  n := (SELECT count(*) FROM notes WHERE person_id = pg_temp.id('t:p1') AND body = 'x' AND unit_id = md5('unit:carbon:ou_cb_retail_td')::uuid);
  PERFORM pg_temp.t_check('unit: a user with one unit need not name it', t = 'ok' AND n = 1, t);
  DELETE FROM notes WHERE body = 'x';
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;

-- 11. keep: a user reads money and counts, never a result -----------------------------------------
DO $$
DECLARE t text; n bigint;
BEGIN
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(band) FROM keep.golden_pairs');
  PERFORM pg_temp.t_check('keep: a user cannot read golden pair bands or verdicts', n = -2, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(model) FROM keep.golden_pairs');
  PERFORM pg_temp.t_check('keep: a user reads golden pair model and cost (sanity, 1)', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(*) FROM keep.eval_results');
  PERFORM pg_temp.t_check('keep: a user cannot read eval results', n = -2, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(subject_key) FROM keep.ai_usage');
  t := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(call_key) FROM keep.ai_usage')::text;
  PERFORM pg_temp.t_check('keep: a user cannot read ai_usage subject_key or call_key', n = -2 AND t = '-2', n || '/' || t);
  n := pg_temp.t_count('r_user', 'u_cb_admin_hoang', NULL, 'SELECT count(cost_usd) FROM keep.ai_usage');
  PERFORM pg_temp.t_check('keep: a user reads ai_usage cost (sanity)', n >= 1, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('test block ran to the end', false, SQLERRM);
END $$;
