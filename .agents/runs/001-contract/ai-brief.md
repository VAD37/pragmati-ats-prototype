# Brief: AI evaluation, round 001

**Goal:** the AI contract is written: it answers the eleven scoring and cost questions in `DONE.md` section 2, fixes the job form, the criteria list, the CV profile and the scoring rule as contracts, and says how the cost design will be picked from measured numbers.

**Read first:** `.agents/GUIDE.md`, `.agents/roles/ai.md`, `.agents/checks/ai.md`, `.agents/runs/001-contract/plan.md`, then:
- `docs/ai-model-budget.md` (the owner's rules: $10 in total, `claude-haiku-5-5`, prices, ways to spend less)
- `.agents/DONE.md`: section 2 ("Scoring and cost design"), section 3 (steps 1, 4 to 8, P4), section 5 (defaults 2, 4, 5, 14, 15, 26, 31 to 38, 41 to 43)
- `.agents/STAGES.md`: stage 1 exit, "Proofs with no pass line yet" (step 8), "Not designed yet"
- `.agents/runs/000-flow-triage/cv-sources.md` (the CV set plan)
- `sources/data-room/05_tech_sandbox/` (the 30 AI test cases and the old stub; reference only), data room 3.2, 3.3 and 5.4
- `sources/session6/` for what the course asks of the AI part

**Your files:**
- `.agents/docs/ai/CLAUDE.md` (index of the folder)
- `.agents/docs/ai/ai-contract.md`
- `evals/CLAUDE.md`, and under `evals/` any spike script, sample text and the spend ledger `evals/ledger.jsonl`
- `.agents/checks/ai.md`
- `.agents/runs/001-contract/ai-plan.md` and `ai-report.md`

Every file under `docs/` starts with the line `Agent draft.`

**Do not touch:** `docs/` files the owner wrote, `sources/`, `.env`, `.agents/DONE.md`, `.agents/decisions.md`, `.agents/docs/architecture/` (the architecture owner's), other roles' files.

**What changed since your last round:** everything. Your checks were touched on 4 Dec but never tested. The owner set: reuse by fact and criterion, not by job; a CV shows its fit to other jobs with no AI call; the golden set as proof; data-room AI numbers are reference only. Step numbers in `DONE.md` changed. Bring the checks up to date first.

**What to produce in `ai-contract.md`:**

1. An answer to each of the eleven questions, each with the mechanism and how it is measured. A missing fact is "unknown" plus a range.
2. Four contracts, as field lists another role can build from: the job form, the criteria list (kind, tag, level), the CV profile (facts with page and quoted line), the scoring rule (per-criterion result to band, in code).
3. The request and reply shape of each AI call (read a CV, draft criteria, judge a fact), and what the mock returns for each.
4. The cost design: the options (tags alone, or a small local embedding model inside 3 GB), the two numbers that pick between them (cost per CV per job, agreement with expected bands), and the measuring plan. Measure now if a small spike can give real numbers. If it cannot yet, say what is missing.
5. The step 8 targets: confirm or move 85% and 97%, and say how 60 pairs and about 600 verdicts are counted.

**Real AI calls this round:** allowed for a spike only. `claude-haiku-5-5` only, effort low, $0.50 at most in total. The key is `ANTHROPIC_API_KEY` in `.env`; read it from the environment, never print it, never copy it. Append one line per call to `evals/ledger.jsonl`: time, model, input tokens, output tokens, cache tokens, cost in USD, purpose. The product will count this ledger as money already spent. No real CVs in a spike: use short made-up CV text you write yourself. Check the price table in `docs/ai-model-budget.md` against the live pricing page before you rely on it.

**Done when:**
- Questions with no answer: 0, of eleven.
- The four contracts each list their fields, with types and one example.
- Every number in the contract is measured (with its ledger lines), from a source, or labelled an estimate.
- AI checks, as you bring them up to date: paste which pass on paper and which wait for code.

**Step:** given in the message that starts you: plan, settle, or build (guide, section 3).

**If stuck:** use the stuck rule in the guide. Do not wait for a person.

**If this brief would break one of your checks:** push back in your report (guide, section 4). Do not quietly comply.

**Report to:** `.agents/runs/001-contract/ai-report.md`. Put there, not in other files: decisions made, checks shifted, each `DONE.md` line that should change and why, what you need from other roles (above all, what the table layout must hold), and the AI spend so far.
