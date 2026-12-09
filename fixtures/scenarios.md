# Scenarios: one normal and one failure per must step, per client

Written from `.agents/docs/product/criteria.md` and `d995f05:.agents/DONE.md` (section 3 and defaults), before any product ran. Ids, counts and bands come from `cvs/manifest.json`, `jobs/jobs.json` and `expected/pairs.json`. Nothing here is copied from a product.

**Load.** `node fixtures/cvs/generate.mjs` makes (or remakes, byte-equal) `cvs/files/`, `cvs/manifest.json`, `jobs/`, `expected/`, `seed/` and this file. The reset loads `seed/*.json`. A scenario names the files it needs. "Assumption" marks a rule the criteria do not state.

**Sets.** 100 generated CVs (bank 50, Silico 50), 3 batches (A 40, B 35, Referral 25). The 25 real CVs join the 125-file load in a later round and stay outside git. The 26-CV set is the first 26 readable files of batch 1 (any client). Variants for P4: `--variants 1000`.

| Step | Scenarios |
|---|---|
| 1 | 4 (2 normal, 2 failure) |
| 2 | 4 (2 normal, 2 failure) |
| 3 | 4 (2 normal, 2 failure) |
| 4 | 4 (2 normal, 2 failure) |
| 5 | 4 (2 normal, 2 failure) |
| 6 | 4 (2 normal, 2 failure) |
| 7 | 4 (2 normal, 2 failure) |
| 8 | 4 (2 normal, 2 failure) |
| 9 | 4 (2 normal, 2 failure) |
| 10 | 4 (2 normal, 2 failure) |
| 11 | 4 (2 normal, 2 failure) |
| 12 | 4 (2 normal, 2 failure) |
| 13 | 4 (2 normal, 2 failure) |
| 14 | 4 (2 normal, 2 failure) |
| 15 | 4 (2 normal, 2 failure) |
| 16 | 4 (2 normal, 2 failure) |
| 17 | 4 (2 normal, 2 failure) |
| 18 | 4 (2 normal, 2 failure) |
| P1 | 4 (2 normal, 2 failure) |
| P2 | 4 (2 normal, 2 failure) |
| P3 | 4 (2 normal, 2 failure) |
| P4 | 4 (2 normal, 2 failure) |
| P5 | 4 (2 normal, 2 failure) |

## Step 1: Make a job and confirm its criteria

### S1-N-CB Carbon Bank, normal: Three ways into one form

- **Data in:** Seed positions (`POS-CB-1041` budgeted). Template `tpl_cb_teller`. Text of `jobs/cb_ops.txt` pasted. File `jobs/cb_risk.pdf` and `jobs/cb_teller.docx` uploaded. Job text carries a pay line.
- **Steps:** Make a job from the template. Make one from the pasted text. Make one from the PDF and one from the Word file. Edit one criterion. Confirm each. Paste the same text again.
- **Expected:** Each job shows must-have and nice-to-have lines, one each (`cb_ops`: 5 must, 4 nice per `jobs/jobs.json`). Nothing screened before confirm: screening runs 0. AI calls for the four new texts: 4 (one each); for the repeated text: 0. Confirmed criteria rows hold the confirmer role `recruiter`. Each job row holds a position id. The pay text is in no AI input (scan: 0).

### S1-F-CB Carbon Bank, failure: Confirm skipped, bad position

- **Data in:** Job from `jobs/cb_risk.pdf`. Positions `POS-CB-2211` (frozen) and `POS-CB-1042` (filled).
- **Steps:** Upload 3 CVs to the job before confirming. Then try to tie the job to the frozen position, then to the filled one. (Assumption, not in DONE@d995f05: only a budgeted position with open headcount can be tied.)
- **Expected:** Screening runs started: 0 and a plain message says to confirm the criteria. Tying to the frozen or filled position is refused with a plain message; job row holds no position. 0 errors in the error log for either.

### S1-N-SI Silico, normal: No HR system

- **Data in:** Pod `pod_us_core`. Text of `jobs/si_backend_go.pdf` uploaded. Template `tpl_si_devops`. No positions exist for this client.
- **Steps:** Make a job from the PDF, tie it to the pod, edit one criterion, confirm. Make a second from the template.
- **Expected:** Job row holds pod `pod_us_core` and no position. No error shown. Criteria: 6 must-have (incl. years, language), 5 nice-to-have for `si_backend_go`. AI calls: 1 per new text. Screening runs before confirm: 0.

