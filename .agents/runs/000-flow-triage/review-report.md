# Cold review: flow triage (carbon-report.md + silico-report.md)

Reviewer did not read DONE.md, STAGES.md or plan.md. HO = flows-handout-text.md, DK = slides-text.md, TR = transcript.md (line numbers). (J) = my judgement.

## 1. Numbers check (top-6 flows per client)

| # | Claim in report | Verdict | Right value and source |
|---|---|---|---|
| 1 | "$0.08 per eval" vs "$0.074 per 150-CV run" (both) | Conflict, worse than stated | 4 units in sources: DK p2 "≤$0.08/eval"; 5.3 §2 "≤$0.08 / workflow run"; 5.3 §5 $0.074 per 150-CV run; 5.4 §4.2 formula `C_batch ≤ $0.08 × N_candidates` (per candidate). Spread is 150×. Pick the unit before quoting a measured cost |
| 2 | AM rate $43/h (5.3) vs $85/h "(DVF, margin.md)" (CB) | Incomplete | DK p10 Example B (highest trust) says "−$7.6K/mo AM bleed" for ~90 h = ~$85/h. At that rate the AI fix alone leaves Carbon at 57.2% GM, under the 65% floor (margin.md L36) |
| 3 | AM rate $165/h (SI, from FM silico.md) | Wrong as a cost | silico.md L5 itself says "billing rate, not cost" |
| 4 | "0% 403" vs "expired gives 401" marked CONFLICT (both) | Not a conflict | 3.2 §4 L104 is about valid links; 5.4 §5 L116 states both: zero 403 on valid, 401 on expired |
| 5 | "Retry multiplier ... not the 3x of STUB" (CB unknowns) | Wrong | service_stub.py L84-89 makes 2 calls per CV (docstring says 3x). CB's own $0.136 = 2 × $0.068 is right |
| 6 | CB-F4 "STUB yes: all four (run Test 2)" | Partly | Test 2 runs as Silico tenant (L142-146); the exec_band_L9 chunk shows only because the stub ignores tenant. A Carbon branch-manager run needs a changed request |
| 7 | SI-F5 "regex + lists, no model call (5.4 §3.2)" | Unsupported | 5.4 §3.2 requires deterministic masking before any LLM; safety rules §3 and DK p10 say "regex + NER". Names and employers (HO L462) need NER or a field whitelist |
| 8 | SI-F5 20-40 min/CV | Conflict not flagged | DVF F-SI-06 (Week 2) says ~5 min/CV, F=3 "4-6 days; finding names needs tuning". Session 6 wins (HO L465; DK p10 8 CVs = 5.5 h) but effort risk stands |
| 9 | SI-F10 "15-25 h/wk -> 0" | Target unsupported | HO L555, L565 give no target |
| 10 | SI re-runs "3-5 / 11.4 / 11-18" | Incomplete | Add 5.3 §5 row 3: "avg 3.1 recruiter reruns/req" |
| 11 | Line refs | Off by 1-3, numbers right | CB chart: F4 6→2 is L107, F5 7→3 L108, stage 2 L106; 15-20 h is L251. SI chart rows L118-L122; SI-F4 62% at L445/L452 (not "H:63"); SI-F7 4-8 h at L498 |

Checked and right: stub 30 CVs = $4.08, 8,735 ms, 504 from 21 CVs; RUN-2026-003 62 CVs, 504, 7,120 ms, $5.68; log 16:04:12 exec leak, 14:22:10 pod leak, 16:42:05 Carbon 403; TEN-301/302 (950 / 1,420 runs, $3,914 / $5,850, $3,875 / $1,938 AM); "AI frozen yet 950 runs billed" is a real conflict (HO L258 vs 5.3 L141); $11.4K in 14 days is TCK-4030 (use handout $5,850, L18); DVF scores.

## 2. Score challenges

Rule used for A (J): 5 = makes the AI call, cuts its cost, measures accuracy; 2 = indirect (redaction 5.4 §3.1 requires before any LLM call, dedupe that skips re-scoring, cited AI band shown to a decision-maker); 1 = none.

