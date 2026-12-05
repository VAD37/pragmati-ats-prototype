Agent draft.
---
tab: Telemetry
id: a12
status: draft
---

# 12 Telemetry: can the events prove the numbers?

Every action in the prototype stores an event in the database, and the activity log page shows it as it happens. This tab shows the event shape beside the one the brief asks for, one real stored event, each Impact Statement number traced to its events, the cost and speed of each AI call, and the cost per evaluation.

**The signal in one line:** no days-or-hours figure in the statements can be computed from stored events today. The "today" side is the case's figure and the "after" side needs a recruiter's own clock. The events do compute the machine time of each step, the cost of each AI call, and the zero files sent. [12 of 14 statement numbers are projected; 2 are measured with a limit](#ref-SR-36).

## The event shape

| The brief asks for | We store | Gap |
|---|---|---|
| Event name | The event's name, from a fixed list; an unknown name is refused | None |
| Screen action that caused it | Not stored. Nearest: who wrote it (a user, a guest, the system, a module), the run stage, the run or link | **Missing**: no field records which button was clicked |
| Tenant context | Client and unit (branch, department or client pod), on every row. A user reads only their own client's events | None |
| Properties | A small object of numbers, true or false, and short codes; only the keys listed for that name | None |

No personal data: an event never holds a name, email, phone, file name, note, reason or comment. A reason sits on a separate row tied to the person, so it is erased with them; the event holds only its length. A scan of the [4,055 events](#ref-SR-31) the two sign-in users could read on live found 0 email- or phone-shaped strings. On the live site, after a reset, the seed and the test story, the assignment check scanned every stored event, AI usage row and AI call row with its full text ([451, 7,192 and 2,545 rows, 10,188 in all](#ref-SR-69)) for the emails, phones, ID numbers, profile links, pay, addresses and names planted in the 100 test CVs, referees' names included. **It found [0 hits](#ref-SR-69).** The run before the fixes found [one hit](#ref-SR-61): a referee's name, made up for the test data, left unmasked in the text of one stored AI request. The mask now hides referees; the run after the fix found [0 hits in 9,364 rows](#ref-SR-68). Limit: the scan looks for the values planted in the test CVs; a third person's name that is not in the list would not be found. Employer names appear in [48 AI call rows](#ref-SR-69) by decision (see the Prototype tab, End-to-end proof); they are not counted.

[One stored event, copied from live on 4 Dec](#ref-SR-42): the end of an upload of three CVs during the clinic rehearsal.

```json
{
  "id": "4031",
  "at": "2026-12-04T17:30:48.444194+00:00",
  "name": "run.finished",
  "stage": "done",
  "actor_kind": "system",
  "actor_role": "jobs",
  "actor_user_id": null,
  "run_id": "e56b1280-bfb6-422f-9762-5ef88d4956d1",
  "job_id": "26562658-c48c-4d0c-b179-c1b0bd577b39",
  "link_id": null,
  "item_no": null,
  "subject_key": null,
  "details": {"ok": 3, "total": 3, "failed": 0, "seconds": 4.0, "skipped": 0, "ai_calls": 6, "cost_usd": 0.0}
}
```

**Live console.** The activity log page lists each stored event as it happens, by run and stage, for the current client and pod only; a click on a line opens every stored field. Checked on the live site: a tag set on a CV was stored [0.8 seconds after the click and showed on the log page at 0.88 seconds for Carbon Bank; 4.1 and 8.7 seconds for Silico, where the save itself took 6 seconds](#ref-SR-62).

![The activity log on the live site: what happened, who, and the stored fields of each event](img/carbon-log.jpg)

*Activity log, Carbon Bank · live, 5 Dec about 01:28 Vietnam time, synthetic data*

## Each statement number, traced

Step: the step after, in the flow's own order. Read on live, 4 Dec, about 17:45, with a mock AI. "Measured beside it" is what the events compute next to a projected number.

| Flow and client | Number in the statement | Events | Formula | Measured beside it | Kind |
|---|---|---|---|---|---|
| 1, Carbon Bank | Screening [6 days to 2](#ref-SR-02); 4 of [22 days](#ref-SR-01) | Run received, run finished | Today minus target | Machine time of one batch: [4.0 s for 3 CVs](#ref-SR-28) | Projected |
| 1, Carbon Bank | [2 outside tools to 0](#ref-SR-09) | None | No event records leaving the product | None | Projected |
| 1, Silico | Screening [11.5 hours to 1.25](#ref-SR-04); 10.25 of [36.5 hours](#ref-SR-03) | Run received, run finished | Today minus target | [16.4 s for 10 CVs](#ref-SR-28) | Projected |
| 1, Silico | [3 outside tools to 0](#ref-SR-09) | None | As above | None | Projected |
| 2, Carbon Bank | Review [7 days to 3](#ref-SR-05); 4 more of 22; 8 with flow 1 | Link made, review answered, review confirmed | Today minus target; seconds from link made to first answer | [5.5 s](#ref-SR-29), a scripted reviewer | Projected |
| 2, Carbon Bank | [5 switches to 0](#ref-SR-09) | None | As above | None | Projected |
| 2, Carbon Bank | 0 CV files sent by email | Original opened, message sent | Count of originals opened; message kinds carry no file | [0 files](#ref-SR-30) | Measured, limit: no route can send a file |
| 3, Silico | Send a shortlist [9.5 hours to 0.25](#ref-SR-07); 9.25 of 36.5; 19.5 with flow 1 | Shortlist changed, view made, link made | Today minus target; seconds from first shortlist change to link made | [3.0 s](#ref-SR-29), a script | Projected |
| 3, Silico | [4 switches to 0](#ref-SR-09) | None | As above | None | Projected |
| 3, Silico | 0 CV files sent outside the product | As flow 2 | As flow 2 | [0 files](#ref-SR-30) | Measured, same limit |

No row joins two clients. On live, the assignment check recounted from the stored events: Carbon Bank's last run matches its panel; Silico's panel shows [0.0021 hours where the stored run seconds give 0.0027](#ref-SR-65), because the panel counts from the first file received and the page does not say so. The numbers-panel step of the story passes for both pilots.

![The numbers screen for Silico: each figure labelled quoted, target, measured or projection](img/silico-numbers.jpg)

*Numbers, Silico · live, right after a reset, so most rows read "not measured" until a run finishes*

**What would make a number measured:** a recruiter's own clock time on the task, stored (the clinic sheet times tasks by hand; storing them is not built); an event for leaving the product (it cannot exist inside the product); a field for the screen action.

## Cost and speed per AI call

| The brief asks for | We store, per AI call | Note |
|---|---|---|
| Latency in ms | Time the call took, in ms | One row per call, on the AI calls page |
| Cache hit | Whether a stored reply was reused (no call, $0), and the tokens read from the provider's prompt cache | Two kinds of reuse, both stored |
| Token cost in dollars | Cost, with input, output and cache tokens | The screen calls tokens "words" |
| Duration in seconds | Seconds per run, in the run-finished event | Per run, not per call |
| Collision blocks | **Missing** | Pod locks are not built, so no event exists |

One real call, from the AI spend ledger: model "claude-haiku-5-5", [682 tokens in, 1,397 out, 4,707 read from the cache, $0.000814, 6,003 ms](#ref-SR-41). The live site runs a mock AI: its call rows show model "mock" and $0, and the page says so.

![The AI calls page on the live site: each call with its purpose, model, tokens, cost, time and outcome; the mock is labelled](img/carbon-calls.jpg)

*AI calls, Carbon Bank · live, mock AI, 5 Dec about 01:28 Vietnam time*

![The AI cost page: spent against the budget, cost per CV and per run, the old system's figure labelled as quoted](img/carbon-cost.jpg)

*AI cost, Carbon Bank · the old figure is labelled quoted, not measured*

## Cost per evaluation

One evaluation is one CV against one job. The only real calls made through the product's own path are [10 calls on 4 Dec](#ref-SR-19), one per CV, on the cheapest model.

| Quantity | Value |
|---|---|
| Cost of the 10 calls, in dollars | 0.001251 + 0.001121 + 0.000494 + 0.000450 + 0.000877 + 0.000997 + 0.000814 + 0.000924 + 0.000468 + 0.000479 = [0.007875](#ref-SR-19) |
| Cost per evaluation | 0.007875 ÷ 10 = [$0.000788](#ref-SR-19) |
| The line | [$0.08](#ref-SR-12) |
| Under the line by | 0.08 ÷ 0.000788 = [about 101 times](#ref-SR-19) |
| Time per call | [2.7 to 6.5 s, mean 4.0 s](#ref-SR-20) |
| Calls that read the prompt cache | [7 of 10](#ref-SR-20) |
| 1,000 new CVs read once | [$0.65 to $0.79](#ref-SR-22), projected from these 10 |

**Limits.** Ten CVs is one small run. All 10 calls were CV reads; the fit was worked out in code from stored facts, so there were no judge calls. The 1,000-CV run on the real model has not been made, and the 60-pair golden run has not been run. The old system's [$4.12 a run](#ref-SR-11) is a per-run figure and is never compared with this per-CV figure. The assignment check summed the same 10 stored rows and got the same total: [$0.0007875 per evaluation, about 101 times under the line](#ref-SR-19).

**A signal for the test owner.** On 4 Dec the AI calls page listed [116 calls for Carbon Bank where the operations page counted 673](#ref-SR-35). A later fix changed the operations page to count what the caller may see; not re-read here.
