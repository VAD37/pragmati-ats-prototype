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
| **Biggest risk** | It does not yet pass its own story: [14 of 23 steps pass for both clients](#ref-SR-44) on the assignment check's own stack, and the check has not run on the live site. Two failures touch a veto: a Silico recruiter in one pod could read a person fenced to another pod, and Silico's anonymous view still showed employer names. Both are reported fixed by their builders after the checked version and are not yet re-proved |
| **Proof** | The assignment check, a cold run of every line the assignment asks for with an example each, ran on 4 Dec at an earlier version than the one now live: [13 of 18 lines pass (3 with a limit), 4 fail, 1 not run in full](#ref-SR-53). A fix made after that version is written "fixed, not yet re-proved". A rerun on the live site comes before the clinic |

## At a glance

| Today | The picks | Where it stands on 5 Dec |
|---|---|---|
| Carbon Bank screens CVs by hand for [6 days](#ref-SR-02) and tracks them in Excel | Shared: bulk upload that does not time out; the AI reads the whole CV, quotes its evidence, and never sees a name | Built on one shared core: [95.8% of the back-end code](#ref-SR-45) |
| Silico splits uploads past [25 CVs](#ref-SR-10) and pays [$4.12 a run](#ref-SR-11) | Carbon Bank: CVs from every source in one place, notes and tags, a masked link for the bank manager | Real AI: [10 of 10 bands as expected](#ref-SR-21) on 10 CVs |
| Silico redacts CVs in Word, [20 to 40 minutes each](#ref-SR-06) | Silico: one click hides identity and employers; the client answers on a protected page | Story: [14 of 23 steps pass for both clients](#ref-SR-44) |
| The bank's risk reviewers get "access denied" on [71% of clicks](#ref-SR-15) | One Impact Statement per flow and per client: 4 in all | [12 of 14 statement numbers are projected](#ref-SR-36), not measured |
| | | Clinic with two recruiters: Saturday morning, not yet run |

## The strongest case against

- **Neither client's largest problem is touched.** Carbon Bank's approval tracker in Excel holds [64% of hiring requests](#ref-SR-14) and is a named veto; Silico's bench roll-off is its largest stage ([12 of 40 hours](#ref-SR-14)). Two of the three things the Silico recruiter will test (find a rolling-off engineer, see pod locks) cannot be tested.
- **The time savings are projections.** Every days-or-hours figure in the statements is the case's own target, not a measurement. The prototype measures machine time (for example [16.4 seconds for 10 CVs](#ref-SR-28)), not a recruiter's day.
- **The real AI figure is thin.** One run, [10 CVs](#ref-SR-19), reads only. The live site runs a mock AI. The golden-set check page says "No check has run yet".
- **It fails steps today.** The assignment check failed [9 of the 23 steps for at least one client](#ref-SR-44): no AI check round is stored, there is no note or tag on a job, the Silico pod wall did not hold as seeded, employer names stayed in Silico's anonymous view, Silico's erase left rows, and the activity log filter, operations page and Carbon Bank numbers panel failed. The plain third client cannot make a job, so [20 of its 23 steps fail](#ref-SR-45). With the AI switched off, the run page said only "Running" for [25 seconds](#ref-SR-50) and never said why.
- **Employer names reach the AI.** For Silico, names, contacts and ID numbers are hidden before the AI call, but employer names are not ([144 stored requests](#ref-SR-51)). The assignment's line is about what identifies a person and the executive pay band; whether an employer counts is the owner's call.
- **Not run yet.** The story on the live site, the Silico clinic walk, every clinic task on live, and the clinic itself.

**What would change this reading:** the assignment check passing every must step on the live site for both clients; both recruiters finishing their tasks unaided with no reach for Excel, Word or Outlook; a 60-pair golden run at 60% or more same band; a Silico recruiter saying bench roll-off comes up weekly, which would reopen the selection.

## On the other tabs

| Tab | What it holds |
|---|---|
| [10 Prototype](#a10) | The three picks and why; each flow before and after, its mechanism and recovery path; the four Impact Statements with their step maths; what is built, real or mocked; the end-to-end proof; what is left out |
| [11 Validation](#a11) | The two audiences; hypotheses with pass and fail numbers; the three tasks and the questions per client; the Clinic Change Log |
| [12 Telemetry](#a12) | The event shape with one real event; each statement number traced to its events; cost and speed per AI call; cost per evaluation |
| [Source](#source) | Every number on these tabs, with where it comes from and whether it is quoted, measured, projected or set |
