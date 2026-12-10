-- db/keep.sql: the keep schema. What was paid for: AI spend, stored AI replies, the golden set.
-- Contract: .agents/docs/architecture/tables.md, "Kept across a reset". PostgreSQL 15. Plain SQL.
-- Made only if missing: every statement is safe to run again and never drops data.
-- Run as the owner login (ats), after db/schema.sql, on every start.
-- Row filters here read the settings directly (not public.ctx_*), so rebuilding public cannot drop them.

SET client_min_messages = warning;

CREATE SCHEMA IF NOT EXISTS keep;
REVOKE ALL ON SCHEMA keep FROM PUBLIC;
GRANT USAGE ON SCHEMA keep TO r_user, r_ai;

CREATE TABLE IF NOT EXISTS keep.ai_calls (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id         uuid NOT NULL,
  call_key          text NOT NULL,
  purpose           text NOT NULL CHECK (purpose IN ('read_cv','draft_criteria','judge')),
  person_id         uuid,
  cv_id             uuid,
  job_id            uuid,
  request_text      text,
  reply             jsonb,
  prompt_version    text,
  model             text,
  tag_list_version  int,
  masking_version   text,
  usage_id          uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, call_key)
);
CREATE INDEX IF NOT EXISTS ai_calls_person ON keep.ai_calls (person_id);

CREATE TABLE IF NOT EXISTS keep.ai_usage (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at                  timestamptz NOT NULL DEFAULT now(),
  client_id           uuid,
  run_id              uuid,
  subject_key         uuid,
  purpose             text,
  call_key            text,
  model               text,
  prompt_version      text,
  input_tokens        int NOT NULL DEFAULT 0,
  output_tokens       int NOT NULL DEFAULT 0,
  cache_read_tokens   int NOT NULL DEFAULT 0,
  cache_write_tokens  int NOT NULL DEFAULT 0,
  cost_usd            numeric(12,6) NOT NULL DEFAULT 0,
  ms                  int,
  status              text NOT NULL DEFAULT 'ok' CHECK (status IN ('ok','reused','refused','failed')),
  origin              text NOT NULL DEFAULT 'product' CHECK (origin IN ('product','evals_ledger','mock')),
  ledger_key          text UNIQUE,
  created_at          timestamptz NOT NULL DEFAULT now(),
  fail_code           text
);
ALTER TABLE keep.ai_usage ADD COLUMN IF NOT EXISTS fail_code text;   -- why a call failed: a code, never a text
CREATE INDEX IF NOT EXISTS ai_usage_client_at ON keep.ai_usage (client_id, at);
CREATE INDEX IF NOT EXISTS ai_usage_run ON keep.ai_usage (run_id);

CREATE TABLE IF NOT EXISTS keep.budget (
  id          int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  limit_usd   numeric(12,6) NOT NULL DEFAULT 10,
  warn_usd    numeric(12,6) NOT NULL DEFAULT 8,
  spent_usd   numeric(12,6) NOT NULL DEFAULT 0,
  held_usd    numeric(12,6) NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO keep.budget (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- The site's limit is set here and by AI_BUDGET_USD only, never from a screen. Until 4 Dec a signed-in user could
-- change this row; it is put back to the table's default on every start. A screen sets keep.client_limits.
UPDATE keep.budget SET limit_usd = 10 WHERE id = 1 AND limit_usd <> 10;

-- One limit per client, on top of the site's one budget. No row: the client's limit is the site's.
-- Read and written only through public.budget_get, budget_hold and budget_set_limit.
CREATE TABLE IF NOT EXISTS keep.client_limits (
  client_id   uuid PRIMARY KEY,
  limit_usd   numeric(12,6) NOT NULL CHECK (limit_usd >= 0),
  set_by      uuid,
  set_at      timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS keep.budget_holds (
  call_key    text PRIMARY KEY,
  usd         numeric(12,6) NOT NULL,
  at          timestamptz NOT NULL DEFAULT now(),
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE keep.budget_holds ADD COLUMN IF NOT EXISTS client_id uuid;
ALTER TABLE keep.budget_holds ADD COLUMN IF NOT EXISTS booked_at timestamptz;
CREATE INDEX IF NOT EXISTS budget_holds_client ON keep.budget_holds (client_id);
DO $$ BEGIN PERFORM public._budget_reconcile(); END $$;

CREATE TABLE IF NOT EXISTS keep.golden_pairs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      uuid NOT NULL,
  cv_file_hash   text NOT NULL,
  job_text_hash  text NOT NULL,
  criteria_hash  text NOT NULL,
  person_id      uuid,
  band           text,
  verdicts       jsonb,
  model          text,
  cost_usd       numeric(12,6),
  stored_at      timestamptz NOT NULL DEFAULT now(),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, cv_file_hash, job_text_hash, criteria_hash)
);
CREATE INDEX IF NOT EXISTS golden_pairs_person ON keep.golden_pairs (person_id);
-- A pair set through the product (public.golden_pair_set): band is the expected band, set_by the user who set it.
-- A CV and a job are found again by file_hash and job_text_hash, so a pair outlives a reset of public.
ALTER TABLE keep.golden_pairs ADD COLUMN IF NOT EXISTS set_by uuid;

CREATE TABLE IF NOT EXISTS keep.eval_runs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round             int NOT NULL,
  at                timestamptz NOT NULL DEFAULT now(),
  what_changed      text,
  prompt_version    text,
  model             text,
  tag_list_version  int,
  pairs             int,
  same_band         int,
  within_one        int,
  verdicts_total    int,
  verdicts_same     int,
  hidden_total      int,
  hidden_kept       int,
  cost_usd          numeric(12,6),
  created_at        timestamptz NOT NULL DEFAULT now(),
  mode              text NOT NULL DEFAULT 'mock' CHECK (mode IN ('mock','real'))
);
-- A round stored before this column existed (evals/run.py --store, which could use the real model) gets the mode its
-- model says, not the column's default: 'mock' only where the model is the mock or unknown.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'keep' AND table_name = 'eval_runs'
                 AND column_name = 'mode') THEN
    ALTER TABLE keep.eval_runs ADD COLUMN mode text;
    UPDATE keep.eval_runs SET mode = CASE WHEN model IS NULL OR model = 'mock' THEN 'mock' ELSE 'real' END;
    ALTER TABLE keep.eval_runs ALTER COLUMN mode SET DEFAULT 'mock', ALTER COLUMN mode SET NOT NULL,
      ADD CONSTRAINT eval_runs_mode_check CHECK (mode IN ('mock','real'));
  END IF;
