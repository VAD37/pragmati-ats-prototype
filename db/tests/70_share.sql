-- db/tests/70_share.sql: slice B pieces added in round 003: the outbox cursor and its listeners' functions, the
-- feed table, the link's own end time, the sender's box, the reviewer page's header.

-- A link made by a user: its end is the client's setting by default, or the sender's choice; the box stays hidden
DO $$
DECLARE a uuid; b uuid; t text;
BEGIN
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
    format('SELECT link_make(%L, %L, ''masked'', ''ob-code-a'', ''h'', ''s'')::text',
           pg_temp.id('t:job_cb_td_teller'), md5('reviewer:rv_cb_bankmgr')::uuid));
  a := t::uuid;
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
    format('SELECT link_make(%L, %L, ''masked'', ''ob-code-b'', ''h'', ''s'', ''0123456789abcdef0123456789abcdef'', 168)::text',
           pg_temp.id('t:job_cb_td_teller'), md5('reviewer:rv_cb_bankmgr')::uuid));
  b := t::uuid;
  PERFORM pg_temp.t_check('link: with no choice it ends at the client''s setting, 72 hours',
    (SELECT ends_at - sent_at = interval '72 hours' FROM links WHERE id = a), coalesce(a::text, t));
  PERFORM pg_temp.t_check('link: the sender may set when it ends: 168 hours',
    (SELECT ends_at - sent_at = interval '168 hours' FROM links WHERE id = b), coalesce(b::text, t));
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
    format('SELECT link_make(%L, %L, ''masked'', ''ob-code-c'', ''h'', ''s'', NULL, 0)::text',
           pg_temp.id('t:job_cb_td_teller'), md5('reviewer:rv_cb_bankmgr')::uuid));
  PERFORM pg_temp.t_check('link: an end under one hour is refused', t LIKE 'error: 22023%link_hours_bad%', t);
  t := pg_temp.t_val('r_user', 'u_cb_recruiter_khanh', NULL,
    format('SELECT link_make(%L, %L, ''masked'', ''ob-code-d'', ''h'', ''s'', NULL, 1441)::text',
           pg_temp.id('t:job_cb_td_teller'), md5('reviewer:rv_cb_bankmgr')::uuid));
  PERFORM pg_temp.t_check('link: an end past 60 days is refused', t LIKE 'error: 22023%link_hours_bad%', t);
  PERFORM pg_temp.t_check('link: a user cannot read the box a link was sent from',
    pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(sender_box) FROM links') = -2,
    pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(sender_box) FROM links')::text);
  PERFORM pg_temp.t_check('link: the box is kept for notices, cut to 64 characters, null when empty',
    (SELECT sender_box FROM links WHERE id = b) = '0123456789abcdef0123456789abcdef' AND (SELECT sender_box FROM links WHERE id = a) IS NULL, 'box');
END $$;

-- The reviewer page header: job title, level, end, the client's name and who the link is for
DO $$
DECLARE l uuid; r record; t text;
BEGIN
  l := (SELECT id FROM links WHERE code_hash = 'ob-code-a');
  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', l::text, true);
  SET LOCAL ROLE r_guest;
  SELECT * INTO r FROM guest_info();
  RESET ROLE;
  PERFORM pg_temp.t_check('guest: guest_info gives the job title, level, end, client name and who it is for',
    r.job_title = 'Giao dịch viên, Phòng giao dịch Thủ Đức' AND r.level = 'masked' AND r.ends_at IS NOT NULL
    AND r.client_name IS NOT NULL AND r.reviewer_label IS NOT NULL, row_to_json(r)::text);
  UPDATE links SET state = 'taken_back' WHERE id = l;
  PERFORM set_config('app.link_id', l::text, true);
  BEGIN
    SET LOCAL ROLE r_guest;
    PERFORM guest_info();
    RESET ROLE; t := 'answered';
  EXCEPTION WHEN OTHERS THEN RESET ROLE; t := SQLERRM;
  END;
  PERFORM pg_temp.t_check('guest: guest_info is refused once the link is taken back', t = 'link_taken_back', t);
  PERFORM set_config('app.link_id', '', true);
  PERFORM pg_temp.t_check('guest: a user cannot call guest_info',
    pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT guest_info()') LIKE '42501%', 'user');
END $$;

-- The outbox cursor
ALTER TABLE events DISABLE TRIGGER USER;
UPDATE events SET at = at - interval '1 minute';
ALTER TABLE events ENABLE TRIGGER USER;

DO $$
DECLARE n int; m int; t text; top bigint;
BEGIN
  PERFORM pg_temp.t_check('outbox: only the jobs part may take events',
    pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT * FROM outbox_take(''x'', ARRAY[''job.made''])') LIKE '42501%'
    AND pg_temp.t_run('r_guest', NULL, NULL, 'SELECT * FROM outbox_take(''x'', ARRAY[''job.made''])') LIKE '42501%'
    AND pg_temp.t_run('r_ai', NULL, 'carbon', 'SELECT * FROM outbox_take(''x'', ARRAY[''job.made''])') LIKE '42501%', 'role');

  -- a listener that replays gets the events already there that carry its names; one pass moves the cursor past all
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_replay', ARRAY['link.made'], 100, true);
  RESET ROLE;
  SELECT count(*) INTO m FROM events WHERE name = 'link.made';
  PERFORM pg_temp.t_check('outbox: a replaying listener is given every event of its names', n = m AND n >= 2, n || ' of ' || m);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_replay', ARRAY['link.made'], 100, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: the same events are not given twice', n = 0, n::text);

  -- a listener that does not replay starts at the newest event
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_new', ARRAY['link.made'], 100, false);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: a new listener with no replay starts at the newest event', n = 0, n::text);

  -- an event stored just now waits (its transaction may not be committed): not given
  PERFORM pg_temp.t_as('r_user', 'u_cb_recruiter_khanh', NULL);
  PERFORM event_add('link.taken_back', '{}', pg_temp.id('t:job_cb_td_teller'));
  RESET ROLE;
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_new', ARRAY['link.taken_back'], 100, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: an event less than 3 seconds old is not given yet', n = 0, n::text);

  -- the cursor moves past events of other names, and the limit holds
  ALTER TABLE events DISABLE TRIGGER USER;
  UPDATE events SET at = at - interval '1 minute';
  ALTER TABLE events ENABLE TRIGGER USER;
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_new', ARRAY['link.taken_back'], 100, true);
  SELECT count(*) INTO m FROM outbox_take('t_new', ARRAY['link.taken_back'], 100, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: the event is given once the 3 seconds have passed, and only once', n = 1 AND m = 0, n || ' ' || m);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_limit', ARRAY['link.made', 'link.taken_back', 'job.made'], 1, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: the limit counts events looked at, matching or not', n <= 1, n::text);
END $$;

-- The feed: one row per event, seen by the client's own users only
DO $$
DECLARE ev bigint; n bigint; j uuid := pg_temp.id('t:job_cb_td_teller'); t text;
BEGIN
  SELECT max(id) INTO ev FROM events WHERE name = 'link.made';
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  PERFORM feed_put(ev, 'link_sent', md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, j, NULL, NULL, now(), '{"level":"masked"}');
  PERFORM feed_put(ev, 'link_sent', md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_retail_td')::uuid, j, NULL, NULL, now(), '{"level":"masked"}');
  RESET ROLE;
  PERFORM pg_temp.t_check('feed: the same event twice is one row', (SELECT count(*) FROM notifications WHERE event_id = ev) = 1, 'rows');
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM notifications');
  PERFORM pg_temp.t_check('feed: a user of the client reads it', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_si_recruiter_us', NULL, 'SELECT count(*) FROM notifications');
  PERFORM pg_temp.t_check('feed: a user of another client reads none', n = 0, n::text);
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  PERFORM feed_put(ev + 100000, 'job_made', md5('client:carbon')::uuid, md5('unit:carbon:ou_cb_hr')::uuid, NULL, NULL, NULL, now(), '{}');
  RESET ROLE;
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM notifications');
  PERFORM pg_temp.t_check('feed: a user without the row''s unit does not read it', n = 1, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_hrdir_thao', NULL, 'SELECT count(*) FROM notifications WHERE unit_id = md5(''unit:carbon:ou_cb_hr'')::uuid');
  PERFORM pg_temp.t_check('feed: a user with the unit does', n = 1, n::text);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'INSERT INTO notifications (client_id, event_id, kind, at) VALUES (gen_random_uuid(), 99999, ''x'', now())');
  PERFORM pg_temp.t_check('feed: a user cannot write it', t LIKE '42501%', t);
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT feed_put(1, ''x'', gen_random_uuid(), NULL, NULL, NULL, NULL, now(), ''{}'')');
  PERFORM pg_temp.t_check('feed: a user cannot call feed_put', t LIKE '42501%', t);
  -- seen: one row per user, own row only
  PERFORM pg_temp.t_as('r_user', 'u_cb_recruiter_khanh', NULL);
  INSERT INTO notification_seen (user_id, client_id, seen_upto) VALUES (ctx_user(), ctx_client(), 5);
  RESET ROLE;
  n := pg_temp.t_count('r_user', 'u_cb_hrdir_thao', NULL, 'SELECT count(*) FROM notification_seen');
  PERFORM pg_temp.t_check('feed: a user reads only their own seen mark', n = 0, n::text);
  n := pg_temp.t_count('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT count(*) FROM notification_seen');
  PERFORM pg_temp.t_check('feed: and reads their own', n = 1, n::text);
END $$;

-- The mail listener's helper: the link's box, title and how far the answers are; the module switch
DO $$
DECLARE r record; t text; l uuid := (SELECT id FROM links WHERE code_hash = 'ob-code-b');
BEGIN
  PERFORM pg_temp.t_as('r_jobs', NULL, 'carbon');
  SELECT * INTO r FROM outbox_link_info(l);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: link info gives the box, the job title and the counts',
    r.sender_box = '0123456789abcdef0123456789abcdef' AND r.job_title IS NOT NULL AND r.people = 0 AND r.answered = 0, row_to_json(r)::text);
  PERFORM pg_temp.t_as('r_jobs', NULL, 'silico');
  SELECT * INTO r FROM outbox_link_info(l);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: link info of another client''s link is empty', r.sender_box IS NULL AND r.job_title IS NULL, coalesce(r.job_title, 'none'));
  t := pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT outbox_link_info(gen_random_uuid())');
  PERFORM pg_temp.t_check('outbox: a user cannot call link info', t LIKE '42501%', t);
  PERFORM pg_temp.t_check('outbox: the module switch answers a plain yes or no',
    pg_temp.t_val('r_jobs', NULL, 'carbon', format('SELECT outbox_module_on(%L, ''mock_notify'')::text', md5('client:carbon')::uuid)) IN ('true', 'false'), 'switch');
END $$;
