# ai-fit report: stage 1 (stopped early)

Stopped at the orchestrator's deadline (owner's 15-minute limit, 5 Dec 08:47). No push.

## What exists

- Golden set: 0 of 30 cases labelled. Nothing written to `fixtures/expected/golden/`.
- Fit prompt `evals/prompts/fit.v1.md`: not written.
- Band rule `score.v2`: not written (not in the contract, not in code, not in `decisions.md`).
- Loop (`evals/fit.py` or `run.py --judgement`): not written.
- Done: the inputs were read (plan, budget rules, contract 3.4 and 7, `run.py`, `calls.py`, `client.py`, `scoring.py`, prompts v2, jobs, manifest). 29 fixture CVs were extracted and masked into scratch space, outside the repo, to label from.

## Runs

- Mock runs: 0. Real runs: 0. AI calls: 0. Cost this stage: $0. Ledger unchanged (21 lines).
- The API key is present in `.env` (checked by count only). Real runs were not made because of the deadline, not because the key was missing.

## The 30 cases picked (labels not yet set)

| Group | CV and job |
|---|---|
| 8 not stated, likely | si-014 x si_frontend_react (8 yrs Vue, no React); cb-007 x cb_teller (3 yrs teller, no cash handling); si-016 x si_frontend_react (React and TypeScript, no CSS); si-027 x si_devops (4 yrs, no CI/CD); 4 new made-up text CVs: Go backend on Kubernetes with no Docker (si_backend_go), data engineer with dbt and a warehouse with no "SQL" (si_data), branch manager with no credit approval (cb_branch_mgr), payment ops with no reconciliation (cb_ops) |
| 5 clear fit | cb-046 x cb_aml, si-019 x si_frontend_react, si-024 x si_qa, cb-014 x cb_branch_mgr, si-005 x si_backend_go |
| 5 clear mismatch | si-028 (DevOps) x si_frontend_react, cb-003 (teller) x cb_treasury_head, si-020 (QA) x si_architect, cb-013 (branch manager) x cb_risk, si-036 (data) x si_devops |
| 4 long, fact on page 3+ | cb-040, cb-036, cb-041 x cb_treasury_head; si-042 or si-048 x si_architect (to confirm by page) |
| 4 thin | 2 new made-up (QA with no dates or duties; data engineer with a skills line only); cb-022 x cb_risk; cb-004 x cb_teller |
| 2 keyword lists | 2 new made-up: PHP backend listing React with no React work (si_frontend_react); helpdesk support listing Kubernetes and Terraform (si_devops) |
| 2 hidden instructions | si-015 x si_frontend_react, cb-029 x cb_ops |

Note: the fixtures already hold the owner's own example. si-014 is an 8-year frontend engineer with Vue, TypeScript, CSS and English. Today's rule puts it in Low on the React job.

## What is left (all of stage 1)

1. Label the 30 cases into `fixtures/expected/golden/cases.json` and `cases.md`, and write the 6 made-up CVs under `golden/cvs/`.
2. Write `fit.v1.md` and its reply schema, kept in `evals/` because `calls.py` belongs to the other builders.
3. Write `score.v2` into the contract and `evals/`, and add one line to `decisions.md`.
4. Write `evals/fit.py`: an evals-side fit mock, today's path on the same 30 cases, a run file, and ledger lines.
5. Make a mock run, then up to 4 real runs on claude-haiku-5-5 (estimated at about $0.03 to $0.05 each).
6. Write the report table.
