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

-- The outbox cursor: a position (transaction, event id) over finished transactions only. The whole test file is one
-- transaction, so the events it holds so far are given the number of an old, finished transaction ('1').
ALTER TABLE events DISABLE TRIGGER USER;
UPDATE events SET tx = '1';
ALTER TABLE events ENABLE TRIGGER USER;

DO $$
DECLARE n int; m int;
BEGIN
  PERFORM pg_temp.t_check('outbox: only the jobs part may take events',
    pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT * FROM outbox_take(''x'', ARRAY[''job.made''])') LIKE '42501%'
    AND pg_temp.t_run('r_guest', NULL, NULL, 'SELECT * FROM outbox_take(''x'', ARRAY[''job.made''])') LIKE '42501%'
    AND pg_temp.t_run('r_ai', NULL, 'carbon', 'SELECT * FROM outbox_take(''x'', ARRAY[''job.made''])') LIKE '42501%', 'role');
  PERFORM pg_temp.t_check('outbox: only the jobs part may set an event aside',
    pg_temp.t_run('r_user', 'u_cb_recruiter_khanh', NULL, 'SELECT outbox_fail(''x'', 1, ''c'', 5)') LIKE '42501%', 'role');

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

  -- an event stored in this still-open transaction is not given: its transaction has not finished
  PERFORM pg_temp.t_as('r_user', 'u_cb_recruiter_khanh', NULL);
  PERFORM event_add('link.taken_back', '{}', pg_temp.id('t:job_cb_td_teller'));
  RESET ROLE;
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_new', ARRAY['link.taken_back'], 100, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: an event of a transaction still open is not given', n = 0, n::text);
END $$;

-- the transaction above has ended (its events take the number of a finished one): its event is given once, and only once
ALTER TABLE events DISABLE TRIGGER USER;
UPDATE events SET tx = '1' WHERE tx = pg_current_xact_id();
ALTER TABLE events ENABLE TRIGGER USER;
DO $$
DECLARE n int; m int;
BEGIN
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_new', ARRAY['link.taken_back'], 100, true);
  SELECT count(*) INTO m FROM outbox_take('t_new', ARRAY['link.taken_back'], 100, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: the event is given once its transaction has ended, and only once', n = 1 AND m = 0, n || ' ' || m);
  -- the cursor moves past events of other names, and the limit holds
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_limit', ARRAY['link.made', 'link.taken_back', 'job.made'], 1, true);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: the limit counts events looked at, matching or not', n <= 1, n::text);
END $$;

-- A long transaction (an unpack) holds back every event after it, and nothing is skipped when it commits (gate 3, next 3).
-- F, a short transaction (number 9000001), is committed while L (9000000) is still open: a horizon of 9000000 is what
-- pg_snapshot_xmin gives then. The event of L is stored after F's, with a higher id and an older transaction number.
DO $$
DECLARE n int; got text; more int; ids bigint[];
BEGIN
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_long', ARRAY['link.made'], 1000, true, '9000000');   -- the old events pass
  RESET ROLE;
  INSERT INTO events (name, actor_kind, actor_role, tx) VALUES ('link.made', 'system', 't', '9000001');
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_long', ARRAY['link.made'], 100, true, '9000000');
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: while an older transaction is open, a younger committed event is not given', n = 0, n::text);
  INSERT INTO events (name, actor_kind, actor_role, tx) VALUES ('link.made', 'system', 't', '9000000');
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT array_agg(o.id ORDER BY o.id) INTO ids FROM outbox_take('t_long', ARRAY['link.made'], 100, true, '9000002') o;
  SELECT count(*) INTO more FROM outbox_take('t_long', ARRAY['link.made'], 100, true, '9000002');
  RESET ROLE;
  SELECT string_agg(e.tx::text, ',' ORDER BY e.tx, e.id) INTO got FROM events e WHERE e.id = ANY (ids);
  PERFORM pg_temp.t_check('outbox: once the long transaction has committed both events come, the older transaction first',
    got = '9000000,9000001' AND more = 0, coalesce(got, 'none') || ' / ' || more);
END $$;

-- An event a listener fails on is tried again, then set aside with a code; the cursor moves past it
DO $$
DECLARE ev bigint; a boolean; b boolean; c boolean; n int; st int;
BEGIN
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_fail', ARRAY['link.made'], 1000, true, '9000009');
  RESET ROLE;
  INSERT INTO events (name, actor_kind, actor_role, tx) VALUES ('link.made', 'system', 't', '9000010') RETURNING id INTO ev;
  PERFORM pg_temp.t_as('r_jobs', NULL, NULL);
  SELECT count(*) INTO n FROM outbox_take('t_fail', ARRAY['link.made'], 100, true, '9000011');
  a := outbox_fail('t_fail', ev, 'boom', 3);
  b := outbox_fail('t_fail', ev, 'boom', 3);
  c := outbox_fail('t_fail', ev, 'boom', 3);
  RESET ROLE;
  PERFORM pg_temp.t_check('outbox: a failing event is set aside at the third try, not before', NOT a AND NOT b AND c, a::text || b::text || c::text);
  PERFORM pg_temp.t_check('outbox: the set-aside event keeps its code',
    (SELECT set_aside AND tries = 3 AND code = 'boom' FROM outbox_failures WHERE listener = 't_fail' AND event_id = ev), 'row');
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
