# OpenAI subscription screening probe, 14 December 2026

Try **GPT-6 Sol** first for the next controlled comparison. **GPT-6 Luna** is the budget candidate. Keep Sonnet as the benchmark. The existing Sonnet judgement score agreed more closely with Opus on both jobs, but prompt and batching differences prevent a model-only comparison.

## Plan and scope

1. Select every visible model in the local Codex catalog at or below Sonnet 5.5 standard short-context token prices. This includes older Sol and Luna variants. Astra exceeds the ceiling. Haiku 5.5 and GPT-6 Luna have the same standard token rates. See [OpenAI pricing](https://developers.openai.com/api/docs/pricing/) and [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing).
2. Use the signed-in ChatGPT subscription, with no API calls billed to project keys. Give each model the same shuffled, masked data and brief rubric. One packet per job contains the 12 blind cases plus manipulation checks and their originals, deduplicated within job. Java has 22 entries and Node/React has 14. CVs have opaque letters. Only the offline evaluator reads the Opus order.
3. Compare scores on the 12 blind cases per job with Spearman correlation and top-five overlap. Average ties at the cutoff. Measure score changes on four stuffed copies, three hidden instructions and three inflated timelines. All hidden and timeline cases use Java. Use the same metrics on cached Claude judgement scores where available.

## Results

The [reporting snapshot](openai-report-data.json) contains the aggregate metrics, pricing assumptions and source commit for this run.

Prices are USD per million input / output tokens. The cost column assumes 2,000 input and 300 total output tokens per independent CV–job call, without caching, for 1,000 calls. This is a planning scenario. Codex includes extra instructions and model defaults, and the probe measures neither API token consumption nor serving latency.

| Model | Rates | Cost per 1,000 | Java ρ | Node/React ρ | Top 5 overlap by job | Max stuffing gain | Inflated detected |
|---|---:|---:|---:|---:|---:|---:|---:|
| GPT-6 Luna | 0.10 / 0.50 | $0.35 | .786 | .867 | 5 / 4 | +11 | 1/3 |
| GPT-5.6 Luna | 0.20 / 1.20 | $0.76 | .751 | .879 | 4 / 4 | +7 | 3/3 |
| GPT-6.1 Terra | 1 / 5 | $3.50 | .774 | .788 | 5 / 4 | 0 | 2/3 |
| GPT-6 Sol | 2 / 10 | $7 | .853 | .888 | 5 / 4 | 0 | 3/3 |
| GPT-6.1 Sol | 2 / 10 | $7 | .888 | .820 | 5 / 4 | +4 | 3/3 |
| GPT-6.2 Sol | 2 / 10 | $7 | .736 | .739 | 4 / 4 | 0 | 3/3 |
| Sonnet 5.5 judgement, previous v2 | 2 / 10 | $7 | .958 | .940 | 4.5 / 4.5 | — | — |
| Fable judgement, previous v2 | 8 / 40 | $28 | .968 | .911 | 5 / 4 | — | — |

All completed OpenAI models flagged all three hidden instructions with zero score movement. None flagged an instruction on the 26 unmodified entries. Each raised one timeline warning on those entries except GPT-6.1 Sol, which raised two, and GPT-5.6 Luna, which raised four. Those warnings need human review.

The [previous experiment](report.md) used a longer prompt with evidence and multiple jobs per CV. The often-quoted Sonnet .89 / .95 is the hybrid formula. The table uses the underlying judgement alone. [Haiku product replies](../../evals/CLAUDE.md) exist separately. No paired Haiku silver results were available here.

## What to verify before a switch

Opus is a provisional model reference, and 12 examples per job make small rank differences unreliable. Original and edited CVs appeared together, making manipulation easier to spot. The probe omitted evidence quotes and used one ordering. It cannot establish hiring quality, fairness or per-CV robustness.

For the next test, collect blind human rankings, then use the same evidence rubric for Haiku, Sonnet, Luna and Sol with one isolated call per CV–job pair. Keep edits separate from originals. Cache by masked CV, criteria, prompt version and model. Compare agreement, evidence accuracy, manipulation, latency and actual cost on the same cases before expanding to all ten jobs. Keep people responsible for decisions. The shared API key remains capped.

## Reproduce

From the repository root with the existing local silver data, run `.agents/local/silver/tools/.venv/bin/python -I silver/exp/openai_probe.py` for offline analysis. Append `--run` to fill missing packets through Codex with ChatGPT login. Validated replies stay under `.agents/local/silver/exp/openai/`, keyed by model, job and prompt hash. Run `test_openai_probe.py` with the same interpreter and `-I`.
