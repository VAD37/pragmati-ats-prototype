# Carbon Bank flow scoring (CB-F1 to CB-F10)

Impact = 0.35A + 0.30B + 0.20C + 0.15D. High impact >= 3.0. High effort >= 3.5. Build days = coding agents, one slice, includes mocks and seed data.
Short names: HO = `sources/session6/flows-handout-text.md` (line numbers). DK = `slides-text.md` (page). FM = `research-notes/session6-fix-matrix/carbon-bank.md`. 5.3, 5.4, 3.2 = data room docs. STUB = `service_stub.py`. SQL = `schema_and_seed.sql`. LOG = `application_errors.log`. OAS = `openapi.yaml`. All paths under `sources/`.
Anchors used. B: 5 = 3+ days per req, or 50+ AM hours a month, and 2+ tools retired; 3 = about 1-2 days or 1 tool; 1 = nothing counted. A: 5 = cuts AI cost and shows the AI score is right; 1 = no AI step. C: 5 = leak stopped or veto cleared; 3 = audit or consent gap closed; 1 = none. D: 5 = same code fixes the Silico pair; 3 = same port, different adapter; 1 = no overlap.

## 1. Matrix (sorted by impact)

| Flow | Break today | Demo slice of the fix | A | B | C | D | Impact | Effort | Days | Quadrant |
|---|---|---|---|---|---|---|---|---|---|---|
| CB-F4 CV screening | AI cuts senior CVs at 4,096 chars, leaks exec salary; recruiters read every PDF | Full-CV two-tier Claude screen, cached, cited bands, tenant/tier filter blocks the leak, measured cost per CV | 5 | 5 | 5 | 5 | 5.00 | 5 | 4 | Focus |
| CB-F5 Risk shortlist review | Risk Committee gets HTTP 403, so raw PDFs go by Outlook | Real 72h guest link, redacted CV view, Risk approve/reject saved, expiry gives 401, revoke works | 2 | 5 | 5 | 5 | 3.95 | 3 | 2 | Easy Win |
| CB-F3 Board import | ZIPs from 3 boards, VDI folder, Excel dedupe, upload over 25 CVs gives 504 | Board ZIP import, 40+ CVs accepted with 202, dedupe by email/phone, consent time kept, job in inbox | 3 | 4 | 3 | 4 | 3.45 | 4 | 3 | Focus |
| CB-F10 Pipeline and PDPA | Monday PPT stale by Tuesday; unhired CVs never erased | Live pipeline and cost view from stored events; erasure request purges DB, vectors, cache, receipt logged | 3 | 3 | 4 | 4 | 3.35 | 3 | 2 | Easy Win |
| CB-F1 Dual approval | One manager field; Branch + Risk approval lives in v14.xlsm and Outlook | Branch and Risk approve in parallel, 48h escalation, Risk signs by guest link, log of each step | 1 | 5 | 3 | 3 | 2.90 | 3 | 2.5 | Delegate |
| CB-F9 Payroll handoff | Friday CSV burst, 504s, AM rescues on Zoom, 48h payroll lock | CSV validator plus a staging queue that holds writes in the lock and releases after it (mock PaySync) | 2 | 4 | 2 | 3 | 2.75 | 4 | 3 | Pivot |
| CB-F7 Feedback and debrief | Reply-all notes anchor panelists; rationale lost in email and Excel | Blind scorecard form, reveal after all submit, 24h nudge, debrief view with reasons | 2 | 3 | 2 | 3 | 2.45 | 3 | 2 | Delegate |
| CB-F8 Offer and counter-offer | Word offers by Outlook; `Offer_v2_FINAL_REAL.docx` chaos | Offer template, versioned counter-offers, Branch + Risk approval reusing F1, band check | 1 | 3 | 2 | 2 | 1.95 | 4 | 3 | Pivot |
| CB-F2 Job posting | JD pasted by hand into 3 boards; stale ads stay live | Per-board JD export with UTM, posting tracker, close-ad reminder (mock boards) | 1 | 3 | 1 | 2 | 1.75 | 2 | 1.5 | Delegate |
| CB-F6 Scheduling | Zalo and Outlook ping-pong; a 2-hour cancel restarts everything | Candidate self-schedule link, panel free/busy (mock calendar), decline auto-swap | 1 | 3 | 1 | 2 | 1.75 | 3 | 2.5 | Delegate |

