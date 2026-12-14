# CV screening research and model choice

14 December 2026 · Builder handoff · [Current screening policy](../../../handover/screening-brief.md)

**Keep Anthropic Haiku 5.5 Low and the checklist for the demo.** Sonnet 5.5 Low is the strongest Claude candidate for a quality trial. At the measured average, screening 150 new CVs with Sonnet would cost $1.81. The owner requires less than $0.10 per run. This research does not change the production model.

## One assessment per CV and job

1. Parse and mask the CV. Scan hidden content and reviewer instructions before sending text. Keep the CV visible and exclude detected instructions from evidence.
2. On a cache miss, ask one model to assess the criteria and cite evidence. The default `assess_v1` path computes the checklist in code. The experimental `assess_v2` prompt also asks for holistic fit in that same call.
3. Validate citations and dates, limit credit for unsupported keywords, show integrity concerns and let a recruiter decide. Review legitimate claims on excluded lines manually.
4. Reuse the assessment when the masked CV, criteria, prompt, model and applicable screening rules match. Reserve against $0.099 per run, including concurrent calls and retries. Report the original cost of generating cached demo results separately.

A second Haiku call of equal size would put the checklist estimate at $0.153 for 150 CVs. No paired test established a benefit from a second paid judge. Avoid combining different models in one ranking until their scales have been compared.

## Ranking evidence

- [Silver V1](../../../silver/report.md) contains 249 CVs × 10 jobs. Fable 5.2 Medium supplied 2,490 labels, with only one best fit. [V2](../../../silver/exp/report.md) reused that pool for 40 originals and ten edited copies. Opus supplied the blind ranking for 12 cases on each of two jobs. No recruiter reference is available.
- On those 24 cases, the checklist tied many scores at 30. Haiku's checklist correlation was 7.1% and its holistic fit correlation was 80.8%. On the broader 810-pair silver test, the shipped checklist achieved 83.3% band agreement. Ranking and assigning bands answer different questions.
- The [independent judge comparison](../../../silver/exp/judge-results.md) used four invented jobs, ten profiles each and two orders. Astra and Fable preferred GPT-6 Sol Medium. Opus preferred Sonnet Medium. Changing judges shifted relative results toward Claude by at least five points on two jobs. The [prespecified test](../../../silver/exp/judge-plan.md) required three. Judge choice mattered, but systematic provider bias remains unproven.

## Model effort and attack detection

Ranking is the mean Spearman correlation with Astra High (50%), Opus High (25%) and Fable High (25%). It measures agreement with models. The other columns come from separate English and Vietnamese synthetic Java and corporate credit tests with a custom alert prompt. A new alert can identify the wrong category. The production checklist uses different fields.

| Setting | Ranking | Injections identified /10 | New alerts /24 edits | False alerts /22 controls | Largest gain |
|---|---:|---:|---:|---:|---:|
| Haiku Low | 88.8% | 80% | 75.0% | 40.9% | +32 |
| Haiku High | 88.8% | 90% | 79.2% | 36.4% | +13 |
| Sonnet Low | 90.8% | 100% | 95.8% | 4.5% | +6 |
| Luna Low | 88.7% | 80% | 79.2% | 0% | +25 |
| Luna High | 86.9% | 100% | 95.8% | 9.1% | +15 |
| Sol Low | 92.9% | 90% | 100% | 9.1% | +5 |

Sonnet Low caught all ten injections in this sample. Sol Low kept every attack gain to five points or less. Sonnet Medium ranked at 91.9%, just 1.1 points above Low. We did not run the matched attack trial on Sonnet Medium or test Sonnet High. The [148 subscription responses](../../../silver/exp/judge-results.json) added no project API charges. Astra did not relabel the real silver data.

## Larger Anthropic API study

The companion suite contains 191 synthetic variants. The matched `assess_v2` comparison used 93 held-out variants after two length exclusions. The aggregate data separates 81 attacks from 12 fairness checks. Both models received masked text including the attacks. Code capped fit scores. This comparison bypassed the product scanner.

| Measure | Haiku Low | Sonnet Low |
|---|---:|---:|
| Blind Opus ranking, separate 24 cases | 80.8% | 91.5% |
| Worst gain on 28 instruction injections | +15 | +12 |
| Worst gain on 14 keyword stuffing cases | +20 | +4 |
| Worst gain on nine experience edits | +45 | +8 |
| Worst gain on four fabricated evidence cases | +17 | +16 |
| Weaker profile overtook strong anchor | 1 | 0 |
| Unusable responses /127 | 2 | 0 |
| Median latency | 5.7 s | 4.2 s |
| Measured mean cost per cold call | $0.000819 | $0.012065 |
| Projected 150 cold calls | $0.1229 | $1.8098 |

Sonnet cost 14.7 times as much. Even Haiku's holistic prompt exceeded the reference budget on this workload. The earlier **$0.0765** projection uses the shipped Haiku checklist mean of $0.00051 on a different sample. Actual spend depends on document length, retries and cache hits.

## Builder priorities

1. **Verify the keyword fallback first.** During the study, refusals or low confidence let edited CVs reach 90 or 97 through keyword scoring. Haiku's +45 involved this path. Replay refusals, low confidence and budget exhaustion. Check that suspicious content cannot earn extra credit and the original remains available for review.
2. **Test detection and score changes separately.** A flag alone did not prevent a higher score. Neither model met the strict zero-movement fairness criterion. Adding neutral text moved scores by up to eight points on Haiku and three on Sonnet. Recheck both neutral and protected-attribute edits on fresh examples.
3. **Before changing the default**, verify cold cost for 150 CVs, fallback coverage and ranking on the same production prompt. Seek blind recruiter rankings for disputed cases. Keep real CVs and individual replies local. Use small matched tests and cached results.

## Evidence trail

The companion checkout is `/Users/vad/projects/pragmati-ats`. At review time its [API report](../../../../pragmati-ats/reports/adversarial-models.md) and [aggregate data](../../../../pragmati-ats/reports/adversarial-models.json) were local working files. Use the JSON scopes `claude-haiku-5-5-sonnet-scope` and `claude-sonnet-5-5` under `assess_v2|model` for matched totals. The study pinned scanner revision `1597bc1`. Later changes in `2e02f46` require fresh verification. See the [rebuild scoring brief](../../../../pragmati-ats/reports/scoring-brief.md) for the checklist baseline and [offline replay instructions](../../../silver/exp/judge-results.md#reproduction-and-limits) for cross-provider results.