| Flow | Cell | Was → Now | Evidence |
|---|---|---|---|
| CB-F3 | A | 3 → 2 | No AI call. Retry waste is $0.05 of $4.12 (5.3 §5 row 4); CB report itself says the win is F4's |
| CB-F10 | A | 3 → 2 | Cost metrics are platform telemetry for every flow (DK p12 Artifact 12), not this flow's saving |
| CB-F9, CB-F7 | A | 2 → 1 | No AI step; CB-F7 is "my inference, no source" |
| SI-F1 | A | 2 → 1 | Fails at 422 before any AI call (stub TEST 1); precondition only |
| SI-F4 | C | 4 → 5 | Same hard veto type as CB-F4: CTO SH-7 veto on pod bleed (HO L33, L453) |
| SI-F7 | C | 4 → 5 | Guest JWT isolation is in the 5.4 §5 Security Gate for SH-4 and SH-7; CB-F5 got 5 for the same |
| SI-F10 | C | 3 → 4 | HO L568: CTO cannot prove pod isolation or erasure, "blocks $135K deal"; CB-F10 got 4 |
| CB-F1 | C | 3 → 4 | SBV dual control in WORM log + v14 retirement is a 5.4 §3.1 control; 5.3 §1 ties SBV mandates to CISO SH-4 |
| SI-F1 | C | 3 → 2 | 0% 422 is the Standalone & Matrix Gate (SH-5/SH-6, 5.4 §5 L117), not security; no leak |
| SI-F10 | B | 5 → 4 | No target; hours land only once all 18 pods' data are in Pragmati |
| SI-F6 | B | 4 → 3 | Collision rate unknown; days are client-loop days, not work hours |
| SI-F2 | B, D | 4 → 3, 1 → 2 | Idle bench is money, not hours; calculator Shared = 2 (HO L180) |
| Effort scale | all | one scale | CB put the queue and CV set inside CB-F4 (4 d); SI left platform out (SI-F4 4 d + 1.5-2.5). Below: platform paid once, flow days are marginal |
| CB-F3 | Effort | 4 → 3 | Queue moves to platform |
| CB-F5 | Effort | 3 → 2.5 | Token + masked view; 403 "before" is a 20-line mock (openapi L118-152) |
| SI-F5 | Days | 2 → 1.75 | Reuses F4's redaction; effort 3, but 3.5 if names/employers need NER (row 1.8) |

Shared platform, paid once (J): tenancy, roles and budget port with null + PeopleCore-mock adapters 0.75 d; queue, worker, 202 ack 0.5; activity log + live event console 0.5; run inbox 0.25; ops metrics 0.25; CV set (150+ bilingual 4-9 page, duplicates, exec_band_L9, pod fixtures, DK p12) 0.75; legacy-mock harness around the stub 0.25. Total ~3.25 d (SI said 1.5-2.5).
"Before" mock cost: F4 ~0 (stub TEST 2), SI-F1 ~0 (stub TEST 1), CB-F5/SI-F7 ~0.1 (openapi 403), CB-F1/F3/F10, SI-F5/F10 0.25-0.5 each (no sandbox behaviour).

## 3. Merged matrix (one scale; Impact = 0.35A + 0.30B + 0.20C + 0.15D; days marginal after platform)

