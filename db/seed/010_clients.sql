-- Clients, units (Silico pods, Carbon Bank branches and divisions), pay bands.
-- Written by db/tools/make-seed.mjs from fixtures/seed/. Do not edit by hand: change the fixture and run it again.
-- Safe to run twice.

SET client_min_messages = warning;

INSERT INTO clients (id, code, name, module) VALUES
  (md5('client:carbon')::uuid, 'carbon', 'Carbon Bank Vietnam', 'carbon_bank'),
  (md5('client:silico')::uuid, 'silico', 'Silico Offshore Engineering Hub', 'silico')
ON CONFLICT (id) DO UPDATE SET code = EXCLUDED.code, name = EXCLUDED.name, module = EXCLUDED.module;
INSERT INTO units (id, client_id, code, name, kind) VALUES
  (md5('unit:carbon:ou_cb_retail_q1')::uuid, md5('client:carbon')::uuid, 'ou_cb_retail_q1', 'Retail Banking, District 1 Branch', 'branch'),
  (md5('unit:carbon:ou_cb_retail_td')::uuid, md5('client:carbon')::uuid, 'ou_cb_retail_td', 'Retail Banking, Thu Duc Transaction Office', 'branch'),
  (md5('unit:carbon:ou_cb_risk')::uuid, md5('client:carbon')::uuid, 'ou_cb_risk', 'Risk Management Division', 'head_office'),
  (md5('unit:carbon:ou_cb_ops_pay')::uuid, md5('client:carbon')::uuid, 'ou_cb_ops_pay', 'Payment Operations Centre', 'head_office'),
  (md5('unit:carbon:ou_cb_treasury')::uuid, md5('client:carbon')::uuid, 'ou_cb_treasury', 'Treasury Division', 'head_office'),
  (md5('unit:carbon:ou_cb_compliance')::uuid, md5('client:carbon')::uuid, 'ou_cb_compliance', 'Compliance and AML Department', 'head_office'),
  (md5('unit:silico:pod_us_core')::uuid, md5('client:silico')::uuid, 'pod_us_core', 'US Core Payments (Harborline Capital)', 'pod'),
  (md5('unit:silico:pod_us_health')::uuid, md5('client:silico')::uuid, 'pod_us_health', 'US Health Platform (Larkspur Health)', 'pod'),
  (md5('unit:silico:pod_eu_fintech')::uuid, md5('client:silico')::uuid, 'pod_eu_fintech', 'EU Fintech (Nordlicht Payments)', 'pod'),
  (md5('unit:silico:pod_sg_platform')::uuid, md5('client:silico')::uuid, 'pod_sg_platform', 'SG Logistics Platform (Lion City Freight)', 'pod')
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, code = EXCLUDED.code, name = EXCLUDED.name, kind = EXCLUDED.kind;
INSERT INTO pay_bands (id, client_id, code, name, rank) VALUES
  (md5('pay_band:carbon:cb_band_staff')::uuid, md5('client:carbon')::uuid, 'cb_band_staff', 'Staff', 1),
  (md5('pay_band:carbon:cb_band_specialist')::uuid, md5('client:carbon')::uuid, 'cb_band_specialist', 'Specialist', 2),
  (md5('pay_band:carbon:cb_band_manager')::uuid, md5('client:carbon')::uuid, 'cb_band_manager', 'Manager', 3),
  (md5('pay_band:carbon:cb_band_executive')::uuid, md5('client:carbon')::uuid, 'cb_band_executive', 'Executive', 4)
ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, code = EXCLUDED.code, name = EXCLUDED.name, rank = EXCLUDED.rank;
