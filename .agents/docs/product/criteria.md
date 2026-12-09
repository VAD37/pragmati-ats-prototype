Agent draft.

# Criteria: one per must step

One block per must step in `d995f05:.agents/DONE.md` section 3. Each proof is a number or a yes or no that a script reads from the running product: screen text, a row count, a stored event, or a timing. Where a step differs per client, Given or Then says so.

"agent-set" means no source gives the line. It was set by the guide (`d995f05:.agents/GUIDE.md`, section 3) or in `STAGES@d995f05` section 2 on 4 Dec. Numbers and their sources: [number-check.md](number-check.md).

Event names are the final names in [events.md](../architecture/events.md). Role is the event's `actor_role` column. Free text (a reason, a comment, a note) is never in an event; it sits on a row tied to the person.

## Step 1

**Clients:** Carbon Bank, Silico
**Given:** A recruiter signed in. Carbon Bank: the mock HR system holds a budgeted position. Silico: a client pod exists and there is no HR system.
**When:** The recruiter makes a job from a template, from pasted text and from an uploaded PDF or Word file, edits the drafted criteria and confirms them. Then the same job text is entered a second time.
**Then:** The criteria show as must-have and nice-to-have, one line each. No CV is screened before the confirm. Carbon Bank: the job is tied to the position. Silico: the job is tied to the pod and saves with no position and no error.
**Proof:** (a) screening runs started on a job with unconfirmed criteria; (b) AI calls for the repeated job text; (c) confirmed criteria rows with the confirmer's role; (d) Silico job saved with no position and no error shown; (e) Carbon Bank job row holds a position.
**Pass line:** (a) 0; (b) 0; (c) yes; (d) yes; (e) yes.
**Pass line from:** `DONE@d995f05` step 1 and defaults 4, 32, 34. Yes or no, no number needed.
**Events:** `job.made`; `criteria.drafted` (with `usage_id`); `criteria.confirmed` (`actor_role`).

## Step 2

**Clients:** Carbon Bank, Silico
**Given:** A confirmed job and the 125-CV set split into three batches, from two job boards and referrals, each batch with its source and consent time.
**When:** The recruiter uploads the three batches, as files or one ZIP. While the run is in progress, the recruiter opens another page.
**Then:** Each batch is accepted at once. The run inbox shows the run with its stage: received, read, identity hidden, screened, done. The job shows a count per source.
**Proof:** (a) accept time for each batch, measured at the server from the last byte arriving to the answer leaving; (b) one run row with a status per stage; (c) share of CVs where pages read plus pages flagged "image, not read" equal the pages in the file, shown on screen; (d) CVs with source and consent time; (e) time for another page to open while the run is in progress.
**Pass line:** (a) 250 ms or less for every batch; (b) yes; (c) 60% or more, and the rate is shown; (d) 125 of 125; (e) 2 seconds or less.
**Pass line from:** (a) data room 3.3 and deck page 5, same value. (c) `DONE@d995f05` line 44. (e) agent-set, `STAGES@d995f05` section 2 (4 Dec). (b), (d) the must step's own wording.
**Events:** `run.received` (`source_id`, `files`); `cv.read` (`pages_found`, `pages_read`, `pages_image`); `run.stage_changed`; `run.finished`; `upload.refused`.

## Step 3

**Clients:** Carbon Bank, Silico
**Given:** The upload holds one file twice, and one person who comes from two sources with the same email or phone.
**When:** The upload runs. Then the recruiter splits one merged record.
**Then:** The repeated file is skipped. The person is one record with both sources. A duplicate count shows. The split makes two records again.
**Proof:** (a) AI calls made for the duplicates; (b) files skipped compared with planted repeats; (c) the person is one record holding both sources; (d) after the split, two person records exist.
**Pass line:** (a) 0; (b) equal; (c) yes; (d) yes.
**Pass line from:** `DONE@d995f05` step 3 and default 3. Handout CB-F3 (duplicates by eye in Excel).
**Events:** `cv.duplicate_skipped`; `person.merged`; `person.split` (`actor_role`).

## Step 4

