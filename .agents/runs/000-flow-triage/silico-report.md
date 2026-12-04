# Silico flow scoring (SI-F1 to SI-F10)

Impact = 0.35A + 0.30B + 0.20C + 0.15D. High impact >= 3.0. High effort >= 3.5 (5 = most). Build days are my estimates (coding agents), not sourced.
Paths: `H` = sources/session6/flows-handout-text.md, `S` = sources/session6/slides-text.md, `FM` = sources/research-notes/session6-fix-matrix/, `DR` = sources/data-room/, `stub` = DR/05_tech_sandbox/sandbox/service_stub.py. Not read, per brief: DONE.md, STAGES.md, plan.md.
Shared platform (queue, activity log, run inbox, ops metrics, seed CV corpus, tenancy) is NOT in the effort scores below. My estimate: 1.5-2.5 days, paid once by whichever flows are picked.

## 1. Matrix

| Flow | Break today | Demo slice of the fix | A | B | C | D | Impact | Effort | Days | Quadrant |
|---|---|---|---|---|---|---|---|---|---|---|
| SI-F1 Standalone req intake | POST returns HTTP 422 on null HCM FKs; 1,900 dummy rows | Create req with no HCM ids; 201 under 500 ms; zero dummy rows | 2 | 4 | 3 | 3 | 2.95 | 2 | 1 | Delegate (borderline) |
| SI-F2 Bench roll-off | Roll-off DM reaches 1 pod; 17 pods blind; 1-3 weeks idle | Mock Bench ERP roll-off event lands in shared pool, all pods see it | 1 | 4 | 1 | 1 | 1.90 | 3 | 2 | Delegate |
| SI-F3 Cross-pod pool | 18 sheets; Slack #talent-sos hunt; 4-16 h wait; 3 recruiters ping one engineer | One search across 3 seeded pods; duplicate flag on ingest | 2 | 4 | 2 | 4 | 2.90 | 3 | 2 | Delegate (borderline) |
| SI-F4 Bulk CV AI screen | 504 over 25 CVs; senior CVs cut at 4,096 chars; $4.12/run; pod bleed | 150-CV upload, 202 ack, Claude two-tier screen, cache, pod fence, cost log | 5 | 5 | 4 | 5 | 4.80 | 4.5 | 4 | Focus |
| SI-F5 CV anonymizer | 20-40 min/CV Word redaction; ChatGPT banned; PII slips | 1-click blind CV: regex and lists, branded template, residual-PII scan | 2 | 5 | 5 | 4 | 3.80 | 3 | 2 | Easy Win |
| SI-F6 Multi-pod locks | Two pods pitch one engineer; Slack cancel; 2-5 days lost | Submittal record, soft lock badge, hard lock on accept, auto-withdraw | 1 | 4 | 2 | 2 | 2.25 | 3.5 | 2.5 | Pivot |
| SI-F7 Client guest shortlist | Client link hits HTTP 403; PDFs via Slack; wrong-pod leak risk | Real 72 h guest token, anonymized view, accept/reject with reason, revoke | 2 | 4 | 4 | 5 | 3.45 | 2.5 | 1.5 | Easy Win |
| SI-F8 3-party scheduling and feedback | Timezone ping-pong 1-3 days; client feedback stays in Slack | Slot picker with timezones and .ics; structured scorecard written to candidate | 1 | 3 | 1 | 3 | 1.90 | 3 | 2 | Delegate |
| SI-F9 Placement to Bench ERP | Manual ERP re-entry 0.5-2 days; no signed webhook | Outbox, HMAC webhook to mock ERP, retries, under 500 ms | 1 | 3 | 2 | 3 | 2.10 | 3 | 2 | Delegate |
| SI-F10 Pool governance dashboard | 18 pod exports stitched weekly, 15-25 h/wk; cannot prove pod isolation | Live pool, bench, collision and AI-cost view on seeded data; erase-candidate action | 2 | 5 | 3 | 4 | 3.40 | 3 | 2 | Easy Win (needs data from F3/F4/F6) |

## 2. Evidence (A/B/C/D, source, today -> target)

