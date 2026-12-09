Agent draft.

# Flow 1, shared anchor: bulk upload and AI screening

Handout flows CB-F4 (Carbon Bank) and SI-F4 (Silico). One engine for both clients. Must steps 1 to 9 and 11 ([criteria.md](criteria.md)). Numbers: [number-check.md](number-check.md), rows in brackets.

## User

| Client | User | Goal |
|---|---|---|
| Carbon Bank | Recruiter in the bank's hiring team | A ranked list of CVs for a job, with evidence, without opening every PDF |
| Silico | Offshore recruiter in a client pod | Rank 50 to 150 long engineering CVs against a client job (N24) |

## Steps today

From the handout. "Detour" marks a move into a tool outside the product.

| # | Client | Step | Tool | Detour |
|---|---|---|---|---|
| 1 | Carbon Bank | The AI cuts each CV at 4,096 characters (N21). Senior CVs lose pages 2 to 4 and score low | Old product | |
| 2 | Carbon Bank | The security chief froze AI screening after pay bands leaked to branch managers | Old product | |
| 3 | Carbon Bank | The recruiter opens every PDF one by one | PDF viewer | Detour |
| 4 | Carbon Bank | The recruiter types pass, hold or reject into an Excel sheet. 15 to 20 hand hours a vacancy (N13) | Excel | Detour |
| 1 | Silico | Uploads above 25 CVs time out (N20). The recruiter splits them across 4 to 5 browser tabs (N16) | Local folders, old product | Detour |
| 2 | Silico | The AI cuts each CV at 4,096 characters. Senior engineers score low | Old product | |
| 3 | Silico | 11 to 18 filter re-runs (N25) cost $4.12 a run (N22). Notes leak across pods | Old product | |
| 4 | Silico | The recruiter ignores the scores, reads every PDF and ranks by hand in Excel | PDF viewer, Excel | Detour |

Outside tools today: Carbon Bank 2 (N15), Silico 3 (N16).

## Steps after

| # | Step | Must step |
|---|---|---|
| 1 | The recruiter makes a job from a template, text or a file. The AI drafts criteria. The recruiter edits and confirms them | 1 |
| 2 | The recruiter uploads the CVs in batches or one ZIP. They are accepted at once. The run inbox shows each stage | 2 |
| 3 | Repeated files are skipped. One person from two sources is one record | 3 |
| 4 | Identity is hidden before any AI call. The activity log says what was replaced | 4 |
| 5 | The AI reads each whole CV once. Each CV gets a band and, per criterion, met, partly met or not found, with a quoted line | 5 |
| 6 | Cost shows per CV and per run, against the $10 budget | 6 |
| 7 | Filters and repeat runs re-sort at once, with no new AI cost | 7 |
| 8 | The AI check page shows agreement with the golden set | 8 |
| 9 | The recruiter moves or rejects a CV with a reason. The AI never rejects | 9 |
| 10 | A user outside the client, pod or pay band finds nothing | 11 |

Outside tools after: 0.

## Exact mechanism

| Part | What it does | Source |
|---|---|---|
| Background queue | The upload returns at once. Workers read, hide, score and store each CV | `DONE@d995f05` step 2; data room 3.3 |
| Whole-CV reading | No character cut. Pages read are counted against pages in the file | `DONE@d995f05` step 2, default 35 |
| Identity hiding | Rules and lists replace names, phones, emails and ID numbers before any AI call. No AI call is used to hide | `DONE@d995f05` default 12; security design |
| Profile and facts | Each CV is read once into a profile, stored per client and reused for every job | `DONE@d995f05` defaults 35, 41 |
| Fit per criterion | The cheap model answers met, partly met or not found, with a quote. Code works out the band: strong, good, partial, low | `DONE@d995f05` defaults 2, 36 |
| Stored results | Filters, sorting and repeat runs never call the AI | `DONE@d995f05` default 5 |
| Budget guard | Every call is priced and stored. At $10 the call is refused | `docs/ai-model-budget.md` |
| Fence | Client, pod and pay band are enforced in the database on every query | `DONE@d995f05` default 27 |

## What fails and how it recovers

| Failure | What the user sees | Recovery | Level |
|---|---|---|---|
| Part of a CV cannot be read | The CV shows pages read out of pages in the file | The recruiter opens that CV by hand | must 2 |
| A repeated person was merged wrongly | One record with two sources | The recruiter splits it | must 3 |
| The AI budget is used up | "AI is unavailable" | The recruiter carries on by hand | must 6 |
| One bad file in a batch | That file is refused | The rest of the batch goes on | should 5 |
| The AI service fails mid-run | The run shows the failure | The run waits and carries on | should 6 |

## Parts by client

| Shared | Carbon Bank only | Silico only |
|---|---|---|
| Job form and criteria, upload queue, run inbox, reading, identity hiding, scoring, bands, stored results, budget guard, decisions, activity log | Job tied to a budgeted position in the mock HR system. Pay-band fence: a branch manager cannot see executive pay | Job tied to a client pod, no HR position. Pod fence: one pod cannot see a person fenced to another |

## Events

| Event | Holds | Must step |
|---|---|---|
| Job made; criteria confirmed | Role, no personal data | 1 |
| Batch received | Source, count | 2 |
| CV read | Pages found, pages read | 2 |
| Run stage changed | Run, stage | 2 |
| Duplicate skipped; records merged | Counts | 3 |
| Identity hidden | Counts by kind | 4 |
| CV scored | Model, tokens, cost, reused or not | 5 |
| AI call refused | Budget | 6 |
| Filter changed | Count | 7 |
| Evaluation run stored | Round, rate, cost | 8 |
| Decision made | Role, old value, new value | 9 |
| Access blocked | Role, client, pod or pay band | 11 |

## Impact Statements

Course wording, deck page 6. Days and hours saved are projections from the handout, labelled so on screen (`DONE@d995f05` default 16).

**Carbon Bank.** By implementing bulk upload with whole-CV AI screening, quoted evidence and identity hidden before the AI call for the Carbon Bank recruiter, we eliminate the hand scan of every PDF and the Excel shortlist sheet, improving screening time from 6 days to 2, driving 4 of the 22 days Carbon Bank must cut to bring time-to-offer from 46 days to 24 (projection).

| Step maths | Value | Row |
|---|---|---|
| Removed: today steps 3 and 4 (hand PDF scan, Excel notes) | 2 outside tools to 0 | N15 |
| Handout stage 3 "Manual CV Scan" | 6 days to 2: minus 4 days | N2 |
| Days to cut in all | 46 minus 24 = 22 | N1 |
| Share this flow gives | 4 of 22 | N1, N2 |

**Silico.** By implementing bulk upload with whole-CV AI screening, quoted evidence and stored results for the Silico offshore recruiter, we eliminate split uploads across browser tabs and hand ranking in Excel, improving bulk ingest and screening time from 11.5 hours a batch to 1.25, driving 10.25 of the 36.5 hours Silico must cut to bring JD-to-shortlist from 40 hours to 3.5 (projection).

| Step maths | Value | Row |
|---|---|---|
| Removed: today steps 1 and 4 (split uploads, hand ranking) | 3 outside tools to 0 | N16 |
| Handout stage 3 "Bulk Ingest and AI Scan" | 11.5 hours to 1.25: minus 10.25 hours | N4 |
| Hours to cut in all | 40 minus 3.5 = 36.5 | N3 |
| Share this flow gives | 10.25 of 36.5 | N3, N4 |

Measured in each run, beside these: cost per CV and per run (step 6), with the old $4.12 a run labelled quoted (N22). No statement claims the 65% margin floor (N28).
