# Saturday showcase handoff · 10 December 2026

## Owner's steering transcript

These are excerpts from the owner's messages in order. The implementation status below is a separate engineering record.

| Owner's words | What the next orchestrator should preserve |
|---|---|
| “we only need to proof working prototype and massive simple end to end workflow” and “we need all workflows we plan working as planned” | Demonstrate a real browser journey against the backend and database. Exercise bulk intake from several sources, job progress, ranked evidence, shortlisting, reviewer feedback and integration discovery. Disclose mocked edges. |
| “avoid hidden UI/ux traps assume anyone can instantly understand it” | Give the recruiter a visible next action for a queued, failed, or completed batch. Test from a fresh login. |
| “what happen when AI agent crash. do we still have old ATS backup?” | The fallback operates inside this ATS. The legacy ATS has no connected standby. Test a genuine provider failure separately from a simulated timeout. |
| “a blank pdf, massive pdf reading that cause agent crash” and “do we pause or prevent massive CV token over run” | Bound parser and model inputs, keep bad files from stopping siblings, log the reason and test with bounded synthetic fixtures. |
| “generic astra High security hardening” and “report on agents spawned and spending?” | Preserve model/effort choices, agent ownership, verification evidence, and actual usage when available. Distinguish token accounting from billed spend. |
| “I approve fallback is somekind 3rd party project like this” and “only when AI screening fail” | Use a local deterministic ATS-style match for eligible failed screening. Keep the failed AI status and make retry discoverable. |
| “people ahve full control over each process and AI is just guiding who fit or not” | A missing AI assessment has no fit band. Advisory term coverage is independent. Keep manual review, human decisions and later AI rescreening available. Explain when a safe original or text preview exists. |
| “teacher/coach already explain and say what production grade do they use for telemetry” | Prefer existing open-source tooling deployable with Docker. Phuc demonstrated Aspire for backend traces and MLflow for AI observability. The data room names Prometheus, Grafana and Tempo. They are different sources. |
| “I approve subdomain or pragmati-demo.vad37.com/subfix-domain/whatevermetric/opentelemetrydashboard/grafana -> so anyone can review and debug the domain live” | Publish a discoverable read-only operational view. Keep tenant details, CV text, credentials, OTLP ingestion and fault controls private. |
| “saving works and commit. I am going to sleep in 10 minutes so remember to saving agents workas well” | Checkpoint owned paths on main. Record what runs on localhost and what was verified from the public URL separately. |

## Verified baseline

Commits `e80086a` and `de1b7d8` cover tenant budget reservations, masking, parser limits, worker recovery, unsafe or oversized AI inputs, per-file triage, ranked evidence, privacy-safe feedback and the browser workflow. The local release ran 491 SQL checks and 45 API suites. Carbon reopened 160 ranked candidates after three intake sources. Silico screened 49 CVs in 17.1 seconds, exported 49, and retained the guest answer and recruiter Interview decision after restart. Both tests used mock AI. These results apply to the baseline commit.

The earlier work used 22 distinct subagents, 16 Astra Medium and six Astra High. The usage snapshot before the approved work in this section was 306.58M tokens including 303.42M cached input. It gives no billed amount.

## Technical references

