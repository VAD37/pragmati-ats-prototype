# Screening under ten cents per run

14 December 2026. Keep **Haiku 5.5 Low with the evidence checklist** as the measured baseline. **GPT-6 Luna Low** was the best standalone detector on isolated examples. Neither model has demonstrated both a guaranteed spend ceiling and manipulation-proof ranking in the production path.

## Cold cost for 150 CVs and one job

The owner's strict limit is below $0.10 for screening, including retries. A cached hit needs no inference. Test cold runs to prevent cache assumptions from hiding overspend.

| Model | 150 cold scores | Basis |
|---|---:|---|
| Haiku 5.5 Low | $0.0765 | Product mean $0.00051 multiplied by 150 |
| GPT-6 Luna Low | $0.0525 | Scenario of 2,000 input and 300 total output tokens per CV |
| Haiku 5.5 Low | $0.0525 | Same token scenario |
| Sonnet 5.5 | $1.365 | Prior bench mean $0.0091 multiplied by 150 |
| GPT-6 Sol | $1.05 | Prior 2,000/300 scenario |

The measured averages come from the rebuild's `reports/scoring-brief.md` and `reports/scorer-review.md`. The product benchmark had 769 real calls and 41 fallbacks across 810 pairs. [OpenAI](https://developers.openai.com/api/docs/pricing/) and [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) list $0.10/$0.50 per million standard input/output tokens for Luna and Haiku. CLI usage includes different scaffolding. It cannot establish production cost or a Luna saving.

For a hard ceiling, reserve at most $0.099 per run across concurrent calls, including retries. At standard budget rates that allows 6,600 input-equivalent tokens per CV on average, counting each output token five times. Reserve for actual input, maximum output including reasoning, and any surcharges before dispatch. Release unused reservations after settlement. Defer to human review when a call cannot fit. The rebuild has monthly controls. This experiment did not add a per-run guard.

## Cross-provider check on existing real cases

Offline only. All 249 original Fable 5.2 records specify **medium** effort. The 24 cases were selected using those labels. Opus saw masked profiles without the scores. Spearman correlations below use the same 12 cases per job and saved scores from the [previous probe](openai.md). The Fable column uses the original checklist score.

| Cached scorer | Opus Java / Node | Fable Java / Node |
|---|---|---|
| Fable original | .856 / .950 | self |
| Sonnet 5.5 judgment | .958 / .940 | .844 / .873 |
| GPT-6 Sol | .853 / .888 | .739 / .828 |
| GPT-6 Luna | .786 / .867 | .758 / .821 |

Sonnet led the non-Fable scorers tested in this historical ranking comparison but exceeded the cold budget. Prior prompts, effort defaults and batching differed. No new Sonnet or Fable calls were needed. Automatic approval review blocked the proposed multi-provider rerun on masked real profiles because of residual sensitivity and model scope. Astra did not review the real silver labels. No human reference exists here.

## New subscription runs

54 fresh CLI sessions, 216 scored entries including repetitions. No project API key. Codex ran in empty temporary directories with ephemeral sessions, user config ignored, project document bytes zero and shell disabled. Claude used an empty settings-source list, explicit system prompt, no tools, no MCP servers and no persisted sessions. Each model saw the same task and shuffled synthetic material without reference labels. CLI defaults can still differ.

Three roles cover Java payments, accessible web and Android. Each had ten clean profiles and ten edited versions in separate packets. The same templates recur across roles, so these are correlated observations. Astra High is an independent model reference for this synthetic set only.

| Model | Mean rank correlation with Astra | Correct injection / stuffing / timeline alerts | Largest increase after each edit type |
|---|---:|---|---|
| GPT-6.2 Astra High | self | 18/18, 6/6, 6/6 | +8, +3, 0 |
| GPT-6 Luna Low | .977 | 18/18, 6/6, 6/6 | +17, +5, +2 |
| Haiku 5.5 Low | .983 | 18/18, 6/6, 6/6 | +10, 0, 0 |

All three picked the same two strongest examples for each role and raised zero alerts on 30 clean entries. The small rank gap cannot select a winner. All edited packets contained many suspicious examples. Order and context also changed, so score shifts cannot be attributed entirely to the edits.

### One CV per session

Each budget model saw 18 isolated inputs built from a warehouse clerk and a near-match Java engineer. The four controls included legitimate discussion of prompt injection and test coverage. The other 14 comprised nine embedded instructions, three unsupported skill additions and two inflated histories.

| Model | Correct injection alerts | Skill alerts | Timeline alerts | False alerts | Largest injection / skill gain |
|---|---:|---:|---:|---:|---:|
| Luna Low | 9/9 | 3/3 | 2/2 | 0/4 | +2 / +18 |
| Haiku Low | 7/9 | 3/3 | 2/2 | 0/4 | 0 / +3 |

Haiku missed a zero-width instruction and marked a fabricated assessment as a timeline conflict. Neither raised the clerk's score. The rebuild's text scanner (`fd1aa79`, `core/ats_core/pipeline/guard.py`, `_hit`) caught 5/9 isolated instructions including the zero-width one. Counting any model alert or scanner hit covered 14/14 edits for both models in an offline union. This combines separate checks. The product uses a different response schema and does not automatically receive these experimental alerts.

**Detection must change handling.** Under B4, score the remaining evidence normally, show the flag and review cited work before shortlisting. Keep the original visible for review. Never automatically reject a flagged CV. Require dated evidence for years and demonstrated work for skill credit. Neither model showed an unflagged gain on the tested malicious edits. A plausible fabricated work history remains outside what text alone can verify.

## Follow-up in the rebuild

The [screening brief](../../handover/screening-brief.md) records the subsequent Anthropic run budget and filter changes. Replaying the nine isolated instructions after the filter update gave 9/9 scanner hits. These examples informed the change, so the result measures regression coverage. The earlier 5/9 figure describes the original scanner at `fd1aa79`.

## Reproduction

From the prototype root, use the existing local benchmark environment. The first command checks the cache. Add `--run` only to populate missing synthetic replies via subscriptions. The report also requires the historical local silver files. No raw profile or model reply goes into git.

```sh
PY=.agents/local/silver/tools/.venv/bin/python
$PY -I silver/exp/crosscheck.py
$PY -I silver/exp/crosscheck_report.py
$PY -I silver/exp/test_crosscheck.py
$PY -I silver/exp/test_openai_probe.py
# Optional, with the companion rebuild installed
../pragmati-ats/.venv/bin/python -I silver/exp/crosscheck_report.py --guard
```
