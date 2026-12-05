# 005 ideas: numbers (measurement only)

Taken 2026-12-05 about 09:10 from the seeded local stack http://localhost:8080 by `.agents/local/ideas/dump.mjs` (fetch) and `analyse.mjs` (count). No writes except sign-in.

## Totals across the 3 jobs that have applications (5 lines)

- 63 CVs in 3 jobs (Payment Operations 20, Senior Frontend React 23, Platform Engineer 20); 44 are Low (70%): 12 + 17 + 15.
- Of the 44 Low: 6 miss exactly one must-have (2+2+2), 3 miss exactly two (0+2+1), 35 miss three or more (10+13+12). 6 + 3 + 35 = 44.
- Of the 6 that miss exactly one: 3 miss a named tool (React 1, Modern CSS 1, Linux 1), 2 miss a capability (Reconciliation 1, CI/CD 1), 1 misses the years must-have. Excel: 0 CVs miss only Excel.
- Near misses (years met where the job has one, exactly one must missing, it is a named tool): 3 of 44 Low (Payment 0, Frontend 2, Platform 1), 7% of Low, 5% of all CVs.
- Plainly another profession (years not found and 2+ other musts not found; Platform has no years must: 3+ musts not found): 35 of 44 Low (80%), the same CVs as "three or more". Rule (i) or (ii) moves 3 CVs out of Low (Payment 0, Frontend 2, Platform 1): Low 44 -> 41.

## How things were counted (read first)

- Source: per client `GET /api/jobs` (confirmed only; draft and closed jobs have 0 applications), `GET /api/jobs/{id}` (criteria), `GET /api/jobs/{id}/applications?limit=200` (band, results per criterion; every job has under 200, so all fetched), `GET /api/cvs/{id}` (roles, facts). Users `u_cb_recruiter` (Carbon Bank), `u_si_recruiter` (Silico), `u_nw_recruiter` (third client; found in `fixtures/seed`, the brief named two). `older=show` default, so no CV hidden by age (`hidden_old` 0).
- Band = the stored application `band` (the `person_band` override is not used). I re-ran `band_of` from the returned per-criterion results: 0 mismatches in all 63.
- "Misses a must" = result `not_found` (a `partly` must gives partial, not low, so it never makes a Low CV). In Low CVs all `partly` musts are counted separately only in the near-miss line.
- Must-have type was my reading of the criterion tag, not a stored field (the API `kind` is only years/skill/language): tool = Advanced Excel, React, TypeScript, Modern CSS, Linux, Docker, AWS; capability = Payment operations (SWIFT), Reconciliation, CI/CD; years; language = English. Judgement calls: CSS and TypeScript counted as tools, "CI/CD" as capability, "Payment operations (SWIFT)" as capability although it names SWIFT.
- "Years in the field as the product counts" = `card.years` of the CV (total, from the CV card). "Top role title" = first entry of `roles` from `/api/cvs/{id}` (most recent). For Trinh Mai Lan the first role title reads "Hải Phòng": a role-title parse artifact in the stored read, not a real title.
- The Platform job has no years must-have, so the years condition in item 4 is dropped there and item 5 uses "3+ musts not_found". Only the lead recruiter of each client was used (sees every unit).
- The data is the synthetic seed (mock AI results plus 3 real). Small numbers: 3 near misses is 3 CVs, not a rate to rely on.
- Rule (i): each near miss goes Low -> partial. Rule (ii): each near miss goes Low -> good. Extra rule (iii), not asked: the missing tool is treated as met and `band_of` is re-run on the stored results (so a CV could become strong or partial from nice-to-haves). Nothing is re-read by AI.

# Per job

## Payment Operations Specialist  (u_cb_recruiter)
Musts: 2 or more years in banking operations [years]; Payment operations (SWIFT) [capability/kind of work]; Reconciliation [capability/kind of work]; Advanced Excel [named tool/product]
Nice-to-have count 5, nice_half 0.5. Recomputed band vs stored band mismatches: 0.

1. CVs per band (route `bands` total {"strong":2,"good":6,"partial":0,"low":12}, applications fetched 20): strong 2, good 6, partial 0, low 12

2. Low = 12: missing exactly 1 must: 2; exactly 2: 0; 3 or more: 10

3. Low missing exactly one must-have, by criterion:

| criterion | kind field | type | count |
|---|---|---|---|
| 2 or more years in banking operations | years | years | 1 |
| Reconciliation | skill | capability/kind of work | 1 |

2b. Extra: Low CVs with each must not_found, any combination (of 12): 2 or more years in banking operations 11; Reconciliation 11; Payment operations (SWIFT) 10; Advanced Excel 10

4. Near misses (Low, years must met, exactly one must not_found and it is a named tool): **0**. Of them with another must only "partly": 0.