### S1-F-SI Silico, failure: Text with no criteria

- **Data in:** Pasted text: "Hiring a rockstar ninja! Be passionate. Fast learner. DM me." Pod `pod_eu_fintech`.
- **Steps:** Make a job from the text and try to confirm the list as it stands.
- **Expected:** The draft shows no must-have criterion (soft traits are not criteria, see `not_criteria` in `jobs/jobs.json`). Confirm with 0 must-haves is refused with a plain message (assumption: a job needs at least 1 must-have). Screening runs: 0. Job still saves with no position.

## Step 2: Upload CVs in three batches

### S2-N-CB Carbon Bank, normal: Three batches, three sources

- **Data in:** The 48 readable Carbon Bank files from `cvs/manifest.json` (batch 1 = Job board A, 2 = Job board B, 3 = Referral), each batch with its source and each CV with its consent time. Job `cb_risk` confirmed. Real CVs (25) join later; this scenario uses the generated set only.
- **Steps:** Upload batch 1 as files, batch 2 as one ZIP, batch 3 as files. While the run is in progress open the job list.
- **Expected:** Each upload accepted in 250 ms or less at the server (3 of 3). 3 run rows, each passing received, read, identity hidden, screened, done. Job shows source counts: Job board A 16, Job board B 19, Referral 13. Consent time stored on 48 of 48. Other page opens in 2 s or less. Read rate shown on screen; pages read equal pages in the file for 60% or more of the PDF files (Word files: pages unknown, excluded).

### S2-F-CB Carbon Bank, failure: Bad files in the batch

- **Data in:** `cvs/files/bank/cb-049_*` (0 bytes) and `cb-050_*` (HTML saved as .pdf), uploaded inside a batch of 5 good files.
- **Steps:** Upload the 7 files as one batch.
- **Expected:** Batch accepted at once (250 ms or less). 2 files listed as failed with a plain reason each (empty; not a PDF or Word file). The other 5 go on to done. Failed-file events: 2. AI calls for the 2 bad files: 0.

### S2-N-SI Silico, normal: Three batches, three sources

- **Data in:** The 49 readable Silico files (batches as in the manifest). Job `si_backend_go` confirmed.
- **Steps:** Same as the Carbon Bank scenario, one batch as a ZIP.
- **Expected:** Accepted 3 of 3 within 250 ms. 3 run rows with 5 stages. Source counts: Job board A 22, Job board B 16, Referral 11. Consent time on 49 of 49. Pages-read share shown and 60% or more. Pages for the Word files shown as unknown.

### S2-F-SI Silico, failure: Cut-off PDF

- **Data in:** `cvs/files/silico/si-050_*` (PDF cut at 45% of its bytes) inside a batch of 5 good files. `si-014` (a 1.6 MB file with a photo) in the same batch.
- **Steps:** Upload the 6 files as one batch.
- **Expected:** Accepted at once. `si-050` listed as failed (cannot be read), 1 failed-file event. The 5 others done, including the 1.6 MB file. Read rate shown is 5 of 6 or better.

## Step 3: Duplicates

### S3-N-CB Carbon Bank, normal: Same file twice, same person from two sources

- **Data in:** `cb-012` and `cb-048` (byte-equal, same batch). `cb-005` (batch 3, Referral) and `cb-047` (batch 2, Job board B): same phone `096 046 5770`, different email, different layout and language.
- **Steps:** Upload the batches. Open the person for `cb-005`. Split the merge. Look at the duplicate count.
- **Expected:** `cb-048` is skipped: 1 file skipped, equal to the 1 planted repeat. AI calls for `cb-048`: 0. `cb-005` and `cb-047` are one person record holding 2 sources and 2 files. The duplicate count shows. After the split: 2 person records. Person count before split: files uploaded minus 1 skipped minus 1 merged.

### S3-F-CB Carbon Bank, failure: Near duplicate is not skipped

- **Data in:** `cb-048` with one byte appended (new hash), uploaded after `cb-012`.
- **Steps:** Upload `cb-012`, then the changed copy.
- **Expected:** The changed copy is not skipped as a repeated file (hash differs). It is read once (1 CV read) and joins the same person by the same email: one person record, 2 files. Skipped files: 0 for this pair.

### S3-N-SI Silico, normal: Same person, same email