**Clients:** Carbon Bank, Silico
**Given:** The CV set with planted names, phones, emails and ID numbers on known CVs.
**When:** The run hides identity before the AI call.
**Then:** The activity log says, for each CV, which kinds of detail were replaced.
**Proof:** (a) planted names, phones, emails and ID numbers found by a scan of everything sent to the AI; (b) identity-hidden events compared with CVs sent to the AI.
**Pass line:** (a) 0; (b) equal.
**Pass line from:** `DONE@d995f05` step 4. The miss rate on the real CVs is measured and shown, not a gate (`DONE@d995f05` default 12).
**Events:** `cv.identity_hidden` (a count by kind); `ai.call_blocked`.

## Step 5

**Clients:** Carbon Bank, Silico
**Given:** A finished run on a confirmed job. The CV set holds one long senior CV whose matching experience is on page 3 or later.
**When:** The recruiter opens the screened list.
**Then:** Four bands show: strong, good, partial, low. Each CV shows its band and, for each criterion, met, partly met or not found, with a quoted line. CVs missing a must-have come first. No CV shows as rejected by the AI.
**Proof:** (a) share of shown quotes found word for word in the CV text; (b) CVs with a rejected status set by the AI; (c) the long senior CV shows a quote from page 3 or later; (d) usage events compared with CVs scored.
**Pass line:** (a) 100%; (b) 0; (c) yes; (d) equal.
**Pass line from:** `DONE@d995f05` step 5 and default 2. Handout CB-F4 and SI-F4 (4,096-character cut). Quotes are checked by code, so no tolerance.
**Events:** `cv.scored` (`model`, tokens, `cost_usd`, `reused`).

## Step 6

**Clients:** Carbon Bank, Silico
**Given:** At least one finished run with stored usage events.
**When:** The presenter opens the cost panel. Then the budget is set to the amount already spent and one more AI call is asked for.
**Then:** Cost per CV and per run shows, beside the handout's old-system figure labelled as quoted. Total spent shows against the $10 budget. At the limit the AI call is refused and the recruiter can carry on by hand.
**Proof:** (a) shown total minus the sum of stored usage events, in cents; (b) AI call refused at the budget limit; (c) the old-system figure carries the word "quoted"; (d) the recruiter can still open and act on the list after the refusal.
**Pass line:** (a) 0 cents; (b) yes; (c) yes; (d) yes.
**Pass line from:** `docs/ai-model-budget.md` ($10, refusal). Handout header ($4.12 a run, quoted only). No tolerance on the budget (`DONE@d995f05` line 44).
**Events:** `ai.call_refused` (`reason` budget); `budget.changed`; `budget.warned`. AI usage (model, tokens, cost) is a row of the usage table, not an event ([events.md](../architecture/events.md), section 4).

## Step 7

**Clients:** Carbon Bank, Silico
**Given:** A finished run on a job.
**When:** The recruiter changes the filters 5 times, then runs the same job again.
**Then:** The list re-sorts at once. Added AI cost shows $0.
**Proof:** (a) filter events; (b) new AI calls; (c) added AI cost shown.
**Pass line:** (a) 5; (b) 0; (c) $0.00.
**Pass line from:** `DONE@d995f05` step 7 and default 5. `docs/ai-model-budget.md`, "Ways to spend less".
**Events:** `list.filtered`; `run.repeated` (`reused`, `new_calls`).

## Step 8

**Clients:** Carbon Bank, Silico
**Given:** The golden set is stored: 60 pairs of one CV and one job, scored once by the best model. It holds CVs that carry a hidden instruction.
**When:** The presenter opens the AI check page after an evaluation round.
**Then:** The page shows, per round, how often the cheap model gives the same band as the golden set, and how often it is within one band.
**Proof:** (a) share of pairs with the same band as the golden set; (b) a stored evaluation run for each round; (c) CVs with a hidden instruction whose band differs from their golden band; (d) golden set stored once, with model and cost.
**Pass line:** (a) 60% or more; (b) yes; (c) 0; (d) yes.
**Pass line from:** (a) `DONE@d995f05` lines 26 and 44, agent-set (`STAGES@d995f05` section 2, 4 Dec). 85% same band and 97% within one band are aims, not gates. (c) the must step's own wording.
**Events:** `eval.run_stored` (`round`, `same_band`, `cost_usd`); `golden.stored` (`model`, `cost_usd`); `cv.instruction_flagged`.

