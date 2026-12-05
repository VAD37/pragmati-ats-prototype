-- db/tests/89_guest_pages.sql: the CV's pages on a link (round 004). No role reads guest_pages or cv_files as a guest;
-- the guest reads a page only through guest_pages / guest_page, for its own link, at its level, for the view as it is
-- now; the jobs part writes pages only through guest_pages_start / guest_page_put, for a view that is current.

DO $$
DECLARE t text; n bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['r_guest','r_gate','r_user','r_jobs','r_ai','r_module'] LOOP
    n := pg_temp.t_count(t, CASE WHEN t = 'r_user' THEN 'u_cb_recruiter_khanh' END, 'carbon', 'SELECT count(*) FROM guest_pages');
    PERFORM pg_temp.t_check(format('pages: %s cannot select guest_pages', t), n = -2, n::text);
  END LOOP;
  n := pg_temp.t_count('r_guest', NULL, 'carbon', 'SELECT count(*) FROM cv_files');
  PERFORM pg_temp.t_check('pages: r_guest cannot select cv_files', n = -2, n::text);
  PERFORM pg_temp.t_check('pages: r_guest holds no right on cv_files or guest_pages',
    NOT has_table_privilege('r_guest', 'cv_files', 'SELECT') AND NOT has_table_privilege('r_guest', 'guest_pages', 'SELECT'), NULL);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL,
         format('SELECT guest_page_put(%L, ''masked'', now(), ''k'', 1, ''withheld'', NULL, NULL)', pg_temp.id('t:a2')));
  PERFORM pg_temp.t_check('pages: a user cannot write a page', t LIKE '42501%', t);
  t := pg_temp.t_run('r_guest', NULL, 'carbon', format('SELECT guest_pages_start(%L, ''masked'', now(), ''k'')', pg_temp.id('t:a2')));
  PERFORM pg_temp.t_check('pages: a guest cannot start pages', t LIKE '42501%', t);
END $$;