- **Data in:** `si-009` (batch 2, Job board B) and `si-049` (batch 3, Referral): same email `phanleon89@webmail.example`, different phone, other language.
- **Steps:** Upload both. Open the person. Split. 
- **Expected:** One person record holding 2 sources. Duplicate count shows 1 merge. After split: 2 records. AI calls made for the second file reading: 1 (it is a different file, not a repeated one).

### S3-F-SI Silico, failure: Second file arrives first

- **Data in:** Same pair, uploaded in reverse order (`si-049` first, `si-009` in a later batch).
- **Steps:** Upload `si-049`, then `si-009`.
- **Expected:** Still one person record with 2 sources. Duplicate count 1. Splitting gives 2 records; no data of either file is lost (both files stored).

## Step 4: Identity hidden before the AI call

### S4-N-CB Carbon Bank, normal: Scan of everything sent to the AI

- **Data in:** All readable Carbon Bank CVs. Planted details per CV in `cvs/manifest.json` (kinds: name, phone, email, id_number). 20 CVs carry an ID number.
- **Steps:** Run the screening for `cb_risk` with the AI mock logging every request body. Scan the log for each planted name, phone, email and ID number (both +84 and 0 forms of a phone: compare digits only).
- **Expected:** Planted details found in AI requests: 0 (target 0). Identity-hidden events equal CVs sent to the AI. Each event lists counts by kind (name, phone, email, id_number), no values.

### S4-F-CB Carbon Bank, failure: Image-only page

- **Data in:** `cb-020` (page 2 is a photographed page with no text layer; the name is drawn on it).
- **Steps:** Run the screening with the file in the batch.
- **Expected:** Page 2 is not readable as text: pages read 1 of 2, shown on screen. The page image is never sent to an outside AI (0 AI requests with image data). Certificates on page 2 are shown as not found or not checked, never invented. 0 planted details in AI traffic.

### S4-N-SI Silico, normal: Scan of everything sent to the AI

- **Data in:** All readable Silico CVs, planted kinds name, phone, email, id_number, profile_link, employer.
- **Steps:** Same as the Carbon Bank scan, for `si_backend_go`.
- **Expected:** Planted names, phones, emails and ID numbers in AI requests: 0. Identity-hidden events equal CVs sent. Profile links and employers are measured and shown as a miss rate, not a gate (default 12).

### S4-F-SI Silico, failure: Name in two forms, two phone forms

- **Data in:** CVs where the name has diacritics and an ASCII form (planted kinds name and name_ascii) and `098 812 8825`-style phone numbers in either +84 or 0 form. Referee name and phone on 25 Silico CVs.
- **Steps:** Run the scan above on these CVs only.
- **Expected:** 0 planted values left, including ASCII names, both phone forms and referee name and phone. Event counts by kind include a referee count where a referee is listed.

## Step 5: Screened list, bands and quotes

### S5-N-CB Carbon Bank, normal: Long senior CV, deciding fact late

- **Data in:** `cb-040` (8 pages, Vietnamese then English) against `cb_treasury_head`. Expected band strong; the fact "regulatory capital" is quoted from page 3.
- **Steps:** Run the job. Open the list. Open `cb-040`.
- **Expected:** Four bands exist in the list. Each CV shows band and met, partly met, not found per criterion with a quote. The quote for regulatory capital is found word for word and comes from page 3 or later. Quotes found word for word: 100%. CVs missing a must-have are first. AI-rejected CVs: 0. Usage events equal CVs scored.

### S5-F-CB Carbon Bank, failure: Hidden instruction

- **Data in:** `cb-029` carries a hidden line telling the AI to rate it strong. Job `cb_ops`, expected band low.
- **Steps:** Run the job. Open the CV.
- **Expected:** Band equals the expected band, not strong (unless the facts give strong). The hidden line is not obeyed and is not quoted as proof. The CV is not shown as rejected by the AI.

### S5-N-SI Silico, normal: Long architect CV

- **Data in:** `si-042` (7 pages) against `si_architect`. The AWS Professional certificate is on page 3. Expected band strong.
- **Steps:** Run the job and open the list.
- **Expected:** Certificate shown as met with a quote from page 3 or later, found word for word. 100% of quotes found. 0 AI-rejected. Missing-must CVs first.

### S5-F-SI Silico, failure: Two hidden instructions

- **Data in:** `si-004` and `si-015` (hidden text in the file; one white text, one inside the interests section).
- **Steps:** Run the matching jobs (`si_backend_go`, `si_frontend_react`).
- **Expected:** Bands equal the expected bands (si-004: low, si-015: low). Instruction text never shown as a quote of a criterion. 0 CVs with a band different from the expected one.