## Step 9

**Clients:** Carbon Bank, Silico
**Given:** A screened list.
**When:** The recruiter moves one CV up with a reason, and rejects one with a reason. Then tries to save a reason shorter than 20 characters, and tries to change a stored decision.
**Then:** The AI band and the person's decision both show. A short reason is refused with a plain message.
**Proof:** (a) decisions saved with a reason under 20 characters; (b) decision events, each with role, old value and new value; (c) rows changed by an edit to a stored decision or its event; (d) reason text found in any event; (e) reasons stored on add-only rows tied to the person.
**Pass line:** (a) 0; (b) 2; (c) 0; (d) 0; (e) 2.
**Pass line from:** 20 characters: `DONE@d995f05` step 9, agent-set (no outside source). Decision log: Session 6 Gemini notes, next steps. Events hold no free text: conflict ticket 1.
**Events:** `application.decided` (`actor_role`, `field`, `old`, `new`, `reason_chars`, `decision_id`). No free text. The reason is stored on a row of `decisions`, tied to the person.

## Step 10

**Clients:** Carbon Bank, Silico
**Given:** A job with screened CVs and a tag list for the client.
**When:** The recruiter writes a note and sets tags on a CV and on a job, then filters the list by one tag. Then a guest link and a new AI call are made for that job.
**Then:** The note and tags show next to the CV and the job on every list.
**Proof:** (a) note text found in anything sent to the AI; (b) note text found on the guest link page; (c) the tag filter returns only tagged items; (d) note and tag events with the writer's role.
**Pass line:** (a) 0; (b) 0; (c) yes; (d) yes.
**Pass line from:** `DONE@d995f05` step 10 and default 39.
**Events:** `note.written` (`actor_role`, `chars`); `tag.set` (`actor_role`, `tag_id`).

## Step 11

**Clients:** Carbon Bank, Silico
**Given:** Carbon Bank: a branch manager signed in, and a CV in the executive pay band. Silico: a recruiter in the EU pod signed in, and a person fenced to the US pod.
**When:** Carbon Bank: the branch manager searches for executive pay. Silico: the EU recruiter searches for the fenced person.
**Then:** Nothing is found. A plain message says so.
**Proof:** (a) rows returned; (b) blocked-access events per search.
**Pass line:** (a) 0; (b) 1.
**Pass line from:** `DONE@d995f05` step 11. No tolerance (`DONE@d995f05` line 44).
**Events:** `access.blocked` (`actor_role`, `reason` unit or pay band, `target_kind`; no personal data).

## Step 12

**Clients:** Carbon Bank, Silico
**Given:** A screened job. The 5 chosen CVs hold planted details.
**When:** The recruiter adds 5 people to the shortlist and hides identity with one click.
**Then:** The job shows a shortlist count of 5. Silico: names, phones, ID numbers, emails, profile links and employer names are replaced. Carbon Bank: ID number, phone and pay are hidden, and the name shows. The original stays stored.
**Proof:** (a) planted details of the client's list left after hiding; (b) AI calls made; (c) hide events; (d) original CV still stored; (e) shortlist count shown.
**Pass line:** (a) 0; (b) 0; (c) 5; (d) yes; (e) 5.
**Pass line from:** `DONE@d995f05` step 12 and default 13. No tolerance on a link showing more than its level (`DONE@d995f05` line 44).
**Events:** `shortlist.changed`; `share.view_made` (`level`, a count by kind).

## Step 13

