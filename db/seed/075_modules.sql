-- The modules each client has, in the order the loader runs them (client_modules). A client with no row has no module.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

INSERT INTO client_modules (id, client_id, module, position, settings, enabled) VALUES
  (md5('client_module:carbon:hcm')::uuid, md5('client:carbon')::uuid, 'hcm', 1, '{"connector":"job_refs","asks":["position_none","position_missing","position_no_budget"]}'::jsonb, true),
  (md5('client_module:carbon:light_screen')::uuid, md5('client:carbon')::uuid, 'light_screen', 2, '{"ui":{"motion":"off","density":"compact"}}'::jsonb, true),
  (md5('client_module:carbon:carbon_numbers')::uuid, md5('client:carbon')::uuid, 'carbon_numbers', 3, '{}'::jsonb, true),
  (md5('client_module:carbon:linkedin')::uuid, md5('client:carbon')::uuid, 'linkedin', 4, '{}'::jsonb, true),
  (md5('client_module:carbon:mock_import')::uuid, md5('client:carbon')::uuid, 'mock_import', 5, '{}'::jsonb, true),
  (md5('client_module:carbon:mock_notify')::uuid, md5('client:carbon')::uuid, 'mock_notify', 6, '{}'::jsonb, true),
  (md5('client_module:silico:silico_pod_wall')::uuid, md5('client:silico')::uuid, 'silico_pod_wall', 1, '{"unit_kind":"pod"}'::jsonb, true),
  (md5('client_module:silico:silico_client_review')::uuid, md5('client:silico')::uuid, 'silico_client_review', 2, '{"level":"anonymous"}'::jsonb, true),
  (md5('client_module:silico:silico_placed_person')::uuid, md5('client:silico')::uuid, 'silico_placed_person', 3, '{"after":"review.confirmed","keep_to":"job_unit"}'::jsonb, true),
  (md5('client_module:silico:silico_numbers')::uuid, md5('client:silico')::uuid, 'silico_numbers', 4, '{}'::jsonb, true),
  (md5('client_module:silico:linkedin')::uuid, md5('client:silico')::uuid, 'linkedin', 5, '{}'::jsonb, true),
  (md5('client_module:silico:mock_import')::uuid, md5('client:silico')::uuid, 'mock_import', 6, '{}'::jsonb, true),
  (md5('client_module:silico:mock_notify')::uuid, md5('client:silico')::uuid, 'mock_notify', 7, '{}'::jsonb, true)
ON CONFLICT (client_id, module) DO UPDATE SET id = EXCLUDED.id, position = EXCLUDED.position, settings = EXCLUDED.settings, enabled = EXCLUDED.enabled;