| Flow | A | B | C | D | Impact | Effort | Days | Quadrant | Changed |
|---|---|---|---|---|---|---|---|---|---|
| CB-F4 CV screening | 5 | 5 | 5 | 5 | 5.00 | 4.5 | 3 (pair) | Focus | effort, days |
| SI-F4 Bulk CV AI screen | 5 | 5 | 5 | 5 | 5.00 | 4.5 | (pair) | Focus | C |
| CB-F5 Risk shortlist | 2 | 5 | 5 | 5 | 3.95 | 2.5 | 1.25 | Easy Win | effort |
| SI-F5 Anonymizer | 2 | 5 | 5 | 4 | 3.80 | 3 | 1.75 | Easy Win | days |
| SI-F7 Client guest shortlist | 2 | 4 | 5 | 5 | 3.65 | 2.5 | 1.25 (0.5 after CB-F5) | Easy Win | C |
| SI-F10 Pool governance | 2 | 4 | 4 | 4 | 3.30 | 3 | 2 | Easy Win | B, C |
| CB-F1 Dual approval | 1 | 5 | 4 | 3 | 3.10 | 3 | 2 | Easy Win | C |
| CB-F3 Board import | 2 | 4 | 3 | 4 | 3.10 | 3 | 2 | Easy Win | A, effort |
| CB-F10 Pipeline + PDPA | 2 | 3 | 4 | 4 | 3.00 | 3 | 2 | Easy Win (on line) | A |
| SI-F3 Cross-pod pool | 2 | 4 | 2 | 4 | 2.90 | 3 | 2 | Delegate | — |
| CB-F9 Payroll handoff | 1 | 4 | 2 | 3 | 2.40 | 4 | 3 | Pivot | A |
| SI-F1 Standalone req | 1 | 4 | 2 | 3 | 2.40 | 1.5 | 0.5 | Delegate | A, C |
| CB-F7 Feedback | 1 | 3 | 2 | 3 | 2.10 | 3 | 2 | Delegate | A |
| SI-F9 Placement webhook | 1 | 3 | 2 | 3 | 2.10 | 3 | 2 | Delegate | — |
| CB-F8 Offer | 1 | 3 | 2 | 2 | 1.95 | 4 | 3 | Pivot | — |
| SI-F6 Multi-pod locks | 1 | 3 | 2 | 2 | 1.95 | 3.5 | 2.5 | Pivot | B |
| SI-F8 3-party scheduling | 1 | 3 | 1 | 3 | 1.90 | 3 | 2 | Delegate | — |
| CB-F2 Job posting | 1 | 3 | 1 | 2 | 1.75 | 2 | 1.5 | Delegate | — |
| CB-F6 Scheduling | 1 | 3 | 1 | 2 | 1.75 | 3 | 2.5 | Delegate | — |
| SI-F2 Bench roll-off | 1 | 3 | 1 | 2 | 1.75 | 3 | 2 | Delegate | B, D |

## 4. The deck's unit

| Question | Lines that settle it | Verdict |
|---|---|---|
| Anchor = one CB/SI pair counted as one pick? | DK p6 L130: "#1 · Shared core anchor: Solves a high-pain flow across BOTH clients via 1 FEAT-06/07 engine". TR L72: "Choose one core. This is compulsory. And then you can choose one from bank or one from silico. Or you can do two core, one for silico." TR L444: "if it share core you have to fix for both of them ... So it's one flow but now you have diversion part for one flow." | Settled: the pair is one pick, and the to-be must work for both |
| #2 and #3 each a single client flow? | DK p6 L131: #2 examples are single flows (F1; board import; F9). L132: #3 example "Bench Roll-Off + Multi-Pod Availability Locking" is F2 + F6. DK p10 worked examples bundle two flows (SI F5 & F7; CB F1 & F5). TR L64: "You choose three workflow". | Not settled. Single flow is the safe reading; bundling one neighbour flow has deck precedent |

## 5. The three picks

| Slot | Pick | Impact / quadrant | Runner-up |
|---|---|---|---|
| #1 Shared anchor | CB-F4 + SI-F4: full-CV Claude screen, cache, redaction before the call, tenant/tier/pod filter | 5.00 / 5.00, Focus | CB-F5 + SI-F7 guest review (3.95 / 3.65, Easy Win) |
| #2 Carbon | CB-F5: masked 72h Risk Committee link | 3.95, Easy Win | CB-F1 dual approval (3.10). Close call; see §6-7 |
| #3 Silico | SI-F5: 1-click blind CV | 3.80, Easy Win | SI-F7 (3.65; ~0.5 d on CB-F5's token), then SI-F1 under deck weights |

The set covers the handout calculator's top two stages: 05 (5.00) and 04 (4.85) (HO L172-173).

| Pick | Step on the job | "Before" break shown | Sandbox reproduces? | Decision-maker it answers | Days |
|---|---|---|---|---|---|
| Platform | — | — | — | — | 3.25 |
| Anchor | Screen (both jobs) | 504 over 25 CVs; 4,096 slice (score 0.41); $0.136/CV ($4.08 per 30); exec_band_L9 and pod chunks in context | Yes: stub TEST 2, plus log lines and RUN-2026-002/003 | CISO SH-4 (AI freeze), CTO SH-7 (pod bleed), SH-2 FinOps gate (5.4 §5) | 3 |
| CB-F5 | Shortlist to Risk | share-packet 403 `ERR_HCM_SEAT_REQUIRED`, then raw CCCD/salary PDFs by Outlook | Partly: openapi + log 16:42:05 (SL-741); stub has no route | CISO (guest JWT is in the 5.4 §5 Security Gate); Risk Committee | 1.25 |
| SI-F5 | Finalists to client | ChatGPT banned, 20-40 min/CV Word redaction, missed phone/GitHub | No: scripted mock | Leadership ChatGPT ban (HO L471, DK p8 veto list); Mai Truong <4 h SLA (L472) | 1.75 |
| **Total** | | | | | **~9.25 agent-days (7.5-11)** |