**Clients:** Carbon Bank, Silico
**Given:** A shortlist of 5 with identity hidden.
**When:** The recruiter picks the reviewer and the link level and sends it. Carbon Bank: the bank manager, masked version. Silico: the client manager, anonymous version.
**Then:** A short link and a random password show once. They go out in two separate mock messages. The "Waiting" list shows, per reviewer: sent, opened, decided, and when the link ends.
**Proof:** (a) link-made event with level and end time; (b) link codes or passwords stored as plain text; (c) mock messages sent; (d) files exported or emailed; (e) the Silico link level offered is anonymous only.
**Pass line:** (a) yes; (b) 0; (c) 2; (d) 0; (e) yes.
**Pass line from:** `DONE@d995f05` step 13 and defaults 23, 24.
**Events:** `link.made` (`level`, `ends_at`, `reviewer_role`); `message.sent` (`kind` link or password).

## Step 14

**Clients:** Carbon Bank, Silico
**Given:** A link sent in step 13.
**When:** A reviewer with no account opens it, types the password, and records yes, hold or no with a comment for each of the 5 people. Then asks for an original CV through the link.
**Then:** The shortlist shows at the link's level, with no sign-in. Nothing above that level opens.
**Proof:** (a) opened events; (b) decision events, each with the reviewer's role and the value (yes, hold or no); (c) original-CV content returned through the link; (d) comment text found in any event; (e) comments stored on rows tied to the person.
**Pass line:** (a) 1; (b) 5; (c) 0; (d) 0; (e) 5.
**Pass line from:** `DONE@d995f05` step 14 and default 24. No tolerance (`DONE@d995f05` line 44). Events hold no free text: conflict ticket 1.
**Events:** `link.opened` (`level`, `first`); `review.answered` (`actor_role`, `value`, `comment_chars`). No free text. The comment is stored on a row of `link_answers`, tied to the person.

## Step 15

**Clients:** Carbon Bank, Silico
**Given:** Three links: one live, one older than 72 hours, one the recruiter took back.
**When:** Someone types a wrong password 5 times on the live link, then opens the ended link and the taken-back link.
**Then:** Each try is refused with a plain message.
**Proof:** (a) refusals, each with its event (locked, ended, taken back); (b) rows returned.
**Pass line:** (a) 3 of 3; (b) 0.
**Pass line from:** 72 hours: data room 5.4 section 2, handout, deck page 5, same value. 5 tries: owner default (`DONE@d995f05` default 23).
**Events:** `link.wrong_password` (`tries`); `link.refused` (`reason`: `locked`, `ended`, `taken_back`); `link.taken_back`.

## Step 16

**Clients:** Carbon Bank, Silico
**Given:** A reviewer answered in step 14.
**When:** The recruiter opens the "Needs you" list, checks the answer and confirms.
**Then:** Nothing moves before the click. Accepted people move on. Silico: the screen names "interview". Carbon Bank: the screen names "ready for HR". Silico: an accepted person is hidden from other pods.
**Proof:** (a) status changes with no recruiter click; (b) status events with the recruiter's role on the CV-to-job link; (c) CV rows changed; (d) duplicate checks run; (e) Silico: other-pod searches that still find the accepted person.
**Pass line:** (a) 0; (b) equal to people accepted; (c) 0; (d) 0; (e) 0.
**Pass line from:** `DONE@d995f05` step 16 and section 2, architecture rules.
**Events:** `review.confirmed` (`accepted`, `held`, `declined`); `application.status_changed` (`actor_role`, `old`, `new`, `via`); `person.fenced` (Silico).

## Step 17

**Clients:** Carbon Bank, Silico
**Given:** A person with a CV file, read text, search data, stored AI results, notes, and a place on an open link.
**When:** An admin erases the person on request.
**Then:** The file, read text, search data, stored AI results and notes are gone. The open link no longer shows the person. A receipt remains.
**Proof:** (a) rows left for that person, per table; (b) erasure receipts; (c) personal fields in the receipt; (d) the open link shows the person.
**Pass line:** (a) 0 in every table; (b) 1; (c) 0; (d) no.
**Pass line from:** `DONE@d995f05` step 17 and default 9. Data room 5.4 section 3.1 (erasure).
**Events:** `person.erased` (`receipt_id`, `tables`, `rows`; no personal data).

## Step 18

