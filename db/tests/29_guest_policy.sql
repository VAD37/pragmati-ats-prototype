-- A link already open follows the client's current redaction policy and the CV's current mask.
DO $$
DECLARE l links; sv shared_views; tok text; n int; t text; old_policy jsonb;
BEGIN
  SELECT * INTO STRICT l FROM links WHERE id = pg_temp.id('t:link_cb');
  SELECT * INTO STRICT sv FROM shared_views WHERE application_id = pg_temp.id('t:a1') AND level = l.level;
  SELECT value INTO STRICT old_policy FROM settings WHERE client_id = l.client_id AND key = 'level_hides';
  PERFORM pg_temp.t_as(NULL, NULL, NULL);
  PERFORM set_config('app.link_id', l.id::text, true);
  SELECT token INTO STRICT tok FROM _guest_list(l) WHERE application_id = sv.application_id;

  UPDATE settings SET value = jsonb_set(value, ARRAY[l.level], (value -> l.level) || '"name"'::jsonb)
   WHERE client_id = l.client_id AND key = 'level_hides';
  SET LOCAL ROLE r_guest;
  SELECT count(*) INTO n FROM guest_shortlist() WHERE token = tok;
  RESET ROLE;
  PERFORM pg_temp.t_check('guest policy: adding name to the hidden fields withdraws the card on an open link', n = 0, n::text);
  FOREACH t IN ARRAY ARRAY['guest_person(' || quote_literal(tok) || ')',
                           'guest_page(' || quote_literal(tok) || ', 1)',
                           'guest_answer(' || quote_literal(tok) || ', ''hold'', NULL)'] LOOP
    BEGIN
      SET LOCAL ROLE r_guest;
      EXECUTE 'SELECT * FROM ' || t;
      RESET ROLE;
      PERFORM pg_temp.t_check('guest policy: stale ' || split_part(t, '(', 1), false, 'returned');
    EXCEPTION WHEN no_data_found THEN
      RESET ROLE;
      PERFORM pg_temp.t_check('guest policy: stale ' || split_part(t, '(', 1), true, SQLSTATE);
    END;
  END LOOP;
  UPDATE settings SET value = old_policy WHERE client_id = l.client_id AND key = 'level_hides';

  UPDATE cv_masked SET created_at = sv.mask_created_at + interval '1 second' WHERE cv_id = sv.cv_id;
  SET LOCAL ROLE r_guest;
  SELECT count(*) INTO n FROM guest_shortlist() WHERE token = tok;
  RESET ROLE;
  PERFORM pg_temp.t_check('guest policy: replacing a mask withdraws its previous view even at the same version', n = 0, n::text);
  UPDATE cv_masked SET created_at = sv.mask_created_at WHERE cv_id = sv.cv_id;
  SET LOCAL ROLE r_guest;
  SELECT count(*) INTO n FROM guest_shortlist() WHERE token = tok;
  RESET ROLE;
  PERFORM pg_temp.t_check('guest policy: the current mask and policy show the card', n = 1, n::text);
  PERFORM set_config('app.link_id', '', true);
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM pg_temp.t_check('guest policy block ran to the end', false, SQLERRM);
END $$;