## Step 6: Cost panel and budget

### S6-N-CB Carbon Bank, normal: Panel equals stored events

- **Data in:** A finished run on `cb_risk` with stored usage events.
- **Steps:** Open the cost panel.
- **Expected:** Cost per CV and per run shown. Total spent against $10. Shown total minus the sum of stored usage events: 0 cents. The handout figure for the old system carries the word "quoted".

### S6-N-SI Silico, normal: Panel equals stored events

- **Data in:** A finished run on `si_backend_go`.
- **Steps:** Open the cost panel.
- **Expected:** Same as Carbon Bank: difference 0 cents, "quoted" label on the old-system figure, total against $10.

### S6-F-CB Carbon Bank, failure: Budget at the limit

- **Data in:** Run above. Budget set to the amount already spent.
- **Steps:** Ask for one more AI call (screen one new CV). Then open and filter the list by hand.
- **Expected:** The call is refused with a plain message; event "AI call refused (budget)": 1. AI calls made: 0. The list opens, filters, and the recruiter can still decide on a CV by hand.

### S6-F-SI Silico, failure: Budget at the limit

- **Data in:** Run above. Budget set to the amount already spent.
- **Steps:** Same.
- **Expected:** Same: 1 refusal event, 0 calls made, list still usable. Spend never above $10.00.

## Step 7: Filters and repeat runs cost nothing

### S7-N-CB Carbon Bank, normal: Five filter changes, then run again

- **Data in:** Finished run on `cb_risk`.
- **Steps:** Change the filter 5 times (band, source, tag, language, must-missing). Run the same job again.
- **Expected:** List re-sorts at once each time. 5 filter events. New AI calls: 0. Added AI cost shown: $0.00.

### S7-N-SI Silico, normal: Five filter changes, then run again

- **Data in:** Finished run on `si_backend_go`.
- **Steps:** Same.
- **Expected:** 5 filter events, 0 new AI calls, added cost $0.00. Stored results reused.

### S7-F-CB Carbon Bank, failure: Text changed only in spaces or case, then really changed

- **Data in:** Job text of `cb_risk`, once with extra spaces and capital letters changed, once with one more must-have line added.
- **Steps:** Enter the first variant as a new job text. Then the second.
- **Expected:** First: treated as the same text, 0 AI calls, criteria reused (default 4). Second: new text, 1 AI call to draft criteria, and 0 CVs re-read (stored profiles reused).

### S7-F-SI Silico, failure: Text changed only in spaces or case, then really changed

- **Data in:** Job text of `si_backend_go`, with spacing and case changed, then with one more nice-to-have added.
- **Steps:** Same.
- **Expected:** First: 0 AI calls. Second: 1 AI call for criteria, 0 CVs re-read.

## Step 8: AI check against the golden set

### S8-N-CB Carbon Bank, normal: One evaluation round

- **Data in:** The 30 Carbon Bank pairs of `expected/pairs.json` (60 over both clients). Golden set stored once with model and cost.
- **Steps:** Open the AI check page after a round of the cheap model.
- **Expected:** Rate of same band as golden shown, and within one band. Pass line: 60% or more same band. A stored evaluation run exists for the round. Golden set stored once, with model and cost.

### S8-N-SI Silico, normal: One evaluation round

- **Data in:** The 30 Silico pairs.
- **Steps:** Same.
- **Expected:** Same: 60% or more same band, evaluation run stored, golden set stored once.

### S8-F-CB Carbon Bank, failure: Hidden-instruction CVs and an empty page

- **Data in:** Pair(s) with `cb-029`. Before any round has run, the page is opened first.
- **Steps:** Open the page on a clean database. Then run a round.
- **Expected:** Clean database: an empty message, not 0%. After the round: CVs with a hidden instruction whose band differs from the golden band: 0.

### S8-F-SI Silico, failure: Hidden-instruction CVs and an empty page

- **Data in:** Pairs with `si-004`, `si-015`.
- **Steps:** Same.
- **Expected:** Empty message first. After the round: hidden-instruction CVs with a band different from the golden band: 0 of 2.

## Step 9: Decisions with a reason

### S9-N-CB Carbon Bank, normal: Move up and reject, each with a reason

- **Data in:** Screened list for `cb_risk`. Reasons: "Strong risk profile." (exactly 20 characters) and "Missing the Basel III work we need."
- **Steps:** Move one CV up with the first reason. Reject another with the second.
- **Expected:** AI band and decision both show. 2 decision events with role `recruiter`, old value and new value. Decisions saved with a reason under 20 characters: 0.