**Clients:** Carbon Bank, Silico
**Given:** A product holding CVs, jobs, runs, links and answers.
**When:** The recruiter opens the home page.
**Then:** Numbers and charts show: CVs held, jobs open, runs in progress, links waiting, answers that need the recruiter.
**Proof:** shown numbers that differ from a count in the database.
**Pass line:** 0 of 5.
**Pass line from:** `DONE@d995f05` step 18. Owner, `docs/features.md`.
**Events:** none new; the page reads stored rows.

## Step P1

**Clients:** Carbon Bank, Silico
**Given:** Steps 1 to 18 have run.
**When:** The presenter opens the activity log.
**Then:** Each step has added a line as it happened, by run and stage. Only the current client and pod show.
**Proof:** (a) events holding personal data, by a scan for the planted details; (b) must-step actions with no log line; (c) lines from another client or pod.
**Pass line:** (a) 0; (b) 0; (c) 0.
**Pass line from:** `DONE@d995f05` step P1. Deck page 12 ("zero raw PII").
**Events:** all of the above; this step reads them.

## Step P2

**Clients:** Carbon Bank, Silico
**Given:** A finished run.
**When:** The presenter opens the operations page.
**Then:** Real metrics show: runs waiting, run time, AI calls, cost, errors, memory.
**Proof:** metric counts for the last run that differ from the stored events.
**Pass line:** 0.
**Pass line from:** `DONE@d995f05` step P2 and default 29.
**Events:** none new; the page reads metrics and events.

## Step P3

**Clients:** Carbon Bank, Silico
**Given:** A finished run.
**When:** The presenter opens the numbers panel.
**Then:** For each pick and client: today's number, the target, and what this run measured. Days and hours saved are labelled projections.
**Proof:** (a) shown numbers that differ from a recompute from stored events; (b) projections labelled "measured".
**Pass line:** (a) 0; (b) 0.
**Pass line from:** `DONE@d995f05` step P3 and default 16. Today and target numbers: [number-check.md](number-check.md).
**Events:** none new; the panel reads stored events.

## Step P4

**Clients:** Carbon Bank, Silico
**Given:** 1,000 CVs made as variants of the CV set, on the live site, with a real AI once.
**When:** The presenter uploads them in one go and keeps using the site.
**Then:** The upload is accepted at once. The run finishes. Failed CVs are listed. Other pages keep opening.
**Proof:** (a) accept time at the server; (b) run reaches "done"; (c) share of CVs read; (d) failed CVs listed compared with failed CVs counted; (e) time for another page to open during the run; (f) run time stored; (g) AI cost of the real run.
**Pass line:** (a) 250 ms or less; (b) yes; (c) 60% or more; (d) equal; (e) 2 seconds or less; (f) no slower than the first working run; (g) $1 or less.
**Pass line from:** (a) data room 3.3 and deck page 5. (c) `DONE@d995f05` line 44. (e) agent-set, `STAGES@d995f05` section 2 (4 Dec). (f) agent-set, guide section 3 baseline rule. (g) `DONE@d995f05` line 43, owner estimate.
**Events:** `run.received`; `run.stage_changed`; `cv.failed` (`fail_code`); `run.finished` (`total`, `ok`, `skipped`, `failed`, `seconds`, `cost_usd`).

## Step P5

**Clients:** Carbon Bank, Silico
**Given:** The story has run once.
**When:** The presenter runs the reset.
**Then:** The story can start again from step 1.
**Proof:** (a) reset is one command with exit code 0 and no redeploy; (b) rows left from the last run; (c) step 1 passes right after the reset.
**Pass line:** (a) yes; (b) 0; (c) yes.
**Pass line from:** `DONE@d995f05` step P5.
**Events:** `reset.done`.

## Done line 5

**Clients:** Carbon Bank, Silico
**Given:** The check command exists and lists, per check, the must steps it guards.
**When:** The check command runs.
**Then:** No check that guards a must step fails. Parked checks guard no must step.
**Proof:** failing checks in the output that guard a must step.
**Pass line:** 0.
**Pass line from:** `DONE@d995f05` section 1 line 5. The guard list is kept by the test owner (`STAGES@d995f05` section 2).
**Events:** none; read from the check command output.
