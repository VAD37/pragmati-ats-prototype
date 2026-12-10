-- db/schema.sql: everything in schema public, built from nothing.
-- Contract: .agents/docs/architecture/tables.md. PostgreSQL 15. Plain SQL, no psql commands.
-- Run as the owner login (ats). Safe to run again: it drops and rebuilds public.
-- No passwords here: init sets them with ALTER ROLE ... PASSWORD.
-- The keep schema is db/keep.sql. Run it after this file, every time.

SET client_min_messages = warning;

-- ---------------------------------------------------------------------------
-- 1. Roles (cluster-wide, made once, never dropped)
-- ---------------------------------------------------------------------------
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['r_gate','r_user','r_guest','r_jobs','r_ai','r_module'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', r);
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_login') THEN
    CREATE ROLE app_login LOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jobs_login') THEN
    CREATE ROLE jobs_login LOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_login') THEN
    CREATE ROLE ai_login LOGIN NOINHERIT;
  END IF;
END $$;

-- A login has no rights of its own (NOINHERIT): it must SET ROLE first.
ALTER ROLE app_login LOGIN NOINHERIT;
ALTER ROLE jobs_login LOGIN NOINHERIT;
ALTER ROLE ai_login LOGIN NOINHERIT;
DO $$                                   -- the api may not become background work (round 002)
BEGIN
  IF pg_has_role('app_login', 'r_jobs', 'MEMBER') THEN REVOKE r_jobs FROM app_login; END IF;
END $$;
GRANT r_gate, r_user, r_guest, r_module TO app_login;
GRANT r_jobs TO jobs_login;
GRANT r_ai TO ai_login;

-- ---------------------------------------------------------------------------
-- 2. The schema
-- ---------------------------------------------------------------------------
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO r_gate, r_user, r_guest, r_jobs, r_ai, r_module;

SET search_path = public;

-- ---------------------------------------------------------------------------
-- 3. Facts of the transaction (set by app/core/db.py with set_config(..., true))
--    app.client_id, app.user_id, app.role, app.unit_ids, app.pay_rank, app.link_id
-- ---------------------------------------------------------------------------
CREATE FUNCTION ctx_client() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.client_id', true), '')::uuid $$;

CREATE FUNCTION ctx_user() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION ctx_role() RETURNS text LANGUAGE sql STABLE AS
$$ SELECT coalesce(current_setting('app.role', true), '') $$;

-- app.unit_ids: uuids separated by commas, braces allowed ("{a,b}" or "a,b").
CREATE FUNCTION ctx_units() RETURNS uuid[] LANGUAGE sql STABLE AS
$$ SELECT coalesce(
     regexp_split_to_array(nullif(btrim(coalesce(current_setting('app.unit_ids', true), ''), '{} '), ''), '\s*,\s*')::uuid[],
     '{}'::uuid[]) $$;

-- app.pay_rank: the user's top pay rank. Empty: only jobs with no pay rank are seen.
CREATE FUNCTION ctx_pay() RETURNS int LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.pay_rank', true), '')::int $$;

CREATE FUNCTION ctx_link() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.link_id', true), '')::uuid $$;

-- ---------------------------------------------------------------------------
-- 4. Tables
-- ---------------------------------------------------------------------------

-- Who (seeded)
CREATE TABLE clients (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  module      text NOT NULL,
  key_salt    text NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE units (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code        text NOT NULL,
  name        text NOT NULL,
  kind        text NOT NULL CHECK (kind ~ '^[a-z][a-z0-9_]{0,39}$'),   -- a word of the client's setting unit_kinds
  parent_id   uuid,                                                    -- the unit this one sits under, or null
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, code),
  UNIQUE (id, client_id),
  CHECK (parent_id IS NULL OR parent_id <> id),
  FOREIGN KEY (parent_id, client_id) REFERENCES units(id, client_id) ON DELETE SET NULL (parent_id)
);
CREATE INDEX units_parent ON units (parent_id);

CREATE TABLE pay_bands (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code        text NOT NULL,
  name        text NOT NULL,
  rank        int  NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, code),
  UNIQUE (client_id, rank)
);

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code          text NOT NULL UNIQUE,
  name          text NOT NULL,
  role          text NOT NULL CHECK (role ~ '^[a-z][a-z0-9_]{0,39}$'),   -- a label only: no right hangs on it
  title         text,
  pay_top_rank  int,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id)
);

CREATE TABLE user_units (
  user_id     uuid NOT NULL,
  unit_id     uuid NOT NULL,
  client_id   uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, unit_id),
  FOREIGN KEY (user_id, client_id) REFERENCES users(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (unit_id, client_id) REFERENCES units(id, client_id) ON DELETE CASCADE
);

CREATE TABLE sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL,
  client_id     uuid NOT NULL,
  token_hash    text NOT NULL UNIQUE,
  telemetry_at  timestamptz[] NOT NULL DEFAULT '{}',
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, client_id) REFERENCES users(id, client_id) ON DELETE CASCADE
);

CREATE TABLE settings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  key         text NOT NULL,
  value       jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, key)
);

CREATE TABLE sources (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('job_board','referral','other')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, name),
  UNIQUE (id, client_id)
);

CREATE TABLE reviewers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  unit_id       uuid,                                                    -- the unit this person signs for, or null
  label         text NOT NULL,
  role          text NOT NULL CHECK (role ~ '^[a-z][a-z0-9_]{0,39}$'),   -- a word of the client's setting reviewer_roles
  mock_address  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  FOREIGN KEY (unit_id, client_id) REFERENCES units(id, client_id) ON DELETE SET NULL (unit_id)
);

-- Who checks a unit's shortlists: in what order (step; the same step means together) and what each one sees.
CREATE TABLE review_routes (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  unit_id      uuid NOT NULL,
  step         int  NOT NULL CHECK (step >= 1),
  reviewer_id  uuid NOT NULL,
  level        text NOT NULL CHECK (level IN ('anonymous','masked')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, step, reviewer_id),
  FOREIGN KEY (unit_id, client_id)     REFERENCES units(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (reviewer_id, client_id) REFERENCES reviewers(id, client_id) ON DELETE CASCADE
);

-- Jobs
CREATE TABLE jobs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  unit_id         uuid NOT NULL,
  external_ref    text CHECK (length(external_ref) <= 80),   -- this job's id in the client's own system, or null
  title           text NOT NULL CHECK (length(title) <= 80),
  level           text,
  place           text,
  pay_band        text,
  pay_rank        int,
  made_from       text NOT NULL CHECK (made_from IN ('template','text','file')),
  template_id     uuid REFERENCES jobs(id) ON DELETE SET NULL,
  is_template     boolean NOT NULL DEFAULT false,
  status          text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','confirmed','closed')),
  nice_half       numeric NOT NULL DEFAULT 0.5 CHECK (nice_half >= 0 AND nice_half <= 1),
  confirmed_by    uuid REFERENCES users(id) ON DELETE SET NULL,
  confirmed_role  text,
  confirmed_at    timestamptz,
  made_by         uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  FOREIGN KEY (unit_id, client_id) REFERENCES units(id, client_id)
);
CREATE INDEX jobs_client_unit ON jobs (client_id, unit_id);

CREATE TABLE job_texts (
  job_id            uuid PRIMARY KEY,
  client_id         uuid NOT NULL,
  source_text       text NOT NULL DEFAULT '',
  source_text_hash  text,
  pending_file_id   uuid,    -- the current job-file upload, cleared when extraction commits
  draft_work_id     bigint,  -- the AI draft whose result may update these criteria
  criteria_state    text NOT NULL DEFAULT 'none' CHECK (criteria_state IN ('none','drafting','drafted','failed')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (job_id, client_id) REFERENCES jobs(id, client_id) ON DELETE CASCADE
);
CREATE INDEX job_texts_hash ON job_texts (client_id, source_text_hash);

CREATE TABLE criteria (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL,
  job_id      uuid NOT NULL,
  position    int  NOT NULL,
  must        boolean NOT NULL DEFAULT false,
  kind        text NOT NULL CHECK (kind IN ('skill','years','certificate','language','field')),
  tag         text NOT NULL,
  any_of      text[] NOT NULL DEFAULT '{}',
  level       text NOT NULL DEFAULT '',
  text        text NOT NULL CHECK (length(text) <= 90),
  drafted_by  text NOT NULL CHECK (drafted_by IN ('ai','person')),
  edited      boolean NOT NULL DEFAULT false,
  ai_draft    jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (job_id, client_id) REFERENCES jobs(id, client_id) ON DELETE CASCADE
);
CREATE INDEX criteria_job ON criteria (job_id, position);

-- Runs (before CVs: a CV names its run)
CREATE TABLE runs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('upload','rescreen','reapply','golden','eval')),
  job_id       uuid,
  unit_id      uuid,
  source_id    uuid,
  consent_at   timestamptz,
  consent_basis text CHECK (consent_basis IN ('stated','source_default')),  -- where the time came from; NULL with no time
  stage        text NOT NULL DEFAULT 'receiving' CHECK (stage IN ('receiving','received','read','identity_hidden','screened','done')),
  status       text NOT NULL DEFAULT 'running' CHECK (status IN ('running','done','failed','stopped')),
  total        int NOT NULL DEFAULT 0,
  closed_at    timestamptz,
  received_at  timestamptz,
  read_at      timestamptz,
  hidden_at    timestamptz,
  screened_at  timestamptz,
  done_at      timestamptz,
  made_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  by_role      text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  FOREIGN KEY (job_id, client_id)    REFERENCES jobs(id, client_id)    ON DELETE SET NULL (job_id),
  FOREIGN KEY (unit_id, client_id)   REFERENCES units(id, client_id)   ON DELETE SET NULL (unit_id),
  FOREIGN KEY (source_id, client_id) REFERENCES sources(id, client_id) ON DELETE SET NULL (source_id)
);
CREATE INDEX runs_client_created ON runs (client_id, created_at DESC);

CREATE TABLE run_uploads (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id       uuid NOT NULL,
  client_id    uuid NOT NULL,
  seq          int NOT NULL,
  spool_name   text,
  file_name    text,              -- only until unpack has run; then null
  bytes_size   bigint,
  accept_ms    int,
  state        text NOT NULL DEFAULT 'spooled' CHECK (state IN ('spooled','unpacked','refused')),
  refuse_code  text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, seq),
  FOREIGN KEY (run_id, client_id) REFERENCES runs(id, client_id) ON DELETE CASCADE
);

-- People
CREATE TABLE persons (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  event_key       uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  name            text,
  email           text,
  phone           text,
  provisional     boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id)
);
CREATE INDEX persons_client ON persons (client_id);

-- Who may see a person. No rows: every user of the client (under the rank rule). Rows: only users with one of
-- these units. Written by restrict_person only.
CREATE TABLE person_scopes (
  person_id   uuid NOT NULL,
  unit_id     uuid NOT NULL,
  client_id   uuid NOT NULL,
  reason      text CHECK (reason ~ '^[a-z][a-z0-9_]{0,39}$'),
  set_by      text NOT NULL CHECK (set_by IN ('user','module')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (person_id, unit_id),
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (unit_id, client_id)   REFERENCES units(id, client_id)   ON DELETE CASCADE
);
CREATE INDEX person_scopes_unit ON person_scopes (unit_id);

CREATE TABLE person_keys (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL,
  person_id   uuid NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('email','phone')),
  key_hash    text NOT NULL,
  no_merge    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (person_id, kind, key_hash),
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX person_keys_lookup ON person_keys (client_id, kind, key_hash);

-- CVs
CREATE TABLE cvs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL,
  person_id    uuid NOT NULL,
  event_key    uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  file_hash    text NOT NULL,
  file_name    text,
  file_kind    text NOT NULL CHECK (file_kind IN ('pdf','docx','text')),
  bytes_size   bigint,
  pages_total  int,
  pages_read   int,
  source_id    uuid,
  consent_at   timestamptz,
  consent_basis text CHECK (consent_basis IN ('stated','source_default')),
  run_id       uuid REFERENCES runs(id) ON DELETE SET NULL,
  state        text NOT NULL DEFAULT 'received' CHECK (state IN ('received','read','identity_hidden','profiled','failed')),
  fail_code    text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, file_hash),
  UNIQUE (id, client_id),
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (source_id, client_id) REFERENCES sources(id, client_id) ON DELETE SET NULL (source_id)
);
CREATE INDEX cvs_person ON cvs (person_id);
CREATE INDEX cvs_client_created ON cvs (client_id, created_at DESC);

CREATE TABLE person_sources (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL,
  person_id   uuid NOT NULL,
  cv_id       uuid,
  source_id   uuid,
  run_id      uuid REFERENCES runs(id) ON DELETE SET NULL,
  consent_at  timestamptz,
  consent_basis text CHECK (consent_basis IN ('stated','source_default')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (source_id, client_id) REFERENCES sources(id, client_id) ON DELETE SET NULL (source_id)
);
CREATE INDEX person_sources_person ON person_sources (person_id);

CREATE TABLE cv_files (
  cv_id       uuid PRIMARY KEY,
  client_id   uuid NOT NULL,
  person_id   uuid NOT NULL,
  bytes       bytea NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_files_person ON cv_files (person_id);

CREATE TABLE cv_pages (
  cv_id           uuid NOT NULL,
  page            int  NOT NULL,
  client_id       uuid NOT NULL,
  person_id       uuid NOT NULL,
  status          text NOT NULL CHECK (status IN ('text','image','unreadable_font')),
  lines           int,
  hidden_dropped  int NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cv_id, page),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_pages_person ON cv_pages (person_id);

CREATE TABLE cv_text (
  cv_id       uuid NOT NULL,
  page        int  NOT NULL,
  line        int  NOT NULL,
  client_id   uuid NOT NULL,
  person_id   uuid NOT NULL,
  text        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cv_id, page, line),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_text_person ON cv_text (person_id);

CREATE TABLE mask_spans (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cv_id            uuid NOT NULL,
  page             int  NOT NULL,
  line             int  NOT NULL,
  start            int  NOT NULL,
  len              int  NOT NULL,
  client_id        uuid NOT NULL,
  person_id        uuid NOT NULL,
  kind             text NOT NULL CHECK (kind IN ('name','email','phone','id_number','link','address','birth_date','pay','employer')),
  found_by         text,
  employer_kind    text,
  masking_version  text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX mask_spans_cv ON mask_spans (cv_id);
CREATE INDEX mask_spans_person ON mask_spans (person_id);

CREATE TABLE cv_masked (
  cv_id            uuid PRIMARY KEY,
  client_id        uuid NOT NULL,
  person_id        uuid NOT NULL,
  masking_version  text,
  text_hash        text,
  scan_ok          boolean NOT NULL DEFAULT false,
  counts           jsonb,
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_masked_person ON cv_masked (person_id);

CREATE TABLE cv_masked_lines (
  cv_id       uuid NOT NULL,
  page        int  NOT NULL,
  line        int  NOT NULL,
  client_id   uuid NOT NULL,
  person_id   uuid NOT NULL,
  line_id     text NOT NULL,
  text        text NOT NULL,
  held_back   boolean NOT NULL DEFAULT false,
  ai_visible  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (cv_id, page, line),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_masked_lines_person ON cv_masked_lines (person_id);

-- The link between one CV and one job
CREATE TABLE applications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL,
  job_id          uuid NOT NULL,
  cv_id           uuid NOT NULL,
  person_id       uuid NOT NULL,
  status          text NOT NULL DEFAULT 'new' CHECK (status IN ('new','screened','in_review','moved_on','rejected','withdrawn')),
  band            text CHECK (band IN ('strong','good','partial','low')),
  order_key       numeric[],
  missing_musts   int,
  not_checked     int,
  rule_version    text,
  ai_status       text CHECK (ai_status IN ('completed', 'unavailable', 'skipped', 'unknown')),
  ats_advisory    jsonb,
  CHECK (ai_status IS NULL OR ai_status = 'completed' OR (band IS NULL AND order_key IS NULL)),
  scored_at       timestamptz,
  person_band     text CHECK (person_band IN ('strong','good','partial','low')),
  decision        text CHECK (decision IN ('pass','hold','reject')),
  shortlisted     boolean NOT NULL DEFAULT false,
  shortlisted_at  timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, cv_id),
  UNIQUE (id, client_id),
  FOREIGN KEY (job_id, client_id)    REFERENCES jobs(id, client_id)    ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX applications_person ON applications (person_id);
CREATE INDEX applications_cv ON applications (cv_id);

CREATE TABLE verdicts (
  application_id  uuid NOT NULL,
  criterion_id    uuid NOT NULL REFERENCES criteria(id) ON DELETE CASCADE,
  client_id       uuid NOT NULL,
  job_id          uuid NOT NULL,
  cv_id           uuid NOT NULL,
  person_id       uuid NOT NULL,
  result          text NOT NULL CHECK (result IN ('met','likely','partly','not_found','not_checked')),
  lines           text[] NOT NULL DEFAULT '{}',
  reason          text,
  fact_ids        uuid[] NOT NULL DEFAULT '{}',
  rule_version    text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (application_id, criterion_id),
  FOREIGN KEY (application_id, client_id) REFERENCES applications(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id)      REFERENCES persons(id, client_id)      ON DELETE CASCADE
);
CREATE INDEX verdicts_person ON verdicts (person_id);

CREATE TABLE decisions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL,
  application_id  uuid NOT NULL,
  job_id          uuid NOT NULL,
  cv_id           uuid NOT NULL,
  person_id       uuid NOT NULL,
  field           text NOT NULL CHECK (field IN ('band','decision','status')),
  old             text,
  new             text,
  reason          text,
  by_kind         text NOT NULL CHECK (by_kind IN ('user','guest')),
  by_role         text,
  by_user         uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (application_id, client_id) REFERENCES applications(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id)      REFERENCES persons(id, client_id)      ON DELETE CASCADE
);
CREATE INDEX decisions_person ON decisions (person_id);
CREATE INDEX decisions_application ON decisions (application_id);

-- Notes and tags
CREATE TABLE notes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  unit_id         uuid NOT NULL,
  target_kind    text NOT NULL CHECK (target_kind IN ('person','cv','job','application')),
  person_id       uuid,
  cv_id           uuid,
  job_id          uuid,
  application_id  uuid,
  body            text NOT NULL,
  by_user         uuid,
  by_role         text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (target_kind <> 'job'         OR job_id IS NOT NULL),
  CHECK (target_kind <> 'person'      OR person_id IS NOT NULL),
  CHECK (target_kind <> 'cv'          OR (cv_id IS NOT NULL AND person_id IS NOT NULL)),
  CHECK (target_kind <> 'application' OR (application_id IS NOT NULL AND person_id IS NOT NULL AND job_id IS NOT NULL)),
  FOREIGN KEY (unit_id, client_id)        REFERENCES units(id, client_id),
  FOREIGN KEY (person_id, client_id)      REFERENCES persons(id, client_id)      ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)          REFERENCES cvs(id, client_id)          ON DELETE CASCADE,
  FOREIGN KEY (job_id, client_id)         REFERENCES jobs(id, client_id)         ON DELETE CASCADE,
  FOREIGN KEY (application_id, client_id) REFERENCES applications(id, client_id) ON DELETE CASCADE
);
CREATE INDEX notes_person ON notes (person_id);
CREATE INDEX notes_job ON notes (job_id);

CREATE TABLE tags (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, name),
  UNIQUE (id, client_id)
);

CREATE TABLE tag_links (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL,
  unit_id         uuid NOT NULL,
  tag_id         uuid NOT NULL,
  target_kind     text NOT NULL CHECK (target_kind IN ('person','cv','job','application')),
  person_id       uuid,
  cv_id           uuid,
  job_id          uuid,
  application_id  uuid,
  by_user         uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (target_kind <> 'job'         OR job_id IS NOT NULL),
  CHECK (target_kind <> 'person'      OR person_id IS NOT NULL),
  CHECK (target_kind <> 'cv'          OR (cv_id IS NOT NULL AND person_id IS NOT NULL)),
  CHECK (target_kind <> 'application' OR (application_id IS NOT NULL AND person_id IS NOT NULL AND job_id IS NOT NULL)),
  FOREIGN KEY (unit_id, client_id)        REFERENCES units(id, client_id),
  FOREIGN KEY (tag_id, client_id)         REFERENCES tags(id, client_id)         ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id)      REFERENCES persons(id, client_id)      ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)          REFERENCES cvs(id, client_id)          ON DELETE CASCADE,
  FOREIGN KEY (job_id, client_id)         REFERENCES jobs(id, client_id)         ON DELETE CASCADE,
  FOREIGN KEY (application_id, client_id) REFERENCES applications(id, client_id) ON DELETE CASCADE
);
CREATE INDEX tag_links_person ON tag_links (person_id);