F1 is 0.10 below High. It becomes 3.10 (Easy Win) if C is 4. Say so if the owner prefers it.

## 2. Evidence (A, B, C, D per flow; CONFLICT marks sources that disagree)

F4 A5: $4.12 per run to <= $0.08 per eval (5.3 §5; HO L131). Carbon ~950 runs/mo, $3,914 to $70 (5.3 §5 table; `5.3_tenant_finops_costs.csv` TEN-301). STUB: 2 calls x $0.068 = $0.136 per CV; 30 CVs = $4.08. CONFLICT: $0.08 per eval (DK p2) vs $0.074 per 150-CV run (5.3 §5). CONFLICT: AI "frozen" (HO L258) yet 950 runs billed.
F4 B5: 6d to 2d (HO L247, chart L106); 15-20 manual h per vacancy (HO L250); retires PDF viewer and Excel notes (HO L259-260). CONFLICT: HO L259 "4-7 days"; Week 2 DVF SYM-03 "12-16 days lost to distrust".
F4 C5: `exec_band_L9` salary reached a branch manager (LOG 16:04:12; HO L258); target 0 rows returned (5.4 §5). Without this, Carbon's AI stays frozen and F4's hours do not land.
F4 D5: same code as SI-F4 ($4.12, 4096, pod bleed); calculator rank 2, shared 5 (HO L173; DK p5 items 1-3).
F5 A2: guest view can carry AI band and cited span (HO L144); no cost change. B5: 7d to 3d (chart L107); Outlook PDFs and Excel stitch retired (HO L278-279). "71% of clicks fail" is handout only (HO L277).
F5 C5: raw CCCD, phone, salary PDFs in many inboxes, no revoke (HO L278); target 72h JWT `scope=candidate:read_redacted` (5.4 §2.1). CONFLICT: "0% 403" (3.2 §4 gate 1) vs expired gives 401 (5.4 §5).
F5 D5: calculator rank 1, shared 5 (HO L172); the same token and redaction serve SI-F5/F7 (HO L154-158).
F3 A3: 62-CV Friday run: 504 at 7,120 ms yet $5.68 billed (SQL RUN-2026-003; LOG 15:52:19). Retry waste is only $0.05 of $4.12 (5.3 §5 row 4), so the cost win is mostly F4's. Queue and dedupe let every CV get a first pass at volume.
F3 B4: 2-4d lag (HO L228); chart stage 2 "Posting and Board Import" 5d to 2d is shared with F2 (HO L108); retires ZIP, VDI folder, Excel re-keying (HO L238-240).
F3 C3: unencrypted PDFs in VDI folders, consent timestamps stripped (HO L238-239); target consent kept, one repository (5.4 §3.1). D4: calculator shared 5 (HO L174); queue and dedupe are shared, the board ZIP parser is Carbon-only (DK p5).
F10 A3: cost per eval, cache hits and latency live on the dashboard (DK p12 FinOps metrics); the owner needs this screen anyway. HO L359-376 itself has no AI cost.
F10 B3: 4-6 h/wk RecOps rollup (HO L361), 1-2 h/wk per recruiter (HO L371); recruiter count unknown. Retires Excel, PPT, Monday email chase. Chart has no stage for it.
F10 C4: orphaned CVs in VDI, Outlook, Excel; Decree 13 erasure (HO L374); target tombstone + vector purge + cache invalidation, receipt (5.4 §3.1). D4: calculator shared 4 (HO L178).
F1 A1: no AI step. B5: 10d to 2d (HO L189; chart L105); 64% of reqs in v14.xlsm (HO L193); retires v14 approval tab, Outlook chain (HO L202). CONFLICT: DK p10 ex. B 17d to 5d (-12d) and "46d to <=24d path"; Week 2 DVF SYM-02 "6-7 days".
F1 C3: no SBV 7-year timestamp (HO L193); target append-only approval log (5.4 §3.1). No leak stopped. D3: calculator shared 3 (HO L175); Silico F1 needs the FK unblock, not the DAG (SQL L40-52).
F9 A2: Friday 504s come from the ingest queue (F3). B4: chart 4d to 3d (HO L111) vs "4d wait, +19d lag" (HO L342); 90 AM h/mo to 0 (HO L346; 5.3 §5 $3,875). CONFLICT: AM rate $43/h (5.3) vs $85/h (DVF, `margin.md`): $3,875 vs $7,650 a month. Saving is real only with a real adapter (FM #17).
F9 C2: backdated audit trails, 2.0x SLA credit if the lock is hit (HO L354-355). D3: calculator shared 3 (HO L176); same outbox idea as the Silico webhook; DVF cut the ERP webhook (2.40).
F7 A2: scorecards next to the AI band could show agreement (my inference, no source). B3: 3-5d wait (HO L304); chart interviews 8d to 8d, no cut (HO L109). C2: no SBV evaluation log (HO L317). D3: calculator shared 4 (HO L179); guest scorecard serves SI-F7, CB-F7 panelists are internal.
F8 A1. B3: 6d to 4d (chart L110); retires Word, Outlook chain, scanned PDF (HO L333-336). C2: off-band pay risk, no version lineage (HO L327). D2: calculator "Client Specific", shared 2 (HO L181).
F2 A1. B3: 1-2 h/req, 15+ h/wk (HO L209); target unknown; FM #15/16 are "est."; the 3 portals stay. C1: stale ads, UTM (HO L213). D2: calculator shared 2 (HO L180).
F6 A1. B3: 4-6d (HO L285) but chart interviews 8d to 8d (HO L109): CONFLICT, no target. Retires Zalo and the Excel date cell. C1: Zalo log (HO L296). D2: calculator 3 is for Silico (HO L177).

## 3. Before and after in a demo (proposed event names are mine; deck p12 schema: event_name, ui_trigger, tenant_context, properties)

| Flow | Legacy mock shows | Already reproduced by STUB or old API? | Fix shows | Stored event that proves it | Effort basis |
|---|---|---|---|---|---|
| F4 | 30-CV batch: 504, $4.08, senior CV 0.41 with `truncated_at_4096`, exec chunk in context | STUB yes: all four (run Test 2; `leaked_rag_snippets`=2) | Same CVs: full text read, band + cited span, exec chunk blocked, cost per CV | `cv.screened {model_tier, cache_hit, token_cost_usd, pages_read}`; `rag.blocked {tier}` | Real Claude calls, chunking, cache, synthetic 4-9 page CVs, eval set, volume test. Others chain on it |
| F5 | Share link returns 403 `ERR_HCM_SEAT_REQUIRED`; fake Outlook inbox with raw PDF | No. OAS documents 403; LOG 16:42:05 (SL-741) has the Carbon case; STUB has no share route. Add a 20-line 403 mock | Link opens, masked CVs, Risk decision saved; expired link 401; revoke | `guest_link.issued/opened/expired/revoked`; `risk.decision`; `pii.masked {fields}` | Token and redaction real, IdP mocked. Needs a shortlist (seed or F4) |
| F3 | Mock board portals with 48h ZIPs; 30+ CV upload fails | STUB yes for 504 (trips at 21+ CVs: 290 ms each vs 6,000 ms; handout says >25). SQL RUN-2026-003 is the 62-CV case | 40+ CVs: 202 in under 250 ms, inbox job, dedupe count | `ingest.accepted {batch_size, ack_ms}`; `candidate.deduped {n}`; `job.completed` | Queue shared with F4 (1.5 d extra if F4 exists); 3 board mocks; ZIP parser |
| F10 | Stale Monday deck image dated Tuesday, counts differ from HR | No source behaviour; SQL has 3 reqs only | Live counts from events; erasure request clears DB, vectors, cache | `dashboard.viewed {data_age_s}`; `erasure.executed {stores, receipt}` | Needs events from other flows; erasure adds 1 d |
| F1 | Req sits on one manager; v14.xlsm tab + Outlook "OK"; Friday patch | Data only: SQL REQ-UUID-101/102 `PATCHED_VIA_AM_CSV`; OAS `reconcile-csv`; LOG 15:48:12 (27 patched). STUB has no Carbon approval path | Branch + Risk parallel, 48h escalate, Risk signs by link | `req.approval.requested/decided {lane}`; `req.approved {cycle_hours}` | Schema, 3 screens, v14 mock. 2 d if F5 token exists |
| F9 | Friday CSV: 504, FK reject, 409 in the 48h lock | Partly: STUB 504 only; OAS 409 `payroll_lock_conflict` documented | Validator flags bad rows; queue holds, then releases after lock | `csv.validated {errors}`; `handoff.queued {lock_active}`; `handoff.released` | Two mocks (PeopleCore, PaySync) + lock clock; needs hires to exist |
| F7 | Reply-all thread; Branch HM score seen first | No | Blind scorecards, reveal after all submit | `scorecard.submitted`; `scorecard.revealed` | Needs interview and panel seed |
| F8 | `Offer_v2_FINAL_REAL.docx` on email | No | Versions, band check, dual approval | `offer.version.created`; `offer.approved` | Needs F1 first (1.5 d after) |
| F2 | 3 portals, paste loop | No | Per-board export, tracker, close reminder | `jd.exported {board}`; `ad.close_reminder` | Mock boards only |
| F6 | Zalo chat, Outlook, 2-hour cancel | No | Self-schedule link, decline swap | `slot.booked`; `panelist.swapped` | Mock calendar; Graph is out |

## 4. Candidates

Shared anchor, Carbon side (top 2):
1. CB-F4 (5.00, Focus). Gives up: about 4 days of the 2-day budget; Carbon's hours land only once the CISO lifts the AI freeze; a thin Carbon-only story.
2. CB-F5 (3.95, Easy Win). Gives up: no AI cost story (A=2); the demo needs a seeded shortlist unless F4 is built.
Carbon priority (top 2):
1. CB-F3 (3.45, Focus). Gives up: 3 board mocks and a ZIP parser; overlaps F4's pipeline, so it adds little if F4 is the anchor.
2. CB-F10 (3.35, Easy Win). Gives up: no Carbon-only renewal blocker; weak "old break"; needs other flows' events. First reserve: CB-F1 (2.90), the deck's own example (DK p6) and the v14.xlsm gate (5.4 §5).

Chains on one job (teacher: "pick flows that connect", background §2):
- F3 + F4 + F5: upload 40 CVs to a job, screen them, send the shortlist to Risk. One job, one run, one event trail. Cheapest and strongest.
- F1 + F5: Risk signs the req and reviews the shortlist with the same guest token.
- F8 needs F1. F9 needs accepted hires. F10 reads events from all.

## 5. Unknowns

- Carbon AI: frozen by the CISO or billed at ~950 runs/mo? Pull the run log (range: $0 to $3,914/mo).
- Cost per CV with the real low-cost and strong Claude models: unknown until measured; target <= $0.08 per eval (5.3 §5). Retry multiplier for TEN-301 is 1.012 in the CSV, not the 3x of STUB.
- AM rate $43 vs $85 per hour; recruiters at Carbon; reqs per month (all unknown, so total hours are unknown).
- Does the 46-day clock include F9? Handout stages sum to 24 (HO L101-112); FM says flows leave about 27.
- Confidence bands: 3 at 0.75/0.45 (safety rules §4, OAS) vs 4 at 0.80/0.55/0.30 (3.3 §4.1, HO L144). Owner must pick.
- Real ITviec/TopDev/LinkedIn export formats and PaySync file format: unknown; the demo uses synthetic ones.
- F2, F6, F8 ratings rest on the handout alone (FM contradiction 4).
- Week 2 DVF (different rubric) ranked CB-04 erasure 4.40, CB-01 approval 4.20, CB-05 bulk upload 4.00, CB-07 payroll queue 4.00; not used here.
- Scores A, C, D are my judgement against the anchors above; B and effort rest on cited numbers and my build-day estimates.
