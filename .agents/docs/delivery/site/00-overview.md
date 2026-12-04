Agent draft.
---
tab: Overview
id: overview
status: draft
---

# Week 3: prototype, validation and telemetry

Pragmati's AI hiring system is failing two pilot clients. Carbon Bank takes [46 days to an offer against a target of 24](#ref-SR-01), with a [$285K renewal at risk](#ref-SR-13). Silico takes [40 hours from job to shortlist against a target under 4](#ref-SR-03), with a [$135K deal that opens a $1.8M pipeline](#ref-SR-13). This week's work: pick 3 of the 20 hiring flows, rebuild them as a working prototype, test it with recruiters, and measure it.

## In 30 seconds

| | |
|---|---|
| **Recommendation (draft, the owner's wording to come)** | Build the three picks: one shared CV screening engine for both clients, Carbon Bank's intake with a masked shortlist link for the bank manager, and Silico's one-click anonymous shortlist sent by a protected link |
| **Cost** | AI: [$0.000788 per evaluation](#ref-SR-19) on the one real run of 10 CVs, against a [line of $0.08](#ref-SR-12). Spent so far: [$0.0152 of a $10 budget](#ref-SR-23). What the set gives up: Carbon Bank's approval stage, the largest one ([10 of 46 days](#ref-SR-14)), so no statement claims the [65% margin floor](#ref-SR-12) |
| **Biggest risk** | Personal data reaching the AI, the bank security chief's veto. On the live site the assignment check found [one hit](#ref-SR-61): a referee's name (made up, from the test data) left unmasked in one stored AI request. A fix is in progress. Second: the proxy answers "502" now and then under load |
| **Proof** | The assignment check, a cold run of every line the assignment asks for with an example each, ran on the live site at 04:00 on 5 Dec after a clean reset: [7 lines pass, 5 pass with limits, the story passes for both pilots but not for the plain third client, 2 fail on the same one hit, 3 not rerun](#ref-SR-64). Must steps passing for both pilots: [22 of 23](#ref-SR-57); the 23rd, the 1,000-CV volume run, is skipped on live by rule. Before the evening's fixes it was [14 of 23](#ref-SR-57) |

## At a glance

| Today | The picks | Where it stands on 5 Dec |
|---|---|---|
| Carbon Bank screens CVs by hand for [6 days](#ref-SR-02) and tracks them in Excel | Shared: bulk upload that does not time out; the AI reads the whole CV, quotes its evidence, and never sees a name | Built on one shared core: [95.9% of the back-end code](#ref-SR-58) |
| Silico splits uploads past [25 CVs](#ref-SR-10) and pays [$4.12 a run](#ref-SR-11) | Carbon Bank: CVs from every source in one place, notes and tags, a masked link for the bank manager | Real AI: [10 of 10 bands as expected](#ref-SR-21) on 10 CVs |
| Silico redacts CVs in Word, [20 to 40 minutes each](#ref-SR-06) | Silico: one click hides identity and employers; the client answers on a protected page | Story on live: [22 of 23 steps pass for both pilots](#ref-SR-57), the 23rd skipped on live by rule |
| The bank's risk reviewers get "access denied" on [71% of clicks](#ref-SR-15) | One Impact Statement per flow and per client: 4 in all | [12 of 14 statement numbers are projected](#ref-SR-36), not measured |
| | | Clinic with two recruiters: Saturday morning, not yet run |

## The strongest case against

- **Neither client's largest problem is touched.** Carbon Bank's approval tracker in Excel holds [64% of hiring requests](#ref-SR-14) and is a named veto; Silico's bench roll-off is its largest stage ([12 of 40 hours](#ref-SR-14)). Two of the three things the Silico recruiter will test (find a rolling-off engineer, see pod locks) cannot be tested.
- **The time savings are projections.** Every days-or-hours figure in the statements is the case's own target, not a measurement. The prototype measures machine time (for example [16.4 seconds for 10 CVs](#ref-SR-28)), not a recruiter's day.
- **The real AI figure is thin.** One run, [10 CVs](#ref-SR-19), reads only. The live site runs a mock AI. The AI check page holds a small golden set, not the planned 60 pairs.
- **What still fails on live.** One referee's name reached the AI ([one hit in the scan](#ref-SR-61)). The plain third client fails [7 of its 23 steps](#ref-SR-57), some on the proxy's 502s. With the AI really down, the first run's screen said only "Running" for [25 seconds](#ref-SR-50); that case could not be forced on live, so it is not re-proved. The Silico numbers panel shows [0.0021 hours where the stored run says 0.0027](#ref-SR-65), with no basis stated.
- **Employer names reach the AI, by decision.** Names, contacts and ID numbers are hidden before the AI call; employer names are kept so a criterion such as "worked at a commercial bank" can be judged ([60 stored requests hold one](#ref-SR-61)). The anonymous view a Silico client sees hides them: [0 hits across the 100 test CVs](#ref-SR-67). Whether an employer in the AI text is acceptable is the owner's call.
- **Found and fixed tonight.** The production review found [2 fix-now problems](#ref-SR-66): the mask hid skills and languages from the AI as if they were employers ("Good at English" lost "English"), and erasing one person rewrote other people's shared family and middle names in notes and decisions. Both were fixed the same night. The first is proved on the live site ("English" and "Python" now reach the AI and the criterion is met); the second is proved by a database test that fails on the old code, not on live.
- **Not run yet.** The reviewer's half of the clinic tasks, Silico's third task, a real recruiter, and the clinic itself.

**What would change this reading:** the scan at 0 hits and no 502s on a rerun; both recruiters finishing their tasks unaided with no reach for Excel, Word or Outlook; a 60-pair golden run at 60% or more same band; a Silico recruiter saying bench roll-off comes up weekly, which would reopen the selection.

## On the other tabs

| Tab | What it holds |
|---|---|
| [10 Prototype](#a10) | The three picks and why; each flow before and after, its mechanism and recovery path; the four Impact Statements with their step maths; what is built, real or mocked; the end-to-end proof; what is left out |
| [11 Validation](#a11) | The two audiences; hypotheses with pass and fail numbers; the three tasks and the questions per client; the Clinic Change Log |
| [12 Telemetry](#a12) | The event shape with one real event; each statement number traced to its events; cost and speed per AI call; cost per evaluation |
| [Source](#source) | Every number on these tabs, with where it comes from and whether it is quoted, measured, projected or set |
