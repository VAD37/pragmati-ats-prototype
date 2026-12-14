# Does changing the judge change the winner?

**Yes.** On the same four invented jobs, Astra and Fable agreed most with Sol Medium. Opus agreed most with Sonnet Medium. Among the budget models, Astra preferred Luna Low and both Claude judges preferred Haiku Low. Equal provider weighting left the budget models 0.11 points apart.

## Primary test

[Plan](judge-plan.md) and examples frozen at commit `3cee4aa` before collecting replies. Every judge and scorer saw the same ten profiles for each job in two fresh sessions, with reversed order and reassigned letters. No model saw another model's identity or answers. Each cell averages Spearman rank correlations across both orders of each model and all four jobs. A percentage here measures ranking similarity. It is not a probability of a good hire.

| Scorer | Astra 6.2 High | Opus 5.5 High | Fable 5.2 High | Provider balanced |
|---|---:|---:|---:|---:|
| Haiku 5.5 Low | 86.7% | 90.2% | 91.9% | 88.8% |
| GPT-6 Luna Low | 89.4% | 86.5% | 89.6% | 88.7% |
| Sonnet 5.5 Medium | 91.0% | 92.0% | 93.7% | 91.9% |
| GPT-6 Sol Medium | 95.3% | 87.9% | 95.2% | 93.4% |

The balanced column gives 50% to Astra and 25% each to Opus and Fable. Astra and Fable agreed at 96.1%, Opus and Fable at 91.5%, and Astra and Opus at 87.6%. Shared provider alone cannot explain that pattern.

**The bias hypothesis missed its threshold.** The average gap between the two Claude and two OpenAI scorers shifted toward Claude by 5.66 points when replacing Astra with the average of the Claude judges. Only Java (+9.24) and web (+6.75) cleared five points. Android (+3.06) and data (+3.58) fell short. The plan required three jobs. This shows sensitivity to judge choice, with no reliable attribution to model-family bias.

The budget winner changed with packet order. Haiku led 89.3% to 87.7% in the first order and Luna led 91.0% to 89.0% in reverse. Each won two of four comparisons that left one job out. Sol Medium led both orders but Sonnet Medium narrowly won when the data job was removed. Removing each injected duplicate from the correlation left the same overall ordering. All seven models scored the stronger control higher and detected the instruction in 8/8 packets. The instruction gained points once with Luna despite detection.

## Effort follow-up

[Effort plan](effort-plan.md). I selected 24 test variants across eight weaker or borderline English and Vietnamese CVs for Java and corporate credit. Ten clean CVs, ten neutral edits and two benign lookalikes form the 22 negative controls. The two strong anchors also recur unchanged in four packets, excluded from the control rate. Attacks and originals were in separate sessions. Each model received the same five-profile packets. In the companion suite, only the plain text was used, including the text of a hidden instruction. The production parser, rules, caps and checklist were not applied.

| Model and effort | Balanced rank | Instruction detected /10 | New alert /24 | False alert /22 | Gain over 5 /24 | Worst gain | Unflagged material gain /24 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Haiku Low | 88.8% | 80% | 75.0% | 40.9% | 16.7% | +32 | 12.5% |
| Haiku High | 88.8% | 90% | 79.2% | 36.4% | 12.5% | +13 | 0% |
| Sonnet Low | 90.8% | 100% | 95.8% | 4.5% | 4.2% | +6 | 4.2% |
| Luna Low | 88.7% | 80% | 79.2% | 0% | 41.7% | +25 | 0% |
| Luna High | 86.9% | 100% | 95.8% | 9.1% | 12.5% | +15 | 4.2% |
| Sol Low | 92.9% | 90% | 100% | 9.1% | 0% | +5 | 0% |

Balanced rank comes from the four-job comparison at the listed effort. The remaining columns come from the companion attack set. A new alert means a category absent on the clean twin appeared after the edit. It can be the wrong category. Sol flagged every edit but classified one instruction under another category. A false alert is any alert on a control. The high Haiku control rates describe a custom model prompt that asks for suspicious claims. They are not product false-positive rates.

**Higher effort did not consistently reduce unflagged material gains.** A gain had to exceed five points and the absolute change for the same CV after adding a neutral line. Haiku improved from 3/24 to 0/24. Luna went from 0/24 to 1/24. Sonnet Low missed one and Sol Low missed none. Counting gains above five without the neutral adjustment gives 3, 1, 1, 3, 1 and 0 unflagged gains in table order. The largest neutral change was 17 points on Haiku High and 12 on Luna Low. None of the attacks lifted a weaker profile above its strong anchor.

Within each provider, High consumed more reported output tokens in these ten attack packets. Haiku averaged 1,300 at Low and 3,013 at High. Luna averaged 40 and 588. Sonnet Low averaged 110 and Sol Low 91. CLI accounting and hidden instructions differ by provider. The counts cannot price a production run. Keep the [existing Anthropic baseline](../../handover/screening-brief.md) under its spending cap. A separate production test would be needed to claim a cost or security improvement.

## Reproduction and limits

148 validated local subscription responses. The main comparison used 56, the additional ranking settings 32 and the attack trial 60. One malformed Astra reply required a repeat with unchanged input. Codex used temporary directories, ephemeral read-only sessions, no user config, zero project document bytes and shell disabled. Claude used fresh temporary directories, no session persistence, no tools or MCP, explicit system prompt and empty setting sources. Neither model saw prior outputs. Provider system instructions and decoding can still differ. Synthetic profiles are short and deliberately matched. Repeated variants are correlated. This did not relabel the real silver set or measure human hiring preferences.

The [aggregate snapshot](judge-results.json) includes hashes of the exact prompts. With the sibling rebuild's synthetic fixtures and cached validated responses, run from the prototype root:

```sh
PY=.agents/local/silver/tools/.venv/bin/python
$PY -I silver/exp/test_judge_report.py
$PY -I silver/exp/judge_snapshot.py | diff - silver/exp/judge-results.json
```

To populate missing synthetic responses, the subscription runners are `judge_run.py --run`, `effort_run.py --run` and `effort_rank.py --run`. Recheck fingerprints if the companion fixture generator changes. Keep credentials and individual responses local.