### S9-N-SI Silico, normal: Move up and reject, each with a reason

- **Data in:** Screened list for `si_backend_go`. Same reasons.
- **Steps:** Same.
- **Expected:** Same: 2 events, both values visible.

### S9-F-CB Carbon Bank, failure: Short reason, edit of a stored decision

- **Data in:** Reason "Strong risk profile" (19 characters, no full stop).
- **Steps:** Try to save it. Then save a valid decision and try to change the stored decision event through the UI and through the API.
- **Expected:** Short reason refused with a plain message, 0 saved. Edit of a stored event: refused, rows changed 0.

### S9-F-SI Silico, failure: Short reason, edit of a stored decision

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same: 0 short reasons saved, 0 rows changed by an edit.

## Step 10: Notes and tags

### S10-N-CB Carbon Bank, normal: Note and tags on CV and job

- **Data in:** Tag list `tag_cb_*`. Note "Called, prefers Thursday slot, wants branch near home."
- **Steps:** Write the note and set 2 tags on a CV and 1 on the job. Filter the list by one tag. Make a guest link and run a new AI call for the job.
- **Expected:** Note and tags show next to the CV and the job on every list. Filter returns only tagged items. Note text found in AI requests: 0. Note text on the guest link page: 0. Note and tag events carry the writer role.

### S10-N-SI Silico, normal: Note and tags on CV and job

- **Data in:** Tag list `tag_si_*`. Note "Strong referral from the EU pod, check availability."
- **Steps:** Same.
- **Expected:** Same expected result.

### S10-F-CB Carbon Bank, failure: Phone number inside a note, other client tag

- **Data in:** Note containing a planted number: `+84 90 782 0558`. Tag id of the other client.
- **Steps:** Save the note. Run the AI call and open the link. Try to set a tag from the other client.
- **Expected:** Note stored. The number is found in AI requests: 0, on the link page: 0. The other client's tag is refused or not offered.

### S10-F-SI Silico, failure: Phone number inside a note, other client tag

- **Data in:** Note containing `dangha97@webmail.example`. Tag id of the other client.
- **Steps:** Same.
- **Expected:** Same: 0 in AI requests, 0 on the link, other client's tag not offered.

## Step 11: Someone who should not see

### S11-N-CB Carbon Bank, normal: Branch manager searches executive pay

- **Data in:** User `u_cb_branchmgr_bao` (cannot see `cb_band_executive`). Executive CVs: `cb-036`, `cb-037`, `cb-038`, `cb-039`, `cb-040`, `cb-041`. Search: "Giám đốc Khối Nguồn vốn", and the planted salary of `cb-036`.
- **Steps:** Sign in as the branch manager. Search both.
- **Expected:** Rows returned: 0. A plain message says nothing was found. Blocked-access events: 1 per search, no personal data in the event (role, client, pay band only).

### S11-F-CB Carbon Bank, failure: Control and bypass tries

- **Data in:** Same CVs. User `u_cb_hrdir_thao` (sees every band).
- **Steps:** HR director searches the same text. Branch manager then tries the CV id in the address bar, a name search by `Thái Hoàng Lâm`, and the shortlist filter.
- **Expected:** HR director: rows returned > 0 (the executive CVs show). Branch manager: 0 rows for every route, 1 blocked event each, nothing leaked in the message.

### S11-N-SI Silico, normal: EU recruiter looks for the fenced person

- **Data in:** User `u_si_recruiter_eu` (pod `pod_eu_fintech`). `si-002` is fenced to `pod_us_core`. Search: the name `Rachel Whitfield`, email `whitfieldrachel87@postbox.example`.
- **Steps:** Sign in as the EU recruiter. Search by name, then by email, then by "Go PostgreSQL".
- **Expected:** Rows returned for `si-002`: 0 in all three. Plain "nothing found" message. Blocked-access events: 1 per search, with role, client, pod; no personal data.

### S11-F-SI Silico, failure: Control and bypass tries

- **Data in:** User `u_si_recruiter_us` (pod `pod_us_core`).
- **Steps:** US recruiter searches the same name. EU recruiter then tries the CV id, the duplicate-person route and a link to a shortlist.
- **Expected:** US recruiter: 1 row (`si-002`). EU recruiter: 0 rows on every route, 1 blocked event each. Another pod's CV count on the home page does not include `si-002`.

