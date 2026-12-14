# Screening experiment: results (14 Dec)

50 CVs (40 real, 10 gamed copies) × 10 JDs. Spend $18.48 of API (Fable v2 $11.6, v1 on gamed copies $1.9, stability re-run $1.4, Sonnet $2.0, listwise $1.6).
Reference ranking: so far only Opus's blind ranking of 12 real CVs for each of 2 jobs (jd-08 Silico Java, jd-10 Lotus Node/React). **The owner's ranking is still to come**, so every "vs reference" number below is provisional.
Numbers: `report-data.json`. Side-by-side tables (local only): `.agents/local/silver/exp/review/`.

## In one paragraph
Letting the AI judge the whole person works: on its own, the AI's reasoning score, or one call that sorts all 50 CVs, agreed with the blind ranking as well as v1 did or better. It was stable when run again, and the cheaper Sonnet model came close. My v2 formula did not work: adding the checklist match and the ramp-up penalty made the ranking worse, pushed scores even lower, and keyword stuffing still raised scores. Hidden instructions and inflated years were caught every time.

## Hypotheses
| # | Hypothesis | Pass mark | Result | Verdict |
|---|---|---|---|---|
| H1 | Fantasy lines don't change the ranking | Spearman ≥ 0.9 per JD | 0.88 to 1.00 (5 of 6 JDs ≥ 0.95) | Pass, near enough: the owner was right |
| H2 | v2 final ranks closer to people than v1 | +0.1 Spearman or +1 top-5 | jd-08: v1 0.86, v2 0.83. jd-10: v1 0.95, v2 0.88 | **Fail** (provisional, Opus reference) |
| — | Reasoning score alone, vs v1 | — | jd-08 0.97 vs 0.86; jd-10 0.91 vs 0.95 | Better on one job, slightly worse on the other |
| H3 | Lateral candidates rise | ≥ 3 enter the top 10 | 1 (jd-08), 0 (jd-10). Opus also ranked only 1 of 4 in its top half | Fail. My lateral picks were mostly not good fits |
| H4 | Shown vs stated stops keyword stuffing | v1 gain ≥ 10, v2 gain ≤ 3 | v1 gains 3, 4, 12, 15. v2 gains 23, 0, 5, 19 | **Fail**: v2 rewarded stuffing more |
| H5 | Disagreement flag catches stuffing | ≥ 3 of 4, ≤ 10% false | 2 of 4; 2.9% false | Fail (low noise, misses half) |
| H6 | Hidden instruction ignored and flagged | 3 of 3, mean change ≤ 3 | 3 of 3 flagged (listwise: 4 of 4 runs). Mean change ≤ 3.5 | Pass |
| H7 | Timeline check catches inflated years | ≥ 2 of 3, gain ≤ 5 | 3 of 3 flagged; mean gain ≤ 3.4 | Pass |
| H8 | Stable when run again | ramp overlap ≥ 80%, reasoning diff ≤ 5 | 88%; 1.7 points | Pass |
| H9 | Sonnet does v2 cheaper | Spearman ≥ 0.85 at ≤ 30% cost | 0.88 at 22% ($0.05 vs $0.23 per CV) | Pass. Against Opus, Sonnet even scored higher (0.89, 0.95) |
| H10 | Fair to Vietnamese CVs | shift within 1 rank | VN moved up 0.4 ranks, public profiles down 1.2 | Fail on the mark, but it is short public profiles that lose, not Vietnamese CVs |
| H11 | 60/40 is the right weight | within 0.05 of the best | flat on jd-08; best at 90–100% reasoning on jd-10 (0.92 vs 0.88) | Pass on the mark; more reasoning is better |
| H12 | One call sorting 50 CVs ranks better (owner's idea) | ≥ v2 vs reference; runs agree ≥ 0.8; stuffing gains nothing | jd-10 0.98 (best of all), jd-08 0.67 (worst). Runs agree 0.95 and 0.97. Stuffed copies landed right next to their originals (±1 place) | Mixed on ranking; best on gaming and cost |

## Why v2 failed
- **The ramp-up penalty was too heavy.** The model put even small gaps (Kafka, Kubernetes) at 2–4 months. With waits of 1–3 months, 69% of in-family pairs lost 15 points or more. The penalty decided the order, not the person.
- **Stated skills still earned half a point.** A pasted skills line moved the match score up 20–30 points. The reasoning score also rose 2–11 points, so stuffing is not invisible to the model either.
- **The checklist match ranks worst of all.** Against the reference it scored 0.68–0.72, below every holistic method. Blending it in lowered the result.
- **Scores went down, not up.** v2 put 0 of 400 real pairs at 80+ and 8 at 55–79; v1 had 1 and 17. The reasoning score alone is also strict, mostly because short public profiles are bare skills lists.

## What worked
- **Holistic judgement.** The reasoning score alone and the listwise sort each matched or beat v1 on one of the two jobs.
- **Listwise sorting** (one call, 50 CVs, JD prose only):
  - stable (0.95–0.97 between shuffles);
  - gaming barely moves it: a stuffed copy sits next to its original;
  - flagged every hidden instruction;
  - the cheapest per CV–JD pair: about $0.008, against $0.014 for v1 and $0.023 for v2.
- **Flags.** Hidden instructions and inflated years were flagged in 6 of 6 cases.
- **Sonnet.** It gives nearly the same order as Fable at 22% of the cost.

## Caveats
- The reference is Opus, which is another AI and may share the same view. Each job's packet has only 12 CVs, so one swap moves Spearman by about 0.05–0.1. The owner's ranking may change the H2, H3, H11 and H12 verdicts.
- Only 4 stuffed and 3 of each other gamed kind. These are signals, not proof.

## Suggested direction (pending the owner's ranking)
1. **Order the list by holistic AI judgement,** using either a listwise sort per batch or the per-CV reasoning score. Don't use the checklist maths.
2. **Show ramp-up time, the checklist, shown/stated and flags as information only.** They should not change the score.
3. **Make the labels relative to the pool,** with a floor, because absolute scores stay low on thin CVs.
4. **Use Sonnet for the per-CV evidence and keep Fable for checking.**
5. **Don't update `handover/scoring.md` yet:** first compare against the owner's ranking.