-- Sharing
CREATE TABLE links (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id        uuid NOT NULL,
  job_id           uuid NOT NULL,
  level            text NOT NULL CHECK (level IN ('anonymous','masked','original')),
  reviewer_id      uuid,
  reviewer_role    text NOT NULL,                             -- the reviewer's role when the link was made
  code_hash        text NOT NULL UNIQUE,
  pw_hash          text NOT NULL,
  pw_salt          text NOT NULL,
  wrong_tries      int NOT NULL DEFAULT 0,
  people_key       bytea NOT NULL DEFAULT uuid_send(gen_random_uuid()),
  state            text NOT NULL DEFAULT 'live' CHECK (state IN ('live','locked','taken_back')),
  sent_at          timestamptz NOT NULL DEFAULT now(),
  ends_at          timestamptz NOT NULL,
  first_opened_at  timestamptz,
  taken_back_at    timestamptz,
  confirmed_at     timestamptz,
  made_by          uuid REFERENCES users(id) ON DELETE SET NULL,
  sender_box       text,                                      -- the sender's mock message box: where notices go (not readable by a user)
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id),
  FOREIGN KEY (job_id, client_id)      REFERENCES jobs(id, client_id)      ON DELETE CASCADE,
  FOREIGN KEY (reviewer_id, client_id) REFERENCES reviewers(id, client_id) ON DELETE SET NULL (reviewer_id)
);

CREATE TABLE guest_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id       uuid NOT NULL,
  client_id     uuid NOT NULL,
  token_hash    text NOT NULL UNIQUE,
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (link_id, client_id) REFERENCES links(id, client_id) ON DELETE CASCADE
);

CREATE TABLE shared_views (
  application_id   uuid NOT NULL,
  level            text NOT NULL CHECK (level IN ('anonymous','masked','original')),
  client_id        uuid NOT NULL,
  job_id           uuid NOT NULL,
  cv_id            uuid NOT NULL,
  person_id        uuid NOT NULL,
  label            text,
  card             jsonb,
  body             jsonb,
  results          jsonb,
  counts           jsonb,
  masking_version  text,
  mask_created_at  timestamptz NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (card IS NULL OR NOT (card ? 'short_line')),
  PRIMARY KEY (application_id, level),
  FOREIGN KEY (application_id, client_id) REFERENCES applications(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id)      REFERENCES persons(id, client_id)      ON DELETE CASCADE
);
CREATE INDEX shared_views_person ON shared_views (person_id);

-- A saved view records every kind it hid in counts, even when the CV had zero matches.
-- Read the current policy and mask at review time, including on links already open.
CREATE VIEW current_shared_views WITH (security_invoker = true) AS
  SELECT sv.* FROM shared_views sv
  JOIN cv_masked m ON m.cv_id = sv.cv_id AND m.person_id = sv.person_id AND m.created_at = sv.mask_created_at
  JOIN settings s ON s.client_id = sv.client_id AND s.key = 'level_hides'
  WHERE to_jsonb(ARRAY(SELECT jsonb_object_keys(sv.counts))) @> (s.value -> sv.level)
    AND (m.scan_ok OR NOT (sv.counts ? 'name'));

-- The CV's pages as a reviewer on a link sees them (round 004): each page of the PDF with identity hidden in place at
-- the view's level, made by the jobs part when the view is made, never when the guest asks. `view_at` is the view's
-- created_at: a view made again makes its pages again (or keeps them when `pages_key` is the same). A page that did
-- not pass the leak check is `withheld` and holds no PNG. No role reads this table: r_jobs writes it and r_guest reads
-- it through functions only.
CREATE TABLE guest_pages (
  application_id  uuid NOT NULL,
  level           text NOT NULL,
  page            int  NOT NULL CHECK (page >= 1),
  client_id       uuid NOT NULL,
  cv_id           uuid NOT NULL,
  person_id       uuid NOT NULL,
  view_at         timestamptz NOT NULL,
  pages_key       text NOT NULL,
  state           text NOT NULL CHECK (state IN ('ready','withheld')),
  reason          text,
  png             bytea,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK ((state = 'ready') = (png IS NOT NULL)),
  PRIMARY KEY (application_id, level, page),
  FOREIGN KEY (application_id, level)    REFERENCES shared_views(application_id, level) ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)         REFERENCES cvs(id, client_id)                  ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id)     REFERENCES persons(id, client_id)              ON DELETE CASCADE
);
CREATE INDEX guest_pages_person ON guest_pages (person_id);
CREATE INDEX guest_pages_cv ON guest_pages (cv_id);

CREATE TABLE link_answers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id         uuid NOT NULL,
  application_id  uuid NOT NULL,
  client_id       uuid NOT NULL,
  job_id          uuid NOT NULL,
  cv_id           uuid NOT NULL,
  person_id       uuid NOT NULL,
  value           text NOT NULL CHECK (value IN ('yes','hold','no')),
  comment         text,
  reviewer_role   text,
  confirmed_at    timestamptz,
  confirmed_by    uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (link_id, application_id),
  FOREIGN KEY (link_id, client_id)        REFERENCES links(id, client_id)        ON DELETE CASCADE,
  FOREIGN KEY (application_id, client_id) REFERENCES applications(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id)      REFERENCES persons(id, client_id)      ON DELETE CASCADE
);
CREATE INDEX link_answers_person ON link_answers (person_id);

-- The feed (DONE default 73): what happened lately, made from stored events by the outbox listener `feed`.
-- It holds ids, a kind and the event's own details (no personal data, events.md). Read by a user through the
-- same row filters as events.
CREATE TABLE notifications (
  id          bigserial PRIMARY KEY,
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  unit_id     uuid,
  job_id      uuid,
  run_id      uuid,
  link_id     uuid,
  event_id    bigint NOT NULL UNIQUE,
  kind        text NOT NULL CHECK (kind ~ '^[a-z_]{1,40}$'),
  at          timestamptz NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_client ON notifications (client_id, id DESC);

-- How far a user has looked at the feed (the bell's count).
CREATE TABLE notification_seen (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  client_id  uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  seen_upto  bigint NOT NULL DEFAULT 0
);

-- The outbox: one cursor per listener over the events table (app/core/outbox.py). Functions only.
CREATE TABLE outbox_cursors (
  listener       text PRIMARY KEY,
  last_event_id  bigint NOT NULL DEFAULT 0,
  last_tx        xid8 NOT NULL DEFAULT '0',   -- the cursor is the pair (last_tx, last_event_id)
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- An event a listener failed on. It is tried again up to a bound; then it is set aside (the cursor moves past it)
-- with a code, and the operations page shows it. Functions only.
CREATE TABLE outbox_failures (
  listener   text NOT NULL,
  event_id   bigint NOT NULL,
  tries      int NOT NULL DEFAULT 0,
  code       text NOT NULL,
  set_aside  boolean NOT NULL DEFAULT false,
  at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listener, event_id)
);

-- Runs and work
CREATE TABLE run_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id      uuid NOT NULL,
  client_id   uuid NOT NULL,
  no          int NOT NULL,
  upload_id   uuid REFERENCES run_uploads(id) ON DELETE SET NULL,
  cv_id       uuid REFERENCES cvs(id) ON DELETE SET NULL,
  stage       text NOT NULL DEFAULT 'receiving' CHECK (stage IN ('receiving','received','read','identity_hidden','screened','done')),
  outcome     text CHECK (outcome IN ('ok','skipped_duplicate','already_held','failed','refused')),
  fail_code   text,
  file_kind   text,
  bytes_size  bigint,
  pages       int,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, no),
  FOREIGN KEY (run_id, client_id) REFERENCES runs(id, client_id) ON DELETE CASCADE
);
CREATE INDEX run_items_cv ON run_items (cv_id);

CREATE TABLE work (
  id               bigserial PRIMARY KEY,
  client_id        uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind             text NOT NULL,
  key              text NOT NULL,
  payload          jsonb NOT NULL DEFAULT '{}',
  run_id           uuid REFERENCES runs(id) ON DELETE SET NULL,
  state            text NOT NULL DEFAULT 'ready' CHECK (state IN ('ready','running','done','failed')),
  attempts         int NOT NULL DEFAULT 0,
  run_after        timestamptz NOT NULL DEFAULT now(),
  locked_by        text,
  locked_until     timestamptz,
  last_error_code  text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, key)
);
CREATE INDEX work_ready ON work (state, run_after) WHERE state IN ('ready','running');

CREATE TABLE recent_views (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL,
  user_id      uuid NOT NULL,
  target_kind  text NOT NULL CHECK (target_kind IN ('cv','job')),
  cv_id        uuid,
  person_id    uuid,
  job_id       uuid,
  at           timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (target_kind <> 'cv'  OR (cv_id IS NOT NULL AND person_id IS NOT NULL)),
  CHECK (target_kind <> 'job' OR job_id IS NOT NULL),
  FOREIGN KEY (user_id, client_id)   REFERENCES users(id, client_id)   ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (job_id, client_id)    REFERENCES jobs(id, client_id)    ON DELETE CASCADE
);
CREATE UNIQUE INDEX recent_views_one ON recent_views (user_id, target_kind, coalesce(cv_id, job_id));
CREATE INDEX recent_views_person ON recent_views (person_id);

-- AI results
CREATE TABLE skill_tags (
  client_id     uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  list_version  int  NOT NULL,
  tag_id        text NOT NULL,
  kind          text NOT NULL,
  names         text[] NOT NULL DEFAULT '{}',
  implies       text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, list_version, tag_id)
);

