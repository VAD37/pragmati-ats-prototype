# AI model and budget

Rules for the ATS's own AI calls: CV banding, explanations and evaluation runs. Set by the owner on 2026-12-04. This is not about the agents that build the repo.

Notes: dataroom is just fake AI requirement. Real API cost here is unrelated to dataroom limitation or requirement.

## The rules

1. **Budget: $10 in total** for the whole project, all models, tests included.
2. **Default model: `claude-haiku-5-5`**, the cheapest. Use it everywhere, including tests and dev runs. The code sets it as one constant in the AI module. It is not an env setting.
3. **`claude-sonnet-5-5` and `claude-opus-5-5` only for validation or benchmark runs.** Each run needs an explicit flag, uses a small sample (at most the 30 data-room test cases), and logs why it ran. Never use them as a fallback or the default path.
4. **Automated tests use the AI mock** (see the working agreements). Real calls happen only in evaluation runs and the live demo.

## How the budget is enforced

The API key is shared with the owner's other work, so Anthropic does not cap this project. The app does:

- Every real call stores a usage event: model, input tokens, output tokens, cache tokens and cost in USD. Cost = tokens × the price table in code (below).
- Before each call, the app adds up the stored costs.
  - At `AI_BUDGET_WARN_USD` ($8): log a warning and add a line to `.agents/INBOX.md`.
  - At `AI_BUDGET_USD` ($10): refuse the call. The product says the AI is unavailable and the recruiter carries on by hand (the same path as an AI outage).
- A benchmark run prints its estimated cost first and does not start if the estimate would pass the budget.

The key is `ANTHROPIC_API_KEY` in `.env`. The budget values are `AI_BUDGET_USD` and `AI_BUDGET_WARN_USD`.

## Prices (per million tokens, checked 2026-11)

| Model | Input | Output | Use |
|---|---|---|---|
| `claude-haiku-5-5` | $0.10 | $0.50 | default. These prices apply to prompts up to 100K tokens; above that, $0.50 / $2.50 |
| `claude-sonnet-5-5` | $2.00 | $10.00 | benchmark or validation only |
| `claude-opus-5-5` | $4.00 | $20.00 | benchmark or validation only |

Check the prices at https://claude.com/pricing before you rely on them. Thinking tokens are billed as output.

**What $10 buys.** One CV evaluation is about 6,000 tokens in (CV plus rubric) and 800 out:

| Model | One evaluation | 30-case benchmark | Evaluations for $10 |
|---|---|---|---|
| Haiku 5.5 | ~$0.001 | ~$0.03 | ~10,000 |
| Sonnet 5.5 | ~$0.02 | ~$0.60 | ~500 |
| Opus 5.5 | ~$0.04 | ~$1.20 | ~250 |

## Ways to spend less

- **Reuse stored results.** A filter change must not call the AI again (AI check 4).
- **Message Batches for evaluation runs.** Half price, and results arrive within minutes to hours. Fine for the 30 test cases.
- **Prompt caching** for the fixed part (system prompt, rubric, job posting). Put it first and the CV last.
- **Keep each prompt under 100K tokens**, so Haiku stays at its lower price. Even long CVs fit.
- **Effort `low` first** (`output_config.effort`). Haiku 5.5 thinks by default at `medium`, and thinking is billed as output. Raise it only if the 30 test cases show low is not good enough.
- **Set `max_tokens` to what the answer needs.** A band, a score and a three-part explanation need little.

## To cap spending at Anthropic too (owner action)

Create a dedicated key in its own Console workspace with a $10 spend limit, and replace `ANTHROPIC_API_KEY` in the hub copy (`secrets/vendors/pragmati-ats/runtime.env`) and on the node. The app's budget check stays as a second guard.