- [Session 1 coach transcript at 1h32m34s](../../../../641labs/docs/session-notes/s01-2026-11-16/transcript.md#L105) and [notes by tool](../../../../641labs/docs/session-notes/s01-2026-11-16/notes-summary.md#L252).
- [Earlier Prometheus-only decision](../decisions/004-prometheus-only.md), [recovery matrix](../architecture/crash-recovery.md) and [baseline readiness](prototype-readiness.md).
- [Pinned MIT ATS Screener source](https://github.com/sunnypatell/ats-screener/blob/f0b41569fa7f4a0b88d0a2ceba2dfd6823e09039/src/lib/engine/scorer/keyword-matcher.ts). The local exact-match port handles Vietnamese and technical terms. Its percentage measures word coverage. A missing term or a term in a negated sentence cannot establish candidate suitability.

## Ownership and acceptance for the approved changes

| Work | Responsible agent | Acceptance |
|---|---|---|
| Local ATS matching | import | Pinned source, license, no external CV transfer, focused matcher tests. |
| Provider recovery | controls | Real provider failure gives a recoverable status and safe advisory. Ordinary AI and human decisions retain their provenance. |
| Recruiter interface | counts | Pending, AI failure, human review and ATS evidence are distinguishable. Visible actions for CV review and retry. |
| Docker telemetry | inspector | Query actual traffic in the coach-style local dashboard. Document which stages emit spans. |
| Public operations dashboard | checker | Verify anonymous live access, correct deployed version, aggregate-only output and protected write/ingestion endpoints. |
| Independent browser regression | journey | Record the outage, manual decision, retry, and malformed/flagged-file paths against the built stack. |
| Integration and saving | orchestrator | Commit only owned changes on main. Preserve unrelated workspace edits. Check all release claims against the running version. |

## Saved checkpoints and operational state

| Commit on main | Change verified at checkpoint |
|---|---|
| `1e8e288` | Locally licensed ATS keyword coverage, four unit checks, and five parity examples against the pinned upstream. |
| `a311e86` | Discoverable public report link when the viewer exists, readable admin event stream, tenant switch and timed demo controls. |
| `8b23768` | Standalone Docker Aspire, OpenTelemetry collector, redacted HTTP request spans and metrics for four ATS services. |
| `917b6c4` | Recruiter sees AI status separately from ATS evidence and can open the CV, make a human decision and request another screening run. |
| `4d735ed` | Actual model transport and malformed-reply failures enter local fallback. The AI fit and rank stay empty. The recruiter's explicit retry controls when to use AI again. Twenty-four focused backend checks passed. |

The coach-style Aspire dashboard at http://127.0.0.1:18888/traces showed an actual HTTP 200 and 503 for the same session route. It covers HTTP request spans and service metrics. Cross-queue distributed tracing remains open. Public deployment last returned `adf4d59`. The approved public path is `/telemetry/`; verify the active deployment, viewer access, real data and denied control routes before calling it live. The schema initializer rebuilds changed schemas, so preserve the live database before promotion.

## Integrated recovery rehearsal

The isolated local app runs at http://127.0.0.1:18874. In http://127.0.0.1:18888/traces select `ats-recovery-api`. A real HTTP exchange with the mock model returned a malformed result. One readable CV remained unranked with 29% advisory term coverage. The flagged CV had no advisory and opened for manual review. The damaged PDF was marked unreadable. Retrying after restoring the provider produced an AI Low fit on the same application. The recruiter's Good fit and On hold decision both survived reload. Aspire captured the two decision requests and the rescreen request. No paid model was used. [Repeatable browser test](../../../tests/ux/provider-recovery.ts).

The read path also suppresses stale ATS advice on historical CVs with currently held instruction lines (`1dab889`). Historical records remain intact. The run page exposes queued screening and batch activity (`6c52914`). The browser acceptance with persisted human decisions is `fb636d5`.

Carbon also verified its ATS advisory on two uploaded synthetic PDFs, a text-only manual review for the flagged document, and retained the recruiter's Good fit after AI recovery. [Silico advisory](saturday-evidence/silico-advisory.png) · [Silico after recovery](saturday-evidence/silico-recovered.png) · [Carbon manual review](saturday-evidence/carbon-flagged-text.png).

The private Aspire UI stores traces in memory. Rehearse again after reboot to repopulate it. Use the [Docker configuration and startup instructions](../../../metrics/CLAUDE.md). The code and screenshots are saved off the Mac on GitHub under `checkpoints/saturday-recovery-20261210`. Work was committed on local main. This checkpoint reference is separate from production promotion.

Local Grafana verification at http://127.0.0.1:18871/telemetry/ showed four operational panels with eight aggregate series. The browser recorded zero failed requests. Admin, arbitrary queries and ingestion paths returned 404 at the dashboard edge. [Saved Grafana screenshot](saturday-evidence/grafana.png). The public dashboard configuration is committed through `bd36730`. The public host was still on the previous application build at the time of this rehearsal. Check the separate telemetry-only release status before declaring it public.
