# fit-rule report (round 005, stage 2a), 5 Dec 09:25 to 09:45

## Commits (local, not pushed)
- cbf79ab score.v2 in the product; schema changed (`verdicts.result` allows `likely`).
- 8cc1ab6 API and screens: `likely` with tool and years, rule version per result, line and mark, en and vi.
- 155356c `likely` also from a family tool named in the CV with the job's years of work met.
- f8fbcf0 `scoring.apply` writes order_key as floats (it failed on mixed int and float; found on the stack).

## The rule (app/ai/scoring.py, RULE_VERSION score.v2)
- Families: `app/ai/families.json` (data, no client name): React/Vue/Angular/Svelte; Go/Java/Kotlin/C#/Python/Node; PostgreSQL/MySQL/Oracle/SQL Server/SQL; Terraform/Pulumi/CloudFormation; AWS/GCP/Azure; Airflow/Dagster/Prefect; Playwright/Cypress/Selenium; Power BI/Tableau; Kafka/RabbitMQ; FastAPI/Django/Spring.
- A tool must-have (kind `skill`) not found is `likely` when (a) roles tagged with a family tool add up to the years needed, or (b) a family tool is named in the CV (read fact, not partial) and every years must-have of the job is met with at least the years needed. Years needed: the job's years must-have level, else 2.
- Reason stored: `likely:<family tag>:<years>`; verdict lines = the role header or the line naming the family tool.
- Band: a core must-have (years, field, certificate/licence, language) not found: Low. A must-have partly met, or a tool must-have not found: Partial. Not checked: None. Any `likely`: Good at most. Never `likely` on years, language, certificate (only kind `skill` gets it).
- Role implies daily work: `teller` implies `cash-handling` (evals/tags/extra.json, regenerated skill-tags.json and db/seed/040).
- Tool vs core is by kind: every `skill` is a tool. A skill that is really core work (e.g. "credit risk analysis") now gives Partial, not Low, when missing.

## API and screens
- GET /api/jobs/{id}/applications: each result has `rule_version`; a `likely` one has `likely: {tag, name, years}`.
- Card line (Screened.tsx) when nothing is missing or partly met, and the quick look under the criterion: "React not stated, likely: Vue for 8.4 years. Confirm in an interview." / "CV không ghi React, có thể có: Vue trong 8.4 năm. Xác nhận khi phỏng vấn." Mark `~`, dashed (styles.css). Result label "Not stated, likely" / "Không ghi, có thể có".

## Proof
- `uv run pytest tests/unit`: 269 passed. New `tests/unit/test_score_v2.py` (14 tests): owner's example both shapes, cap at Good, years below the job's, keyword list with no frontend work stays Low, DevOps stays Low, language never likely, certificate never likely, 2-year default, named tool still Strong, teller implies cash handling, golden labels through band_of (cases with `incidental` skipped: fit call only; cases Low by a tool alone listed as now Partial).
- `npm run typecheck`: 0 errors. ruff: clean on changed files.
- Stack `fit-rule` on 8091, AI mock, 50 Silico fixture CVs on Senior Frontend Engineer (React) (49 screened, 1 failed in the run):
  - si-014 (Frontend Lead, 8.4 y, Vue on line p1.10 "Built Vue 3 apps with Pinia state"): score.v1 Low ("Missing: React"); score.v2 Good, React `likely` (vue, 8.4 y), quote p1.10 on the API.
  - Bands, same stored facts: score.v1 strong 1, good 4, partial 0, low 44; score.v2 strong 1, good 5, partial 2, low 41.
  - Rescreen of the job (POST /api/jobs/{id}/rescreen, no AI call) rescored every application to score.v2 (rule_version set back to score.v1 first to prove it).

## Existing expectations changed (old rule encoded)
- tests/unit/test_score.py: `rule_version` score.v1 to v2; "a must not found is low" now uses a field must (tool case added as Partial); "not found wins over partly" uses a field must; judge `not_found` on a tool must: Low to Partial.
- tests/checks/health-baseline.json: coverage entry `app/*.json`.
- Not changed, not checked: `fixtures/expected/pairs.json` (60 pairs, rule 36), the mock's rules, API tests on band counts (tests/api not run). Pairs Low by a tool alone are now Partial: they need rewriting by the generator's owner.

## Not done
- Step 4 automatic: no rescore when the rule version changes; stored results keep their old `rule_version` until the job is rescreened (button or route; tested). A startup or deploy hook that rescreens jobs with stale `rule_version` is the next step.
- Bank equivalents beyond teller -> cash-handling (core banking systems) not added: the tag list has one `core-banking` tag.
- Other role-implies from the notes (operations specialist -> reconciliation, frontend lead -> css) not added.
- No browser walk of the new line; fake data (`web/src/fake`) has no `likely` row.
- API test suite and story run not run against 8091.
