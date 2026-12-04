-- The seed version, for meta and the reset event.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

UPDATE meta SET seed_version = '002.1' WHERE id = 1;
