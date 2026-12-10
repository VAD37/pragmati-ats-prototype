-- Per-session telemetry quotas and the pilot audit log.
DO $$
DECLARE
  rule_ok boolean; other_ok boolean; within_limit boolean; stale_ok boolean; ui_row bigint;
BEGIN
  PERFORM session_start('u_cb_recruiter_khanh', 'quota-a');
  PERFORM session_start('u_cb_recruiter_khanh', 'quota-b');
  UPDATE sessions SET telemetry_at = array_fill(now(), ARRAY[118])
   WHERE token_hash = 'quota-a';
  PERFORM pg_temp.t_as('r_user', 'u_cb_recruiter_khanh', NULL);
  rule_ok := telemetry_accept('quota-a', 3);
  within_limit := telemetry_accept('quota-a', 2);
  other_ok := telemetry_accept('quota-b', 25);
  ui_row := event_add('ui.event', '{"event":"band.viewed","flow":"silico_screening","step":"4_band"}');
  RESET ROLE;
  PERFORM pg_temp.t_check('telemetry: a refused batch consumes no slots, a second session has its own quota',
    NOT rule_ok AND within_limit AND other_ok, NULL);

  UPDATE sessions SET telemetry_at = array_fill(now() - interval '61 seconds', ARRAY[120])
   WHERE token_hash = 'quota-a';
  PERFORM pg_temp.t_as('r_user', 'u_cb_recruiter_khanh', NULL);
  stale_ok := telemetry_accept('quota-a', 25);
  RESET ROLE;
  PERFORM pg_temp.t_check('telemetry: expired slots become available on the next submission',
    stale_ok AND (SELECT cardinality(telemetry_at) FROM sessions WHERE token_hash = 'quota-a') = 25, NULL);

  PERFORM pg_temp.t_as('r_user', 'u_si_recruiter_eu', NULL);
  other_ok := telemetry_accept('quota-a', 1);
  RESET ROLE;
  PERFORM pg_temp.t_check('telemetry: another user cannot consume this session quota', other_ok IS NULL, NULL);

  PERFORM session_end('quota-a');
  BEGIN
    DELETE FROM events WHERE id = ui_row;
    PERFORM pg_temp.t_check('telemetry: ending the session preserves its append-only UI events', false, 'deleted');
  EXCEPTION WHEN insufficient_privilege THEN
    PERFORM pg_temp.t_check('telemetry: ending the session preserves its append-only UI events',
      EXISTS (SELECT 1 FROM events WHERE id = ui_row), NULL);
  END;
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('telemetry block ran to the end', false, SQLERRM);
END $$;