END $$;
-- client_id: the client a round belongs to. Null: a round of the site (evals/run.py --store), shown to every client.
ALTER TABLE keep.eval_runs ADD COLUMN IF NOT EXISTS client_id uuid;
-- Rounds the earlier version already marked 'mock' (site rounds only: a round of a client records the mode its stack ran in).
UPDATE keep.eval_runs SET mode = 'real' WHERE client_id IS NULL AND mode = 'mock' AND model IS NOT NULL AND model <> 'mock';
CREATE INDEX IF NOT EXISTS eval_runs_client ON keep.eval_runs (client_id, round);
-- mode: what answered the round. A round of the real model is stored by the AI role (r_ai) with mode 'real'.

CREATE TABLE IF NOT EXISTS keep.eval_results (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       uuid NOT NULL,
  eval_run_id     uuid NOT NULL REFERENCES keep.eval_runs(id) ON DELETE CASCADE,
  golden_pair_id  uuid NOT NULL REFERENCES keep.golden_pairs(id) ON DELETE CASCADE,
  person_id       uuid,
  band            text,
  verdicts        jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS eval_results_person ON keep.eval_results (person_id);

-- Add only: keep.ai_usage is never changed or deleted.
CREATE OR REPLACE FUNCTION keep.refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'add_only: % on keep.% is refused', TG_OP, TG_TABLE_NAME USING ERRCODE = '42501';
END $$;
REVOKE EXECUTE ON FUNCTION keep.refuse_change() FROM PUBLIC;
DROP TRIGGER IF EXISTS ai_usage_add_only ON keep.ai_usage;
CREATE TRIGGER ai_usage_add_only BEFORE UPDATE OR DELETE ON keep.ai_usage
  FOR EACH ROW EXECUTE FUNCTION keep.refuse_change();

-- Row filters
ALTER TABLE keep.ai_calls     ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.ai_calls     FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.ai_usage     ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.ai_usage     FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.budget       ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.budget       FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.budget_holds ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.budget_holds FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.client_limits ENABLE ROW LEVEL SECURITY; ALTER TABLE keep.client_limits FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.golden_pairs ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.golden_pairs FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.eval_results ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.eval_results FORCE ROW LEVEL SECURITY;
ALTER TABLE keep.eval_runs    ENABLE ROW LEVEL SECURITY;  ALTER TABLE keep.eval_runs    FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS a ON keep.ai_calls;
CREATE POLICY a ON keep.ai_calls TO r_ai
  USING (client_id = nullif(current_setting('app.client_id', true), '')::uuid);
DROP POLICY IF EXISTS u ON keep.ai_calls;
-- Any user of the client, for a person that user can see (the unit and rank rules of public.person_visible).
CREATE POLICY u ON keep.ai_calls TO r_user
  USING (client_id = nullif(current_setting('app.client_id', true), '')::uuid
         AND (person_id IS NULL OR public.person_visible(person_id)));

DROP POLICY IF EXISTS u ON keep.ai_usage;
-- A row with no client is spend of the site itself (the evaluation ledger): counts and cost only, read by any user,
-- since the one budget is shared.
CREATE POLICY u ON keep.ai_usage TO r_user
  USING (client_id = nullif(current_setting('app.client_id', true), '')::uuid OR client_id IS NULL);
DROP POLICY IF EXISTS a ON keep.ai_usage;
CREATE POLICY a ON keep.ai_usage FOR INSERT TO r_ai
  WITH CHECK (client_id = nullif(current_setting('app.client_id', true), '')::uuid);

DROP POLICY IF EXISTS c ON keep.golden_pairs;
CREATE POLICY c ON keep.golden_pairs TO r_user, r_ai
  USING (client_id = nullif(current_setting('app.client_id', true), '')::uuid);
-- A round: the AI role writes and reads its own client's (or, with no client set, the site's: evals/run.py --store);
-- a user reads its client's and the site's. Rates and counts only, never a result.
DROP POLICY IF EXISTS a ON keep.eval_runs;
CREATE POLICY a ON keep.eval_runs TO r_ai
  USING (client_id IS NOT DISTINCT FROM nullif(current_setting('app.client_id', true), '')::uuid)
  WITH CHECK (client_id IS NOT DISTINCT FROM nullif(current_setting('app.client_id', true), '')::uuid);