- SI-F1 A=2: enabler only. Req must exist before any screening; `stub` TEST 1 fails at 422 before any AI call. No AI cost in the flow (H:382-399).
- SI-F1 B=4: 3.5 h -> 15 min/req (H:382; chart H:116 3.5 -> 0.25). AM 45 h/mo -> 0 (H:132; DR 5.3 sec 5, $1,938/mo). Tools: Trello/Notion/Excel/Airtable. CONFLICT: AM rate $43/h (5.3) vs $85/h (FM margin.md) vs $165/h (FM silico.md); one week of AM work logged as 19 h vs 45 h/mo.
- SI-F1 C=3: CTO Jason Dang veto on 422 (S p.8 criterion 2; H:382-399). Phantom rows break payroll prechecks (application_errors.log 10:05:02). No leak stopped.
- SI-F1 D=3: only the PositionBudgetPort is shared (H:160); Carbon still needs approval DAG and PeopleCore adapter (H:39-43; calculator rank 4, Shared=3).
- SI-F2 A=1: no AI step (H:401-418).
- SI-F2 B=4: 1-3 weeks idle bench per engineer; 17 pods source externally (H:401). Slack DM retired. CONFLICT: chart gives "Bench & Slack Sync" 12.0 -> 0.5 h for F2 and F3 together (H:116-122); cannot split.
- SI-F2 C=1: no leak or privacy gain; showing bench to all pods runs against pod fences.
- SI-F2 D=1: CB-F2 is job-board syndication, a different build (H:45-49; calculator rank 9, Shared=2).
- SI-F3 A=2: dedupe on ingest stops re-scoring the same CV (FM shared-core.md #9); no counted dollars.
- SI-F3 B=4: 4-16 h wait per urgent JD; sees under 10% of pool (H:420-437). Slack #talent-sos, pod Excel/Trello/Notion retired.
- SI-F3 C=2: raw PDFs dropped in Slack; client demand hints leaked (H:420). A pooled search needs pod scoping or it adds risk.
- SI-F3 D=4: CB-F3 uses the same Candidate Master + async ingest (H:51-55; rank 3, Shared=5).
- SI-F4 A=5: $4.12 -> <= $0.08/eval (H:131; DR 5.3 sec 5). `stub` 30 CVs: $4.08, 504 at 8,735 ms. 62% of senior architects score <45% (H:63 area, SI-F4). 11-18 re-runs/role. CONFLICT: unit is $0.08/evaluation (S p.2, p.4) vs $0.074/workflow run of 150 CVs (5.3) (review-fable "Number conflicts").
- SI-F4 B=5: 11.5 -> 1.25 h/batch (chart H:118); 4-5 browser tabs, local PDFs and Excel retired (H:439-456).
- SI-F4 C=4: pod bleed #ZD-89105; log 14:22:10 shows CHK-SIL-POD-A1 leaked into pod_eu_insurtech. Fix: pod filter before retrieval, redaction before the Claude call. CTO SH-7 veto (S p.5 core item 3). Erasure not covered.
- SI-F4 D=5: CB-F4 uses the same queue, cache, chunker, filter (H:57-61; rank 2, Shared=5; S p.5 core 1-3).
- SI-F5 A=2: anonymizer must be regex + lists, no model call (review-fable issue 9; DR 5.4 sec 3.2), so no AI cost cut. Teacher: recruiters read CVs by hand partly because they must anonymize (transcript.md ~line 232), so this blocks AI adoption. If scored A=3, Impact = 4.15.
- SI-F5 B=5: 5.5 -> 0.25 h/batch (H:119); 20-40 min/CV x 5-8 CVs; Word/Docs and banned ChatGPT retired; 4 switches -> 0 (S p.10 Example A).
- SI-F5 C=5: PII slips, NDA and poaching risk, ChatGPT ban (H:458-475; S p.4). Target: residual PII count 0 before send.
- SI-F5 D=4: same redaction vault serves CB-F5 Decree 13 masking, but Carbon needs masking, not a blind template (H:63-67, 148-152; rank 1, Shared=5).
- SI-F6 A=1: no AI step.
- SI-F6 B=4: 2-5 days lost client loops per collision (H:477). Collision frequency unknown.
- SI-F6 C=2: Slack cancel exposes competing client urgency; ring-fenced engineers (stub chunk `exclusivity_lock`).
- SI-F6 D=2: CB-F6 is panel scheduling; only a calendar adapter is shared (H:69-73). Handout rank 6 gives Shared=3; I score 2 since the lock state machine is Silico only.
- SI-F7 A=2: guest page can show AI band and cited span, visible proof of AI (S p.5 core 2). No cost cut.
- SI-F7 B=4: 4-8 h/shortlist (H:496); Slack Connect, email PDFs, GDrive retired. CONFLICT: S p.10 says 4 h packet prep; chart says "Locks & Client Packet" 7.5 -> 1.25 h (H:119-121).
- SI-F7 C=4: HTTP 403 wall -> 72 h scoped token with revoke and view log; wrong-pod PDF and unrevoked copies end (H:496-513; DR 5.4 sec 2.1). CONFLICT: "0% HTTP 403" (3.2 gate 1) vs expired token = 401 (5.4 sec 5).
- SI-F7 D=5: CB-F5 Risk Committee uses the identical token portal (H:154-158; S p.5 core 4).
- SI-F8 A=1: no AI step.
- SI-F8 B=3: 1-3 days ping-pong (H:515); Slack/Zalo/email/Cal retired. No hour target in the 40 h chart.
- SI-F8 C=1: feedback stays in one Slack channel; nothing stopped.
- SI-F8 D=3: the scorecard rides on the CB-F7 guest scorecard (H:75-85; FM shared-core.md #12, 0.5 pw slice). Offer side (CB-F8) is not shared.
- SI-F9 A=1: no AI step.
- SI-F9 B=3: 0.5-2 d lag x 180+/qtr (H:534); keying hours unknown. Manual ERP entry and Slack close-out retired.
- SI-F9 C=2: signed payload; auto-withdraw shortens wrong-pod window. CTO <500 ms gate (DR 5.4 sec 4.1).
- SI-F9 D=3: CB-F9 payroll queue shares the outbox pattern (H:160-164; rank 5, Shared=3). DVF Week 2 cut it (2.4, 06-dvf-scoreboard.md).
- SI-F10 A=2: flow is pool and audit, not AI. Ops metrics ($/eval, cache hit) live here, so A=3 if counted (Impact 3.75).
- SI-F10 B=5: 15-25 h/wk -> 0 (H:553); 18 pod exports and rollup slides retired. Hours are Pod Lead plus Ops combined.
- SI-F10 C=3: client_pod_id isolation proof; erasure under Decree 13 / GDPR (DR 5.4 sec 3.1); NDA audit blocks the $135K deal (H:553-569).
- SI-F10 D=4: CB-F10 live dashboard, same read model (H:93-97; rank 7, Shared=4). Carbon 4-6 h/wk.

## 3. Before and after in a demo

Stored events below are proposed names (PII-free). `stub` reproduces only F1 and F4. Its timings are arithmetic, not measured.

- F1: Legacy = call `stub` TEST 1, returns 422 ERR_FK_HCM_POSITION_NULL; seed 1,900 EMP-SIL-PHANTOM rows (schema_and_seed.sql). Fix = req created, 0 rows. Event: `requisition.created {hcm_fk:null, latency_ms}`.
- F2: Legacy = build mock Slack DM to 1 pod; other 17 search empty. Fix = ERP simulator event, pool shows engineer to all pods. Events: `bench.rolloff.received`, `pool.visible {pods:18, lag_ms}`.
- F3: Legacy = build mock of 3 pod sheets and a #talent-sos thread. Fix = one search, duplicate caught. Events: `candidate.deduped`, `pool.search {pods_searched, ms}`.
- F4: Legacy = `stub` TEST 2 gives 504, $4.08 for 30 CVs, 4,096 slice (score 0.41), 2 leaked chunks, no cache. Fix = 202 ack, Claude tier 1 then tier 2, repeat run cache hit, pod-fenced retrieval. Events: `batch.accepted {ack_ms}`, `cv.scored {model_tier, cache_hit, token_cost_usd, chars_read}`, `retrieval.blocked {pod_fence}`.
- F5: Legacy = build mock Word redaction with a timer and a missed phone/GitHub string. Fix = 1 click, residual scan. Event: `cv.anonymized {pii_found, residual_pii, duration_sec}`.
- F6: Legacy = build two pod trackers pitching one engineer, then Slack cancel. Fix = lock badge, collision blocked. Events: `lock.soft_set`, `collision.blocked`, `submittal.auto_withdrawn`.
- F7: Legacy = spec only (openapi share-packet 403 ERR_HCM_SEAT_REQUIRED; log line AUD-90072). `stub` has no handler; build a small 403 mock. Fix = link opens 200, expired = 401, revoke works. Events: `guest_link.issued/opened/revoked {ttl_h}`, `guest.decision {reason}`.
- F8: Legacy = build mock chat of 4-6 timezone messages. Fix = slot picked, scorecard saved to candidate. Events: `slot.confirmed`, `scorecard.saved`.
- F9: Legacy = build mock manual ERP form. Fix = webhook with HMAC, retry on forced failure. Event: `placement.webhook.sent {latency_ms, attempt}`.
- F10: Legacy = build mock of 18 sheets stitched into slides. Fix = live view from app tables. Events: `dashboard.viewed`, `candidate.erased`.

## 4. Candidates

| Slot | Pick | Gives up |
|---|---|---|
| Silico priority 1 | SI-F5 (3.80, Easy Win, 2 days; named in S p.6 and p.13) | AI cost proof; needs F4 parse output and a CV corpus first |
| Silico priority 2 | SI-F10 (3.40, Easy Win, 2 days) | Thin on seeded data; weak as a recruiter story; needs F3/F4 data |
| Shared anchor, Silico side 1 | SI-F4 (4.80, Focus, 4 days) | Most build days and risk (live Claude API, volume test); alone it does not clear the ChatGPT ban |
| Shared anchor, Silico side 2 | SI-F7 (3.45, Easy Win, 1.5 days) | No AI cost proof; shows AI only as bands on a page |

One-job chain: F4 -> F5 -> F7 on one requisition. Upload 150 CVs, screen, pick 5-8, anonymize, send guest link, client decides. All events share one job id. F1 is a free first step (create the req with no HCM ids) that also shows the 422 on the legacy mock. This matches S p.10 Example A and the teacher's "pick flows that connect" (background.md sec 2).
If F7 takes the Silico slot, anchor = F4 and the Silico slot = F5; F7 then rides inside the anchor story. F6 and F9 depend on a pool (F3) and score lowest on the owner's weights; S p.6 names F6 as a Silico example.

## 5. Unknowns

- Real cost per CV with a low-cost Claude model plus a stronger one for top candidates: unknown; do not quote $0.074 or $0.08 as ours. Measure in demo.
- Silico AI spend per month: $5,850 (1,420 runs, 5.3) vs about $24K ($11.4K in 14 days, TCK-4030). Unknown which holds.
- Re-runs per job: 3-5 (3.2) vs 11.4 (4.3a) vs 11-18 (handout). Unknown.
- Collisions per month (F6), roll-offs per month (F2), Bench ERP export format: unknown.
- Packet prep hours (F7): 4 h vs 7.5 h vs 4-8 h; use the range.
- Confidence bands: 0.75/0.45 (safety rules) vs 0.80/0.55/0.30 (3.3). Owner must pick before F4 and F7 show bands.
- AM hourly rate $43 / $85 / $165: changes F1 B and any dollar claim.
- Effort days and the platform overhead are my estimates; range 1.5-2.5 days overhead, +/- 30% on flow days.
- SI-F1 (2.95), F3 (2.90) sit within 0.1 of the High line; one point on any score flips them.
- Client regions: US/EU/SG (handout) vs US/EU/Japan (TCK-4026); matters for F8 slot picker only.