CREATE TABLE cv_reads (
  cv_id              uuid PRIMARY KEY,
  client_id          uuid NOT NULL,
  person_id          uuid NOT NULL,
  model              text,
  prompt_version     text,
  tag_list_version   int,
  masking_version    text,
  read_at            timestamptz,
  usage_id           uuid,
  call_id            text,
  instruction_lines  text[] NOT NULL DEFAULT '{}',
  card               jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_reads_person ON cv_reads (person_id);

-- start_ym and end_ym: "start" and "end" in tables.md; "end" is a reserved word.
CREATE TABLE cv_roles (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      uuid NOT NULL,
  person_id      uuid NOT NULL,
  cv_id          uuid NOT NULL,
  title          text,
  employer_kind  text,
  start_ym       text,
  end_ym         text,
  tags           text[] NOT NULL DEFAULT '{}',
  lines          text[] NOT NULL DEFAULT '{}',
  source         text NOT NULL CHECK (source IN ('read','judge')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX cv_roles_cv ON cv_roles (cv_id);
CREATE INDEX cv_roles_person ON cv_roles (person_id);

CREATE TABLE facts (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id                  uuid NOT NULL,
  person_id                  uuid NOT NULL,
  cv_id                      uuid NOT NULL,
  kind                       text NOT NULL CHECK (kind IN ('skill','certificate','language','field')),
  tag                        text NOT NULL,
  status                     text NOT NULL CHECK (status IN ('found','not_found')),
  judged                     text CHECK (judged IN ('met','partly','not_found')),
  level                      text,
  lines                      text[] NOT NULL DEFAULT '{}',
  source                     text NOT NULL CHECK (source IN ('read','judge')),
  asked_at_tag_list_version  int,
  call_id                    text,
  prompt_version             text,
  model                      text,
  tag_list_version           int,
  masking_version            text,
  flagged                    boolean NOT NULL DEFAULT false,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE,
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX facts_cv ON facts (cv_id);
CREATE INDEX facts_person ON facts (person_id);
CREATE INDEX facts_tag ON facts (client_id, tag);

CREATE TABLE overrules (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  person_id     uuid,
  cv_id         uuid,
  target_table  text NOT NULL,
  target_id     text NOT NULL,
  field         text NOT NULL,
  ai_value      jsonb,
  person_value  jsonb,
  reason        text,
  by_user       uuid,
  by_role       text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE,
  FOREIGN KEY (cv_id, client_id)     REFERENCES cvs(id, client_id)     ON DELETE CASCADE
);
CREATE INDEX overrules_person ON overrules (person_id);

-- What happened
CREATE TABLE events (
  id           bigserial PRIMARY KEY,
  at           timestamptz NOT NULL DEFAULT now(),
  client_id    uuid REFERENCES clients(id) ON DELETE CASCADE,   -- null only for link.refused on an unknown code
  unit_id      uuid,
  job_id       uuid,
  run_id       uuid,
  link_id      uuid,
  item_no      int,
  subject_key  uuid,
  name         text NOT NULL,
  stage        text CHECK (stage IN ('received','read','identity_hidden','screened','done')),
  actor_kind   text NOT NULL CHECK (actor_kind IN ('user','guest','system','module')),
  actor_role   text,
  actor_user   uuid,                -- the user who acted; set for every event a user causes (gate 3, 4 Dec)
  details      jsonb NOT NULL DEFAULT '{}',
  created_at   timestamptz NOT NULL DEFAULT now(),
  tx           xid8 NOT NULL DEFAULT pg_current_xact_id(),  -- the transaction that stored it: the outbox reads by it
  CHECK (actor_kind <> 'user' OR actor_user IS NOT NULL),
  FOREIGN KEY (actor_user, client_id) REFERENCES users(id, client_id)
);
CREATE INDEX events_client_at ON events (client_id, at DESC);
CREATE INDEX events_tx_id ON events (tx, id);
CREATE INDEX events_run ON events (run_id) WHERE run_id IS NOT NULL;
CREATE INDEX events_job ON events (job_id) WHERE job_id IS NOT NULL;

CREATE TABLE event_keys (
  name        text NOT NULL,
  key         text NOT NULL,
  type        text NOT NULL CHECK (type IN ('num','bool','code','none')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (name, key)
);

CREATE TABLE erasure_receipts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL DEFAULT now(),
  by_role     text,
  by_user     uuid NOT NULL,       -- the user who erased
  counts      jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (by_user, client_id) REFERENCES users(id, client_id)
);

-- Modules
CREATE TABLE module_data (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module      text NOT NULL,
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  key         text NOT NULL,
  version     int NOT NULL DEFAULT 1,
  data        jsonb NOT NULL DEFAULT '{}',
  person_id   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (module, client_id, key),
  FOREIGN KEY (person_id, client_id) REFERENCES persons(id, client_id) ON DELETE CASCADE
);
CREATE INDEX module_data_person ON module_data (person_id);

-- One row for the build
CREATE TABLE meta (
  id            int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  schema_hash   text,
  keep_hash     text,
  built_at      timestamptz NOT NULL DEFAULT now(),
  seed_version  text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
INSERT INTO meta (id) VALUES (1);

-- ---------------------------------------------------------------------------
-- 5. Event keys, from .agents/docs/architecture/events.md. key '' registers a name with no fields.
-- ---------------------------------------------------------------------------
INSERT INTO event_keys (name, key, type) VALUES
 ('job.made','made_from','code'),
 ('criteria.drafted','count','num'),('criteria.drafted','must_count','num'),('criteria.drafted','reused','bool'),('criteria.drafted','usage_id','code'),
 ('criteria.confirmed','count','num'),('criteria.confirmed','must_count','num'),('criteria.confirmed','edited_count','num'),
 ('run.started','kind','code'),('run.received','kind','code'),('run.received','source_id','code'),('run.received','files','num'),
 ('run.stage_changed','done','num'),('run.stage_changed','total','num'),
 ('cv.read','file_kind','code'),('cv.read','pages_found','num'),('cv.read','pages_read','num'),('cv.read','pages_image','num'),('cv.read','pages_unreadable','num'),('cv.read','hidden_dropped','num'),
 ('cv.failed','fail_code','code'),
 ('run.file_ignored','reason','code'),('run.file_reported','reason','code'),
 ('run.finished','total','num'),('run.finished','ok','num'),('run.finished','skipped','num'),('run.finished','failed','num'),('run.finished','seconds','num'),('run.finished','ai_calls','num'),('run.finished','cost_usd','num'),
 ('upload.refused','reason','code'),('upload.refused','file_kind','code'),('upload.refused','bytes_size','num'),
 ('cv.duplicate_skipped','reason','code'),
 ('person.merged','matched_on','code'),('person.merged','sources','num'),
 ('person.split','','none'),
 ('cv.identity_hidden','name','num'),('cv.identity_hidden','email','num'),('cv.identity_hidden','phone','num'),('cv.identity_hidden','id_number','num'),('cv.identity_hidden','link','num'),('cv.identity_hidden','address','num'),('cv.identity_hidden','birth_date','num'),('cv.identity_hidden','pay','num'),('cv.identity_hidden','employer','num'),('cv.identity_hidden','masking_version','code'),('cv.identity_hidden','scan_ok','bool'),('cv.identity_hidden','held_back','num'),
 ('run.stopped','dropped','num'),
 ('person.name_typed','','none'),
 ('ai.call_blocked','reason','code'),('ai.call_blocked','purpose','code'),
 ('cv.scored','band','code'),('cv.scored','model','code'),('cv.scored','input_tokens','num'),('cv.scored','output_tokens','num'),('cv.scored','cost_usd','num'),('cv.scored','reused','bool'),('cv.scored','judge_calls','num'),('cv.scored','rule_version','code'),
 ('cv.instruction_flagged','lines','num'),('cv.instruction_flagged','by','code'),
 ('ai.call_refused','reason','code'),('ai.call_refused','purpose','code'),
 ('ai.schema_rejected','purpose','code'),('ai.fallback','reason','code'),('ai.fallback','purpose','code'),
 -- client UI events (app/core/telemetry_registry.py): one name, the envelope keys, then every allowed prop key
 ('ui.event','event','code'),('ui.event','flow','code'),('ui.event','step','code'),('ui.event','count','num'),('ui.event','ms','num'),('ui.event','people','num'),('ui.event','position','num'),('ui.event','score','num'),('ui.event','on','bool'),('ui.event','band','code'),('ui.event','level','code'),('ui.event','reason','code'),('ui.event','kind','code'),('ui.event','screen','code'),('ui.event','purpose','code'),('ui.event','job_id','code'),('ui.event','run_id','code'),('ui.event','subject_key','code'),('ui.event','result','code'),
 ('budget.changed','old_usd','num'),('budget.changed','new_usd','num'),
 ('budget.warned','spent_usd','num'),('budget.warned','warn_usd','num'),
 ('list.filtered','keys','code'),('list.filtered','shown','num'),('list.filtered','ai_calls_added','num'),
 ('run.repeated','reused','num'),('run.repeated','new_calls','num'),
 ('golden.stored','pairs','num'),('golden.stored','model','code'),('golden.stored','cost_usd','num'),
 ('eval.started','pairs','num'),
 ('eval.run_stored','round','num'),('eval.run_stored','pairs','num'),('eval.run_stored','same_band','num'),('eval.run_stored','within_one','num'),('eval.run_stored','cost_usd','num'),
 ('application.decided','field','code'),('application.decided','old','code'),('application.decided','new','code'),('application.decided','reason_chars','num'),('application.decided','decision_id','code'),
 ('note.written','target_kind','code'),('note.written','chars','num'),
 ('tag.set','target_kind','code'),('tag.set','tag_id','code'),('tag.set','on','bool'),
 ('access.blocked','reason','code'),('access.blocked','target_kind','code'),
 ('shortlist.changed','on','bool'),('shortlist.changed','count','num'),
 ('share.held','level','code'),('share.held','reason','code'),('share.held','count','num'),
 ('share.pages_made','level','code'),('share.pages_made','ready','num'),('share.pages_made','withheld','num'),
 ('share.view_made','level','code'),('share.view_made','name','num'),('share.view_made','email','num'),('share.view_made','phone','num'),('share.view_made','id_number','num'),('share.view_made','link','num'),('share.view_made','address','num'),('share.view_made','birth_date','num'),('share.view_made','pay','num'),('share.view_made','employer','num'),
 ('link.made','level','code'),('link.made','ends_at','code'),('link.made','reviewer_role','code'),('link.made','people','num'),
 ('message.sent','kind','code'),
 ('link.opened','level','code'),('link.opened','first','bool'),
 ('review.answered','value','code'),('review.answered','comment_chars','num'),
 ('link.wrong_password','tries','num'),
 ('link.refused','reason','code'),
 ('link.taken_back','','none'),
 ('review.confirmed','accepted','num'),('review.confirmed','held','num'),('review.confirmed','declined','num'),
 ('application.status_changed','old','code'),('application.status_changed','new','code'),('application.status_changed','via','code'),('application.status_changed','decision_id','code'),
 ('person.restricted','units','num'),('person.restricted','reason','code'),('person.restricted','by','code'),
 ('person.erased','receipt_id','code'),('person.erased','tables','num'),('person.erased','rows','num'),
 ('cv.original_opened','','none'),
 ('module.failed','module','code'),('module.failed','event','code'),
 ('reset.done','seed_version','code'),('reset.done','kept_calls','num');

-- ---------------------------------------------------------------------------
-- 6. Guards: add-only tables, pay rank from the band
-- ---------------------------------------------------------------------------
-- Refuses an update or delete. On decisions and overrules an update that only
-- moves person_id is let through: split_person moves rows to a new person.
CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND TG_ARGV[0] = 'allow_person_move'
     AND (to_jsonb(NEW) - 'person_id') = (to_jsonb(OLD) - 'person_id') THEN
    RETURN NEW;
  END IF;
  -- erase_person replaces an erased person's name, email or phone in the reason with [erased]
  IF TG_OP = 'UPDATE' AND TG_ARGV[0] = 'allow_person_move' AND current_setting('app.erasing', true) = 'on'
     AND (to_jsonb(NEW) - 'reason') = (to_jsonb(OLD) - 'reason') AND to_jsonb(NEW) ->> 'reason' LIKE '%[erased]%' THEN
    RETURN NEW;
  END IF;
  -- erase_person replaces an erased person's name words, email or phone in an event's details with [erased]
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'events' AND current_setting('app.erasing', true) = 'on'
     AND (to_jsonb(NEW) - 'details') = (to_jsonb(OLD) - 'details') AND to_jsonb(NEW) ->> 'details' LIKE '%[erased]%' THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'add_only: % on % is refused', TG_OP, TG_TABLE_NAME USING ERRCODE = '42501';
END $$;

CREATE TRIGGER events_add_only BEFORE UPDATE OR DELETE ON events
  FOR EACH ROW EXECUTE FUNCTION refuse_change();
CREATE TRIGGER decisions_add_only BEFORE UPDATE ON decisions
  FOR EACH ROW EXECUTE FUNCTION refuse_change('allow_person_move');
CREATE TRIGGER overrules_add_only BEFORE UPDATE ON overrules
  FOR EACH ROW EXECUTE FUNCTION refuse_change('allow_person_move');

-- A job's pay_rank comes from its pay band when the band is a code of the client.
-- A client that has pay bands may not save a job with no pay rank.
CREATE FUNCTION jobs_pay_rank() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE r int;
BEGIN
  IF NEW.pay_band IS NOT NULL THEN
    SELECT rank INTO r FROM pay_bands WHERE client_id = NEW.client_id AND code = NEW.pay_band;
    IF FOUND THEN NEW.pay_rank := r; END IF;
  END IF;
  IF NEW.pay_rank IS NULL AND EXISTS (SELECT 1 FROM pay_bands WHERE client_id = NEW.client_id) THEN
    RAISE EXCEPTION 'pay_band_required' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER jobs_pay_rank BEFORE INSERT OR UPDATE OF pay_band, pay_rank, client_id ON jobs
  FOR EACH ROW EXECUTE FUNCTION jobs_pay_rank();

-- A note or a tag belongs to one unit. On a job or an application: the job's unit.
-- On a person or a CV: the unit named, which must be one of the user's; a user with one unit need not name it.
CREATE FUNCTION unit_of_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE ju uuid; caller text := current_setting('role');
BEGIN
  IF NEW.job_id IS NULL AND NEW.application_id IS NOT NULL THEN
    SELECT job_id INTO NEW.job_id FROM applications WHERE id = NEW.application_id AND client_id = NEW.client_id;
  END IF;
  IF NEW.job_id IS NOT NULL THEN
    SELECT unit_id INTO ju FROM jobs WHERE id = NEW.job_id AND client_id = NEW.client_id;
    IF NEW.unit_id IS NULL THEN NEW.unit_id := ju; END IF;
    IF NEW.unit_id IS DISTINCT FROM ju THEN RAISE EXCEPTION 'unit_not_job_unit' USING ERRCODE = '23514'; END IF;
  ELSIF NEW.unit_id IS NULL AND caller = 'r_user' AND cardinality(ctx_units()) = 1 THEN
    NEW.unit_id := (ctx_units())[1];
  END IF;
  IF NEW.unit_id IS NULL THEN RAISE EXCEPTION 'unit_required' USING ERRCODE = '23514'; END IF;
  IF caller = 'r_user' AND NOT (NEW.unit_id = ANY (ctx_units())) THEN
    RAISE EXCEPTION 'unit_not_yours' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notes_unit BEFORE INSERT OR UPDATE OF unit_id, job_id, application_id ON notes
  FOR EACH ROW EXECUTE FUNCTION unit_of_row();
CREATE TRIGGER tag_links_unit BEFORE INSERT OR UPDATE OF unit_id, job_id, application_id ON tag_links
  FOR EACH ROW EXECUTE FUNCTION unit_of_row();

-- The client's own words. A unit's kind and a reviewer's role are words of the client's settings unit_kinds
-- ([{kind, word, plural}]) and reviewer_roles ([{role, word}]). A save is checked against the list when the
-- client has one; saving the list is refused while a row uses a word the new list leaves out.
CREATE FUNCTION _vocab(p_client uuid, p_key text, p_field text) RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT array_agg(e ->> p_field)
  FROM settings s, jsonb_array_elements(CASE WHEN jsonb_typeof(s.value) = 'array' THEN s.value ELSE '[]'::jsonb END) e
  WHERE s.client_id = p_client AND s.key = p_key
$$;

-- The client's word for a unit kind, one or many. No setting: the kind itself.
CREATE FUNCTION _unit_word(p_client uuid, p_kind text, p_plural boolean) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    (SELECT CASE WHEN p_plural THEN e ->> 'plural' ELSE e ->> 'word' END
     FROM settings s, jsonb_array_elements(CASE WHEN jsonb_typeof(s.value) = 'array' THEN s.value ELSE '[]'::jsonb END) e
     WHERE s.client_id = p_client AND s.key = 'unit_kinds' AND e ->> 'kind' = p_kind LIMIT 1),
    replace(p_kind, '_', ' ') || CASE WHEN p_plural THEN 's' ELSE '' END)
$$;

-- Where a kind stands in the client's own list (the order its screens and lines use). Not listed: last.
CREATE FUNCTION _unit_order(p_client uuid, p_kind text) RETURNS int
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    (SELECT o.ord::int FROM settings s,
            jsonb_array_elements(CASE WHEN jsonb_typeof(s.value) = 'array' THEN s.value ELSE '[]'::jsonb END)
              WITH ORDINALITY o(e, ord)
     WHERE s.client_id = p_client AND s.key = 'unit_kinds' AND o.e ->> 'kind' = p_kind LIMIT 1), 999)
$$;

-- A unit's kind is one of the client's; a unit is never above itself.
CREATE FUNCTION units_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE kinds text[] := _vocab(NEW.client_id, 'unit_kinds', 'kind'); up uuid := NEW.parent_id; hops int := 0;
BEGIN
  IF kinds IS NOT NULL AND NOT (NEW.kind = ANY (kinds)) THEN
    RAISE EXCEPTION 'unit_kind_unknown: %', NEW.kind USING ERRCODE = '23514';
  END IF;
  WHILE up IS NOT NULL LOOP
    hops := hops + 1;
    IF up = NEW.id OR hops > 20 THEN RAISE EXCEPTION 'unit_tree_loop' USING ERRCODE = '23514'; END IF;
    up := (SELECT u.parent_id FROM units u WHERE u.id = up);
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER units_guard BEFORE INSERT OR UPDATE OF kind, parent_id, client_id ON units
  FOR EACH ROW EXECUTE FUNCTION units_guard();

CREATE FUNCTION reviewers_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE roles text[] := _vocab(NEW.client_id, 'reviewer_roles', 'role');
BEGIN
  IF roles IS NOT NULL AND NOT (NEW.role = ANY (roles)) THEN
    RAISE EXCEPTION 'reviewer_role_unknown: %', NEW.role USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER reviewers_guard BEFORE INSERT OR UPDATE OF role, client_id ON reviewers
  FOR EACH ROW EXECUTE FUNCTION reviewers_guard();

CREATE FUNCTION settings_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE field text; used text;
BEGIN
  IF NEW.key IN ('unit_kinds', 'reviewer_roles') THEN
    field := CASE NEW.key WHEN 'unit_kinds' THEN 'kind' ELSE 'role' END;
    IF jsonb_typeof(NEW.value) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'setting_bad_shape: % is a list', NEW.key USING ERRCODE = '23514';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.value) e
               WHERE jsonb_typeof(e) <> 'object' OR coalesce(e ->> field, '') !~ '^[a-z][a-z0-9_]{0,39}$'
                  OR coalesce(e ->> 'word', '') = '' OR (NEW.key = 'unit_kinds' AND coalesce(e ->> 'plural', '') = '')) THEN
      RAISE EXCEPTION 'setting_bad_shape: % needs % and word on every line (unit_kinds also plural)', NEW.key, field
        USING ERRCODE = '23514';
    END IF;
    IF NEW.key = 'unit_kinds' THEN
      used := (SELECT u.kind FROM units u WHERE u.client_id = NEW.client_id
               AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.value) e WHERE e ->> 'kind' = u.kind) LIMIT 1);
    ELSE
      used := (SELECT r.role FROM reviewers r WHERE r.client_id = NEW.client_id
               AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.value) e WHERE e ->> 'role' = r.role) LIMIT 1);
    END IF;
    IF used IS NOT NULL THEN RAISE EXCEPTION 'setting_word_in_use: %', used USING ERRCODE = '23514'; END IF;
  ELSIF NEW.key = 'work_claims_max' THEN
    IF jsonb_typeof(NEW.value) IS DISTINCT FROM 'number' OR (NEW.value #>> '{}')::numeric NOT BETWEEN 1 AND 20
       OR (NEW.value #>> '{}')::numeric % 1 <> 0 THEN
      RAISE EXCEPTION 'setting_bad_shape: work_claims_max is a whole number from 1 to 20' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.key = 'job_ref' THEN
    IF jsonb_typeof(NEW.value) IS DISTINCT FROM 'object' OR coalesce(NEW.value ->> 'label', '') = ''
       OR jsonb_typeof(NEW.value -> 'required') IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'setting_bad_shape: job_ref is {label, required}' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER settings_guard BEFORE INSERT OR UPDATE OF key, value, client_id ON settings
  FOR EACH ROW EXECUTE FUNCTION settings_guard();

-- Space after an erase: the cleaner visits every table with person_id soon after a delete.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'person_id' AND NOT a.attisdropped
           WHERE n.nspname = 'public' AND c.relkind = 'r' UNION SELECT 'persons' LOOP
    EXECUTE format('ALTER TABLE public.%I SET (autovacuum_vacuum_threshold = 1, autovacuum_vacuum_scale_factor = 0)', t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Visibility helpers used by the r_user row filters
--    Owner's rights, so they read the rows without the filters and cannot loop.
-- ---------------------------------------------------------------------------
CREATE FUNCTION job_visible(p_job uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM jobs j
    WHERE j.id = p_job AND j.client_id = ctx_client()
      AND j.unit_id = ANY (ctx_units())
      AND (j.pay_rank IS NULL OR j.pay_rank <= ctx_pay()))
$$;

-- PERSON for r_user. The person has no scope rows, or one names a unit of the user's; and:
--   a user below the client's top pay rank sees a person only when the person is on a job
--   the user can see, or on no job yet (orchestrator, round 002: DONE.md line 44, no tolerance on pay bands);
--   a user at the top rank, or of a client with no pay bands, sees every person the scopes allow.
-- The user's role plays no part (DONE.md default 68).
CREATE FUNCTION person_visible(p_person uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM persons x
    WHERE x.id = p_person AND x.client_id = ctx_client()
      AND (NOT EXISTS (SELECT 1 FROM person_scopes s WHERE s.person_id = x.id)
           OR EXISTS (SELECT 1 FROM person_scopes s WHERE s.person_id = x.id AND s.unit_id = ANY (ctx_units())))
      AND (
        NOT EXISTS (SELECT 1 FROM pay_bands b WHERE b.client_id = ctx_client() AND b.rank > coalesce(ctx_pay(), 0))
        OR NOT EXISTS (SELECT 1 FROM applications a0 WHERE a0.person_id = p_person)
        OR EXISTS (
            SELECT 1 FROM applications a JOIN jobs j ON j.id = a.job_id
            WHERE a.person_id = p_person AND j.client_id = ctx_client()
              AND j.unit_id = ANY (ctx_units())
              AND (j.pay_rank IS NULL OR j.pay_rank <= ctx_pay()))))
$$;

-- Nothing in the client is hidden from this user: every unit, and the top pay rank (or the client has none).
-- Only such a user reads the access.blocked events, so a refusal never tells the refused user what exists.
CREATE FUNCTION sees_all() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT NOT EXISTS (SELECT 1 FROM units u WHERE u.client_id = ctx_client() AND NOT (u.id = ANY (ctx_units())))
     AND NOT EXISTS (SELECT 1 FROM pay_bands b WHERE b.client_id = ctx_client() AND b.rank > coalesce(ctx_pay(), 0))
$$;

CREATE FUNCTION run_visible(p_run uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM runs r
    WHERE r.id = p_run AND r.client_id = ctx_client()
      AND (r.job_id IS NULL OR job_visible(r.job_id))
      AND (r.unit_id IS NULL OR r.unit_id = ANY (ctx_units())))
$$;

-- ---------------------------------------------------------------------------
-- 8. Row filters. Every table with client data: enabled and forced.
--    Policies name the role they serve. A role with no policy on a table sees nothing.
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind = 'r' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- Who
CREATE POLICY own_client ON clients TO r_user, r_jobs, r_ai, r_module USING (id = ctx_client());
CREATE POLICY c ON units      TO r_user, r_jobs, r_module USING (client_id = ctx_client());
CREATE POLICY c ON pay_bands  TO r_user, r_module         USING (client_id = ctx_client());
CREATE POLICY c ON users      TO r_user                   USING (client_id = ctx_client());
CREATE POLICY c ON user_units TO r_user                   USING (client_id = ctx_client());
CREATE POLICY c ON settings   TO r_user, r_jobs, r_ai, r_module USING (client_id = ctx_client());
CREATE POLICY c ON sources    TO r_user, r_jobs           USING (client_id = ctx_client());
CREATE POLICY c ON reviewers  TO r_user                   USING (client_id = ctx_client());
CREATE POLICY c ON review_routes TO r_user                USING (client_id = ctx_client());

-- People and CVs
CREATE POLICY u ON persons TO r_user USING (client_id = ctx_client() AND person_visible(id));
CREATE POLICY c ON persons TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON person_scopes TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON person_keys TO r_jobs USING (client_id = ctx_client());

CREATE POLICY u ON person_sources  TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON person_sources  TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON cvs             TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cvs             TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON cv_files        TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cv_files        TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON cv_pages        TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cv_pages        TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON cv_text         TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cv_text         TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON mask_spans      TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON mask_spans      TO r_jobs USING (client_id = ctx_client());
-- A user who may see the person may read what the AI was sent about them: it holds less than cv_text.
CREATE POLICY u ON cv_masked       TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY u ON cv_masked_lines TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cv_masked       TO r_jobs USING (client_id = ctx_client());
CREATE POLICY a ON cv_masked       TO r_ai   USING (client_id = ctx_client() AND scan_ok);
CREATE POLICY c ON cv_masked_lines TO r_jobs USING (client_id = ctx_client());
CREATE POLICY a ON cv_masked_lines TO r_ai   USING (client_id = ctx_client() AND ai_visible AND NOT held_back
  AND EXISTS (SELECT 1 FROM cv_masked m WHERE m.cv_id = cv_masked_lines.cv_id AND m.scan_ok));

-- Jobs
CREATE POLICY u ON jobs TO r_user USING (client_id = ctx_client()
  AND unit_id = ANY (ctx_units()) AND (pay_rank IS NULL OR pay_rank <= ctx_pay()));
CREATE POLICY c ON jobs TO r_jobs, r_module USING (client_id = ctx_client());
CREATE POLICY u ON job_texts TO r_user USING (client_id = ctx_client() AND job_visible(job_id));
CREATE POLICY c ON job_texts TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON criteria  TO r_user USING (client_id = ctx_client() AND job_visible(job_id));
CREATE POLICY c ON criteria  TO r_jobs, r_ai USING (client_id = ctx_client());

-- The link between one CV and one job
CREATE POLICY u ON applications TO r_user USING (client_id = ctx_client() AND job_visible(job_id) AND person_visible(person_id));
CREATE POLICY c ON applications TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON verdicts     TO r_user USING (client_id = ctx_client() AND job_visible(job_id) AND person_visible(person_id));
CREATE POLICY c ON verdicts     TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON decisions    TO r_user USING (client_id = ctx_client() AND job_visible(job_id) AND person_visible(person_id));

-- Notes and tags
CREATE POLICY u ON notes TO r_user USING (client_id = ctx_client() AND unit_id = ANY (ctx_units())
  AND (person_id IS NULL OR person_visible(person_id)) AND (job_id IS NULL OR job_visible(job_id)));
CREATE POLICY u ON tags  TO r_user USING (client_id = ctx_client());
CREATE POLICY u ON tag_links TO r_user USING (client_id = ctx_client() AND unit_id = ANY (ctx_units())
  AND (person_id IS NULL OR person_visible(person_id)) AND (job_id IS NULL OR job_visible(job_id)));

-- Sharing
CREATE POLICY u ON links        TO r_user USING (client_id = ctx_client() AND job_visible(job_id));
CREATE POLICY u ON shared_views TO r_user USING (client_id = ctx_client() AND job_visible(job_id) AND person_visible(person_id));
CREATE POLICY u ON link_answers TO r_user USING (client_id = ctx_client() AND job_visible(job_id) AND person_visible(person_id));
CREATE POLICY u ON notifications TO r_user USING (client_id = ctx_client()
  AND (job_id IS NULL OR job_visible(job_id)) AND (unit_id IS NULL OR unit_id = ANY (ctx_units())));
CREATE POLICY u ON notification_seen TO r_user USING (client_id = ctx_client() AND user_id = ctx_user());

-- Runs
CREATE POLICY u ON runs TO r_user USING (client_id = ctx_client()
  AND (job_id IS NULL OR job_visible(job_id)) AND (unit_id IS NULL OR unit_id = ANY (ctx_units())));
CREATE POLICY c ON runs TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON run_uploads TO r_user USING (client_id = ctx_client() AND run_visible(run_id));
CREATE POLICY c ON run_uploads TO r_jobs USING (client_id = ctx_client());
CREATE POLICY u ON run_items TO r_user USING (client_id = ctx_client() AND run_visible(run_id));
CREATE POLICY c ON run_items TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON recent_views TO r_user USING (client_id = ctx_client() AND user_id = ctx_user()
  AND (person_id IS NULL OR person_visible(person_id)) AND (job_id IS NULL OR job_visible(job_id)));

-- AI results
CREATE POLICY c ON skill_tags TO r_user, r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON cv_reads TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cv_reads TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON cv_roles TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON cv_roles TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON facts    TO r_user USING (client_id = ctx_client() AND person_visible(person_id));
CREATE POLICY c ON facts    TO r_jobs, r_ai USING (client_id = ctx_client());
CREATE POLICY u ON overrules TO r_user USING (client_id = ctx_client() AND (person_id IS NULL OR person_visible(person_id)));
CREATE POLICY c ON overrules TO r_jobs USING (client_id = ctx_client());

-- What happened
CREATE POLICY u ON events TO r_user USING (
   client_id = ctx_client()
   AND (job_id IS NULL OR job_visible(job_id)) AND (unit_id IS NULL OR unit_id = ANY (ctx_units()))
   AND (name <> 'access.blocked' OR sees_all()));      -- an event with no client is read by no user
CREATE POLICY u ON erasure_receipts TO r_user USING (client_id = ctx_client());

-- Modules
CREATE POLICY c ON module_data TO r_module USING (client_id = ctx_client());

-- sessions, guest_sessions, work, event_keys, meta, guest_pages: no policy, no grant. Functions only.

-- ---------------------------------------------------------------------------
-- 9. Table rights
-- ---------------------------------------------------------------------------
-- r_user (U)
GRANT SELECT (id, code, name, module, created_at) ON clients TO r_user, r_module;
GRANT SELECT (id, code) ON clients TO r_ai;
GRANT SELECT ON clients TO r_jobs;
GRANT SELECT ON units, pay_bands, users, user_units, settings, sources, reviewers, review_routes TO r_user;
GRANT SELECT, INSERT, UPDATE ON persons TO r_user;               -- delete only through erase_person
GRANT SELECT ON person_scopes TO r_user;                         -- written only by restrict_person
GRANT SELECT ON person_sources, cvs, cv_files, cv_pages, cv_text, mask_spans, cv_masked, cv_masked_lines TO r_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON jobs, job_texts, criteria TO r_user;
GRANT SELECT, INSERT, UPDATE ON applications TO r_user;
GRANT SELECT ON verdicts TO r_user;
GRANT SELECT, INSERT ON decisions TO r_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON notes, tags, tag_links, shared_views, recent_views TO r_user;
GRANT SELECT ON current_shared_views TO r_user;
GRANT SELECT (id, client_id, job_id, level, reviewer_id, reviewer_role, wrong_tries, state, sent_at, ends_at,
              first_opened_at, taken_back_at, confirmed_at, made_by, created_at) ON links TO r_user;
GRANT SELECT ON link_answers TO r_user;       -- links and answers are written by link functions
GRANT SELECT ON notifications TO r_user;      -- written by feed_put only
GRANT SELECT, INSERT, UPDATE ON notification_seen TO r_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON runs TO r_user;
GRANT SELECT, INSERT ON run_uploads TO r_user;
GRANT SELECT ON run_items TO r_user;
GRANT SELECT ON skill_tags, cv_reads, cv_roles, facts TO r_user;
GRANT SELECT, INSERT ON overrules TO r_user;
GRANT SELECT ON events, erasure_receipts TO r_user;

-- r_jobs (J)
GRANT SELECT ON units, settings, sources TO r_jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON persons, person_keys, person_sources, cvs, cv_files, cv_pages, cv_text,
      mask_spans, cv_masked, cv_masked_lines, job_texts, applications, verdicts, runs, run_uploads, run_items TO r_jobs;
GRANT SELECT ON jobs, criteria, skill_tags, cv_reads, cv_roles, facts, overrules TO r_jobs;

-- r_ai (A): never raw text, identity, files, notes, pay band
GRANT SELECT ON settings, cv_pages, cv_masked, cv_masked_lines, job_texts, runs, run_items, skill_tags TO r_ai;
GRANT UPDATE (criteria_state) ON job_texts TO r_ai;
GRANT SELECT, INSERT, UPDATE, DELETE ON criteria, cv_reads, cv_roles, facts TO r_ai;
GRANT UPDATE (stage, outcome, fail_code) ON run_items TO r_ai;

-- r_module (M)
GRANT SELECT ON units, pay_bands, settings, jobs TO r_module;     -- people only through restrict_person
GRANT SELECT, INSERT, UPDATE, DELETE ON module_data TO r_module;

-- r_gate and r_guest: no table at all.

-- ---------------------------------------------------------------------------
-- 10. Functions (owner's rights; each checks its caller)
--     Owner's rights skip the row filters, so each function applies them itself:
--     every id it is given must be a row of ctx_client() that job_visible or person_visible
--     would show. A refusal looks like "not found". Granted only to the roles of tables.md section 4.
-- ---------------------------------------------------------------------------

-- Writes one event. Internal: called by event_add and by the other functions.
-- A null client is allowed for link.refused only (an unknown link code).
-- An event a user causes stores that user's id (ctx_user()); the table refuses a user event without one.
CREATE FUNCTION _event_write(p_client uuid, p_name text, p_details jsonb, p_job uuid, p_run uuid, p_link uuid,
                             p_item int, p_subject uuid, p_stage text, p_unit uuid,
                             p_actor_kind text, p_actor_role text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE k text; v jsonb; t text; u uuid := p_unit; new_id bigint; d jsonb := coalesce(p_details, '{}');
BEGIN
  IF p_client IS NULL AND p_name <> 'link.refused' THEN RAISE EXCEPTION 'event_no_client' USING ERRCODE = '22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM event_keys WHERE name = p_name) THEN
    RAISE EXCEPTION 'event_unknown_name: %', p_name USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(d) <> 'object' THEN RAISE EXCEPTION 'event_details_not_object' USING ERRCODE = '22023'; END IF;
  FOR k, v IN SELECT * FROM jsonb_each(d) LOOP
    SELECT type INTO t FROM event_keys WHERE name = p_name AND key = k;
    IF t IS NULL OR k = '' THEN RAISE EXCEPTION 'event_unknown_key: %.%', p_name, k USING ERRCODE = '22023'; END IF;
    CONTINUE WHEN jsonb_typeof(v) = 'null';
    IF (t = 'num'  AND jsonb_typeof(v) <> 'number')
    OR (t = 'bool' AND jsonb_typeof(v) <> 'boolean')
    OR (t = 'code' AND NOT (jsonb_typeof(v) = 'string' AND (v #>> '{}') ~ '^[A-Za-z0-9_.:+-]{1,64}$')) THEN
      RAISE EXCEPTION 'event_bad_value: %.% must be %', p_name, k, t USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF p_job IS NOT NULL THEN
    SELECT coalesce(u, j.unit_id) INTO u FROM jobs j WHERE j.id = p_job AND j.client_id = p_client;
    IF NOT FOUND THEN RAISE EXCEPTION 'event_job_not_in_client' USING ERRCODE = '22023'; END IF;
  END IF;
  INSERT INTO events (client_id, unit_id, job_id, run_id, link_id, item_no, subject_key, name, stage,
                      actor_kind, actor_role, actor_user, details)
  VALUES (p_client, u, p_job, p_run, p_link, p_item, p_subject, p_name, p_stage,
          p_actor_kind, p_actor_role, CASE WHEN p_actor_kind = 'user' THEN ctx_user() END, d)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;

-- The one writer of events, for every role. The actor comes from the caller's role.
CREATE FUNCTION event_add(p_name text, p_details jsonb DEFAULT '{}', p_job_id uuid DEFAULT NULL,
                          p_run_id uuid DEFAULT NULL, p_link_id uuid DEFAULT NULL, p_item_no int DEFAULT NULL,
                          p_subject_key uuid DEFAULT NULL, p_stage text DEFAULT NULL, p_unit_id uuid DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := current_setting('role'); c uuid := ctx_client(); a_kind text; a_role text; l links;
BEGIN
  CASE caller
    WHEN 'r_user' THEN
      a_kind := 'user'; a_role := ctx_role();
      IF p_job_id IS NOT NULL AND NOT job_visible(p_job_id) THEN RAISE EXCEPTION 'job_not_found' USING ERRCODE = 'P0002'; END IF;
    WHEN 'r_guest' THEN
      SELECT * INTO l FROM links WHERE id = ctx_link();
      IF NOT FOUND THEN RAISE EXCEPTION 'event_no_link' USING ERRCODE = '22023'; END IF;
      a_kind := 'guest'; a_role := l.reviewer_role; c := l.client_id; p_link_id := l.id; p_job_id := l.job_id;
    WHEN 'r_jobs' THEN a_kind := 'system'; a_role := 'jobs';
    WHEN 'r_ai'   THEN a_kind := 'system'; a_role := 'ai';
    WHEN 'r_module' THEN a_kind := 'module'; SELECT module INTO a_role FROM clients WHERE id = c;
    WHEN 'r_gate' THEN a_kind := 'system'; a_role := 'api';
    ELSE a_kind := 'system'; a_role := 'init';
  END CASE;
  RETURN _event_write(c, p_name, p_details, p_job_id, p_run_id, p_link_id, p_item_no, p_subject_key,
                      p_stage, p_unit_id, a_kind, a_role);
END $$;

-- Refuses unless the caller is a signed-in user. Every user may take every action (DONE.md default 68):
-- what differs between users is the rows they see, which each function checks itself.
CREATE FUNCTION _need_user() RETURNS void LANGUAGE plpgsql STABLE AS $$
BEGIN
  IF current_setting('role') <> 'r_user' OR ctx_user() IS NULL THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
END $$;

-- Sign-in ---------------------------------------------------------------
-- A user's units: the ones the user is given and every unit below them. Worked out once, at sign-in.
CREATE FUNCTION user_unit_ids(p_user uuid) RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH RECURSIVE t(id, depth) AS (
    SELECT uu.unit_id, 0 FROM user_units uu WHERE uu.user_id = p_user
    UNION
    SELECT u.id, t.depth + 1 FROM units u JOIN t ON u.parent_id = t.id WHERE t.depth < 20)
  SELECT coalesce(array_agg(DISTINCT t.id ORDER BY t.id), '{}') FROM t
$$;

CREATE FUNCTION _session_facts(p_token_hash text)
RETURNS TABLE (client_id uuid, client_code text, user_id uuid, user_code text, user_name text, role text,
               unit_ids uuid[], pay_rank int, idle_minutes int, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT s.client_id, c.code, u.id, u.code, u.name, u.role,
         user_unit_ids(u.id),
         u.pay_top_rank,
         coalesce((SELECT (st.value #>> '{}')::int FROM settings st WHERE st.client_id = s.client_id AND st.key = 'session_idle_minutes'), 15),
         s.expires_at
  FROM sessions s JOIN users u ON u.id = s.user_id JOIN clients c ON c.id = s.client_id
  WHERE s.token_hash = p_token_hash
$$;

CREATE FUNCTION session_start(p_user_code text, p_token_hash text)
RETURNS TABLE (client_id uuid, client_code text, user_id uuid, user_code text, user_name text, role text,
               unit_ids uuid[], pay_rank int, idle_minutes int, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE u users;
BEGIN
  SELECT * INTO u FROM users WHERE code = p_user_code;
  IF NOT FOUND THEN RETURN; END IF;
  INSERT INTO sessions (user_id, client_id, token_hash, last_seen_at, expires_at)
  VALUES (u.id, u.client_id, p_token_hash, now(), now() + interval '12 hours');
  RETURN QUERY SELECT * FROM _session_facts(p_token_hash);
END $$;

-- Returns the facts for r_user, or nothing. Ends an idle or expired session.
-- Moves last_seen_at only when p_renew is true (a request the user made, not a poll).
CREATE FUNCTION session_get(p_token_hash text, p_renew boolean DEFAULT true)
RETURNS TABLE (client_id uuid, client_code text, user_id uuid, user_code text, user_name text, role text,
               unit_ids uuid[], pay_rank int, idle_minutes int, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE f record;
BEGIN
  SELECT * INTO f FROM _session_facts(p_token_hash);
  IF NOT FOUND THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM sessions s WHERE s.token_hash = p_token_hash
             AND (s.expires_at <= now() OR s.last_seen_at + make_interval(mins => f.idle_minutes) <= now())) THEN
    DELETE FROM sessions WHERE token_hash = p_token_hash;
    RETURN;
  END IF;
  IF p_renew THEN UPDATE sessions SET last_seen_at = now() WHERE token_hash = p_token_hash; END IF;
  RETURN QUERY SELECT * FROM _session_facts(p_token_hash);
END $$;

-- Reserve one slot for each event in the batch in the same transaction as event_add.
-- A session row lock serializes submissions across all API workers.
CREATE FUNCTION telemetry_accept(p_hash text, p_count int) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE stamps timestamptz[]; stamp timestamptz;
BEGIN
  SELECT telemetry_at INTO stamps FROM sessions
   WHERE token_hash = p_hash AND user_id = ctx_user() AND client_id = ctx_client() AND expires_at > now()
   FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  stamp := clock_timestamp();
  stamps := ARRAY(SELECT t FROM unnest(stamps) t WHERE t > stamp - interval '1 minute');
  IF p_count IS NULL OR p_count NOT BETWEEN 1 AND 25 OR cardinality(stamps) + p_count > 120 THEN
    RETURN false;
  END IF;
  UPDATE sessions SET telemetry_at = stamps || array_fill(stamp, ARRAY[p_count]) WHERE token_hash = p_hash;
  RETURN true;
END $$;

CREATE FUNCTION session_end(p_token_hash text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DELETE FROM sessions WHERE token_hash = p_token_hash
$$;

-- The sign-in page: one user per client, the one the client's setting sign_in_user names, with what that user
-- sees. A client with no such setting is not on the page. No email, no id.
CREATE FUNCTION session_users()
RETURNS TABLE (code text, client_code text, client_name text, name text, title text, role text,
               units jsonb, unit_count int, client_unit_count int, unit_names text[], pay_top text, pay_max text,
               brand jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.code, c.code, c.name, u.name, coalesce(u.title, ''), u.role,
         (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', k.kind, 'kind_label', _unit_word(u.client_id, k.kind, false),
                    'kind_label_plural', _unit_word(u.client_id, k.kind, true), 'count', k.n)
                    ORDER BY _unit_order(u.client_id, k.kind), k.kind), '[]')
          FROM (SELECT n.kind, count(*)::int AS n FROM units n WHERE n.id = ANY (x.ids) GROUP BY n.kind) k),
         cardinality(x.ids),
         (SELECT count(*)::int FROM units n WHERE n.client_id = u.client_id),
         CASE WHEN cardinality(x.ids) <= 3
              THEN ARRAY(SELECT n.name FROM units n WHERE n.id = ANY (x.ids) ORDER BY n.name) ELSE '{}'::text[] END,
         (SELECT b.name FROM pay_bands b WHERE b.client_id = u.client_id AND b.rank <= coalesce(u.pay_top_rank, 0)
          ORDER BY b.rank DESC LIMIT 1),
         (SELECT b.name FROM pay_bands b WHERE b.client_id = u.client_id ORDER BY b.rank DESC LIMIT 1),
         (SELECT st.value FROM settings st WHERE st.client_id = u.client_id AND st.key = 'brand')
  FROM settings s
  JOIN users u ON u.client_id = s.client_id AND u.code = s.value #>> '{}'
  JOIN clients c ON c.id = u.client_id
  CROSS JOIN LATERAL (SELECT user_unit_ids(u.id) AS ids) x
  WHERE s.key = 'sign_in_user'
  ORDER BY c.name
$$;

-- Links -----------------------------------------------------------------
CREATE FUNCTION _link_state(l links) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN l.state = 'taken_back' THEN 'taken_back'
              WHEN l.ends_at <= now() THEN 'ended'
              WHEN l.state = 'locked' THEN 'locked'
              ELSE 'live' END
$$;

-- The link's id, state, salt and password hash, or nothing.
CREATE FUNCTION link_gate(p_code_hash text)
RETURNS TABLE (link_id uuid, state text, pw_salt text, pw_hash text, ends_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT l.id, _link_state(l), l.pw_salt, l.pw_hash, l.ends_at FROM links l WHERE l.code_hash = p_code_hash
$$;

-- Row lock, state checked again. Not live: refused even when ok. Wrong: a try, locked at the limit.
-- Right: a guest session, first_opened_at. Writes the event.
-- Returns opened | wrong | locked | ended | taken_back | unknown.
CREATE FUNCTION link_result(p_link_id uuid, p_ok boolean, p_token_hash text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links; st text; max_wrong int; first boolean;
BEGIN
  SELECT * INTO l FROM links WHERE id = p_link_id FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM _event_write(NULL, 'link.refused', '{"reason":"unknown"}', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'guest', NULL);
    RETURN 'unknown';
  END IF;
  st := _link_state(l);
  IF st <> 'live' THEN
    PERFORM _event_write(l.client_id, 'link.refused', jsonb_build_object('reason', st), l.job_id, NULL, l.id,
                         NULL, NULL, NULL, NULL, 'guest', l.reviewer_role);
    RETURN st;
  END IF;
  IF NOT p_ok THEN
    max_wrong := coalesce((SELECT (value #>> '{}')::int FROM settings WHERE client_id = l.client_id AND key = 'link_max_wrong'), 5);
    UPDATE links SET wrong_tries = wrong_tries + 1,
                     state = CASE WHEN wrong_tries + 1 >= max_wrong THEN 'locked' ELSE state END
    WHERE id = l.id RETURNING * INTO l;
    PERFORM _event_write(l.client_id, 'link.wrong_password', jsonb_build_object('tries', l.wrong_tries), l.job_id,
                         NULL, l.id, NULL, NULL, NULL, NULL, 'guest', l.reviewer_role);
    IF l.state = 'locked' THEN
      PERFORM _event_write(l.client_id, 'link.refused', jsonb_build_object('reason', 'locked'), l.job_id, NULL, l.id,
                           NULL, NULL, NULL, NULL, 'guest', l.reviewer_role);
      RETURN 'locked';
    END IF;
    RETURN 'wrong';
  END IF;
  first := l.first_opened_at IS NULL;
  INSERT INTO guest_sessions (link_id, client_id, token_hash, last_seen_at, expires_at)
  VALUES (l.id, l.client_id, p_token_hash, now(), l.ends_at);
  UPDATE links SET first_opened_at = coalesce(first_opened_at, now()) WHERE id = l.id;
  PERFORM _event_write(l.client_id, 'link.opened', jsonb_build_object('level', l.level, 'first', first), l.job_id,
                       NULL, l.id, NULL, NULL, NULL, NULL, 'guest', l.reviewer_role);
  RETURN 'opened';
END $$;

-- The levels a client may offer on a link now. Never 'original'.
CREATE FUNCTION _level_offered(p_client uuid, p_level text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p_level <> 'original' AND coalesce((SELECT value ? p_level FROM settings
                                             WHERE client_id = p_client AND key = 'link_levels_offered'), false)
$$;

-- A link of the caller's client on a job the caller can see, or 'link_not_found'.
CREATE FUNCTION _user_link(p_link_id uuid) RETURNS links
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links;
BEGIN
  SELECT * INTO l FROM links WHERE id = p_link_id AND client_id = ctx_client();
  IF NOT FOUND OR NOT job_visible(l.job_id) THEN RAISE EXCEPTION 'link_not_found' USING ERRCODE = 'P0002'; END IF;
  RETURN l;
END $$;

-- Makes a link. Returns its id. Writes link.made. The API writes the two message.sent events.
CREATE FUNCTION link_make(p_job_id uuid, p_reviewer_id uuid, p_level text, p_code_hash text, p_pw_hash text, p_pw_salt text,
                          p_box text DEFAULT NULL, p_hours int DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); r reviewers; hours int; lid uuid; ends timestamptz; people int;
BEGIN
  PERFORM _need_user();
  IF NOT job_visible(p_job_id) THEN RAISE EXCEPTION 'job_not_found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO r FROM reviewers WHERE id = p_reviewer_id AND client_id = c;
  IF NOT FOUND THEN RAISE EXCEPTION 'reviewer_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT _level_offered(c, p_level) THEN RAISE EXCEPTION 'level_not_offered' USING ERRCODE = '42501'; END IF;
  -- The sender may set when the link ends (1 hour to 60 days); else the client's own setting, 72 hours.
  IF p_hours IS NOT NULL AND (p_hours < 1 OR p_hours > 1440) THEN RAISE EXCEPTION 'link_hours_bad' USING ERRCODE = '22023'; END IF;
  hours := coalesce(p_hours, (SELECT (value #>> '{}')::int FROM settings WHERE client_id = c AND key = 'link_hours'), 72);
  ends := now() + make_interval(hours => hours);
  INSERT INTO links (client_id, job_id, level, reviewer_id, reviewer_role, code_hash, pw_hash, pw_salt,
                     people_key, sent_at, ends_at, made_by, sender_box)
  VALUES (c, p_job_id, p_level, r.id, r.role, p_code_hash, p_pw_hash, p_pw_salt,
          uuid_send(gen_random_uuid()), now(), ends, ctx_user(), nullif(left(coalesce(p_box, ''), 64), ''))
  RETURNING id INTO lid;
  SELECT count(*) INTO people FROM applications a
    JOIN current_shared_views sv ON sv.application_id = a.id AND sv.level = p_level
    WHERE a.job_id = p_job_id AND a.shortlisted;
  PERFORM _event_write(c, 'link.made', jsonb_build_object('level', p_level,
            'ends_at', to_char(ends AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
            'reviewer_role', r.role, 'people', people),
          p_job_id, NULL, lid, NULL, NULL, NULL, NULL, 'user', ctx_role());
  RETURN lid;
END $$;

CREATE FUNCTION link_take_back(p_link_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links;
BEGIN
  PERFORM _need_user();
  l := _user_link(p_link_id);
  UPDATE links SET state = 'taken_back', taken_back_at = now() WHERE id = l.id;
  DELETE FROM guest_sessions WHERE link_id = l.id;
  PERFORM _event_write(l.client_id, 'link.taken_back', '{}', l.job_id, NULL, l.id, NULL, NULL, NULL, NULL, 'user', ctx_role());
END $$;

-- Step 16. Confirms the link's open answers. Each "yes" moves the person on: one applications row,
-- one decisions row, one event. Returns {accepted, held, declined}.
CREATE FUNCTION link_confirm(p_link_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links; a record; acc int := 0; held int := 0; dec int := 0; did uuid; old_status text;
BEGIN
  PERFORM _need_user();
  l := _user_link(p_link_id);
  FOR a IN SELECT la.id AS answer_id, la.value, ap.* FROM link_answers la JOIN applications ap ON ap.id = la.application_id
           WHERE la.link_id = l.id AND la.confirmed_at IS NULL FOR UPDATE OF la, ap LOOP
    IF a.value = 'yes' THEN
      acc := acc + 1;
      old_status := a.status;
      IF old_status <> 'moved_on' THEN
        UPDATE applications SET status = 'moved_on' WHERE id = a.id;
        INSERT INTO decisions (client_id, application_id, job_id, cv_id, person_id, field, old, new, by_kind, by_role, by_user)
        VALUES (a.client_id, a.id, a.job_id, a.cv_id, a.person_id, 'status', old_status, 'moved_on', 'user', ctx_role(), ctx_user())
        RETURNING id INTO did;
        PERFORM _event_write(l.client_id, 'application.status_changed',
                  jsonb_build_object('old', old_status, 'new', 'moved_on', 'via', 'review', 'decision_id', did::text),
                  l.job_id, NULL, l.id, NULL, NULL, NULL, NULL, 'user', ctx_role());
      END IF;
    ELSIF a.value = 'hold' THEN held := held + 1;
    ELSE dec := dec + 1;
    END IF;
    UPDATE link_answers SET confirmed_at = now(), confirmed_by = ctx_user() WHERE id = a.answer_id;
  END LOOP;
  UPDATE links SET confirmed_at = now() WHERE id = l.id;
  PERFORM _event_write(l.client_id, 'review.confirmed', jsonb_build_object('accepted', acc, 'held', held, 'declined', dec),
                       l.job_id, NULL, l.id, NULL, NULL, NULL, NULL, 'user', ctx_role());
  RETURN jsonb_build_object('accepted', acc, 'held', held, 'declined', dec);
END $$;

-- Guest session cookie to link. Idle limit 60 minutes (data room 5.4, 2.1).
CREATE FUNCTION guest_session_get(p_token_hash text) RETURNS TABLE (link_id uuid, state text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE g guest_sessions; l links;
BEGIN
  SELECT * INTO g FROM guest_sessions WHERE token_hash = p_token_hash;
  IF NOT FOUND THEN RETURN; END IF;
  IF g.expires_at <= now() OR g.last_seen_at + interval '60 minutes' <= now() THEN
    DELETE FROM guest_sessions WHERE id = g.id;
    RETURN;
  END IF;
  UPDATE guest_sessions SET last_seen_at = now() WHERE id = g.id;
  SELECT * INTO l FROM links WHERE id = g.link_id;
  RETURN QUERY SELECT l.id, _link_state(l);
END $$;

-- The link named by app.link_id, if it is live and its level is still offered.
-- Raises link_unknown | link_locked | link_ended | link_taken_back | link_level_refused.
CREATE FUNCTION _guest_link() RETURNS links
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links; st text;
BEGIN
  SELECT * INTO l FROM links WHERE id = ctx_link();
  IF NOT FOUND THEN RAISE EXCEPTION 'link_unknown' USING ERRCODE = '42501'; END IF;
  st := _link_state(l);
  IF st <> 'live' THEN RAISE EXCEPTION 'link_%', st USING ERRCODE = '42501'; END IF;
  IF NOT _level_offered(l.client_id, l.level) THEN RAISE EXCEPTION 'link_level_refused' USING ERRCODE = '42501'; END IF;
  RETURN l;
END $$;

-- The people shortlisted now on the link's job, each with a token that stays the same for the link's life:
-- the first 16 hex characters of sha256(people_key || application_id::text).
CREATE FUNCTION _guest_list(l links) RETURNS TABLE (token text, application_id uuid, ord bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT left(encode(sha256(l.people_key || convert_to(a.id::text, 'UTF8')), 'hex'), 16), a.id,
         row_number() OVER (ORDER BY a.shortlisted_at NULLS LAST, a.created_at, a.id)
  FROM applications a
  JOIN current_shared_views sv ON sv.application_id = a.id AND sv.level = l.level
  WHERE a.job_id = l.job_id AND a.client_id = l.client_id AND a.shortlisted
$$;

-- Recruiter tracking and completion notices use the same audience. Live links follow
-- eligible shortlisted people, retaining answers already given if someone is removed.
-- After closing a link, its original send receipt and submitted answers remain available.
CREATE FUNCTION link_people_count(p_link uuid) RETURNS int
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT coalesce(
    CASE WHEN l.state <> 'live' OR l.ends_at <= now() THEN
      (SELECT greatest((e.details->>'people')::int,
              (SELECT count(*) FROM link_answers past WHERE past.link_id = l.id))
       FROM events e WHERE e.job_id = l.job_id AND e.link_id = l.id AND e.name = 'link.made'
       ORDER BY e.id LIMIT 1)
    END,
    (SELECT count(*) FROM (
       SELECT a.id FROM applications a
       JOIN current_shared_views sv ON sv.application_id = a.id AND sv.level = l.level
       WHERE a.job_id = l.job_id AND a.shortlisted
       UNION SELECT past.application_id FROM link_answers past WHERE past.link_id = l.id
    ) recipients)
  )::int FROM links l WHERE l.id = p_link AND l.client_id = ctx_client()
$$;

CREATE FUNCTION guest_shortlist()
RETURNS TABLE (token text, label text, card jsonb, counts jsonb, answer text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE l links := _guest_link();
BEGIN
  RETURN QUERY
    SELECT g.token, sv.label, sv.card, sv.counts, la.value
    FROM _guest_list(l) g
    JOIN shared_views sv ON sv.application_id = g.application_id AND sv.level = l.level
    LEFT JOIN link_answers la ON la.link_id = l.id AND la.application_id = g.application_id
    ORDER BY g.ord;
END $$;

CREATE FUNCTION guest_person(p_token text)
RETURNS TABLE (token text, label text, card jsonb, body jsonb, results jsonb, counts jsonb, answer text, comment text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE l links := _guest_link();
BEGIN
  RETURN QUERY
    SELECT g.token, sv.label, sv.card, sv.body, sv.results, sv.counts, la.value, la.comment
    FROM _guest_list(l) g
    JOIN shared_views sv ON sv.application_id = g.application_id AND sv.level = l.level
    LEFT JOIN link_answers la ON la.link_id = l.id AND la.application_id = g.application_id
    WHERE g.token = p_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'person_not_found' USING ERRCODE = 'P0002'; END IF;
END $$;

-- One answer per person per link. Returns 'ok'. Raises person_not_found | already_answered.
CREATE FUNCTION guest_answer(p_token text, p_value text, p_comment text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links := _guest_link(); a applications; done int;
BEGIN
  SELECT ap.* INTO a FROM _guest_list(l) g JOIN applications ap ON ap.id = g.application_id WHERE g.token = p_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'person_not_found' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO link_answers (link_id, application_id, client_id, job_id, cv_id, person_id, value, comment, reviewer_role)
  VALUES (l.id, a.id, a.client_id, a.job_id, a.cv_id, a.person_id, p_value, p_comment, l.reviewer_role)
  ON CONFLICT (link_id, application_id) DO NOTHING;
  GET DIAGNOSTICS done = ROW_COUNT;
  IF done = 0 THEN RAISE EXCEPTION 'already_answered' USING ERRCODE = '23505'; END IF;
  PERFORM _event_write(l.client_id, 'review.answered',
                       jsonb_build_object('value', p_value, 'comment_chars', coalesce(length(p_comment), 0)),
                       l.job_id, NULL, l.id, NULL, NULL, NULL, NULL, 'guest', l.reviewer_role);
  RETURN 'ok';
END $$;

-- What the reviewer's page shows around the people: the job title, the level, when it ends, the client's name and
-- brand, and who the link was made for.
CREATE FUNCTION guest_info()
RETURNS TABLE (job_title text, level text, ends_at timestamptz, client_name text, brand jsonb, reviewer_label text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE l links := _guest_link();
BEGIN
  RETURN QUERY
    SELECT j.title, l.level, l.ends_at, c.name,
           (SELECT s.value FROM settings s WHERE s.client_id = l.client_id AND s.key = 'brand'), rv.label
    FROM jobs j JOIN clients c ON c.id = l.client_id LEFT JOIN reviewers rv ON rv.id = l.reviewer_id
    WHERE j.id = l.job_id;
END $$;

-- The CV's pages on a link (round 004). The view of one person at the link's level, by token, with the same link,
-- level and token checks as guest_person. Raises person_not_found.
CREATE FUNCTION _guest_view(p_token text) RETURNS shared_views
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE l links := _guest_link(); v shared_views;
BEGIN
  SELECT sv.* INTO v FROM _guest_list(l) g
    JOIN shared_views sv ON sv.application_id = g.application_id AND sv.level = l.level
    WHERE g.token = p_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'person_not_found' USING ERRCODE = 'P0002'; END IF;
  RETURN v;
END $$;

-- Each page of the person's CV and its state: ready, withheld, or pending (not made yet for this view). No rows when
-- the CV is not a PDF.
CREATE FUNCTION guest_pages(p_token text) RETURNS TABLE (page int, state text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE v shared_views := _guest_view(p_token);
BEGIN
  IF (SELECT file_kind FROM cvs WHERE id = v.cv_id) IS DISTINCT FROM 'pdf' THEN RETURN; END IF;
  RETURN QUERY
    SELECT p.page, coalesce(gp.state, 'pending')
    FROM cv_pages p
    LEFT JOIN guest_pages gp ON gp.application_id = v.application_id AND gp.level = v.level AND gp.page = p.page
                            AND gp.view_at = v.created_at
    WHERE p.cv_id = v.cv_id ORDER BY p.page;
END $$;

-- One page: its state, and the PNG only when it is ready. Raises person_not_found | page_not_found.
CREATE FUNCTION guest_page(p_token text, p_page int) RETURNS TABLE (state text, png bytea)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE v shared_views := _guest_view(p_token); g guest_pages;
BEGIN
  IF (SELECT file_kind FROM cvs WHERE id = v.cv_id) IS DISTINCT FROM 'pdf'
     OR NOT EXISTS (SELECT 1 FROM cv_pages p WHERE p.cv_id = v.cv_id AND p.page = p_page) THEN
    RAISE EXCEPTION 'page_not_found' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO g FROM guest_pages gp WHERE gp.application_id = v.application_id AND gp.level = v.level
    AND gp.page = p_page AND gp.view_at = v.created_at;
  IF NOT FOUND THEN RETURN QUERY SELECT 'pending'::text, NULL::bytea; RETURN; END IF;
  RETURN QUERY SELECT g.state, CASE WHEN g.state = 'ready' THEN g.png END;
END $$;

-- The jobs part: the CV of one view as it is now (null when the view was made again or is gone). The pages are made
-- from this CV, never from a CV a work row names.
CREATE FUNCTION guest_view_cv(p_app uuid, p_level text, p_view_at timestamptz) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT cv_id FROM shared_views
  WHERE application_id = p_app AND level = p_level AND client_id = ctx_client() AND created_at = p_view_at
$$;

-- The jobs part, before it renders the pages of one view: 'stale' (the view was made again or is gone), 'kept' (the
-- same pages are stored already: they now belong to this view), or 'render'.
CREATE FUNCTION guest_pages_start(p_app uuid, p_level text, p_view_at timestamptz, p_key text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); v shared_views; want int; have int;
BEGIN
  IF c IS NULL THEN RAISE EXCEPTION 'work_no_client' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v FROM shared_views WHERE application_id = p_app AND level = p_level AND client_id = c;
  IF NOT FOUND OR v.created_at <> p_view_at THEN RETURN 'stale'; END IF;
  SELECT count(*) INTO want FROM cv_pages WHERE cv_id = v.cv_id;
  SELECT count(*) INTO have FROM guest_pages WHERE application_id = p_app AND level = p_level AND pages_key = p_key
    AND page IN (SELECT page FROM cv_pages WHERE cv_id = v.cv_id);
  IF want > 0 AND have = want THEN
    DELETE FROM guest_pages WHERE application_id = p_app AND level = p_level AND pages_key <> p_key;
    UPDATE guest_pages SET view_at = p_view_at WHERE application_id = p_app AND level = p_level;
    RETURN 'kept';
  END IF;
  RETURN 'render';
END $$;

-- Stores one page of one view. A ready page must carry a PNG; a withheld one carries none. The view's older pages go
-- at the first page stored. -> false when the view was made again since (nothing stored).
CREATE FUNCTION guest_page_put(p_app uuid, p_level text, p_view_at timestamptz, p_key text, p_page int, p_state text,
                               p_reason text, p_png bytea) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); v shared_views;
BEGIN
  IF c IS NULL THEN RAISE EXCEPTION 'work_no_client' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v FROM shared_views WHERE application_id = p_app AND level = p_level AND client_id = c FOR KEY SHARE;
  IF NOT FOUND OR v.created_at <> p_view_at THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM cv_pages WHERE cv_id = v.cv_id AND page = p_page) THEN
    RAISE EXCEPTION 'page_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF p_state = 'ready' AND (p_png IS NULL OR substring(p_png FROM 1 FOR 8) <> '\x89504e470d0a1a0a'::bytea) THEN
    RAISE EXCEPTION 'page_not_png' USING ERRCODE = '22023';
  END IF;
  DELETE FROM guest_pages WHERE application_id = p_app AND level = p_level AND view_at <> p_view_at;
  INSERT INTO guest_pages (application_id, level, page, client_id, cv_id, person_id, view_at, pages_key, state, reason, png)
  VALUES (p_app, p_level, p_page, v.client_id, v.cv_id, v.person_id, p_view_at, p_key, p_state, left(p_reason, 40),
          CASE WHEN p_state = 'ready' THEN p_png END)
  ON CONFLICT (application_id, level, page) DO UPDATE SET view_at = excluded.view_at, pages_key = excluded.pages_key,
    state = excluded.state, reason = excluded.reason, png = excluded.png, created_at = now();
  RETURN true;
END $$;

-- Outbox ----------------------------------------------------------------
-- The next events after a listener's cursor, those with a name it subscribed to; the cursor moves past everything
-- looked at. The cursor row is locked, so two workers never take the same event.
-- The cursor is a position (transaction, event id) and only events of FINISHED transactions are read: those whose
-- transaction number is below the oldest transaction still open (pg_snapshot_xmin). A transaction that stays open
-- for a long time (an unpack) holds back everything after it, and nothing is skipped when it commits: an event can
-- never appear behind the cursor. p_horizon is only for the tests. p_replay false: a listener new to the table
-- starts at the newest event.
CREATE FUNCTION outbox_take(p_listener text, p_names text[], p_limit int DEFAULT 100, p_replay boolean DEFAULT true,
                            p_horizon xid8 DEFAULT NULL)
RETURNS TABLE (id bigint, at timestamptz, client_id uuid, unit_id uuid, job_id uuid, run_id uuid, link_id uuid,
               name text, details jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
DECLARE cur_tx xid8; cur_id bigint; new_tx xid8; new_id bigint; horizon xid8;
BEGIN
  IF current_setting('role') <> 'r_jobs' THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  INSERT INTO outbox_cursors (listener, last_event_id, last_tx)
  SELECT p_listener, coalesce(x.id, 0), coalesce(x.tx, '0'::xid8)
  FROM (SELECT 1) one LEFT JOIN LATERAL
       (SELECT e.id, e.tx FROM events e WHERE NOT p_replay ORDER BY e.tx DESC, e.id DESC LIMIT 1) x ON true
  ON CONFLICT (listener) DO NOTHING;
  SELECT c.last_tx, c.last_event_id INTO cur_tx, cur_id FROM outbox_cursors c WHERE c.listener = p_listener FOR UPDATE;
  horizon := coalesce(p_horizon, pg_snapshot_xmin(pg_current_snapshot()));
  SELECT x.tx, x.id INTO new_tx, new_id FROM (
    SELECT e.tx, e.id FROM events e WHERE (e.tx, e.id) > (cur_tx, cur_id) AND e.tx < horizon
    ORDER BY e.tx, e.id LIMIT greatest(p_limit, 1)) x ORDER BY x.tx DESC, x.id DESC LIMIT 1;
  IF new_id IS NULL THEN RETURN; END IF;
  UPDATE outbox_cursors c SET last_tx = new_tx, last_event_id = new_id, updated_at = now() WHERE c.listener = p_listener;
  RETURN QUERY
    SELECT e.id, e.at, e.client_id, e.unit_id, e.job_id, e.run_id, e.link_id, e.name, e.details
    FROM events e WHERE (e.tx, e.id) > (cur_tx, cur_id) AND (e.tx, e.id) <= (new_tx, new_id) AND e.name = ANY (p_names)
    ORDER BY e.tx, e.id;
END $$;

-- A listener failed on one event. Counts the try. At p_max tries the event is set aside: the cursor moves past it,
-- one row keeps the code, and the operations page lists it. -> true when it was set aside.
CREATE FUNCTION outbox_fail(p_listener text, p_event bigint, p_code text, p_max int DEFAULT 5) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int; t xid8;
BEGIN
  IF current_setting('role') <> 'r_jobs' THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  INSERT INTO outbox_failures (listener, event_id, tries, code) VALUES (p_listener, p_event, 1, left(p_code, 64))
  ON CONFLICT (listener, event_id) DO UPDATE SET tries = outbox_failures.tries + 1, code = excluded.code, at = now()
  RETURNING tries INTO n;
  IF n < greatest(p_max, 1) THEN RETURN false; END IF;
  UPDATE outbox_failures SET set_aside = true WHERE listener = p_listener AND event_id = p_event;
  SELECT e.tx INTO t FROM events e WHERE e.id = p_event;
  UPDATE outbox_cursors c SET last_tx = t, last_event_id = p_event, updated_at = now()
    WHERE c.listener = p_listener AND (c.last_tx, c.last_event_id) < (t, p_event);
  RETURN true;
END $$;

-- What was set aside for this client, for the operations page.
CREATE FUNCTION outbox_set_aside() RETURNS TABLE (listener text, event_name text, code text, tries int, at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM _need_user();
  RETURN QUERY SELECT f.listener, e.name, f.code, f.tries, f.at FROM outbox_failures f JOIN events e ON e.id = f.event_id
    WHERE f.set_aside AND e.client_id = ctx_client() ORDER BY f.at DESC LIMIT 50;
END $$;

-- Does this client have the module that owns a listener, switched on? (DONE default 83: the mock email and notice
-- listener is a module of both clients.) The role guard sits outside the handler so it is never swallowed; any other
-- fault answers false: a fault never gives a client a module's mail.
CREATE FUNCTION outbox_module_on(p_client uuid, p_module text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE yes boolean;
BEGIN
  IF current_setting('role') <> 'r_jobs' THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  BEGIN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM client_modules WHERE client_id = $1 AND module = $2 AND enabled)' INTO yes USING p_client, p_module;
    RETURN coalesce(yes, false);
  EXCEPTION WHEN OTHERS THEN
    RETURN false;
  END;
END $$;

-- One feed row for one event. The same event twice is one row.
CREATE FUNCTION feed_put(p_event bigint, p_kind text, p_client uuid, p_unit uuid, p_job uuid, p_run uuid, p_link uuid,
                         p_at timestamptz, p_details jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF current_setting('role') <> 'r_jobs' THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  INSERT INTO notifications (client_id, unit_id, job_id, run_id, link_id, event_id, kind, at, details)
  VALUES (p_client, p_unit, p_job, p_run, p_link, p_event, p_kind, p_at, coalesce(p_details, '{}'))
  ON CONFLICT (event_id) DO NOTHING;
END $$;

-- What the mail listener needs about one link: the sender's box, the job's title, who it went to, and how far the
-- answers are.
CREATE FUNCTION outbox_link_info(p_link uuid)
RETURNS TABLE (sender_box text, job_title text, reviewer_label text, people int, answered int,
               notified_opened boolean, notified_answered boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
#variable_conflict use_column
BEGIN
  IF current_setting('role') <> 'r_jobs' THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT l.sender_box, j.title, rv.label,
           link_people_count(l.id),
           (SELECT count(*)::int FROM link_answers la WHERE la.link_id = l.id),
           EXISTS (SELECT 1 FROM events e WHERE e.link_id = l.id AND e.name = 'message.sent' AND e.details ->> 'kind' = 'notice_opened'),
           EXISTS (SELECT 1 FROM events e WHERE e.link_id = l.id AND e.name = 'message.sent' AND e.details ->> 'kind' = 'notice_answered')
    FROM links l JOIN jobs j ON j.id = l.job_id LEFT JOIN reviewers rv ON rv.id = l.reviewer_id
    WHERE l.id = p_link AND l.client_id = ctx_client();
END $$;

-- Queue -----------------------------------------------------------------
-- Adds one row for the caller's client. Same (kind, key) again: returns the existing id.
-- As r_user: only the kinds unpack, job_file, ai_draft, mask, score, for a run, job or person the caller can see
-- (payload keys run_id, job_id, person_id, cv_id are checked when present; at least one must be).
CREATE FUNCTION work_add(p_kind text, p_key text, p_payload jsonb DEFAULT '{}', p_run_id uuid DEFAULT NULL,
                         p_run_after timestamptz DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); wid bigint; pl jsonb := coalesce(p_payload, '{}'); run uuid; named int := 0;
BEGIN
  IF c IS NULL THEN RAISE EXCEPTION 'work_no_client' USING ERRCODE = '42501'; END IF;
  run := coalesce(p_run_id, (pl ->> 'run_id')::uuid);
  IF run IS NOT NULL AND NOT EXISTS (SELECT 1 FROM runs WHERE id = run AND client_id = c) THEN
    RAISE EXCEPTION 'run_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF current_setting('role') = 'r_user' THEN
    IF p_kind NOT IN ('unpack','job_file','ai_draft','mask','score','ai_eval','guest_pages') THEN
      RAISE EXCEPTION 'work_kind_not_allowed' USING ERRCODE = '42501';
    END IF;
    IF run IS NOT NULL THEN
      IF NOT run_visible(run) THEN RAISE EXCEPTION 'run_not_found' USING ERRCODE = 'P0002'; END IF;
      named := named + 1;
    END IF;
    IF pl ? 'job_id' THEN
      IF NOT job_visible((pl ->> 'job_id')::uuid) THEN RAISE EXCEPTION 'job_not_found' USING ERRCODE = 'P0002'; END IF;
      named := named + 1;
    END IF;
    IF pl ? 'person_id' THEN
      IF NOT person_visible((pl ->> 'person_id')::uuid) THEN RAISE EXCEPTION 'person_not_found' USING ERRCODE = 'P0002'; END IF;
      named := named + 1;
    END IF;
    IF pl ? 'cv_id' THEN
      IF NOT EXISTS (SELECT 1 FROM cvs WHERE id = (pl ->> 'cv_id')::uuid AND client_id = c AND person_visible(person_id)) THEN
        RAISE EXCEPTION 'cv_not_found' USING ERRCODE = 'P0002';
      END IF;
      named := named + 1;
    END IF;
    IF named = 0 AND p_kind <> 'ai_eval' THEN RAISE EXCEPTION 'work_names_nothing' USING ERRCODE = '22023'; END IF;
  END IF;
  INSERT INTO work (client_id, kind, key, payload, run_id, run_after)
  VALUES (c, p_kind, p_key, pl, run, coalesce(p_run_after, now()))
  ON CONFLICT (kind, key) DO NOTHING
  RETURNING id INTO wid;
  IF wid IS NULL THEN SELECT id INTO wid FROM work WHERE kind = p_kind AND key = p_key AND client_id = c; END IF;
  RETURN wid;
END $$;

-- Transfer a terminal job-file or draft result to its own input. A cleanup row survives the gap
-- between acknowledging a file and unlinking its spool path. Neither branch touches a later upload.
CREATE FUNCTION _job_work_ended() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.kind = 'job_file' THEN
    IF NEW.state = 'failed' THEN
      UPDATE job_texts SET pending_file_id = NULL, criteria_state = 'failed'
      WHERE client_id = NEW.client_id AND job_id::text = NEW.payload ->> 'job_id' AND criteria_state = 'drafting'
        AND pending_file_id IS NOT NULL AND replace(pending_file_id::text, '-', '') = NEW.payload ->> 'file_id';
    END IF;
    IF NEW.payload ? 'file_id' THEN
      INSERT INTO work (client_id, kind, key, payload)
      VALUES (NEW.client_id, 'remove_job_file', 'remove_job_file:' || NEW.id, NEW.payload)
      ON CONFLICT (kind, key) DO NOTHING;
    END IF;
  ELSE
    UPDATE job_texts SET criteria_state = 'failed'
    WHERE client_id = NEW.client_id AND job_id::text = NEW.payload ->> 'job_id' AND draft_work_id = NEW.id
      AND pending_file_id IS NULL AND criteria_state = 'drafting';
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER job_work_ended AFTER UPDATE OF state ON work FOR EACH ROW
WHEN ((NEW.kind = 'job_file' AND NEW.state IN ('done', 'failed')) OR (NEW.kind = 'ai_draft' AND NEW.state = 'failed'))
EXECUTE FUNCTION _job_work_ended();

-- How many times one work row may be claimed: the client's setting work_claims_max, or 3.
CREATE FUNCTION _work_claims_max(p_client uuid) RETURNS int
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT (s.value #>> '{}')::int FROM settings s
                   WHERE s.client_id = p_client AND s.key = 'work_claims_max'), 3)
$$;

-- Takes one ready row (or one whose lease ran out), skipping rows another worker holds.
-- Runs take turns: the row whose run has the fewest running rows, then the lowest id.
-- The row carries client_id: the worker sets app.client_id from it.
-- A row is claimed at most _work_claims_max times. A row whose lease ran out after its last allowed claim had
-- a worker that died on every try (out of memory, killed): it ends as failed with the code worker_died and is
-- never claimed again, so one bad upload cannot stop the queue for good.
CREATE FUNCTION work_claim(p_kinds text[], p_worker text, p_lease_seconds int DEFAULT 300) RETURNS SETOF work
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE wid bigint;
BEGIN
  UPDATE work w SET state = 'failed', last_error_code = 'worker_died', locked_by = NULL, locked_until = NULL
  WHERE w.kind = ANY (p_kinds) AND w.state = 'running' AND w.locked_until < now()
    AND w.attempts >= _work_claims_max(w.client_id);
  SELECT w.id INTO wid FROM work w
  WHERE w.kind = ANY (p_kinds) AND w.run_after <= now()
    AND (w.state = 'ready' OR (w.state = 'running' AND w.locked_until < now()))
  ORDER BY (SELECT count(*) FROM work r WHERE r.run_id = w.run_id AND r.state = 'running'), w.id
  LIMIT 1 FOR UPDATE OF w SKIP LOCKED;
  IF wid IS NULL THEN RETURN; END IF;
  RETURN QUERY
    UPDATE work SET state = 'running', attempts = attempts + 1, locked_by = p_worker,
                    locked_until = now() + make_interval(secs => p_lease_seconds)
    WHERE id = wid RETURNING *;
END $$;

-- The attempt and worker identify this claim even when the same worker later reclaims the row.
CREATE FUNCTION work_done(p_id bigint, p_attempt int, p_worker text) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH finished AS (
    UPDATE work SET state = 'done', locked_by = NULL, locked_until = NULL
    WHERE id = p_id AND state = 'running' AND attempts = p_attempt AND locked_by = p_worker RETURNING id
  ) SELECT EXISTS (SELECT 1 FROM finished)
$$;

-- Fails one try. Tries again later until the row has been claimed _work_claims_max times (3), unless p_retry is false.
CREATE FUNCTION work_fail(p_id bigint, p_attempt int, p_worker text, p_error_code text, p_retry boolean DEFAULT true) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE st text;
BEGIN
  UPDATE work SET
    state = CASE WHEN p_retry AND attempts < _work_claims_max(client_id) THEN 'ready' ELSE 'failed' END,
    run_after = now() + make_interval(secs => 10 * attempts),
    last_error_code = p_error_code, locked_by = NULL, locked_until = NULL
  WHERE id = p_id AND state = 'running' AND attempts = p_attempt AND locked_by = p_worker RETURNING state INTO st;
  RETURN st;
END $$;

-- Stops a run the caller can see. Returns the number of waiting work rows dropped.
CREATE FUNCTION run_stop(p_run_id uuid) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r runs; dropped int;
BEGIN
  PERFORM _need_user();
  SELECT * INTO r FROM runs WHERE id = p_run_id AND client_id = ctx_client();
  IF NOT FOUND OR NOT run_visible(r.id) THEN RAISE EXCEPTION 'run_not_found' USING ERRCODE = 'P0002'; END IF;
  UPDATE runs SET status = 'stopped', closed_at = coalesce(closed_at, now()) WHERE id = r.id;
  DELETE FROM work WHERE run_id = r.id AND state = 'ready';
  GET DIAGNOSTICS dropped = ROW_COUNT;
  UPDATE run_items SET outcome = 'failed', fail_code = 'run_stopped' WHERE run_id = r.id AND outcome IS NULL;
  UPDATE run_uploads SET state = 'refused', refuse_code = 'run_stopped', file_name = NULL
    WHERE run_id = r.id AND state = 'spooled';
  UPDATE run_uploads SET file_name = NULL WHERE run_id = r.id;
  PERFORM _event_write(r.client_id, 'run.stopped', jsonb_build_object('dropped', dropped), r.job_id, r.id, NULL,
                       NULL, NULL, NULL, r.unit_id, 'user', ctx_role());
  RETURN dropped;
END $$;

-- Budget (rows live in keep; see db/keep.sql) ------------------------------
-- One budget for the site (keep.budget, row 1): what was spent and held, and the site's limit, which no screen
-- changes. On top of it each client has its own limit (keep.client_limits; no row: the site's limit). A call of a
-- client is refused when the site's spend would pass the lower of the two. So one client's user can stop that
-- client's AI calls and nobody else's.
CREATE FUNCTION _budget_limit(p_client uuid) RETURNS numeric    -- plpgsql: keep is built after this file
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RETURN (SELECT least(b.limit_usd, coalesce((SELECT cl.limit_usd FROM keep.client_limits cl
                                              WHERE cl.client_id = p_client), b.limit_usd))
          FROM keep.budget b WHERE b.id = 1);
END $$;

-- All active reservations count against this month's available money, even across month end.
CREATE FUNCTION tenant_budget_usage(p_site_max numeric DEFAULT 10)
RETURNS TABLE (spent numeric, held numeric, calls bigint, hard_remaining numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE month_start timestamptz := date_trunc('month', now(), 'UTC');
BEGIN
  RETURN QUERY
    WITH usage AS (
      SELECT coalesce(sum(cost_usd) FILTER (WHERE at >= month_start), 0) AS monthly,
             count(*) FILTER (WHERE at >= month_start AND status = 'ok') AS calls,
             coalesce(sum(cost_usd), 0) AS lifetime
      FROM keep.ai_usage WHERE client_id = ctx_client()
    ), reservations AS (
      SELECT coalesce(sum(usd) FILTER (WHERE booked_at IS NULL), 0) AS pending,
             coalesce(sum(usd) FILTER (WHERE booked_at >= month_start), 0) AS monthly,
             coalesce(sum(usd), 0) AS total
      FROM keep.budget_holds WHERE client_id = ctx_client()
    )
    SELECT u.monthly + r.monthly, r.pending, u.calls,
           least(least(b.limit_usd, p_site_max) - b.spent_usd - b.held_usd,
                 c.limit_usd - u.lifetime - r.total)
    FROM usage u CROSS JOIN reservations r CROSS JOIN keep.budget b
    LEFT JOIN keep.client_limits c ON c.client_id = ctx_client() WHERE b.id = 1;
END $$;

-- A lost worker may already have sent its call. Book the upper bound after the 3-minute
-- queue lease, or on upgrade for legacy holds without an owner. A late receipt replaces it.
CREATE FUNCTION _budget_reconcile() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE total numeric;
BEGIN
  PERFORM 1 FROM keep.budget WHERE id = 1 FOR UPDATE;
  WITH expired AS (
    UPDATE keep.budget_holds SET booked_at = now()
    WHERE booked_at IS NULL AND (client_id IS NULL OR at < now() - interval '5 minutes')
    RETURNING usd
  ) SELECT sum(usd) INTO total FROM expired;
  IF total IS NOT NULL THEN
    UPDATE keep.budget SET spent_usd = spent_usd + total, held_usd = greatest(0, held_usd - total) WHERE id = 1;
  END IF;
END $$;

-- Serialize admission and settlement on the site row. Use fresh reads after taking its lock.
CREATE FUNCTION budget_hold(p_call_key text, p_usd numeric, p_month_default numeric DEFAULT 450,
                            p_site_max numeric DEFAULT 10) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); month_cap numeric; usage record; hold_key text := p_call_key || ':' || c::text;
BEGIN
  IF c IS NULL OR p_usd IS NULL OR p_usd < 0 THEN RETURN false; END IF;
  PERFORM _budget_reconcile();
  IF EXISTS (SELECT 1 FROM keep.ai_usage WHERE ledger_key = 'reservation:' || hold_key) THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM keep.budget_holds WHERE call_key = hold_key AND booked_at IS NULL AND usd = ceil(p_usd * 1e6) / 1e6)
    THEN RETURN true; END IF;
  p_usd := ceil(p_usd * 1e6) / 1e6;
  SELECT (value #>> '{}')::numeric INTO month_cap FROM settings
    WHERE client_id = c AND key = 'ai.budget_usd_month' AND jsonb_typeof(value) = 'number';
  SELECT * INTO usage FROM tenant_budget_usage(p_site_max);
  IF usage.hard_remaining <= 0 OR p_usd > usage.hard_remaining THEN RETURN false; END IF;
  month_cap := coalesce(month_cap, p_month_default);
  IF usage.spent + usage.held >= month_cap OR usage.spent + usage.held + p_usd > month_cap
    THEN RETURN false; END IF;
  INSERT INTO keep.budget_holds (client_id, call_key, usd) VALUES (c, hold_key, p_usd)
    ON CONFLICT (call_key) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE keep.budget SET held_usd = held_usd + p_usd WHERE id = 1;
  RETURN true;
END $$;

-- Releases the hold, adds the cost to spent, stores the usage row. Returns its id.
-- p_usage: the keep.ai_usage columns as JSON. client_id is the caller's client when one is set.
CREATE FUNCTION budget_settle(p_call_key text, p_usage jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE h numeric; u jsonb := coalesce(p_usage, '{}'); uid uuid; cost numeric;
        receipt text := 'reservation:' || p_call_key || ':' || ctx_client()::text;
        reserved record; estimated numeric := 0;
BEGIN
  PERFORM 1 FROM keep.budget WHERE id = 1 FOR UPDATE;
  SELECT id INTO uid FROM keep.ai_usage WHERE ledger_key = receipt;
  IF FOUND THEN RETURN uid; END IF;
  DELETE FROM keep.budget_holds WHERE
    (client_id = ctx_client() AND call_key = p_call_key || ':' || ctx_client()::text)
    OR (client_id IS NULL AND call_key = p_call_key)
    RETURNING usd, booked_at INTO reserved;
  IF FOUND THEN
    IF reserved.booked_at IS NULL THEN h := reserved.usd;
    ELSE estimated := reserved.usd;
    END IF;
  END IF;
  INSERT INTO keep.ai_usage (at, client_id, run_id, subject_key, purpose, call_key, model, prompt_version,
                             input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, ms,
                             status, origin, ledger_key, fail_code)
  VALUES (coalesce((u ->> 'at')::timestamptz, now()),
          coalesce(ctx_client(), (u ->> 'client_id')::uuid),
          (u ->> 'run_id')::uuid, (u ->> 'subject_key')::uuid, u ->> 'purpose',
          coalesce(u ->> 'call_key', p_call_key), u ->> 'model', u ->> 'prompt_version',
          coalesce((u ->> 'input_tokens')::int, 0), coalesce((u ->> 'output_tokens')::int, 0),
          coalesce((u ->> 'cache_read_tokens')::int, 0), coalesce((u ->> 'cache_write_tokens')::int, 0),
          coalesce((u ->> 'cost_usd')::numeric, 0), (u ->> 'ms')::int,
          coalesce(u ->> 'status', 'ok'), coalesce(u ->> 'origin', 'product'), coalesce(u ->> 'ledger_key', receipt),
          left(u ->> 'fail_code', 40))
  RETURNING id, cost_usd INTO uid, cost;
  UPDATE keep.budget SET held_usd = greatest(held_usd - coalesce(h, 0), 0), spent_usd = spent_usd + cost - estimated
  WHERE id = 1;
  RETURN uid;
END $$;

-- limit_usd: the caller's client's limit (never above the site's). site_limit_usd: the site's own.
CREATE FUNCTION budget_get() RETURNS TABLE (limit_usd numeric, warn_usd numeric, spent_usd numeric, held_usd numeric,
                                            site_limit_usd numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RETURN QUERY SELECT _budget_limit(ctx_client())::numeric, b.warn_usd::numeric, b.spent_usd::numeric,
                      b.held_usd::numeric, b.limit_usd::numeric
               FROM keep.budget b WHERE b.id = 1;
END $$;

-- Sets the limit of the caller's client only, from 0 up to the site's limit and p_max_usd (AI_BUDGET_USD).
-- The site's limit is never changed here. Any signed-in user, once a minute per client. Writes budget.changed
-- in that client, with the user who did it. Returns the old limit.
CREATE FUNCTION budget_set_limit(p_usd numeric, p_max_usd numeric) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); site numeric; old numeric;
BEGIN
  PERFORM _need_user();
  SELECT limit_usd INTO site FROM keep.budget WHERE id = 1;
  IF p_usd IS NULL OR p_usd < 0 OR p_usd > least(coalesce(p_max_usd, site), site) THEN
    RAISE EXCEPTION 'budget_over_max' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('budget:' || c::text, 0));   -- two changes at once: one waits, then is slowed
  IF EXISTS (SELECT 1 FROM events WHERE client_id = c AND name = 'budget.changed' AND at > now() - interval '1 minute') THEN
    RAISE EXCEPTION 'slow_down' USING ERRCODE = '53400';
  END IF;
  old := _budget_limit(c);
  INSERT INTO keep.client_limits (client_id, limit_usd, set_by, set_at) VALUES (c, p_usd, ctx_user(), now())
  ON CONFLICT (client_id) DO UPDATE SET limit_usd = excluded.limit_usd, set_by = excluded.set_by, set_at = excluded.set_at;
  PERFORM _event_write(c, 'budget.changed', jsonb_build_object('old_usd', old, 'new_usd', p_usd),
                       NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'user', ctx_role());
  RETURN old;
END $$;

-- Refusals ------------------------------------------------------------------
-- The person has scope rows and none names a unit of the caller's. Internal.
CREATE FUNCTION _scoped_out(p_person uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM person_scopes s WHERE s.person_id = p_person)
     AND NOT EXISTS (SELECT 1 FROM person_scopes s WHERE s.person_id = p_person AND s.unit_id = ANY (ctx_units()))
$$;

-- Would a search or an id match something outside the caller's units, pay rank or a person's scope,
-- inside the same client? Returns unit | pay_band | person_scope, or null. Internal.
CREATE FUNCTION _hidden_reason(p_kind text, p_q text) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); q text := lower(btrim(coalesce(p_q, ''))); j jobs; p persons; pid uuid; w text;
BEGIN
  IF c IS NULL OR q = '' THEN RETURN NULL; END IF;
  IF p_kind = 'job' THEN
    IF q !~ '^[0-9a-f-]{36}$' THEN RETURN NULL; END IF;
    SELECT * INTO j FROM jobs WHERE id = q::uuid AND client_id = c;
    IF FOUND AND NOT job_visible(j.id) THEN
      RETURN CASE WHEN j.unit_id = ANY (ctx_units()) THEN 'pay_band' ELSE 'unit' END;
    END IF;
    RETURN NULL;
  END IF;
  IF p_kind IN ('person','cv') THEN
    IF q !~ '^[0-9a-f-]{36}$' THEN RETURN NULL; END IF;
    IF p_kind = 'cv' THEN SELECT person_id INTO pid FROM cvs WHERE id = q::uuid AND client_id = c;
    ELSE pid := q::uuid; END IF;
    SELECT * INTO p FROM persons WHERE id = pid AND client_id = c;
    IF NOT FOUND OR person_visible(p.id) THEN RETURN NULL; END IF;
    IF _scoped_out(p.id) THEN RETURN 'person_scope'; END IF;
    IF EXISTS (SELECT 1 FROM applications a JOIN jobs jj ON jj.id = a.job_id
               WHERE a.person_id = p.id AND jj.pay_rank > coalesce(ctx_pay(), 0)) THEN
      RETURN 'pay_band';
    END IF;
    RETURN 'unit';
  END IF;
  IF p_kind = 'text' THEN
    IF length(q) < 2 THEN RETURN NULL; END IF;
    FOR w IN SELECT x FROM regexp_split_to_table(q, '\s+') x WHERE length(x) >= 4 LOOP
      IF EXISTS (SELECT 1 FROM pay_bands b WHERE b.client_id = c AND b.rank > coalesce(ctx_pay(), 0)
                 AND (position(w IN lower(b.name)) > 0 OR position(w IN lower(b.code)) > 0)) THEN
        RETURN 'pay_band';
      END IF;
    END LOOP;
    SELECT * INTO j FROM jobs jj WHERE jj.client_id = c AND NOT job_visible(jj.id)
      AND (position(q IN lower(jj.title)) > 0 OR position(q IN lower(coalesce(jj.pay_band, ''))) > 0
           OR lower(coalesce(jj.external_ref, '')) = q)
    ORDER BY (jj.unit_id = ANY (ctx_units())) DESC LIMIT 1;
    IF FOUND THEN RETURN CASE WHEN j.unit_id = ANY (ctx_units()) THEN 'pay_band' ELSE 'unit' END; END IF;
    FOR p IN SELECT * FROM persons x WHERE x.client_id = c
               AND (position(q IN lower(coalesce(x.name, ''))) > 0 OR lower(coalesce(x.email, '')) = q
                    OR (length(regexp_replace(q, '\D', '', 'g')) >= 6
                        AND regexp_replace(coalesce(x.phone, ''), '\D', '', 'g') = regexp_replace(q, '\D', '', 'g')))
             LIMIT 50 LOOP
      IF NOT person_visible(p.id) THEN
        IF _scoped_out(p.id) THEN RETURN 'person_scope'; END IF;
        IF EXISTS (SELECT 1 FROM applications a JOIN jobs jj ON jj.id = a.job_id
                   WHERE a.person_id = p.id AND jj.pay_rank > coalesce(ctx_pay(), 0)) THEN RETURN 'pay_band'; END IF;
        RETURN 'unit';
      END IF;
    END LOOP;
    RETURN NULL;
  END IF;
  RETURN NULL;
END $$;

-- Called when a search or an id found nothing. Writes one access.blocked event when something
-- exists outside the caller's scope. Returns nothing, so no route can show the answer.
-- p_kind: job | person | cv (p_q is an id) or text (p_q is the search text).
CREATE FUNCTION hidden_match(p_kind text, p_q text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE reason text;
BEGIN
  IF current_setting('role') <> 'r_user' THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  reason := _hidden_reason(p_kind, p_q);
  IF reason IS NOT NULL THEN
    PERFORM _event_write(ctx_client(), 'access.blocked', jsonb_build_object('reason', reason, 'target_kind', p_kind),
                         NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'user', ctx_role());
  END IF;
END $$;

-- Erasing a person from the free text of other rows (gate 3, next 1). `_erase_fold` writes a text with tone marks and
-- other accents removed, one character for one, so a position in it is a position in the original. `_erase_text`
-- replaces each whole-word match of the patterns with [erased]: "plan" is not a match for "Lan".
CREATE FUNCTION _erase_fold(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $f$
  SELECT lower(translate(t, 'àÀáÁạẠảẢãÃâÂầẦấẤậẬẩẨẫẪăĂằẰắẮặẶẳẲẵẴèÈéÉẹẸẻẺẽẼêÊềỀếẾệỆểỂễỄìÌíÍịỊỉỈĩĨòÒóÓọỌỏỎõÕôÔồỒốỐộỘổỔỗỖơƠờỜớỚợỢởỞỡỠùÙúÚụỤủỦũŨưƯừỪứỨựỰửỬữỮỳỲýÝỵỴỷỶỹỸđĐäåāąÄÅçćčÇëēęěËïîīÏñńÑöøōÖØšşŠüūůÜžźżŽÿ', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaeeeeeeeeeeeeeeeeeeeeeeiiiiiiiiiioooooooooooooooooooooooooooooooooouuuuuuuuuuuuuuuuuuuuuuyyyyyyyyyyddaaaaaacccceeeeeiiiinnnooooosssuuuuzzzzy'))
$f$;

CREATE FUNCTION _erase_text(t text, pats text[]) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $f$
DECLARE out text := ''; rest text := t; f text := _erase_fold(t); m text[]; p text; best text[]; cut int;
BEGIN
  IF t IS NULL THEN RETURN NULL; END IF;
  LOOP
    best := NULL;
    FOREACH p IN ARRAY pats LOOP
      m := regexp_match(f, '^(.*?)(' || p || ')');
      IF m IS NOT NULL AND (best IS NULL OR length(m[1]) < length(best[1])
                            OR (length(m[1]) = length(best[1]) AND length(m[2]) > length(best[2]))) THEN
        best := m;
      END IF;
    END LOOP;
    EXIT WHEN best IS NULL OR length(best[2]) = 0;
    cut := length(best[1]) + length(best[2]);
    out := out || substr(rest, 1, length(best[1])) || '[erased]';
    rest := substr(rest, cut + 1);
    f := substr(f, cut + 1);
  END LOOP;
  RETURN out || rest;
END $f$;

-- The patterns for one person: the whole name, the email, the phone (digits with any separators, with or without
-- the country code 84), and each name word of 3 letters or more. Whole words only. A word in `p_shared` (folded; a word
-- another person of the client also carries, as the family name "Nguyen" or the middle name "Thi") is not a pattern
-- on its own: erasing one person never rewrites another's name. The whole name as a phrase still goes.
CREATE FUNCTION _erase_patterns(p_name text, p_email text, p_phone text, p_shared text[] DEFAULT '{}') RETURNS text[]
LANGUAGE plpgsql IMMUTABLE AS $f$
DECLARE pats text[] := '{}'; w text; ws text[]; d text; core text; esc text := '([.^$*+?()\[\]{}|\\-])';
BEGIN
  IF p_name IS NOT NULL AND length(btrim(p_name)) >= 3 THEN
    ws := regexp_split_to_array(btrim(_erase_fold(p_name)), '[^[:alnum:]]+');
    ws := array_remove(ws, '');
    IF cardinality(ws) > 1 THEN
      pats := pats || ('(?<![[:alnum:]_])' || (SELECT string_agg(regexp_replace(x, esc, '\\\1', 'g'), '[^[:alnum:]]+') FROM unnest(ws) x)
                       || '(?![[:alnum:]_])');
    END IF;
    FOREACH w IN ARRAY ws LOOP
      IF length(w) >= 3 AND (cardinality(ws) = 1 OR NOT (w = ANY (coalesce(p_shared, '{}')))) THEN   -- a one-word name is the full name
        pats := pats || ('(?<![[:alnum:]_])' || regexp_replace(w, esc, '\\\1', 'g') || '(?![[:alnum:]_])');
      END IF;
    END LOOP;
  END IF;
  IF p_email IS NOT NULL AND length(btrim(p_email)) >= 3 THEN
    pats := pats || ('(?<![[:alnum:]_])' || regexp_replace(_erase_fold(btrim(p_email)), esc, '\\\1', 'g') || '(?![[:alnum:]_])');
  END IF;
  IF p_phone IS NOT NULL THEN
    d := regexp_replace(p_phone, '[^0-9]', '', 'g');
    IF length(d) >= 8 THEN
      core := regexp_replace(d, '^(84|0)', '');  -- the same number with 0, +84 or 84 in front
      pats := pats || ('(?<![0-9])(?:\+?84|0)?[^0-9]*' || regexp_replace(core, '(.)', '\1[^0-9]*', 'g') || '(?![0-9])');
      pats := pats || ('(?<![0-9])' || regexp_replace(d, '(.)', '\1[^0-9]*', 'g') || '(?![0-9])');
    END IF;
  END IF;
  RETURN pats;
END $f$;

-- People ----------------------------------------------------------------------
-- The erase walk (security design, question 2 and section 3). Any signed-in user (DONE.md default 68), for a
-- person the caller can see, 10 an hour per client. Returns the receipt id. The receipt holds counts, never a personal field.
CREATE FUNCTION erase_person(p_person_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); pr persons; t record; n bigint; total bigint := 0; ntab int := 1;
        counts jsonb := '{}'; cv_ids uuid[]; run_ids uuid[]; blanked jsonb := '{}'; unlinked bigint; work_n bigint;
        waiting bigint; rid uuid; pats text[]; col record; shared text[];
BEGIN
  PERFORM _need_user();
  SELECT * INTO pr FROM persons WHERE id = p_person_id AND client_id = c FOR UPDATE;
  IF NOT FOUND OR NOT person_visible(pr.id) THEN RAISE EXCEPTION 'person_not_found' USING ERRCODE = 'P0002'; END IF;
  -- Erases of different people share this client's hourly allowance until the receipt and event commit.
  PERFORM pg_advisory_xact_lock(hashtextextended('erase:' || c::text, 0));
  IF (SELECT count(*) FROM events WHERE client_id = c AND name = 'person.erased' AND at > clock_timestamp() - interval '1 hour') >= 10 THEN
    RAISE EXCEPTION 'slow_down' USING ERRCODE = '53400';
  END IF;
  SELECT coalesce(array_agg(id), '{}') INTO cv_ids FROM cvs WHERE person_id = pr.id;
  SELECT coalesce(array_agg(DISTINCT r), '{}') INTO run_ids FROM (
    SELECT run_id AS r FROM cvs WHERE person_id = pr.id AND run_id IS NOT NULL
    UNION SELECT run_id FROM person_sources WHERE person_id = pr.id AND run_id IS NOT NULL) x;

  -- 1. count, per table with a person_id column, in public and keep
  FOR t IN
    SELECT n2.nspname AS s, c2.relname AS r
    FROM pg_attribute a JOIN pg_class c2 ON c2.oid = a.attrelid JOIN pg_namespace n2 ON n2.oid = c2.relnamespace
    WHERE a.attname = 'person_id' AND NOT a.attisdropped AND c2.relkind = 'r' AND n2.nspname IN ('public','keep')
    ORDER BY 1, 2
  LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I WHERE person_id = $1', t.s, t.r) INTO n USING pr.id;
    IF n > 0 THEN
      counts := counts || jsonb_build_object(CASE WHEN t.s = 'public' THEN t.r ELSE t.s || '.' || t.r END, n);
      total := total + n; ntab := ntab + 1;
    END IF;
  END LOOP;
  counts := counts || jsonb_build_object('persons', 1);
  total := total + 1;
  SELECT count(*) INTO waiting FROM run_uploads WHERE run_id = ANY (run_ids) AND state = 'spooled';

  -- 2. queue rows for the person and their CVs
  DELETE FROM work WHERE client_id = c
    AND (payload ->> 'person_id' = pr.id::text OR payload ->> 'cv_id' = ANY (cv_ids::text[]));
  GET DIAGNOSTICS work_n = ROW_COUNT;
  SELECT count(*) INTO unlinked FROM run_items WHERE cv_id = ANY (cv_ids);

  -- 3. the person's name, name words, email and phone written in the client's other free text: replaced with [erased]
  --    (whole words only; tone marks and case do not matter). Events hold no free text; they are checked all the same.
  PERFORM set_config('app.erasing', 'on', true);
  SELECT coalesce(array_agg(DISTINCT w), '{}') INTO shared
    FROM persons o, regexp_split_to_table(_erase_fold(o.name), '[^[:alnum:]]+') w
    WHERE o.client_id = c AND o.id <> pr.id AND o.name IS NOT NULL AND w <> '';
  pats := _erase_patterns(pr.name, pr.email, pr.phone, shared);
  IF cardinality(pats) > 0 THEN
    FOR col IN SELECT * FROM (VALUES ('notes','body'), ('decisions','reason'), ('link_answers','comment'),
                                     ('overrules','reason'), ('tags','name')) x(tbl, colname) LOOP
      EXECUTE format('UPDATE %I SET %I = _erase_text(%I, $1) WHERE client_id = $2 AND _erase_fold(%I) ~ ANY ($1)',
                     col.tbl, col.colname, col.colname, col.colname) USING pats, c;
      GET DIAGNOSTICS n = ROW_COUNT;
      IF n > 0 THEN blanked := blanked || jsonb_build_object(col.tbl, n); END IF;
    END LOOP;
    UPDATE events SET details = _erase_text(details::text, pats)::jsonb
      WHERE client_id = c AND _erase_fold(details::text) ~ ANY (pats);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN blanked := blanked || jsonb_build_object('events', n); END IF;
  END IF;
  PERFORM set_config('app.erasing', '', true);
  SELECT sum((x.value)::bigint) INTO total FROM jsonb_each_text(counts) x;

  -- 4. upload names on the person's runs
  UPDATE run_uploads SET file_name = NULL WHERE run_id = ANY (run_ids) AND file_name IS NOT NULL;

  -- 5. delete: every row with the person_id (also where a foreign key is missing), then the person
  FOR t IN
    SELECT n2.nspname AS s, c2.relname AS r
    FROM pg_attribute a JOIN pg_class c2 ON c2.oid = a.attrelid JOIN pg_namespace n2 ON n2.oid = c2.relnamespace
    WHERE a.attname = 'person_id' AND NOT a.attisdropped AND c2.relkind = 'r' AND n2.nspname IN ('public','keep')
    ORDER BY CASE c2.relname WHEN 'cvs' THEN 1 ELSE 0 END, 1, 2
  LOOP
    EXECUTE format('DELETE FROM %I.%I WHERE person_id = $1', t.s, t.r) USING pr.id;
  END LOOP;
  DELETE FROM persons WHERE id = pr.id;

  INSERT INTO erasure_receipts (client_id, at, by_role, by_user, counts)
  VALUES (c, now(), ctx_role(), ctx_user(), jsonb_build_object('tables', counts, 'rows', total, 'erased_in_other_rows', blanked,
          'run_items_unlinked', unlinked, 'work_removed', work_n, 'uploads_waiting', waiting))
  RETURNING id INTO rid;

  PERFORM _event_write(c, 'person.erased', jsonb_build_object('receipt_id', rid::text, 'tables', ntab, 'rows', total),
                       NULL, NULL, NULL, NULL, pr.event_key, NULL, NULL, 'user', ctx_role());
  RETURN rid;
END $$;

-- New person for one CV the caller can see. Moves every row with that cv_id. Writes person.split.
-- Returns the new person's id.
CREATE FUNCTION split_person(p_cv_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); cv cvs; old persons; np uuid; t record;
BEGIN
  PERFORM _need_user();
  SELECT * INTO cv FROM cvs WHERE id = p_cv_id AND client_id = c;
  IF NOT FOUND OR NOT person_visible(cv.person_id) THEN RAISE EXCEPTION 'cv_not_found' USING ERRCODE = 'P0002'; END IF;
  IF (SELECT count(*) FROM cvs WHERE person_id = cv.person_id) < 2 THEN
    RAISE EXCEPTION 'split_single_cv' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO old FROM persons WHERE id = cv.person_id;
  INSERT INTO persons (client_id, name, provisional)
  VALUES (c, old.name, true) RETURNING id INTO np;
  INSERT INTO person_scopes (person_id, unit_id, client_id, reason, set_by)
  SELECT np, ps.unit_id, ps.client_id, ps.reason, ps.set_by FROM person_scopes ps WHERE ps.person_id = old.id;
  UPDATE cvs SET person_id = np WHERE id = cv.id;
  FOR t IN
    SELECT n2.nspname AS s, c2.relname AS r
    FROM pg_class c2 JOIN pg_namespace n2 ON n2.oid = c2.relnamespace
    WHERE c2.relkind = 'r' AND n2.nspname IN ('public','keep')
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c2.oid AND a.attname = 'cv_id' AND NOT a.attisdropped)
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c2.oid AND a.attname = 'person_id' AND NOT a.attisdropped)
  LOOP
    EXECUTE format('UPDATE %I.%I SET person_id = $1 WHERE cv_id = $2', t.s, t.r) USING np, cv.id;
  END LOOP;
  PERFORM _event_write(c, 'person.split', '{}', NULL, NULL, NULL, NULL,
                       (SELECT event_key FROM persons WHERE id = np), NULL, NULL, 'user', ctx_role());
  RETURN np;
END $$;

-- Sets who may see a person: only users with one of p_units. An empty list opens the person to the client again.
-- Called by a client module (core.restrict_person) or by a user, for a person and units of the caller's client.
-- A user may name only units of their own, for a person they can see. Writes person.restricted.
-- Returns the number of units set.
CREATE FUNCTION restrict_person(p_person_id uuid, p_units uuid[], p_reason text DEFAULT NULL) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); caller text := current_setting('role'); pr persons; us uuid[] := coalesce(p_units, '{}');
        n int; who text; who_role text;
BEGIN
  IF caller NOT IN ('r_module', 'r_user') THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO pr FROM persons WHERE id = p_person_id AND client_id = c FOR UPDATE;
  IF NOT FOUND OR (caller = 'r_user' AND NOT person_visible(pr.id)) THEN
    RAISE EXCEPTION 'person_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(us) x WHERE NOT EXISTS (SELECT 1 FROM units u WHERE u.id = x AND u.client_id = c))
     OR (caller = 'r_user' AND NOT (us <@ ctx_units())) THEN
    RAISE EXCEPTION 'unit_not_found' USING ERRCODE = 'P0002';
  END IF;
  who := CASE caller WHEN 'r_module' THEN 'module' ELSE 'user' END;
  who_role := CASE caller WHEN 'r_module' THEN (SELECT module FROM clients WHERE id = c) ELSE ctx_role() END;
  DELETE FROM person_scopes WHERE person_id = pr.id;
  INSERT INTO person_scopes (person_id, unit_id, client_id, reason, set_by)
  SELECT pr.id, d.x, c, p_reason, who FROM (SELECT DISTINCT x FROM unnest(us) x) d;
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM _event_write(c, 'person.restricted',
                       jsonb_strip_nulls(jsonb_build_object('units', n, 'reason', p_reason, 'by', who)),
                       NULL, NULL, NULL, NULL, pr.event_key, NULL, CASE WHEN n = 1 THEN us[1] END, who, who_role);
  RETURN n;
END $$;

-- The AI check (step 8). A user sets a golden pair: a CV and a job of the caller's client, and the band a careful
-- recruiter expects for them. Stored in keep.golden_pairs under the CV's file hash and the job text's hash (so a
-- pair is found again after a reset), with the user who set it. One pair per CV, job and set of criteria: set again,
-- the band changes. Returns the pair's id. The user reads no band back (keep grants a user counts only).
CREATE FUNCTION golden_pair_set(p_cv uuid, p_job uuid, p_band text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); fh text; pid uuid; jh text; ch text; gid uuid;
BEGIN
  PERFORM _need_user();
  IF p_band IS NULL OR p_band NOT IN ('strong','good','partial','low') THEN RAISE EXCEPTION 'bad_band' USING ERRCODE = '22023'; END IF;
  SELECT x.file_hash, x.person_id INTO fh, pid FROM cvs x WHERE x.id = p_cv AND x.client_id = c AND person_visible(x.person_id);
  IF NOT FOUND OR NOT job_visible(p_job) THEN RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0002'; END IF;
  SELECT coalesce(t.source_text_hash, 'job:' || p_job::text) INTO jh FROM jobs j LEFT JOIN job_texts t ON t.job_id = j.id
    WHERE j.id = p_job AND j.client_id = c;
  IF jh IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0002'; END IF;
  SELECT md5(coalesce(string_agg(concat_ws('|', k.must::text, k.kind, k.tag, k.level), ';' ORDER BY k.position), ''))
    INTO ch FROM criteria k WHERE k.job_id = p_job AND k.client_id = c;
  INSERT INTO keep.golden_pairs (client_id, cv_file_hash, job_text_hash, criteria_hash, person_id, band, model, cost_usd, set_by, stored_at)
  VALUES (c, fh, jh, ch, pid, p_band, 'expected_bands', 0, ctx_user(), now())
  ON CONFLICT (client_id, cv_file_hash, job_text_hash, criteria_hash)
  DO UPDATE SET band = excluded.band, set_by = excluded.set_by, person_id = excluded.person_id, stored_at = now()
  RETURNING id INTO gid;
  RETURN gid;
END $$;

-- What a round of the AI check reads, for the AI role: per golden pair of the caller's client, the expected band, the
-- band the product gave the same CV on the same job text (null when that CV or job is gone), the person, whether the
-- CV carried a hidden instruction (a line the AI read flagged, or a line the pattern layer held back from the AI), and the model that read it. Nothing else of cvs, jobs or applications is opened.
CREATE FUNCTION eval_collect() RETURNS TABLE (pair_id uuid, person_id uuid, expected text, got text, hidden boolean, model text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$   -- plpgsql: keep.golden_pairs is made after this file
BEGIN
  RETURN QUERY
  SELECT DISTINCT ON (g.id) g.id, c.person_id, g.band, a.band, coalesce(cardinality(r.instruction_lines) > 0, false)
         OR EXISTS (SELECT 1 FROM cv_masked_lines l WHERE l.cv_id = c.id AND l.held_back), r.model
  FROM keep.golden_pairs g
  LEFT JOIN cvs c ON c.client_id = g.client_id AND c.file_hash = g.cv_file_hash
  LEFT JOIN job_texts t ON t.client_id = g.client_id AND (t.source_text_hash = g.job_text_hash OR 'job:' || t.job_id::text = g.job_text_hash)
  LEFT JOIN applications a ON a.cv_id = c.id AND a.job_id = t.job_id AND a.client_id = g.client_id
  LEFT JOIN cv_reads r ON r.cv_id = c.id
  WHERE g.client_id = ctx_client() AND g.band IS NOT NULL
  ORDER BY g.id, a.scored_at DESC NULLS LAST;
END $$;

-- A job's own "how many nice-to-haves make a strong CV" (a share, 0 to 1), for the scoring the AI part runs. The AI role
-- reads no column of jobs (pay band, unit and title stay out of its reach): this one number, for a job of its client.
CREATE FUNCTION job_nice_half(p_job uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT nice_half FROM jobs WHERE id = p_job AND client_id = ctx_client()
$$;

-- What the AI calls cost, summed for one run, for one CV, or for both, inside the caller's client. A CV's rows
-- are the usage row of its read (cv_reads.usage_id) and the rows whose call key is a stored call of that CV.
-- read_fresh: the CV's read was a new AI call among these rows (false: a stored read was used).
-- For the events cv.scored and run.finished, which carry tokens and cost.
CREATE FUNCTION ai_usage_sum(p_run_id uuid, p_cv_id uuid)
RETURNS TABLE (calls int, reused int, input_tokens bigint, output_tokens bigint, cost_usd numeric, read_fresh boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE read_usage uuid := (SELECT r.usage_id FROM cv_reads r WHERE r.cv_id = p_cv_id);
BEGIN
  IF (p_run_id IS NULL AND p_cv_id IS NULL) OR to_regclass('keep.ai_usage') IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0::bigint, 0::bigint, 0::numeric, false;
    RETURN;
  END IF;
  RETURN QUERY
  SELECT (count(*) FILTER (WHERE u.status = 'ok'))::int, (count(*) FILTER (WHERE u.status = 'reused'))::int,
         coalesce(sum(u.input_tokens), 0)::bigint, coalesce(sum(u.output_tokens), 0)::bigint,
         coalesce(sum(u.cost_usd), 0)::numeric,
         coalesce(bool_or(u.id = read_usage AND u.status = 'ok'), false)
  FROM keep.ai_usage u
  WHERE u.client_id = ctx_client() AND (p_run_id IS NULL OR u.run_id = p_run_id)
    AND (p_cv_id IS NULL OR u.id = read_usage
         OR EXISTS (SELECT 1 FROM keep.ai_calls c
                    WHERE c.call_key = u.call_key AND c.client_id = u.client_id AND c.cv_id = p_cv_id));
END $$;

-- The AI calls of this client, newest first, for the page that shows the AI agents running (owner: "there is telemetry
-- to check AI agents run"). Never the prompt, the reply or any CV text: kind, model, tokens, cost, time, outcome.
-- A row is shown when its run (or its job) is the caller's to see; the CV is named only when the person is visible.
-- outcome: ok | reused | refused | retried (a failed try that a later try of the same call made good) | failed.
-- The totals count every call that matches, not only the page.
CREATE FUNCTION ai_calls_list(p_run uuid, p_job uuid, p_limit int DEFAULT 100, p_offset int DEFAULT 0)
RETURNS TABLE (id uuid, at timestamptz, run_id uuid, job_id uuid, cv_id uuid, subject_key uuid, purpose text,
               model text, origin text, input_tokens int, output_tokens int, cache_read_tokens int,
               cache_write_tokens int, cost_usd numeric, ms int, outcome text, fail_code text, total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM _need_user();
  IF to_regclass('keep.ai_usage') IS NULL THEN RETURN; END IF;
  RETURN QUERY
  WITH rows AS (
    SELECT u.id, u.at, u.run_id, coalesce(c.job_id, r.job_id) AS job_id, c.cv_id, cv.event_key AS cv_key,
           u.subject_key AS usage_key, u.purpose, u.model, u.origin, u.input_tokens, u.output_tokens,
           u.cache_read_tokens, u.cache_write_tokens, u.cost_usd, u.ms, u.status, u.fail_code,
           CASE WHEN c.person_id IS NULL OR person_visible(c.person_id) THEN true ELSE false END AS seen,
           EXISTS (SELECT 1 FROM keep.ai_usage o WHERE o.client_id = u.client_id AND o.call_key = u.call_key
                   AND o.status = 'ok') AS made_good
    FROM keep.ai_usage u
    LEFT JOIN runs r ON r.id = u.run_id
    LEFT JOIN keep.ai_calls c ON c.client_id = u.client_id AND c.call_key = u.call_key
    LEFT JOIN cvs cv ON cv.id = c.cv_id
    WHERE u.client_id = ctx_client() AND u.origin <> 'evals_ledger'
      AND (p_run IS NULL OR u.run_id = p_run)
      AND (p_job IS NULL OR coalesce(c.job_id, r.job_id) = p_job)
      AND (u.run_id IS NULL OR run_visible(u.run_id))
      AND (c.job_id IS NULL OR job_visible(c.job_id))
  )
  SELECT x.id, x.at, x.run_id, x.job_id, CASE WHEN x.seen THEN x.cv_id END,
         CASE WHEN x.seen THEN coalesce(x.usage_key, x.cv_key) END, x.purpose, x.model, x.origin,
         x.input_tokens, x.output_tokens, x.cache_read_tokens, x.cache_write_tokens, x.cost_usd, x.ms,
         CASE WHEN x.status = 'failed' AND x.made_good THEN 'retried' ELSE x.status END, x.fail_code,
         count(*) OVER ()
  FROM rows x ORDER BY x.at DESC, x.id LIMIT greatest(least(p_limit, 500), 1) OFFSET greatest(p_offset, 0);
END $$;

-- Per run and in all: the AI calls that match, counted and added up, for the totals of the same page.
CREATE FUNCTION ai_calls_totals(p_run uuid, p_job uuid)
RETURNS TABLE (run_id uuid, calls bigint, reused bigint, failed bigint, input_tokens bigint, output_tokens bigint,
               cache_read_tokens bigint, cache_write_tokens bigint, cost_usd numeric, ms bigint,
               mode text, model text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM _need_user();
  IF to_regclass('keep.ai_usage') IS NULL THEN RETURN; END IF;
  RETURN QUERY
  SELECT u.run_id, count(*) FILTER (WHERE u.status IN ('ok', 'failed', 'refused')),
         count(*) FILTER (WHERE u.status = 'reused'), count(*) FILTER (WHERE u.status = 'failed'),
         coalesce(sum(u.input_tokens), 0)::bigint, coalesce(sum(u.output_tokens), 0)::bigint,
         coalesce(sum(u.cache_read_tokens), 0)::bigint, coalesce(sum(u.cache_write_tokens), 0)::bigint,
         coalesce(sum(u.cost_usd), 0)::numeric, coalesce(sum(u.ms), 0)::bigint,
         CASE WHEN bool_or(u.origin = 'mock' OR u.model = 'mock') THEN 'mock' WHEN count(*) FILTER (WHERE u.status <> 'reused') > 0
              THEN 'real' END,
         (array_agg(u.model ORDER BY u.at DESC) FILTER (WHERE u.status = 'ok'))[1]
  FROM keep.ai_usage u
  LEFT JOIN runs r ON r.id = u.run_id
  WHERE u.client_id = ctx_client() AND u.origin <> 'evals_ledger'
    AND (p_run IS NULL OR u.run_id = p_run)
    AND (p_job IS NULL OR r.job_id = p_job)
    AND (u.run_id IS NULL OR run_visible(u.run_id))
  GROUP BY u.run_id;
END $$;

-- Run items that can never end by themselves: no outcome, the run still running, a work row for the item's CV in
-- that run failed for good, and no work row for it is waiting or running. For the sweep in the jobs part, which
-- ends each one as failed so the run can end.
CREATE FUNCTION work_stuck(p_limit int DEFAULT 50)
RETURNS TABLE (client_id uuid, run_id uuid, cv_id uuid, item_no int, fail_code text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT i.client_id, i.run_id, i.cv_id, i.no,
         (SELECT w.last_error_code FROM work w
          WHERE w.run_id = i.run_id AND w.state = 'failed' AND w.payload ->> 'cv_id' = i.cv_id::text
          ORDER BY w.id DESC LIMIT 1)
  FROM run_items i JOIN runs r ON r.id = i.run_id
  WHERE r.status = 'running' AND i.outcome IS NULL AND i.stage <> 'done' AND i.cv_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM work w WHERE w.run_id = i.run_id AND w.state = 'failed'
                AND w.payload ->> 'cv_id' = i.cv_id::text)
    AND NOT EXISTS (SELECT 1 FROM work w WHERE w.run_id = i.run_id AND w.state IN ('ready', 'running')
                    AND w.payload ->> 'cv_id' = i.cv_id::text)
  ORDER BY i.run_id, i.no LIMIT p_limit
$$;

-- Uploads that can never be unpacked: still spooled, the run still running, and their `unpack` work row failed for
-- good (the worker died on every try, or it crashed three times). For the sweep, which refuses each one with the
-- work row's code so the run can end and the runs page says why.
CREATE FUNCTION uploads_stuck(p_limit int DEFAULT 50)
RETURNS TABLE (client_id uuid, run_id uuid, upload_id uuid, bytes_size bigint, spool_name text, fail_code text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT u.client_id, u.run_id, u.id, u.bytes_size, u.spool_name, w.last_error_code
  FROM run_uploads u JOIN runs r ON r.id = u.run_id
  JOIN work w ON w.kind = 'unpack' AND w.key = 'upload:' || u.id::text AND w.client_id = u.client_id
  WHERE u.state = 'spooled' AND r.status = 'running' AND w.state = 'failed'
  ORDER BY u.created_at LIMIT p_limit
$$;

-- ---------------------------------------------------------------------------
-- 11. Who may call what. Nothing is open to PUBLIC.
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

GRANT EXECUTE ON FUNCTION ctx_client(), ctx_user(), ctx_role(), ctx_units(), ctx_pay(), ctx_link()
  TO r_gate, r_user, r_guest, r_jobs, r_ai, r_module;
GRANT EXECUTE ON FUNCTION job_visible(uuid), person_visible(uuid), run_visible(uuid), sees_all() TO r_user;
GRANT EXECUTE ON FUNCTION event_add(text, jsonb, uuid, uuid, uuid, int, uuid, text, uuid)
  TO r_gate, r_user, r_guest, r_jobs, r_ai, r_module;
GRANT EXECUTE ON FUNCTION telemetry_accept(text, int) TO r_user;
GRANT EXECUTE ON FUNCTION session_start(text, text), session_get(text, boolean), session_end(text), session_users(),
                          link_gate(text), link_result(uuid, boolean, text), guest_session_get(text) TO r_gate;
GRANT EXECUTE ON FUNCTION link_make(uuid, uuid, text, text, text, text, text, int), link_take_back(uuid), link_confirm(uuid),
                          run_stop(uuid) TO r_user;
GRANT EXECUTE ON FUNCTION guest_shortlist(), guest_person(text), guest_answer(text, text, text), guest_info() TO r_guest;
GRANT EXECUTE ON FUNCTION guest_pages(text), guest_page(text, int) TO r_guest;
GRANT EXECUTE ON FUNCTION guest_pages_start(uuid, text, timestamptz, text), guest_view_cv(uuid, text, timestamptz),
                          guest_page_put(uuid, text, timestamptz, text, int, text, text, bytea) TO r_jobs;
REVOKE EXECUTE ON FUNCTION outbox_set_aside() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION link_people_count(uuid) TO r_user;
GRANT EXECUTE ON FUNCTION outbox_set_aside() TO r_user;
GRANT EXECUTE ON FUNCTION outbox_take(text, text[], int, boolean, xid8), outbox_fail(text, bigint, text, int), feed_put(bigint, text, uuid, uuid, uuid, uuid, uuid, timestamptz, jsonb),
                          outbox_link_info(uuid), outbox_module_on(uuid, text) TO r_jobs;
GRANT EXECUTE ON FUNCTION work_add(text, text, jsonb, uuid, timestamptz) TO r_user, r_jobs, r_ai;
GRANT EXECUTE ON FUNCTION work_claim(text[], text, int), work_done(bigint, int, text), work_fail(bigint, int, text, text, boolean) TO r_jobs, r_ai;
GRANT EXECUTE ON FUNCTION work_stuck(int), uploads_stuck(int) TO r_jobs;
GRANT EXECUTE ON FUNCTION ai_usage_sum(uuid, uuid) TO r_user, r_jobs, r_ai;
GRANT EXECUTE ON FUNCTION job_nice_half(uuid) TO r_ai, r_jobs;
REVOKE EXECUTE ON FUNCTION golden_pair_set(uuid, uuid, text), eval_collect() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION golden_pair_set(uuid, uuid, text) TO r_user;
GRANT EXECUTE ON FUNCTION eval_collect() TO r_ai;
REVOKE EXECUTE ON FUNCTION ai_calls_list(uuid, uuid, int, int), ai_calls_totals(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ai_calls_list(uuid, uuid, int, int), ai_calls_totals(uuid, uuid) TO r_user;
GRANT EXECUTE ON FUNCTION budget_hold(text, numeric, numeric, numeric), budget_settle(text, jsonb) TO r_ai;
GRANT EXECUTE ON FUNCTION budget_get(), tenant_budget_usage(numeric) TO r_user, r_ai;
GRANT EXECUTE ON FUNCTION budget_set_limit(numeric, numeric) TO r_user;
GRANT EXECUTE ON FUNCTION hidden_match(text, text), erase_person(uuid), split_person(uuid) TO r_user;
GRANT EXECUTE ON FUNCTION restrict_person(uuid, uuid[], text) TO r_module, r_user;

-- ---------------------------------------------------------------------------
-- 12. Re-attach keep to the new public, if keep exists (db/keep.sql does the same).
--     Rows tied to a person that no longer exists lose the tie, as the reset does.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('keep.ai_calls') IS NOT NULL THEN
    UPDATE keep.ai_calls SET person_id = NULL, cv_id = NULL, request_text = NULL
      WHERE person_id IS NOT NULL OR cv_id IS NOT NULL;
    ALTER TABLE keep.ai_calls DROP CONSTRAINT IF EXISTS ai_calls_person_fk;
    ALTER TABLE keep.ai_calls ADD CONSTRAINT ai_calls_person_fk
      FOREIGN KEY (person_id) REFERENCES public.persons(id) ON DELETE CASCADE;
  END IF;
  IF to_regclass('keep.golden_pairs') IS NOT NULL THEN
    UPDATE keep.golden_pairs SET person_id = NULL WHERE person_id IS NOT NULL;
    ALTER TABLE keep.golden_pairs DROP CONSTRAINT IF EXISTS golden_pairs_person_fk;
    ALTER TABLE keep.golden_pairs ADD CONSTRAINT golden_pairs_person_fk
      FOREIGN KEY (person_id) REFERENCES public.persons(id) ON DELETE CASCADE;
  END IF;
  IF to_regclass('keep.eval_results') IS NOT NULL THEN
    UPDATE keep.eval_results SET person_id = NULL WHERE person_id IS NOT NULL;
    ALTER TABLE keep.eval_results DROP CONSTRAINT IF EXISTS eval_results_person_fk;
    ALTER TABLE keep.eval_results ADD CONSTRAINT eval_results_person_fk
      FOREIGN KEY (person_id) REFERENCES public.persons(id) ON DELETE CASCADE;
  END IF;
END $$;

-- round 003 server-c begin
-- Settings that edit (DONE.md default 63), reuse of held CVs (default 76), operations numbers (P2).
-- Every function checks its caller like the others in section 10: a signed-in user of the client, rows the filters show.

INSERT INTO event_keys (name, key, type) VALUES
 ('settings.changed','area','code'),('settings.changed','change','code'),('settings.changed','key','code'),('settings.changed','count','num'),
 ('import.started','module','code'),('import.started','source_id','code'),('import.started','files','num'),('import.started','repeats','num'),
 ('held.applied','cvs','num'),('held.applied','open_criteria','num'),('held.applied','ai_calls','num');

-- The lists a client's own words and routes live in are edited in the product, live. Rows only: no function needed.
GRANT INSERT, UPDATE, DELETE ON settings, sources, reviewers, review_routes TO r_user;

-- A new unit. Under a unit the caller has, it is theirs through the tree; at the top, the creator is given it, so the
-- creator can see what they made. Never above someone else's unit: the unit wall stays.
CREATE FUNCTION unit_make(p_name text, p_kind text, p_parent uuid DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); nid uuid; nm text := btrim(coalesce(p_name, ''));
BEGIN
  PERFORM _need_user();
  IF nm = '' OR length(nm) > 80 THEN RAISE EXCEPTION 'unit_name_bad' USING ERRCODE = '22023'; END IF;
  IF p_parent IS NOT NULL AND NOT (p_parent = ANY (ctx_units())) THEN
    RAISE EXCEPTION 'unit_not_found' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO units (client_id, code, name, kind, parent_id)
  VALUES (c, 'u_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 14), nm, p_kind, p_parent)
  RETURNING id INTO nid;
  IF p_parent IS NULL THEN
    INSERT INTO user_units (user_id, unit_id, client_id) VALUES (ctx_user(), nid, c);
  END IF;
  RETURN nid;
END $$;

-- Rename, change the kind, or move a unit the caller sees. After a move the caller must still see it.
CREATE FUNCTION unit_edit(p_id uuid, p_name text, p_kind text, p_parent uuid, p_set_parent boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client(); u units; nm text := btrim(coalesce(p_name, ''));
BEGIN
  PERFORM _need_user();
  SELECT * INTO u FROM units WHERE id = p_id AND client_id = c FOR UPDATE;
  IF NOT FOUND OR NOT (u.id = ANY (ctx_units())) THEN RAISE EXCEPTION 'unit_not_found' USING ERRCODE = 'P0002'; END IF;
  IF p_name IS NOT NULL AND (nm = '' OR length(nm) > 80) THEN RAISE EXCEPTION 'unit_name_bad' USING ERRCODE = '22023'; END IF;
  IF p_set_parent AND p_parent IS NOT NULL AND NOT (p_parent = ANY (ctx_units())) THEN
    RAISE EXCEPTION 'unit_not_found' USING ERRCODE = 'P0002';
  END IF;
  UPDATE units SET name = CASE WHEN p_name IS NULL THEN name ELSE nm END, kind = coalesce(p_kind, kind),
                   parent_id = CASE WHEN p_set_parent THEN p_parent ELSE parent_id END
  WHERE id = u.id;
  IF NOT (u.id = ANY (user_unit_ids(ctx_user()))) THEN RAISE EXCEPTION 'unit_not_yours' USING ERRCODE = '23514'; END IF;
END $$;

-- Remove a unit that holds nothing: no jobs, notes, tags, runs or units below it.
CREATE FUNCTION unit_drop(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE c uuid := ctx_client();
BEGIN
  PERFORM _need_user();
  IF NOT EXISTS (SELECT 1 FROM units WHERE id = p_id AND client_id = c) OR NOT (p_id = ANY (ctx_units())) THEN
    RAISE EXCEPTION 'unit_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM units WHERE parent_id = p_id) OR EXISTS (SELECT 1 FROM jobs WHERE unit_id = p_id)
     OR EXISTS (SELECT 1 FROM notes WHERE unit_id = p_id) OR EXISTS (SELECT 1 FROM tag_links WHERE unit_id = p_id)
     OR EXISTS (SELECT 1 FROM runs WHERE unit_id = p_id) THEN
    RAISE EXCEPTION 'unit_in_use' USING ERRCODE = '23503';
  END IF;
  DELETE FROM units WHERE id = p_id;
END $$;

-- A reapply run's items: the held CVs the caller may see, one item each, in stage identity_hidden (as a rescreen's).
CREATE FUNCTION run_add_items(p_run uuid, p_cv_ids uuid[]) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n int; base int;
BEGIN
  PERFORM _need_user();
  IF NOT run_visible(p_run) OR NOT EXISTS (SELECT 1 FROM runs WHERE id = p_run AND kind = 'reapply') THEN
    RAISE EXCEPTION 'run_not_found' USING ERRCODE = 'P0002';
  END IF;
  SELECT coalesce(max(no), 0) INTO base FROM run_items WHERE run_id = p_run;
  INSERT INTO run_items (run_id, client_id, no, cv_id, stage)
  SELECT p_run, ctx_client(), base + row_number() OVER (ORDER BY c.created_at, c.id), c.id, 'identity_hidden'
  FROM cvs c WHERE c.id = ANY (p_cv_ids) AND c.client_id = ctx_client() AND person_visible(c.person_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE runs SET total = (SELECT count(*) FROM run_items WHERE run_id = p_run) WHERE id = p_run;
  RETURN n;
END $$;

-- The queue as the operations page shows it: this client's waiting and running work, and what failed in the last day.
CREATE FUNCTION ops_work_counts() RETURNS TABLE (kind text, state text, n bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM _need_user();
  RETURN QUERY SELECT w.kind, w.state, count(*) FROM work w
    WHERE w.client_id = ctx_client() AND (w.state IN ('ready', 'running') OR w.created_at > now() - interval '1 day')
    GROUP BY w.kind, w.state;
END $$;

-- What a source has to bring that this client does not hold: the hash of every file the client holds, whatever unit
-- it is in. Hashes only; the caller learns a count of what is left, never who or where.
CREATE FUNCTION client_file_hashes() RETURNS SETOF text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM _need_user();
  RETURN QUERY SELECT c.file_hash FROM cvs c WHERE c.client_id = ctx_client();
END $$;

-- When the people of a source agreed to be held, as the source's own default (empty: the time of the upload).
-- (server-fix-2) A consent time is stored only when someone stated it or a user set the source's default in Settings;
-- with no time there is no basis. No time is ever made up from the upload clock.
ALTER TABLE sources ADD COLUMN consent_default timestamptz;
ALTER TABLE runs ADD CONSTRAINT runs_consent_pair CHECK ((consent_at IS NULL) = (consent_basis IS NULL));
ALTER TABLE cvs ADD CONSTRAINT cvs_consent_pair CHECK ((consent_at IS NULL) = (consent_basis IS NULL));
ALTER TABLE person_sources ADD CONSTRAINT person_sources_consent_pair CHECK ((consent_at IS NULL) = (consent_basis IS NULL));

REVOKE EXECUTE ON FUNCTION unit_make(text, text, uuid), unit_edit(uuid, text, text, uuid, boolean), unit_drop(uuid),
                           run_add_items(uuid, uuid[]), ops_work_counts(), client_file_hashes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION unit_make(text, text, uuid), unit_edit(uuid, text, text, uuid, boolean), unit_drop(uuid),
                          run_add_items(uuid, uuid[]), ops_work_counts(), client_file_hashes() TO r_user;
-- round 003 server-c end

-- round 003 server-m begin
-- Several modules per client (DONE.md default 83). `clients.module` stays: it is the module that names the client in
-- the events its handlers write, and the loader's fallback for a client with no row here.
CREATE TABLE client_modules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  module      text NOT NULL CHECK (module ~ '^[a-z][a-z0-9_]{0,39}$'),   -- the package's NAME under app/modules/
  position    int NOT NULL CHECK (position > 0),                         -- the order the loader runs them in
  settings    jsonb NOT NULL DEFAULT '{}',
  enabled     boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, module),
  UNIQUE (client_id, position)
);
ALTER TABLE client_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_modules FORCE ROW LEVEL SECURITY;
CREATE POLICY c ON client_modules TO r_user, r_module USING (client_id = ctx_client());
GRANT SELECT ON client_modules TO r_user, r_module;

-- A module's answer to "do you want to go on?" that a person gave: one event, naming the person (the table's own check).
INSERT INTO event_keys (name, key, type) VALUES
 ('module.confirmed','module','code'),('module.confirmed','reason','code'),('module.confirmed','action','code');
-- round 003 server-m end
