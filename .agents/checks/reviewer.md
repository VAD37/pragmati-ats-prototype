# Working checks: Reviewer

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Sentences on screen are 20 words or fewer | Script over all screen text. Longer sentences: 0 | owner (plain words) |
| 2 | No internal codes, IDs, table names, status numbers or file names in user-facing text | Pattern scan. Hits: 0 | owner |
| 3 | Every error and warning says what happened and what to do next | Read each one. Missing either part: 0 | general |
| 4 | One name for one thing, on every screen and in every document | Build the word list. Things with two names: 0 | general |
| 5 | Every claim and number on screen is true in the product or traced to the data room. AI results are never worded as certain | Check each against stored events or the data room. Unsupported: 0 | owner, data room 3.3 |
| 6 | No filler or selling words | Scan for the list below. Hits: 0 | owner |
| 7 | Each user type finishes its main task cold, using only what is on screen | Walk each task. Record finished or not, clicks, and every point of doubt. Target: all finish, 0 points of doubt | data room 3.2 |
| 8 | Each buyer and each security decision-maker, shown the demo cold, can say yes or no and name a first objection | One persona run each. Record the answer and the objection. Label it simulated | data room 2.2 |

**User types to walk for check 7 (data room 3.2):** bank recruiter on a small thin-client screen, bank branch or risk approver who is not in HR, Silico recruiter handling many CVs, foreign client manager with no account.

**Decision-makers for check 8 (data room 2.2):** the bank's HR lead and its security chief, Silico's talent lead and its technology chief.

A persona run is a lead, not proof. Only real people's feedback counts as evidence.

**Filler list for check 6:** seamless, robust, leverage, powerful, cutting-edge, unlock, empower, effortless, streamline, revolutionize, "not just X but Y", three adjectives in a row, an exclamation mark.

## Report format

One line per fail: where it is, the exact text or step, which check, a suggested fix. Then the pass count per check. No opinions without a check number.

## Watch for

- Passing text because it reads well to an agent.
- Reviewing with knowledge a real user would not have.
- Rewriting instead of reporting.