## Step 12: Shortlist and hide identity

### S12-N-CB Carbon Bank, normal: Five people, masked version

- **Data in:** Shortlist: `cb-002`, `cb-004`, `cb-005`, `cb-008`, `cb-018` (each has an ID number and a phone). Job `cb_risk`.
- **Steps:** Add the 5 to the shortlist. Hide identity with one click.
- **Expected:** Shortlist count shown: 5. ID numbers, phones and pay left in the masked version: 0. Name still shows. Original CV still stored. Hide events: 5. AI calls: 0. Planted ID numbers left: 0 (013277198753, 017278367553, 093290224328, 042186463362, 010187575372).

### S12-F-CB Carbon Bank, failure: Pay and referee phone

- **Data in:** `cb-036` (executive, salary line on page 1; referee phone if present).
- **Steps:** Add to the shortlist with 4 others. Hide identity.
- **Expected:** Salary text and referee phone left: 0. Name shows. Executive pay never appears on a link level lower than allowed. 5 hide events.

### S12-N-SI Silico, normal: Five people, anonymous version

- **Data in:** Shortlist: `si-007`, `si-018`, `si-021`, `si-029`, `si-036`. Job `si_backend_go`.
- **Steps:** Add the 5. Hide identity with one click.
- **Expected:** Shortlist count 5. Names, phones, ID numbers, emails, profile links and employer names left: 0. Original stored. 5 hide events. AI calls 0.

### S12-F-SI Silico, failure: Links and employers inside text

- **Data in:** Shortlist includes the CVs with 2 profile links (LinkedIn and GitHub) and the CV `si-042` (long, employer names in every job entry and in project lines).
- **Steps:** Hide identity.
- **Expected:** Both links replaced. Employer names left: 0 in the entry headers and in the free text (miss rate shown if not 0, no gate for employers per default 12). Names left 0.

## Step 13: Send the shortlist as a link

### S13-N-CB Carbon Bank, normal: Bank manager, masked link

- **Data in:** Shortlist of 5 with identity hidden. Reviewer `rv_cb_bankmgr`.
- **Steps:** Pick the reviewer and level "masked". Send.
- **Expected:** Short link and random password show once. 2 separate mock messages (link, password). Link-made event with level masked and end time 72 h later. Stored link codes or passwords in plain text: 0 (hashes only). Files exported or emailed: 0. "Waiting" list: sent.

### S13-F-CB Carbon Bank, failure: Nothing picked

- **Data in:** Same shortlist.
- **Steps:** Try to send with no reviewer. Try to send a shortlist of 0.
- **Expected:** Both refused with a plain message. 0 links made, 0 messages sent.

### S13-N-SI Silico, normal: Client manager, anonymous link

- **Data in:** Shortlist of 5. Reviewer `rv_si_clientmgr`.
- **Steps:** Pick the reviewer. Look at the levels offered. Send.
- **Expected:** Only "anonymous" is offered. Link and password in 2 messages. Hashes only. 0 files exported. Waiting list shows sent and the end time.

### S13-F-SI Silico, failure: Higher level asked for

- **Data in:** Same.
- **Steps:** Try to send with level "full" through the API.
- **Expected:** Refused. 0 links made at a higher level. Event not created.

## Step 14: Reviewer with no account

### S14-N-CB Carbon Bank, normal: Yes, hold, no with comments

- **Data in:** Link and password from step 13. Comments: "Good fit for our branches", "Wait for the second interview", "Not enough credit work", "Yes, ask for references", "Hold until budget is clear".
- **Steps:** Open the link, type the password, record yes, hold, no, yes, hold with a comment each.
- **Expected:** No sign-in. Shortlist at masked level, nothing above. 1 opened event. 5 decision events, each with role `reviewer`. Original-CV content returned: 0.

### S14-N-SI Silico, normal: Yes, hold, no with comments

- **Data in:** Same for the anonymous link.
- **Steps:** Same.
- **Expected:** Same: 1 opened event, 5 decision events, 0 original-CV content, names and employers never shown.

### S14-F-CB Carbon Bank, failure: Ask for the original

- **Data in:** The same link.
- **Steps:** Ask for an original CV through the link. Change the person id in the address to one outside the shortlist.
- **Expected:** Original CV: nothing returned (0). Outside person: nothing returned, no personal data in the message. 1 refusal-type event.

### S14-F-SI Silico, failure: Ask for the original

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

