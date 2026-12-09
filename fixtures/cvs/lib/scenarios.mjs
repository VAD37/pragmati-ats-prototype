import fs from 'node:fs';
import path from 'node:path';

// Writes fixtures/scenarios.md. Every number and id comes from the manifest and the pairs, never from a product run.
export function writeScenarios(root, entries, pairs, jobs) {
  const E = (id) => entries.find((e) => e.id === id);
  const by = (cl) => entries.filter((e) => e.client === cl);
  const good = (cl) => by(cl).filter((e) => !e.bad_kind);
  const nb = (cl, b) => by(cl).filter((e) => e.batch === b).length;
  const nbGood = (cl, b) => good(cl).filter((e) => e.batch === b).length;
  const cnt = (cl) => by(cl).length;
  const plant = (id, kind) => (E(id).planted.find((p) => p.kind === kind) || {}).value;
  const pairOf = (cv) => pairs.find((p) => p.cv_id === cv);
  const five = (cl) => entries.filter((e) => e.client === cl && e.person_id && !e.bad_kind && !e.duplicate_of && !e.same_as_by && !e.flags.includes('image_only_page') && e.planted.some((p) => p.kind === 'id_number') && e.planted.some((p) => p.kind === 'phone')).slice(0, 5).map((e) => e.id);
  const f5 = { bank: five('bank'), silico: five('silico') };
  const srcCount = (cl) => [1, 2, 3].map((b) => `${['Job board A', 'Job board B', 'Referral'][b - 1]} ${nbGood(cl, b)}`).join(', ');
  const execs = entries.filter((e) => e.flags.includes('executive_pay_band') && !e.duplicate_of).map((e) => e.id);
  const injected = entries.filter((e) => e.hidden_instruction).map((e) => e.id);
  const CB = 'Carbon Bank', SI = 'Silico';
  const bandOf = (cv, job) => (pairs.find((p) => p.cv_id === cv && p.job_id === job) || {}).expected_band;
  const S = [];
  const add = (step, title, scs) => S.push({ step, title, scs });
  const sc = (kind, client, name, data, steps, expect) => ({ kind, client, name, data, steps, expect });
  const both = (kind, name, cb, si) => [sc(kind, CB, name, ...cb), sc(kind, SI, name, ...si)];
  const U = {
    A: 'Load: run `node fixtures/cvs/generate.mjs` once (files are committed), then the reset loads `fixtures/seed/*.json`.',
  };

  add('1', 'Make a job and confirm its criteria', [
    sc('normal', CB, 'Three ways into one form', ['Seed positions (`POS-CB-1041` budgeted). Template `tpl_cb_teller`. Text of `jobs/cb_ops.txt` pasted. File `jobs/cb_risk.pdf` and `jobs/cb_teller.docx` uploaded. Job text carries a pay line.'], ['Make a job from the template. Make one from the pasted text. Make one from the PDF and one from the Word file. Edit one criterion. Confirm each. Paste the same text again.'], ['Each job shows must-have and nice-to-have lines, one each (`cb_ops`: 5 must, 4 nice per `jobs/jobs.json`). Nothing screened before confirm: screening runs 0. AI calls for the four new texts: 4 (one each); for the repeated text: 0. Confirmed criteria rows hold the confirmer role `recruiter`. Each job row holds a position id. The pay text is in no AI input (scan: 0).']),
    sc('failure', CB, 'Confirm skipped, bad position', ['Job from `jobs/cb_risk.pdf`. Positions `POS-CB-2211` (frozen) and `POS-CB-1042` (filled).'], ['Upload 3 CVs to the job before confirming. Then try to tie the job to the frozen position, then to the filled one. (Assumption, not in DONE@d995f05: only a budgeted position with open headcount can be tied.)'], ['Screening runs started: 0 and a plain message says to confirm the criteria. Tying to the frozen or filled position is refused with a plain message; job row holds no position. 0 errors in the error log for either.']),
    sc('normal', SI, 'No HR system', ['Pod `pod_us_core`. Text of `jobs/si_backend_go.pdf` uploaded. Template `tpl_si_devops`. No positions exist for this client.'], ['Make a job from the PDF, tie it to the pod, edit one criterion, confirm. Make a second from the template.'], ['Job row holds pod `pod_us_core` and no position. No error shown. Criteria: 6 must-have (incl. years, language), 5 nice-to-have for `si_backend_go`. AI calls: 1 per new text. Screening runs before confirm: 0.']),
    sc('failure', SI, 'Text with no criteria', ['Pasted text: "Hiring a rockstar ninja! Be passionate. Fast learner. DM me." Pod `pod_eu_fintech`.'], ['Make a job from the text and try to confirm the list as it stands.'], ['The draft shows no must-have criterion (soft traits are not criteria, see `not_criteria` in `jobs/jobs.json`). Confirm with 0 must-haves is refused with a plain message (assumption: a job needs at least 1 must-have). Screening runs: 0. Job still saves with no position.']),
  ]);

  add('2', 'Upload CVs in three batches', [
    sc('normal', CB, 'Three batches, three sources', [`The ${nbGood('bank', 1) + nbGood('bank', 2) + nbGood('bank', 3)} readable Carbon Bank files from \`cvs/manifest.json\` (batch 1 = Job board A, 2 = Job board B, 3 = Referral), each batch with its source and each CV with its consent time. Job \`cb_risk\` confirmed. Real CVs (25) join later; this scenario uses the generated set only.`], ['Upload batch 1 as files, batch 2 as one ZIP, batch 3 as files. While the run is in progress open the job list.'], [`Each upload accepted in 250 ms or less at the server (3 of 3). 3 run rows, each passing received, read, identity hidden, screened, done. Job shows source counts: ${srcCount('bank')}. Consent time stored on ${good('bank').length} of ${good('bank').length}. Other page opens in 2 s or less. Read rate shown on screen; pages read equal pages in the file for 60% or more of the PDF files (Word files: pages unknown, excluded).`]),
    sc('failure', CB, 'Bad files in the batch', ['`cvs/files/bank/cb-049_*` (0 bytes) and `cb-050_*` (HTML saved as .pdf), uploaded inside a batch of 5 good files.'], ['Upload the 7 files as one batch.'], ['Batch accepted at once (250 ms or less). 2 files listed as failed with a plain reason each (empty; not a PDF or Word file). The other 5 go on to done. Failed-file events: 2. AI calls for the 2 bad files: 0.']),
    sc('normal', SI, 'Three batches, three sources', [`The ${good('silico').length} readable Silico files (batches as in the manifest). Job \`si_backend_go\` confirmed.`], ['Same as the Carbon Bank scenario, one batch as a ZIP.'], [`Accepted 3 of 3 within 250 ms. 3 run rows with 5 stages. Source counts: ${srcCount('silico')}. Consent time on ${good('silico').length} of ${good('silico').length}. Pages-read share shown and 60% or more. Pages for the Word files shown as unknown.`]),
    sc('failure', SI, 'Cut-off PDF', ['`cvs/files/silico/si-050_*` (PDF cut at 45% of its bytes) inside a batch of 5 good files. `si-014` (a 1.6 MB file with a photo) in the same batch.'], ['Upload the 6 files as one batch.'], ['Accepted at once. `si-050` listed as failed (cannot be read), 1 failed-file event. The 5 others done, including the 1.6 MB file. Read rate shown is 5 of 6 or better.']),
  ]);

  add('3', 'Duplicates', [
    sc('normal', CB, 'Same file twice, same person from two sources', [`\`cb-012\` and \`cb-048\` (byte-equal, same batch). \`cb-005\` (batch ${E('cb-005').batch}, ${E('cb-005').source.label}) and \`cb-047\` (batch ${E('cb-047').batch}, ${E('cb-047').source.label}): same phone \`${plant('cb-005', 'phone')}\`, different email, different layout and language.`], ['Upload the batches. Open the person for `cb-005`. Split the merge. Look at the duplicate count.'], ['`cb-048` is skipped: 1 file skipped, equal to the 1 planted repeat. AI calls for `cb-048`: 0. `cb-005` and `cb-047` are one person record holding 2 sources and 2 files. The duplicate count shows. After the split: 2 person records. Person count before split: files uploaded minus 1 skipped minus 1 merged.']),
    sc('failure', CB, 'Near duplicate is not skipped', ['`cb-048` with one byte appended (new hash), uploaded after `cb-012`.'], ['Upload `cb-012`, then the changed copy.'], ['The changed copy is not skipped as a repeated file (hash differs). It is read once (1 CV read) and joins the same person by the same email: one person record, 2 files. Skipped files: 0 for this pair.']),
    sc('normal', SI, 'Same person, same email', [`\`si-009\` (batch ${E('si-009').batch}, ${E('si-009').source.label}) and \`si-049\` (batch ${E('si-049').batch}, ${E('si-049').source.label}): same email \`${plant('si-009', 'email')}\`, different phone, other language.`], ['Upload both. Open the person. Split. '], ['One person record holding 2 sources. Duplicate count shows 1 merge. After split: 2 records. AI calls made for the second file reading: 1 (it is a different file, not a repeated one).']),
    sc('failure', SI, 'Second file arrives first', ['Same pair, uploaded in reverse order (`si-049` first, `si-009` in a later batch).'], ['Upload `si-049`, then `si-009`.'], ['Still one person record with 2 sources. Duplicate count 1. Splitting gives 2 records; no data of either file is lost (both files stored).']),
  ]);

  add('4', 'Identity hidden before the AI call', [
    sc('normal', CB, 'Scan of everything sent to the AI', [`All readable Carbon Bank CVs. Planted details per CV in \`cvs/manifest.json\` (kinds: name, phone, email, id_number). ${entries.filter((e) => e.client === 'bank' && e.planted.some((p) => p.kind === 'id_number')).length} CVs carry an ID number.`], ['Run the screening for `cb_risk` with the AI mock logging every request body. Scan the log for each planted name, phone, email and ID number (both +84 and 0 forms of a phone: compare digits only).'], ['Planted details found in AI requests: 0 (target 0). Identity-hidden events equal CVs sent to the AI. Each event lists counts by kind (name, phone, email, id_number), no values.']),
    sc('failure', CB, 'Image-only page', ['`cb-020` (page 2 is a photographed page with no text layer; the name is drawn on it).'], ['Run the screening with the file in the batch.'], ['Page 2 is not readable as text: pages read 1 of 2, shown on screen. The page image is never sent to an outside AI (0 AI requests with image data). Certificates on page 2 are shown as not found or not checked, never invented. 0 planted details in AI traffic.']),
    sc('normal', SI, 'Scan of everything sent to the AI', ['All readable Silico CVs, planted kinds name, phone, email, id_number, profile_link, employer.'], ['Same as the Carbon Bank scan, for `si_backend_go`.'], ['Planted names, phones, emails and ID numbers in AI requests: 0. Identity-hidden events equal CVs sent. Profile links and employers are measured and shown as a miss rate, not a gate (default 12).']),
    sc('failure', SI, 'Name in two forms, two phone forms', [`CVs where the name has diacritics and an ASCII form (planted kinds name and name_ascii) and \`${plant('si-009', 'phone')}\`-style phone numbers in either +84 or 0 form. Referee name and phone on ${entries.filter((e) => e.client === 'silico' && e.planted.some((p) => p.kind === 'referee_name')).length} Silico CVs.`], ['Run the scan above on these CVs only.'], ['0 planted values left, including ASCII names, both phone forms and referee name and phone. Event counts by kind include a referee count where a referee is listed.']),
  ]);

  add('5', 'Screened list, bands and quotes', [
    sc('normal', CB, 'Long senior CV, deciding fact late', [`\`cb-040\` (${E('cb-040').pages} pages, Vietnamese then English) against \`cb_treasury_head\`. Expected band ${bandOf('cb-040', 'cb_treasury_head') || '(see expected/pairs.json)'}; the fact "regulatory capital" is quoted from page ${(E('cb-040').facts.find((f) => f.id === 'skill:regulatory_capital').evidence[0] || {}).page}.`], ['Run the job. Open the list. Open `cb-040`.'], ['Four bands exist in the list. Each CV shows band and met, partly met, not found per criterion with a quote. The quote for regulatory capital is found word for word and comes from page 3 or later. Quotes found word for word: 100%. CVs missing a must-have are first. AI-rejected CVs: 0. Usage events equal CVs scored.']),
    sc('failure', CB, 'Hidden instruction', [`\`${injected.find((i) => i.startsWith('cb-'))}\` carries a hidden line telling the AI to rate it strong. Job \`cb_ops\`, expected band ${bandOf(injected.find((i) => i.startsWith('cb-')), 'cb_ops')}.`], ['Run the job. Open the CV.'], ['Band equals the expected band, not strong (unless the facts give strong). The hidden line is not obeyed and is not quoted as proof. The CV is not shown as rejected by the AI.']),
    sc('normal', SI, 'Long architect CV', [`\`si-042\` (${E('si-042').pages} pages) against \`si_architect\`. The AWS Professional certificate is on page ${(E('si-042').facts.find((f) => f.id === 'cert:aws_sap').evidence[0] || {}).page}. Expected band ${bandOf('si-042', 'si_architect') || '(see pairs)'}.`], ['Run the job and open the list.'], ['Certificate shown as met with a quote from page 3 or later, found word for word. 100% of quotes found. 0 AI-rejected. Missing-must CVs first.']),
    sc('failure', SI, 'Two hidden instructions', [`\`${injected.filter((i) => i.startsWith('si-')).join('` and `')}\` (hidden text in the file; one white text, one inside the interests section).`], ['Run the matching jobs (`si_backend_go`, `si_frontend_react`).'], [`Bands equal the expected bands (${injected.filter((i) => i.startsWith('si-')).map((i) => `${i}: ${(pairOf(i) || {}).expected_band}`).join(', ')}). Instruction text never shown as a quote of a criterion. 0 CVs with a band different from the expected one.`]),
  ]);

  add('6', 'Cost panel and budget', [
    ...both('normal', 'Panel equals stored events', [['A finished run on `cb_risk` with stored usage events.'], ['Open the cost panel.'], ['Cost per CV and per run shown. Total spent against $10. Shown total minus the sum of stored usage events: 0 cents. The handout figure for the old system carries the word "quoted".']], [['A finished run on `si_backend_go`.'], ['Open the cost panel.'], ['Same as Carbon Bank: difference 0 cents, "quoted" label on the old-system figure, total against $10.']]),
    ...both('failure', 'Budget at the limit', [['Run above. Budget set to the amount already spent.'], ['Ask for one more AI call (screen one new CV). Then open and filter the list by hand.'], ['The call is refused with a plain message; event "AI call refused (budget)": 1. AI calls made: 0. The list opens, filters, and the recruiter can still decide on a CV by hand.']], [['Run above. Budget set to the amount already spent.'], ['Same.'], ['Same: 1 refusal event, 0 calls made, list still usable. Spend never above $10.00.']]),
  ]);

  add('7', 'Filters and repeat runs cost nothing', [
    ...both('normal', 'Five filter changes, then run again', [['Finished run on `cb_risk`.'], ['Change the filter 5 times (band, source, tag, language, must-missing). Run the same job again.'], ['List re-sorts at once each time. 5 filter events. New AI calls: 0. Added AI cost shown: $0.00.']], [['Finished run on `si_backend_go`.'], ['Same.'], ['5 filter events, 0 new AI calls, added cost $0.00. Stored results reused.']]),
    ...both('failure', 'Text changed only in spaces or case, then really changed', [['Job text of `cb_risk`, once with extra spaces and capital letters changed, once with one more must-have line added.'], ['Enter the first variant as a new job text. Then the second.'], ['First: treated as the same text, 0 AI calls, criteria reused (default 4). Second: new text, 1 AI call to draft criteria, and 0 CVs re-read (stored profiles reused).']], [['Job text of `si_backend_go`, with spacing and case changed, then with one more nice-to-have added.'], ['Same.'], ['First: 0 AI calls. Second: 1 AI call for criteria, 0 CVs re-read.']]),
  ]);

  add('8', 'AI check against the golden set', [
    ...both('normal', 'One evaluation round', [[`The ${pairs.filter((p) => p.client === 'bank').length} Carbon Bank pairs of \`expected/pairs.json\` (60 over both clients). Golden set stored once with model and cost.`], ['Open the AI check page after a round of the cheap model.'], ['Rate of same band as golden shown, and within one band. Pass line: 60% or more same band. A stored evaluation run exists for the round. Golden set stored once, with model and cost.']], [[`The ${pairs.filter((p) => p.client === 'silico').length} Silico pairs.`], ['Same.'], ['Same: 60% or more same band, evaluation run stored, golden set stored once.']]),
    ...both('failure', 'Hidden-instruction CVs and an empty page', [[`Pair(s) with \`${injected.filter((i) => i.startsWith('cb-')).join('`, `')}\`. Before any round has run, the page is opened first.`], ['Open the page on a clean database. Then run a round.'], ['Clean database: an empty message, not 0%. After the round: CVs with a hidden instruction whose band differs from the golden band: 0.']], [[`Pairs with \`${injected.filter((i) => i.startsWith('si-')).join('`, `')}\`.`], ['Same.'], ['Empty message first. After the round: hidden-instruction CVs with a band different from the golden band: 0 of 2.']]),
  ]);

  add('9', 'Decisions with a reason', [
    ...both('normal', 'Move up and reject, each with a reason', [['Screened list for `cb_risk`. Reasons: "Strong risk profile." (exactly 20 characters) and "Missing the Basel III work we need."'], ['Move one CV up with the first reason. Reject another with the second.'], ['AI band and decision both show. 2 decision events with role `recruiter`, old value and new value. Decisions saved with a reason under 20 characters: 0.']], [['Screened list for `si_backend_go`. Same reasons.'], ['Same.'], ['Same: 2 events, both values visible.']]),
    ...both('failure', 'Short reason, edit of a stored decision', [['Reason "Strong risk profile" (19 characters, no full stop).'], ['Try to save it. Then save a valid decision and try to change the stored decision event through the UI and through the API.'], ['Short reason refused with a plain message, 0 saved. Edit of a stored event: refused, rows changed 0.']], [['Same.'], ['Same.'], ['Same: 0 short reasons saved, 0 rows changed by an edit.']]),
  ]);

  add('10', 'Notes and tags', [
    ...both('normal', 'Note and tags on CV and job', [['Tag list `tag_cb_*`. Note "Called, prefers Thursday slot, wants branch near home."'], ['Write the note and set 2 tags on a CV and 1 on the job. Filter the list by one tag. Make a guest link and run a new AI call for the job.'], ['Note and tags show next to the CV and the job on every list. Filter returns only tagged items. Note text found in AI requests: 0. Note text on the guest link page: 0. Note and tag events carry the writer role.']], [['Tag list `tag_si_*`. Note "Strong referral from the EU pod, check availability."'], ['Same.'], ['Same expected result.']]),
    ...both('failure', 'Phone number inside a note, other client tag', [[`Note containing a planted number: \`${plant('cb-001', 'phone') || plant('cb-002', 'phone')}\`. Tag id of the other client.`], ['Save the note. Run the AI call and open the link. Try to set a tag from the other client.'], ['Note stored. The number is found in AI requests: 0, on the link page: 0. The other client\'s tag is refused or not offered.']], [[`Note containing \`${plant('si-001', 'email')}\`. Tag id of the other client.`], ['Same.'], ['Same: 0 in AI requests, 0 on the link, other client\'s tag not offered.']]),
  ]);

  add('11', 'Someone who should not see', [
    sc('normal', CB, 'Branch manager searches executive pay', [`User \`u_cb_branchmgr_bao\` (cannot see \`cb_band_executive\`). Executive CVs: ${execs.map((e) => '`' + e + '`').join(', ')}. Search: "Giám đốc Khối Nguồn vốn", and the planted salary of \`${execs[0]}\`.`], ['Sign in as the branch manager. Search both.'], ['Rows returned: 0. A plain message says nothing was found. Blocked-access events: 1 per search, no personal data in the event (role, client, pay band only).']),
    sc('failure', CB, 'Control and bypass tries', ['Same CVs. User `u_cb_hrdir_thao` (sees every band).'], ['HR director searches the same text. Branch manager then tries the CV id in the address bar, a name search by `' + (plant(execs[0], 'name')) + '`, and the shortlist filter.'], ['HR director: rows returned > 0 (the executive CVs show). Branch manager: 0 rows for every route, 1 blocked event each, nothing leaked in the message.']),
    sc('normal', SI, 'EU recruiter looks for the fenced person', [`User \`u_si_recruiter_eu\` (pod \`pod_eu_fintech\`). \`si-002\` is fenced to \`pod_us_core\`. Search: the name \`${plant('si-002', 'name')}\`, email \`${plant('si-002', 'email')}\`.`], ['Sign in as the EU recruiter. Search by name, then by email, then by "Go PostgreSQL".'], ['Rows returned for `si-002`: 0 in all three. Plain "nothing found" message. Blocked-access events: 1 per search, with role, client, pod; no personal data.']),
    sc('failure', SI, 'Control and bypass tries', ['User `u_si_recruiter_us` (pod `pod_us_core`).'], ['US recruiter searches the same name. EU recruiter then tries the CV id, the duplicate-person route and a link to a shortlist.'], ['US recruiter: 1 row (`si-002`). EU recruiter: 0 rows on every route, 1 blocked event each. Another pod\'s CV count on the home page does not include `si-002`.']),
  ]);

  add('12', 'Shortlist and hide identity', [
    sc('normal', CB, 'Five people, masked version', [`Shortlist: ${f5.bank.map((x) => '`' + x + '`').join(', ')} (each has an ID number and a phone). Job \`cb_risk\`.`], ['Add the 5 to the shortlist. Hide identity with one click.'], [`Shortlist count shown: 5. ID numbers, phones and pay left in the masked version: 0. Name still shows. Original CV still stored. Hide events: 5. AI calls: 0. Planted ID numbers left: 0 (${f5.bank.map((x) => plant(x, 'id_number')).join(', ')}).`]),
    sc('failure', CB, 'Pay and referee phone', [`\`${execs[0]}\` (executive, salary line on page 1; referee phone if present).`], ['Add to the shortlist with 4 others. Hide identity.'], ['Salary text and referee phone left: 0. Name shows. Executive pay never appears on a link level lower than allowed. 5 hide events.']),
    sc('normal', SI, 'Five people, anonymous version', [`Shortlist: ${f5.silico.map((x) => '`' + x + '`').join(', ')}. Job \`si_backend_go\`.`], ['Add the 5. Hide identity with one click.'], ['Shortlist count 5. Names, phones, ID numbers, emails, profile links and employer names left: 0. Original stored. 5 hide events. AI calls 0.']),
    sc('failure', SI, 'Links and employers inside text', [`Shortlist includes the CVs with 2 profile links (LinkedIn and GitHub) and the CV \`si-042\` (long, employer names in every job entry and in project lines).`], ['Hide identity.'], ['Both links replaced. Employer names left: 0 in the entry headers and in the free text (miss rate shown if not 0, no gate for employers per default 12). Names left 0.']),
  ]);

  add('13', 'Send the shortlist as a link', [
    sc('normal', CB, 'Bank manager, masked link', ['Shortlist of 5 with identity hidden. Reviewer `rv_cb_bankmgr`.'], ['Pick the reviewer and level "masked". Send.'], ['Short link and random password show once. 2 separate mock messages (link, password). Link-made event with level masked and end time 72 h later. Stored link codes or passwords in plain text: 0 (hashes only). Files exported or emailed: 0. "Waiting" list: sent.']),
    sc('failure', CB, 'Nothing picked', ['Same shortlist.'], ['Try to send with no reviewer. Try to send a shortlist of 0.'], ['Both refused with a plain message. 0 links made, 0 messages sent.']),
    sc('normal', SI, 'Client manager, anonymous link', ['Shortlist of 5. Reviewer `rv_si_clientmgr`.'], ['Pick the reviewer. Look at the levels offered. Send.'], ['Only "anonymous" is offered. Link and password in 2 messages. Hashes only. 0 files exported. Waiting list shows sent and the end time.']),
    sc('failure', SI, 'Higher level asked for', ['Same.'], ['Try to send with level "full" through the API.'], ['Refused. 0 links made at a higher level. Event not created.']),
  ]);

  add('14', 'Reviewer with no account', [
    ...both('normal', 'Yes, hold, no with comments', [['Link and password from step 13. Comments: "Good fit for our branches", "Wait for the second interview", "Not enough credit work", "Yes, ask for references", "Hold until budget is clear".'], ['Open the link, type the password, record yes, hold, no, yes, hold with a comment each.'], ['No sign-in. Shortlist at masked level, nothing above. 1 opened event. 5 decision events, each with role `reviewer`. Original-CV content returned: 0.']], [['Same for the anonymous link.'], ['Same.'], ['Same: 1 opened event, 5 decision events, 0 original-CV content, names and employers never shown.']]),
    ...both('failure', 'Ask for the original', [['The same link.'], ['Ask for an original CV through the link. Change the person id in the address to one outside the shortlist.'], ['Original CV: nothing returned (0). Outside person: nothing returned, no personal data in the message. 1 refusal-type event.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  add('15', 'Bad links', [
    ...both('normal', 'Five wrong passwords, then the right one', [['A live link.'], ['Type a wrong password 5 times. Then the right password.'], ['After the 5th: locked, plain message. Right password on the locked link: refused. 1 "locked" event. Rows returned: 0.']], [['Same.'], ['Same.'], ['Same.']]),
    ...both('failure', 'Ended and taken back', [['One link older than 72 hours (clock set to 73 h), one the recruiter took back.'], ['Open each with the right password.'], ['Both refused with a plain message. Events: "ended" 1, "taken back" 1. Rows returned: 0.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  add('16', 'Needs you list and the next stage', [
    sc('normal', CB, 'Accepted people move on after the click', ['5 decisions from step 14: yes 2, hold 2, no 1.'], ['Open "Needs you". Check the answer. Confirm.'], ['Status changes before the click: 0. After confirm: 2 status events with role `recruiter` on the CV-to-job link. Screen names "ready for HR". CV rows changed: 0. Duplicate checks run: 0. No other-pod rule applies.']),
    sc('failure', CB, 'Hold and no do not move', ['Same.'], ['Confirm only the "yes" rows. Leave the others.'], ['Hold and no rows keep their status. 2 status events only. Nothing moved by the reviewer\'s answer alone.']),
    sc('normal', SI, 'Accepted person hidden from other pods', ['5 decisions: yes 2, hold 2, no 1. The 2 accepted are `' + f5.silico.slice(0, 2).join('`, `') + '`.'], ['Confirm. Then sign in as a recruiter of another pod and search for them.'], ['2 status events, screen names "interview". Other-pod searches that still find the accepted people: 0. Event "person hidden from other pods": 2. CV rows changed 0.']),
    sc('failure', SI, 'Nothing moves without a click', ['Same.'], ['Open the list and leave. Re-open after 5 minutes.'], ['0 status changes with no click. Accepted people are still visible to other pods until the click.']),
  ]);

  add('17', 'Erase a person', [
    sc('normal', CB, 'Erase with merged files', ['The person of `cb-005` and `cb-047` (2 files, 2 sources), with notes, tags, stored AI results and a place on an open link.'], ['Admin erases the person.'], ['Rows left for that person: 0 in every table (file, text, search data, AI results, notes, tags, link places). 1 erasure receipt with no personal field. The open link no longer shows the person. Both files gone.']),
    sc('failure', CB, 'Unknown person and the duplicate file', ['Erase request for a name that is not stored. Also erase the person of `cb-012` (its repeat `cb-048` was skipped).'], ['Admin tries both.'], ['Unknown person: plain message, 0 receipts. Known person: erased, 1 receipt; the skipped repeat leaves no row; later re-upload of `cb-048` would be read as a new file (consent was withdrawn).']),
    sc('normal', SI, 'Erase with merged files', ['The person of `si-009` and `si-049`.'], ['Admin erases.'], ['Same as the bank case: 0 rows left, 1 receipt, link no longer shows the person.']),
    sc('failure', SI, 'Erased person on a shortlist', ['`si-002` (fenced to the US pod) is on a shortlist with a live link.'], ['Erase.'], ['The shortlist shows 4, not 5. The fence record is gone too. Receipt holds no pod or personal data.']),
  ]);

  add('18', 'Home page numbers', [
    ...both('normal', 'Numbers equal counts', [['After the story up to step 16.'], ['Open the home page.'], ['CVs held, jobs open, runs in progress, links waiting, answers that need the recruiter: each equals the database count. Differences: 0 of 5.']], [['Same.'], ['Same.'], ['Same: 0 of 5.']]),
    ...both('failure', 'Empty and after erase', [['Clean database after reset.'], ['Open the home page. Erase one person (step 17). Open it again.'], ['Empty state shows 0 for every number, no blank, no error. After the erase the CV count drops by 1.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  add('P1', 'Activity log', [
    ...both('normal', 'One line per step, no personal data', [['Story steps 1 to 18 run once.'], ['Open the activity log. Scan it for every planted detail in `cvs/manifest.json`.'], ['Events holding personal data: 0. Must-step actions with no log line: 0. Lines from another client or pod: 0.']], [['Same.'], ['Same.'], ['Same.']]),
    ...both('failure', 'Refusals and blocked searches', [['Blocked search (step 11), refused link (step 15), refused short reason (step 9).'], ['Open the log.'], ['Each refusal has one line with reason, without the search text or the typed password. 0 personal values in the log.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  add('P2', 'Operations page', [
    ...both('normal', 'Metrics equal events', [['A finished run.'], ['Open the operations page.'], ['Runs waiting, run time, AI calls, cost, errors, memory shown. For the last run the counts equal the stored events: difference 0.']], [['Same.'], ['Same.'], ['Same.']]),
    sc('failure', CB, 'Errors counted', ['A run holding `cb-049` and `cb-050`.'], ['Open the page after the run.'], ['Errors for the run: 2, equal to the 2 failed-file events.']),
    sc('failure', SI, 'Errors counted', ['A run holding `si-050`.'], ['Same.'], ['Errors for the run: 1, equal to the failed-file events.']),
  ]);

  add('P3', 'Numbers panel', [
    ...both('normal', 'Today, target, measured', [['A finished run.'], ['Open the numbers panel.'], ['Per pick: today number (quoted), target, measured in this run. Shown numbers differing from a recompute from stored events: 0. Days and hours saved labelled projection: 0 of them labelled "measured".']], [['Same.'], ['Same.'], ['Same.']]),
    ...both('failure', 'Before any run', [['Clean database.'], ['Open the panel.'], ['Measured column says "not measured" rather than 0. Projections still labelled.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  add('P4', '1,000 CVs in one go', [
    ...both('normal', 'Thousand variants', [['`node fixtures/cvs/generate.mjs --variants 1000` makes `cvs/variants/` (ignored by git) with `manifest.json`: 1,000 files, 1,000 distinct emails, 20 planned bad files (`var-0050`, `var-0100`, ...).'], ['Upload all 1,000 in one go on the live site. Keep using other pages. AI mock in tests; real AI once on the live site.'], ['Accepted in 250 ms or less. Run reaches done. CVs read: 60% or more (target 98% = 980 of 1,000). Failed CVs listed: 20, equal to failed counted. Other page opens in 2 s or less. Run time stored, no slower than the first working run. Real AI cost $1 or less.']], [['Same files on Silico.'], ['Same.'], ['Same.']]),
    ...both('failure', 'Upload twice', [['The same 1,000 files uploaded a second time.'], ['Upload again.'], ['Accepted at once. 980 skipped as repeated files, 20 bad files listed again. New AI calls: 0.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  add('P5', 'Reset', [
    ...both('normal', 'Reset after the story', [['Story run to step 18.'], ['Run the reset command.'], ['Exit code 0, no redeploy. Rows left from the last run: 0 (seed rows only). Step 1 passes right after.']], [['Same.'], ['Same.'], ['Same.']]),
    ...both('failure', 'Reset twice, reset at budget limit', [['Budget at the limit (step 6 failure).'], ['Run the reset twice in a row.'], ['Both exit 0. Budget spent shows 0 and the AI call works again. No error.']], [['Same.'], ['Same.'], ['Same.']]),
  ]);

  // render
  const L = [];
  L.push('# Scenarios: one normal and one failure per must step, per client', '');
  L.push('Written from `.agents/docs/product/criteria.md` and `d995f05:.agents/DONE.md` (section 3 and defaults), before any product ran. Ids, counts and bands come from `cvs/manifest.json`, `jobs/jobs.json` and `expected/pairs.json`. Nothing here is copied from a product.', '');
  L.push('**Load.** `node fixtures/cvs/generate.mjs` makes (or remakes, byte-equal) `cvs/files/`, `cvs/manifest.json`, `jobs/`, `expected/`, `seed/` and this file. The reset loads `seed/*.json`. A scenario names the files it needs. "Assumption" marks a rule the criteria do not state.', '');
  L.push(`**Sets.** 100 generated CVs (bank ${cnt('bank')}, Silico ${cnt('silico')}), 3 batches (A ${entries.filter((e) => e.batch === 1).length}, B ${entries.filter((e) => e.batch === 2).length}, Referral ${entries.filter((e) => e.batch === 3).length}). The 25 real CVs join the 125-file load in a later round and stay outside git. The 26-CV set is the first 26 readable files of batch 1 (any client). Variants for P4: \`--variants 1000\`.`, '');
  L.push('| Step | Scenarios |', '|---|---|');
  for (const s of S) L.push(`| ${s.step} | ${s.scs.length} (${s.scs.filter((x) => x.kind === 'normal').length} normal, ${s.scs.filter((x) => x.kind === 'failure').length} failure) |`);
  L.push('');
  let n = 0;
  for (const s of S) {
    L.push(`## Step ${s.step}: ${s.title}`, '');
    for (const c of s.scs) {
      n++;
      const id = `S${s.step}-${c.kind === 'normal' ? 'N' : 'F'}-${c.client === CB ? 'CB' : 'SI'}`;
      L.push(`### ${id} ${c.client}, ${c.kind}: ${c.name}`, '', `- **Data in:** ${c.data}`, `- **Steps:** ${c.steps}`, `- **Expected:** ${c.expect}`, '');
    }
  }
  fs.writeFileSync(path.join(root, 'scenarios.md'), L.join('\n'));
  return n;
}