- Chain: yes, one job per tenant on one engine. The seed already holds both chains. Carbon REQ-UUID-101 has RUN-2026-003 (62 CVs, 504, $5.68); the Carbon 403 is SL-741, whose req is not in the seed. Silico REQ-UUID-201 has RUN-2026-002 (45 CVs, $4.12) and SL-882 (403, RUN-2026-004).
- Fit (J): due Sun 23:59, clinic Sat. 9.25 agent-days needs ~4 agents in parallel after ~1 day of platform.
- Gives up, Carbon: the v14.xlsm approval (CB-F1). It is the largest stage (10 of 46 days, HO L105), 64% of reqs, a named veto (DK p8) and a go-live gate (5.4 §5). Also the Friday AM rescue (CB-F9, 90 h/mo). At the deck's −$7.6K/mo, Carbon stays under the 65% floor.
- Gives up, Silico: Bench & Slack Sync, the largest stage (12.0 of 40 h, HO L119; SI-F2/F3). Also locks (SI-F6). Two of the three Silico clinic tests (DK p13 L271) are untouched.
- Cheap add-ons (J): SI-F1 is ~0.5 d, because the platform has no HCM FKs and stub TEST 1 gives the 422. SI-F7 is ~0.5 d on CB-F5's token.

## 6. Strongest case against this set

| Pick | Case against | Evidence that would change it |
|---|---|---|
| Anchor | Most effort and most risk: live Claude, eval, volume test. Carbon hours land only after the CISO lifts the freeze. "Many people choose" F4 (TR L274). Whether it hits "$0.08" depends on the unit (row 1.1) | Measured cost per CV on the synthetic set misses the chosen unit, or the build runs over 2× → guest pair becomes the anchor |
| #2 CB-F5 | The deck lists guest review as an anchor example (L130), not a Carbon priority. All #2 examples are Carbon-only adapters (L131). The set then shows no Carbon adapter and leaves v14.xlsm, 64% offline and the 46→24 d headline mostly untouched. Its A=2 depends on F4 being built | The teacher or owner reads #2 as "Carbon-only adapter", or the AM rate is confirmed at $85/h (Carbon margin then needs F1/F9) → CB-F1 |
| #3 SI-F5 | No sandbox break to replay. Names and employers need NER. DVF put it at 4-6 days. A residual-PII miss on stage would hurt the security story | A 1-hour spike: regex + field whitelist on 10 synthetic CVs leaves any residual PII → SI-F7, or SI-F1 |

## 7. Sensitivity

Deck example weights (Shared 30, Veto 30, Magnitude 25, Fit 15) (J): Veto 5 = named in DK p8, 4 = a 5.4 §5 gate. Fit = 6 − effort.

| Flow | Shared | Veto | Magnitude | Fit | Score | Without Shared (rescaled) |
|---|---|---|---|---|---|---|
| CB-F4 / SI-F4 | 5 | 5 | 5 | 1.5 | 4.48 | — |
| CB-F5 | 5 | 4 | 4 | 3.5 | 4.23 | 3.89 |
| CB-F1 | 3 | 5 | 5 | 3 | 4.10 | **4.57** |
| SI-F5 | 4 | 5 | 4 | 3 | 4.15 | 4.21 |
| SI-F7 | 5 | 4 | 3 | 3.5 | 3.98 | 3.54 |
| SI-F1 | 3 | 5 | 3 | 4.5 | 3.83 | 4.18 |

- Deck weights: picks unchanged. #2 wins by only 0.13.
- If shared leverage counts only for the anchor (#2 and #3 are meant to be client asks): #2 flips to CB-F1. #3 holds, but SI-F1 is 0.04 behind.
- Owner weights, CB-F5 with A=1 and C=4: 3.40, still above CB-F1 (3.10). #2 flips only through the slot reading, not the scores.
- Anchor effort doubled (3 → 6 d): impact and quadrant unchanged, deck score 4.40, still above the guest pair (4.10 avg). The set grows to ~12 agent-days. Then the schedule, not the score, forces a cut. Cut #3 before the anchor, since live AI screening is the owner's #1 (J).