DROP POLICY IF EXISTS u ON keep.eval_runs;
CREATE POLICY u ON keep.eval_runs FOR SELECT TO r_user
  USING (client_id = nullif(current_setting('app.client_id', true), '')::uuid OR client_id IS NULL);
DROP POLICY IF EXISTS c ON keep.eval_results;
CREATE POLICY c ON keep.eval_results TO r_ai
  USING (client_id = nullif(current_setting('app.client_id', true), '')::uuid);

-- budget, budget_holds and client_limits: no policy, no grant. Reached through public.budget_* only.

-- Rights. A user reads money and counts from keep, never a result (round 002).
REVOKE ALL ON keep.ai_calls, keep.ai_usage, keep.golden_pairs, keep.eval_runs, keep.eval_results,
              keep.budget, keep.budget_holds, keep.client_limits FROM r_user, r_ai;
GRANT SELECT ON keep.ai_calls, keep.eval_runs TO r_user;
GRANT SELECT (id, at, client_id, run_id, purpose, model, prompt_version, input_tokens, output_tokens,
              cache_read_tokens, cache_write_tokens, cost_usd, ms, status, origin, ledger_key, created_at, fail_code)
  ON keep.ai_usage TO r_user;
GRANT SELECT (client_id, model, cost_usd, stored_at) ON keep.golden_pairs TO r_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON keep.ai_calls, keep.golden_pairs, keep.eval_runs, keep.eval_results TO r_ai;
GRANT INSERT ON keep.ai_usage TO r_ai;

-- Space after an erase
ALTER TABLE keep.ai_calls     SET (autovacuum_vacuum_threshold = 1, autovacuum_vacuum_scale_factor = 0);
ALTER TABLE keep.golden_pairs SET (autovacuum_vacuum_threshold = 1, autovacuum_vacuum_scale_factor = 0);
ALTER TABLE keep.eval_results SET (autovacuum_vacuum_threshold = 1, autovacuum_vacuum_scale_factor = 0);

-- Tie to public.persons, so erasing a person removes what was sent for them.
-- Rows tied to a person that no longer exists lose the tie, as the reset does.
DO $$
BEGIN
  IF to_regclass('public.persons') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ai_calls_person_fk') THEN
      UPDATE keep.ai_calls k SET person_id = NULL, cv_id = NULL, request_text = NULL
        WHERE k.person_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.persons p WHERE p.id = k.person_id);
      ALTER TABLE keep.ai_calls ADD CONSTRAINT ai_calls_person_fk
        FOREIGN KEY (person_id) REFERENCES public.persons(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'golden_pairs_person_fk') THEN
      UPDATE keep.golden_pairs k SET person_id = NULL
        WHERE k.person_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.persons p WHERE p.id = k.person_id);
      ALTER TABLE keep.golden_pairs ADD CONSTRAINT golden_pairs_person_fk
        FOREIGN KEY (person_id) REFERENCES public.persons(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'eval_results_person_fk') THEN
      UPDATE keep.eval_results k SET person_id = NULL
        WHERE k.person_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.persons p WHERE p.id = k.person_id);
      ALTER TABLE keep.eval_results ADD CONSTRAINT eval_results_person_fk
        FOREIGN KEY (person_id) REFERENCES public.persons(id) ON DELETE CASCADE;
    END IF;
  END IF;
END $$;