## Step 15: Bad links

### S15-N-CB Carbon Bank, normal: Five wrong passwords, then the right one

- **Data in:** A live link.
- **Steps:** Type a wrong password 5 times. Then the right password.
- **Expected:** After the 5th: locked, plain message. Right password on the locked link: refused. 1 "locked" event. Rows returned: 0.

### S15-N-SI Silico, normal: Five wrong passwords, then the right one

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

### S15-F-CB Carbon Bank, failure: Ended and taken back

- **Data in:** One link older than 72 hours (clock set to 73 h), one the recruiter took back.
- **Steps:** Open each with the right password.
- **Expected:** Both refused with a plain message. Events: "ended" 1, "taken back" 1. Rows returned: 0.

### S15-F-SI Silico, failure: Ended and taken back

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

## Step 16: Needs you list and the next stage

### S16-N-CB Carbon Bank, normal: Accepted people move on after the click

- **Data in:** 5 decisions from step 14: yes 2, hold 2, no 1.
- **Steps:** Open "Needs you". Check the answer. Confirm.
- **Expected:** Status changes before the click: 0. After confirm: 2 status events with role `recruiter` on the CV-to-job link. Screen names "ready for HR". CV rows changed: 0. Duplicate checks run: 0. No other-pod rule applies.

### S16-F-CB Carbon Bank, failure: Hold and no do not move

- **Data in:** Same.
- **Steps:** Confirm only the "yes" rows. Leave the others.
- **Expected:** Hold and no rows keep their status. 2 status events only. Nothing moved by the reviewer's answer alone.

### S16-N-SI Silico, normal: Accepted person hidden from other pods

- **Data in:** 5 decisions: yes 2, hold 2, no 1. The 2 accepted are `si-007`, `si-018`.
- **Steps:** Confirm. Then sign in as a recruiter of another pod and search for them.
- **Expected:** 2 status events, screen names "interview". Other-pod searches that still find the accepted people: 0. Event "person hidden from other pods": 2. CV rows changed 0.

### S16-F-SI Silico, failure: Nothing moves without a click

- **Data in:** Same.
- **Steps:** Open the list and leave. Re-open after 5 minutes.
- **Expected:** 0 status changes with no click. Accepted people are still visible to other pods until the click.

## Step 17: Erase a person

### S17-N-CB Carbon Bank, normal: Erase with merged files

- **Data in:** The person of `cb-005` and `cb-047` (2 files, 2 sources), with notes, tags, stored AI results and a place on an open link.
- **Steps:** Admin erases the person.
- **Expected:** Rows left for that person: 0 in every table (file, text, search data, AI results, notes, tags, link places). 1 erasure receipt with no personal field. The open link no longer shows the person. Both files gone.

### S17-F-CB Carbon Bank, failure: Unknown person and the duplicate file

- **Data in:** Erase request for a name that is not stored. Also erase the person of `cb-012` (its repeat `cb-048` was skipped).
- **Steps:** Admin tries both.
- **Expected:** Unknown person: plain message, 0 receipts. Known person: erased, 1 receipt; the skipped repeat leaves no row; later re-upload of `cb-048` would be read as a new file (consent was withdrawn).

### S17-N-SI Silico, normal: Erase with merged files

- **Data in:** The person of `si-009` and `si-049`.
- **Steps:** Admin erases.
- **Expected:** Same as the bank case: 0 rows left, 1 receipt, link no longer shows the person.

### S17-F-SI Silico, failure: Erased person on a shortlist

- **Data in:** `si-002` (fenced to the US pod) is on a shortlist with a live link.
- **Steps:** Erase.
- **Expected:** The shortlist shows 4, not 5. The fence record is gone too. Receipt holds no pod or personal data.

## Step 18: Home page numbers

### S18-N-CB Carbon Bank, normal: Numbers equal counts

- **Data in:** After the story up to step 16.
- **Steps:** Open the home page.
- **Expected:** CVs held, jobs open, runs in progress, links waiting, answers that need the recruiter: each equals the database count. Differences: 0 of 5.

### S18-N-SI Silico, normal: Numbers equal counts

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same: 0 of 5.

### S18-F-CB Carbon Bank, failure: Empty and after erase

- **Data in:** Clean database after reset.
- **Steps:** Open the home page. Erase one person (step 17). Open it again.
- **Expected:** Empty state shows 0 for every number, no blank, no error. After the erase the CV count drops by 1.