DO $$
DECLARE l links; app uuid; sv shared_views; tok text; r record; t text; n bigint; st text;
BEGIN
  SELECT * INTO l FROM links WHERE id = pg_temp.id('t:link_si');
  -- a person on the link's job, with a view at the link's level, other than the erased p1
  SELECT g.application_id, g.token INTO app, tok FROM _guest_list(l) g
    WHERE g.application_id <> pg_temp.id('t:a1') ORDER BY g.ord LIMIT 1;
  SELECT * INTO sv FROM shared_views WHERE application_id = app AND level = l.level;
  PERFORM pg_temp.t_check('pages: setup has a person on the Silico link', app IS NOT NULL AND sv.application_id IS NOT NULL, NULL);

  -- the jobs part: start, then put
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_pages_start(%L, %L, %L::timestamptz, ''k2'')', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: a current view with no pages is to render', st = 'render', st);
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_pages_start(%L, %L, %L::timestamptz - interval ''1 second'', ''k2'')', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: an older view is stale', st = 'stale', st);
  st := pg_temp.t_val('r_jobs', NULL, 'carbon', format('SELECT guest_pages_start(%L, %L, %L::timestamptz, ''k2'')', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: another client''s jobs part sees the view as stale', st = 'stale', st);

  -- the guest, before any page is stored: pending
  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', l.id::text, true);
  SET LOCAL ROLE r_guest;
  SELECT string_agg(page || ':' || state, ',') INTO t FROM guest_pages(tok);
  RESET ROLE;
  PERFORM pg_temp.t_check('pages: before the jobs part, page 1 is pending', t = '1:pending', t);

  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_page_put(%L, %L, %L::timestamptz, ''k2'', 1, ''ready'', NULL, NULL)::text', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: a ready page with no PNG is refused', st LIKE 'error: 22023%', st);
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_page_put(%L, %L, %L::timestamptz, ''k2'', 1, ''ready'', NULL, ''\x0102''::bytea)::text', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: a ready page that is not a PNG is refused', st LIKE 'error: 22023%', st);
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_page_put(%L, %L, %L::timestamptz, ''k2'', 2, ''withheld'', ''x'', NULL)::text', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: a page the CV does not have is refused', st LIKE 'error: P0002%', st);
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_page_put(%L, %L, %L::timestamptz - interval ''1 second'', ''k2'', 1, ''ready'', NULL, ''\x89504e470d0a1a0a00''::bytea)::text', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: a page for an older view is not stored', st = 'false', st);
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_page_put(%L, %L, %L::timestamptz, ''k2'', 1, ''ready'', NULL, ''\x89504e470d0a1a0a00''::bytea)::text', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: the jobs part stores a ready page for the current view', st = 'true', st);

  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', l.id::text, true);
  SET LOCAL ROLE r_guest;
  SELECT string_agg(page || ':' || state, ',') INTO t FROM guest_pages(tok);
  SELECT * INTO r FROM guest_page(tok, 1);
  RESET ROLE;
  PERFORM pg_temp.t_check('pages: the guest sees page 1 ready', t = '1:ready', t);
  PERFORM pg_temp.t_check('pages: the guest gets the PNG of a ready page', r.state = 'ready' AND r.png = '\x89504e470d0a1a0a00'::bytea, r.state);
  BEGIN
    SET LOCAL ROLE r_guest;
    PERFORM * FROM guest_page(tok, 2);
    RESET ROLE; t := 'answered';
  EXCEPTION WHEN OTHERS THEN RESET ROLE; t := SQLSTATE;
  END;
  PERFORM pg_temp.t_check('pages: a page past the last is not found', t = 'P0002', t);
  BEGIN
    SET LOCAL ROLE r_guest;
    PERFORM * FROM guest_page('0123456789abcdef', 1);
    RESET ROLE; t := 'answered';
  EXCEPTION WHEN OTHERS THEN RESET ROLE; t := SQLSTATE;
  END;
  PERFORM pg_temp.t_check('pages: a token that matches nobody is not found', t = 'P0002', t);

  -- a withheld page never carries a PNG
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_page_put(%L, %L, %L::timestamptz, ''k3'', 1, ''withheld'', ''identity_left'', ''\x89504e470d0a1a0a00''::bytea)::text', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: a withheld page is stored', st = 'true', st);
  PERFORM set_config('app.link_id', l.id::text, true);
  SET LOCAL ROLE r_guest;
  SELECT * INTO r FROM guest_page(tok, 1);
  RESET ROLE;
  PERFORM pg_temp.t_check('pages: a withheld page gives no PNG', r.state = 'withheld' AND r.png IS NULL, r.state);
  n := (SELECT count(*) FROM guest_pages WHERE application_id = app AND png IS NOT NULL);
  PERFORM pg_temp.t_check('pages: the stored withheld row holds no PNG', n = 0, n::text);

  -- the same pages kept for a view made again; a new view hides the old pages until made
  st := pg_temp.t_val('r_jobs', NULL, 'silico', format('SELECT guest_pages_start(%L, %L, %L::timestamptz, ''k3'')', app, l.level, sv.created_at));
  PERFORM pg_temp.t_check('pages: the same key keeps the stored pages', st = 'kept', st);
  UPDATE shared_views SET created_at = created_at + interval '1 minute' WHERE application_id = app AND level = l.level;
  PERFORM set_config('app.link_id', l.id::text, true);
  SET LOCAL ROLE r_guest;
  SELECT string_agg(page || ':' || state, ',') INTO t FROM guest_pages(tok);
  RESET ROLE;
  PERFORM pg_temp.t_check('pages: a view made again shows its pages pending, not the old ones', t = '1:pending', t);

  -- taken back: refused
  UPDATE links SET state = 'taken_back' WHERE id = l.id;
  PERFORM set_config('app.link_id', l.id::text, true);
  BEGIN
    SET LOCAL ROLE r_guest;
    PERFORM * FROM guest_pages(tok);
    RESET ROLE; t := 'answered';
  EXCEPTION WHEN OTHERS THEN RESET ROLE; t := SQLERRM;
  END;
  PERFORM pg_temp.t_check('pages: refused once the link is taken back', t = 'link_taken_back', t);
  UPDATE links SET state = 'live' WHERE id = l.id;
  PERFORM set_config('app.link_id', '', true);

  -- the view goes: its pages go
  DELETE FROM shared_views WHERE application_id = app AND level = l.level;
  n := (SELECT count(*) FROM guest_pages WHERE application_id = app);
  PERFORM pg_temp.t_check('pages: a view deleted takes its pages', n = 0, n::text);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('pages block ran to the end', false, SQLERRM);
END $$;