5. Plainly another profession (Low, years must not_found and 2+ other musts not_found): **10** of 12. Looser (years not met incl. partly, 3+ not_found): 10.

6. Band counts before/after:

| rule | strong | good | partial | low |
|---|---|---|---|---|
| today | 2 | 6 | 0 | 12 |
| (i) near miss -> partial | 2 | 6 | 0 | 12 |
| (ii) near miss -> good | 2 | 6 | 0 | 12 |
| (iii) extra: tool counted as met, band_of rerun | 2 | 6 | 0 | 12 |

## Senior Frontend Engineer (React)  (u_si_recruiter)
Musts: 3 or more years in frontend development [years]; React [named tool/product]; TypeScript [named tool/product]; Modern CSS [named tool/product]; English, working level [language]
Nice-to-have count 4, nice_half 0.5. Recomputed band vs stored band mismatches: 0.

1. CVs per band (route `bands` total {"strong":1,"good":5,"partial":0,"low":17}, applications fetched 23): strong 1, good 5, partial 0, low 17

2. Low = 17: missing exactly 1 must: 2; exactly 2: 2; 3 or more: 13

3. Low missing exactly one must-have, by criterion:

| criterion | kind field | type | count |
|---|---|---|---|
| React | skill | named tool/product | 1 |
| Modern CSS | skill | named tool/product | 1 |

2b. Extra: Low CVs with each must not_found, any combination (of 17): React 16; Modern CSS 16; 3 or more years in frontend development 13; TypeScript 13
2c. Extra: the 2 Low missing exactly two: React + Modern CSS (2)

4. Near misses (Low, years must met, exactly one must not_found and it is a named tool): **2**. Of them with another must only "partly": 0.
- Phan Khanh Loan: top role "Frontend Lead", 8.4 yrs (product count), missing React; skill facts: Accessibility(partial), Modern CSS, frontend, GraphQL, Next.js(partial), REST, UI testing, TypeScript, Vue
- Phan Thị Châu: top role "Junior Frontend Developer", 3.2 yrs (product count), missing Modern CSS; skill facts: frontend, ML models, Next.js, React, REST(partial), TypeScript

5. Plainly another profession (Low, years must not_found and 2+ other musts not_found): **13** of 17. Looser (years not met incl. partly, 3+ not_found): 13.

6. Band counts before/after:

| rule | strong | good | partial | low |
|---|---|---|---|---|
| today | 1 | 5 | 0 | 17 |
| (i) near miss -> partial | 1 | 5 | 2 | 15 |
| (ii) near miss -> good | 1 | 7 | 0 | 15 |
| (iii) extra: tool counted as met, band_of rerun | 2 | 6 | 0 | 15 |

## Platform Engineer, Online Store Systems  (u_nw_recruiter)
Musts: Linux [named tool/product]; Docker [named tool/product]; CI/CD [capability/kind of work]; AWS [named tool/product]; English, working level [language]
Nice-to-have count 5, nice_half 0.5. Recomputed band vs stored band mismatches: 0.

1. CVs per band (route `bands` total {"strong":2,"good":2,"partial":1,"low":15}, applications fetched 20): strong 2, good 2, partial 1, low 15

2. Low = 15: missing exactly 1 must: 2; exactly 2: 1; 3 or more: 12

3. Low missing exactly one must-have, by criterion:

| criterion | kind field | type | count |
|---|---|---|---|
| CI/CD | skill | capability/kind of work | 1 |
| Linux | skill | named tool/product | 1 |

2b. Extra: Low CVs with each must not_found, any combination (of 15): CI/CD 10; Linux 14; AWS 4; Docker 12
2c. Extra: the 1 Low missing exactly two: Linux + AWS (1)

4. Near misses (Low, years must n/a: job has none, condition dropped, exactly one must not_found and it is a named tool): **1**. Of them with another must only "partly": 0.
- Trinh Mai Lan: top role "Hải Phòng", 3.2 yrs (product count), missing Linux; skill facts: AWS, CI/CD, DevOps, Docker, Kubernetes, Prometheus, Python(partial), Terraform

5. Plainly another profession (Low, years must not_found and 2+ other musts not_found; no years must here, so: 3+ musts not_found): **12** of 15. Looser (years not met incl. partly, 3+ not_found): 0.

6. Band counts before/after:

| rule | strong | good | partial | low |
|---|---|---|---|---|
| today | 2 | 2 | 1 | 15 |
| (i) near miss -> partial | 2 | 2 | 2 | 14 |
| (ii) near miss -> good | 2 | 3 | 1 | 14 |
| (iii) extra: tool counted as met, band_of rerun | 2 | 3 | 1 | 14 |