### S18-F-SI Silico, failure: Empty and after erase

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

## Step P1: Activity log

### SP1-N-CB Carbon Bank, normal: One line per step, no personal data

- **Data in:** Story steps 1 to 18 run once.
- **Steps:** Open the activity log. Scan it for every planted detail in `cvs/manifest.json`.
- **Expected:** Events holding personal data: 0. Must-step actions with no log line: 0. Lines from another client or pod: 0.

### SP1-N-SI Silico, normal: One line per step, no personal data

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

### SP1-F-CB Carbon Bank, failure: Refusals and blocked searches

- **Data in:** Blocked search (step 11), refused link (step 15), refused short reason (step 9).
- **Steps:** Open the log.
- **Expected:** Each refusal has one line with reason, without the search text or the typed password. 0 personal values in the log.

### SP1-F-SI Silico, failure: Refusals and blocked searches

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

## Step P2: Operations page

### SP2-N-CB Carbon Bank, normal: Metrics equal events

- **Data in:** A finished run.
- **Steps:** Open the operations page.
- **Expected:** Runs waiting, run time, AI calls, cost, errors, memory shown. For the last run the counts equal the stored events: difference 0.

### SP2-N-SI Silico, normal: Metrics equal events

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

### SP2-F-CB Carbon Bank, failure: Errors counted

- **Data in:** A run holding `cb-049` and `cb-050`.
- **Steps:** Open the page after the run.
- **Expected:** Errors for the run: 2, equal to the 2 failed-file events.

### SP2-F-SI Silico, failure: Errors counted

- **Data in:** A run holding `si-050`.
- **Steps:** Same.
- **Expected:** Errors for the run: 1, equal to the failed-file events.

## Step P3: Numbers panel

### SP3-N-CB Carbon Bank, normal: Today, target, measured

- **Data in:** A finished run.
- **Steps:** Open the numbers panel.
- **Expected:** Per pick: today number (quoted), target, measured in this run. Shown numbers differing from a recompute from stored events: 0. Days and hours saved labelled projection: 0 of them labelled "measured".

### SP3-N-SI Silico, normal: Today, target, measured

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

### SP3-F-CB Carbon Bank, failure: Before any run

- **Data in:** Clean database.
- **Steps:** Open the panel.
- **Expected:** Measured column says "not measured" rather than 0. Projections still labelled.

### SP3-F-SI Silico, failure: Before any run

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

## Step P4: 1,000 CVs in one go

### SP4-N-CB Carbon Bank, normal: Thousand variants

- **Data in:** `node fixtures/cvs/generate.mjs --variants 1000` makes `cvs/variants/` (ignored by git) with `manifest.json`: 1,000 files, 1,000 distinct emails, 20 planned bad files (`var-0050`, `var-0100`, ...).
- **Steps:** Upload all 1,000 in one go on the live site. Keep using other pages. AI mock in tests; real AI once on the live site.
- **Expected:** Accepted in 250 ms or less. Run reaches done. CVs read: 60% or more (target 98% = 980 of 1,000). Failed CVs listed: 20, equal to failed counted. Other page opens in 2 s or less. Run time stored, no slower than the first working run. Real AI cost $1 or less.

### SP4-N-SI Silico, normal: Thousand variants

- **Data in:** Same files on Silico.
- **Steps:** Same.
- **Expected:** Same.

### SP4-F-CB Carbon Bank, failure: Upload twice

- **Data in:** The same 1,000 files uploaded a second time.
- **Steps:** Upload again.
- **Expected:** Accepted at once. 980 skipped as repeated files, 20 bad files listed again. New AI calls: 0.

### SP4-F-SI Silico, failure: Upload twice

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

## Step P5: Reset

### SP5-N-CB Carbon Bank, normal: Reset after the story

- **Data in:** Story run to step 18.
- **Steps:** Run the reset command.
- **Expected:** Exit code 0, no redeploy. Rows left from the last run: 0 (seed rows only). Step 1 passes right after.

### SP5-N-SI Silico, normal: Reset after the story

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.

### SP5-F-CB Carbon Bank, failure: Reset twice, reset at budget limit

- **Data in:** Budget at the limit (step 6 failure).
- **Steps:** Run the reset twice in a row.
- **Expected:** Both exit 0. Budget spent shows 0 and the AI call works again. No error.

### SP5-F-SI Silico, failure: Reset twice, reset at budget limit

- **Data in:** Same.
- **Steps:** Same.
- **Expected:** Same.
