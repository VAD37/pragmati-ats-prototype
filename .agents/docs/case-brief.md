Agent draft.

# Case brief: what the case, the assignment and the sources say matters

**How to use this.** Read the block below first, then the section you need. Every line cites a source as `name:line`; Appendix B expands the short names. Where this brief and a source disagree, the source wins. Trust order, highest first: the owner's files in `docs/` root, with the owner's answers in `d995f05:.agents/INBOX.md`; sessions, transcripts and class notes; previous assignments and the Week 2 design; the data room; the code; `.agents/` (`docs/guide.md:4-9`). This brief sits in `.agents/`, so it ranks last. A check on your work must trace to the source line, never to this brief (`d995f05:.agents/checks/gates.md:13`).

**Words used.** "Agent record": an agent file that writes down what the owner said in session; no line in `docs/` confirms it. "Silent": the readers searched and found nothing. "(judgement)": this brief's own reading. Two course rules changed: the course plan's three human gates, where agents stop (`WS-plan:3`, `WS-guide:16`), no longer stop work (`d995f05:.agents/INBOX.md:20`, `d995f05:.agents/INBOX.md:24`); and before writing any page, use the `plain-tech-brief` skill and the taste file (`WS-guide:20`).

## Read in 5 minutes

| Topic | What | Source |
|---|---|---|
| Build | Three picks, chosen by the owner on 4 Dec and written down in an agent file. Shared anchor: CB-F4 + SI-F4, bulk CV upload and AI screening. Carbon Bank: CB-F3 + CB-F5, import from many sources and the shortlist to the bank manager. Silico: SI-F5 + SI-F7, anonymous CVs and the shortlist to the client | `d995f05:.agents/DONE.md:34-40` |
| Build | First: the anchor's happy path for one client, on a real front end, back end and database. Keep it small: "this artifact is very simple" | `S6-transcript:794`, `S6-transcript:822`, `S6-transcript:832` |
| Build | A slice must remove a customer's worst shadow workaround (Excel, Outlook, Word), prove the shared core, and earn endorsement. Not UI polish | `S6-brief:26`, `S6-brief:60` |
| Build | Every number in an Impact Statement comes from a stored event. Events that are shown but not stored are a trap | `S6-brief:25`, `WS-traps:16` |
| Users | One user per client: a recruiter with "full admin right to do everything". The sign-in says which company each one belongs to | `docs/feedbacks.md:12`, `docs/feedbacks.md:17`, `docs/feedbacks.md:23` |
| Users | One Silico user works across all pods and picks the pod for each job | `docs/feedbacks.md:24`, `S6-transcript:418` |
| Users | Reviewers have no paid seat. They open a link: the bank manager, and Silico's end client | `d995f05:.agents/DONE.md:39-40`, `DR-3.2:104` |
| Users | The four decision makers judge the demo. They are not users | `WS-problem:16`, `HW0:30` |
| Do not build | A presenter, sign-in personas, or a sign-in per pod | `docs/feedbacks.md:12`, `docs/feedbacks.md:24`, `notes-3:260` |
| Do not build | An admin-against-recruiter split, or admin-only erase. No source names who erases | `docs/feedbacks.md:12`, `DR-5.4:71` |
| Do not build | Billing, rate cards or credit checks. Both pilot contracts exclude them | `DR-1.2:40` |
| Do not build | Production controls before the three flows run: hash chain, per-client keys, load tests. The deck accepts stubs | `S6-deck:243`, `DR-5.4:113-115` |
| Do not build | A client branch in the core, or separate screens per client | `S6-brief:23`, `.agents/docs/architecture/platform-core.md:28-30` |
| Do not build | Anything where the AI rejects a candidate. A person decides | `DR-3.3:69` |
| Do not build | Anything on top of `instructor_pack/`, `labs/` or the Session 5 lab code | `WS-traps:14`, `WS-guide:9` |
| Do not build | The word "demo" on product screens, except perhaps the first home page | `docs/feedbacks.md:4` |
| Demo data | The instructor's examples: 10 CVs with 7 pass, 2 hold, 1 reject, the reject being a recruiter's decision; 40 CVs in one upload; a long CV read in full | `S6-transcript:808`, `S6-transcript:812`, `WS-plan:22` |
| Demo data | It follows the data room: 42 branches, 18 pods, and no "team". More than 100 CVs, 25 of them real | `docs/feedbacks.md:19-21`, `docs/feedbacks.md:27`, `DR-4.2:70`, `DR-4.2:95` |
| Demo data | The seed goes in through the product's own flow. Real public CVs enter only by upload and stay out of git | `docs/features.md:27`, `d995f05:.agents/INBOX.md:13` |
| Order 1 | The anchor for one client: upload, whole CV read, band with evidence. Store an event for each number shown | `S6-transcript:822`, `S6-brief:25` |
| Order 2 | Seed data that shows the three statuses, a long CV and a 40-CV upload | `S6-transcript:808`, `S6-transcript:812` |
| Order 3 | The same flow for the second client, by adding the pod choice | `S6-transcript:418`, `S6-transcript:444` |
| Order 4 | The recruiter's decision and a logged change of the AI's result (the instructor's suggestion) | `S6-transcript:678` |
| Order 5 | The other two picks, chained so the demo is "one natural flow from one to the next" | `S6-transcript:264` |
| Order 6 | Mocks of outside systems as a flow needs them, and one recovery path per flow | `S6-brief:83`, `S6-brief:62` |
| Order 7 | The event console; then the home page, polish and settings. Edge cases last, only with time left | `S6-brief:97`, `docs/features.md:3`, `S6-transcript:822` |

## 0. What the owner settled, and what is still open

**Settled by the owner.** Not conflicts. Build to them.

| Topic | The owner's line | What it means here |
|---|---|---|
| Dates | "no clock deadlines and no clinic freeze" (`d995f05:.agents/INBOX.md:20`) | The course dates are reference only: clinic Sat 5 Dec morning, hand-in Sun 6 Dec 11:59 PM (`S6-brief:10`, `S6-brief:12`). Keep the live site able to run the story after every push |
| Users, and what the demo is for | "Single user here is Recruiter user. they should have full admin right to do everything"; the demo is there "to showcase that it can handle AI screening and massive CV uploading and solving workflows problems" (`docs/feedbacks.md:12`) | One sign-in per client, no personas, no admin split (section 4). "Treat this as real Product pilot" (`docs/feedbacks.md:4`) |
| Home page and polish | A metric-focused home page, readable text, a client logo, animation (`docs/features.md:3`, `docs/feedbacks.md:18`, `docs/feedbacks.md:25`) | After the first flow runs. Vietnamese text without clipping and light motion come before other polish (`DR-3.3:24`, `DR-3.3:45`) (judgement) |
| Settings in the app | Loaded data is editable "without going through support or code changes" (`docs/feedbacks.md:22`) | Build it. No source describes the screen (`notes-1:277`). Start with the unit lists and the link settings (judgement); the agents' fuller scope is `d995f05:.agents/DONE.md:255` |
| Data-room AI numbers | "reference only" (`d995f05:.agents/INBOX.md:15`); "dataroom is just fake AI requirement" (`docs/ai-model-budget.md:5`) | Spend follows the $10 budget (`docs/ai-model-budget.md:9`). Show the measured cost per CV beside the case's $0.08 |
| Accuracy | 10 to 40% wrong on mock data is acceptable (`d995f05:.agents/INBOX.md:11`) | The data room's 98% groundedness (`DR-safety:35`) is not a build gate |
| Real CVs | Real public CVs, outside git, in through the upload screen (`d995f05:.agents/INBOX.md:13`) | Seeded fixtures stay synthetic and labelled (`WS-guide:18`). Nothing real in git, logs or events (`WS-traps:15`) |
| `DONE@d995f05` | Agents build to it; `docs/` overrules it (`d995f05:.agents/INBOX.md:19`) | Where this brief differs from `DONE@d995f05`, the table below or section 9 says so |

**Open decisions.** These are the brief's own list; the owner's inbox has nothing open (`d995f05:.agents/INBOX.md:7`). Work continues on each default.

| Conflict | The sides | By the ranking | Default |
|---|---|---|---|
| 1. The guest link is read-only, yet reviewers must answer | Read-only: token scope `candidate:read_redacted` (`DR-5.4:40`); "Read-only Client Pod Review" (`DR-3.3:30`). Answer: "1-click auditable sign-off" (`S6-handout:156`); "structured blind feedback" from both clients (`S6-handout:79`) | Session 6 (rank 2) wins over the data room (rank 4) | The link shows masked data and takes one write: a decision and a comment per candidate. The agent record agrees: "The client decides on the page" (`d995f05:.agents/DONE.md:40`) |
| 2. One decider or two approvers at the bank | One: the branch manager decides up to the offer (`CLINIC:36`). Two: "parallel Branch Manager + Risk Committee sign-off" (`S6-deck:100`); the go-live gate wants both (`DR-5.4:117`) | Not settled: clinic and deck are both rank 2, and the deck is later. Week 2 left it to the owner (`MAT-approval:48`). An agent record of the owner's choice of 4 Dec says one approver, the bank manager, and no step for the Risk Committee (`d995f05:.agents/DONE.md:48`) | One decider, following that record (judgement: an agent file, but the owner said agents build to it, `d995f05:.agents/INBOX.md:19`). No approval engine. Week 2's `in_app_approval` is an on/off flag (`MAT-approval:40`); a setting for the number of sign-offs is this brief's idea, not a source's |
| 3. How a guest gets in, and for how long | No wall: passwordless 72-hour links (`S6-handout:157`, `S6-deck:110`); bank approvers abandon "within 2 clicks" at a credential wall (`DR-3.2:17`); Silico's clients have "zero tolerance for account registration walls" (`DR-3.2:19`). A wall: links live 5 to 10 days, "ideally behind a login"; "keep the password on downloads" (`CLINIC:71`) | Not settled: clinic and deck are both rank 2. Week 2 said "the owner picks the default" (`MAT-reviewer:47`). An agent record of the owner's rule of 4 Dec says "a short link plus a random password" (`d995f05:.agents/DONE.md:51`) | Keep the short link and password (judgement: it follows the agent record and the clinic's password ask, and departs from the deck). Password and lifetime are per-client settings, default on and 72 hours. No guest accounts, no paid seat (`DR-3.2:104`) |
| 4. How much security the demo carries | Light: the deck accepts "RLS/guest JWT stubs" (`S6-deck:243`); a research note of 3 Dec records the owner: "Security can be ignored for the demo" (`FIX-readme:19`). Heavy: the data room's go-live gates (`DR-5.4:116`); an agent record of an owner message of 4 Dec asks for a security design before the build (`d995f05:.agents/DONE.md:83`) | No file in `docs/` speaks on security; `docs/working-agreements.md:9` is about mocking outside systems. The two owner lines are agent records and pull opposite ways. Session 6 (rank 2) accepts stubs and outranks the data room (rank 4). Light wins | One filter by client, pod and pay band where data is read, and one visible "blocked" result, as the course plan asks (`WS-plan:23`) (judgement). Database row-level security is optional. Add no security work until the three flows run (`d995f05:.agents/lessons.md:19`) |

## 1. The assignment and how it is judged

**The task.** Pick 3 of the 20 flows, redesign each from as-is to to-be, write one Impact Statement per flow, then build those 3 flows as a working prototype with a real (mocked) backend (`S6-brief:19`).

| Artifact | Status | What it must contain | Source |
|---|---|---|---|
| 10: prototype | Required | A working, interactive prototype of the 3 flows, for both clients. Front end, back end, database; an API call "must actually call and retrieve data from database" | `S6-brief:82`, `S6-transcript:794` |
| 10 | Required | Mocks and stubs, documented and running. Realistic seeded data: bilingual CVs of 4 to 9 pages, duplicates, `exec_band_L9` records, multi-pod fixtures. Every assumption "must be clearly ... indicated"; an ADR for any technology that differs from the data room | `S6-brief:83`, `S6-brief:84`, `S6-transcript:734`, `S6-transcript:770` |
| 11: validation | Required | A plan for both audiences; hypotheses with pass or fail lines; 3 hands-on tasks plus Mom Test questions; the Clinic Change Log | `S6-brief:88-90`, `S6-brief:91` |
| 12: telemetry | Optional as a document | PII-free JSON events; each Impact Statement mapped to events and formulas; a live console | `S6-brief:95-98`, `S6-transcript:740` |
| Stored events | Required, whatever happens to Artifact 12 | Every flow traces forward "to a measurable Impact Statement and a telemetry event". Success means every Impact Statement number traces to a step and an event in the prototype. The clinic expects a "live telemetry console" | `S6-brief:25`, `WS-problem:19`, `S6-brief:10` |

**Written parts per flow.**

| Part | Rule | Source |
|---|---|---|
| Acceptance criteria | Written first, before the to-be flow, for example "zero ... context switching to outlook" | `S6-transcript:258` |
| To-be flow | Shows the zero-switch path, the exact mechanism, a leading indicator, and a recovery path: a lock is active, a CV only partly parses, the AI is down | `S6-brief:59-62`, `S6-brief:63`, `WS-hints:12` |
| Two fixes per flow | One gets the buyer or the security gatekeeper to say yes. The other makes recruiters use it daily. Show both | `WS-hints:3` |
| Impact Statement | One per flow and per client, never combined. Deployed (the flow), Move (leading indicator), Drive (lagging indicator). "No invented percentages": for $0.08 or minus 12 days, point at the exact to-be node | `S6-transcript:464`, `S6-brief:71-73` |

Write the Impact Statement to this wording (`S6-brief:69`): "By implementing [new ATS feature] for [persona/client], we eliminate [as-is bottleneck or context switch], improving [leading operational metric] from [as-is baseline] to [to-be target], driving [quantified business, margin or compliance outcome]."

The two worked examples are the arithmetic to copy. Silico F5 + F7: 5.5 h of Word redaction plus 4 h of packet prep becomes 0.25 h, so minus 9.25 h per shortlist (`S6-brief:77`). Carbon Bank F1 + F5: 10 d plus 7 d becomes 2 d plus 3 d, so minus 12 days (`S6-brief:78`, `S6-deck:221`).

**Who judges.** "Must see" is this brief's reading of each person's stated goal (judgement).

| Who | Role | Must see | Source |
|---|---|---|---|
| Thao Vu | Carbon Bank HR, buyer | Screening and shortlist review inside the product, with no spreadsheet or email packet | `WS-problem:16`, `DR-2.2:31` |
| Hoang Le | Carbon Bank CISO, veto | No executive pay band in an AI answer, and proof that IDs are masked before the AI call | `WS-problem:16`, `DR-tickets:4`, `DR-tickets:20` |
| Mai Truong | Silico talent, buyer | Job description to shortlist in under 4 hours, and an anonymous shortlist the client can open | `WS-problem:16`, `DR-2.2:34` |
| Jason Dang | Silico CTO, veto | A standalone product with no HCM rows, and no candidate crossing a pod wall | `WS-problem:16`, `CLINIC:65`, `DR-interviews:22` |
| One recruiter per client | "Come second", at the clinic | Bank: no need to open Excel, AI citations they can trust, review without a 403. Silico: one-click anonymization that beats Word | `WS-problem:17`, `S6-deck:268`, `S6-deck:271` |

- The goal is "to get the go ahead" from the decision makers (`S6-transcript:192`). Business first, recruiters second (`S6-transcript:782`). But if recruiters do not use it, the system failed (`WS-traps:12`).
- Saturday is a "deep dive" with questions (`S6-transcript:770`); the brief says 3 hands-on tasks (`S6-brief:90`). Prepare both (`WS-plan:26`).
- The owner's measure: workflows run end to end, a user has no complaint, screens read like a person wrote them (`d995f05:.agents/INBOX.md:11`).
- Demo data: the counts in the top block are the instructor's examples, not required counts. The recruiter's override is his "personal opinion", to be checked with recruiters at the clinic (`S6-transcript:662`, `S6-transcript:740`). Test data shows "all the capabilities and limitation" of the solution and no more (`S6-transcript:826`). The data-room sandbox is the template for seed data (`d995f05:.agents/INBOX.md:17`).

## 2. How deep to build

| Point | Words | Source |
|---|---|---|
| Simple | "this artifact is very simple ... build and [validate] as simple as that" | `S6-transcript:832` |
| What a slice is for | The smallest end-to-end slice that (1) removes a customer's worst shadow workaround, (2) proves the shared core scales, (3) earns stakeholder and recruiter endorsement. "Not UI polish" | `S6-brief:26`, `S6-deck:70` |
| Happy path first | "just focus on ... the happy [path] ... first"; edge cases "if you have ... more extra time" | `S6-transcript:822` |
| Real core, mocked edges | Front end, back end and database are real. Only systems outside the ATS are mocked: HCM, Bench ERP, payroll, job boards, AI model, sign-in. Product fit is restricted to what the data room supports | `S6-transcript:794`, `docs/working-agreements.md:8`, `docs/working-agreements.md:9` |
| Few dependencies | Fewer outside dependencies are better (paraphrase) | `S6-transcript:216`, `:234` |
| Seeding and AI runs | Seeding through the user flow counts as the end-to-end test. Real AI runs are rare: run once, then reuse the stored result | `docs/features.md:27`, `docs/features.md:28-29` |
| Deployment | The database may be wiped; spend no time on schema compatibility. The whole system fits in 4 GB for a Raspberry Pi 5 or 4, with a strong machine for a few hours as the fallback. The owner's inbox answer allows 2 to 3 GB | `docs/guide.md:13-14`, `docs/features.md:32`, `d995f05:.agents/INBOX.md:14` |

The order of work is in the block at the top.

## 3. Product shape

`.agents/docs/architecture/platform-core.md` is an agent record of the owner's direction of 4 Dec (`.agents/docs/architecture/platform-core.md:3`). Rows that rest on it say so.

| Rule | Source |
|---|---|
| One product for both clients: "build once, sell everywhere", no bespoke forks | `DR-0.1:78`, `DR-0.1:116` |
| Two modes, held as a field on the client: `hcm_coupled` (Carbon Bank) and `standalone` (Silico). Standalone runs with zero HCM rows; the core has no foreign keys to HCM tables | `DR-sql:43`, `DR-5.4:117`, `MAT-hcm:23` |
| Silico's veto: "a real standalone ATS with a clear boundary, not the full Pragmati suite with features switched off". So HCM parts are absent in standalone mode, not hidden (judgement) | `CLINIC:65` |
| Same screens for both clients; the modes are settings plus adapters (agent record). The data room allows one shell difference: the bank sees cost-centre badges and payroll banners, Silico sees pod tags | `.agents/docs/architecture/platform-core.md:30`, `DR-3.3:35-36` |
| Adopt the Week 2 architecture; do not design a new one (agent record). The data room asks for a hexagonal design; the mentor said it is not required | `.agents/docs/architecture/platform-core.md:9`, `DR-1.4:187`, `MAT-hcm:52` |
| Targets: shared code 80%; per-client code 20% or less, in adapters only; core changes for a new client 0 to 1% of the code. The deck: "Zero hardcoded vertical forks". The agent-set checks on these: a script counts the shared share, a scan finds core code that branches on a client (pass line 0), and the core names no pilot | `ADR:69-71`, `S6-brief:23`, `.agents/docs/architecture/platform-core.md:35-36`, `d995f05:.agents/checks/gates.md:58` |
| Settings before code: the bank's pod check "is off by setting, not code"; in-app approval is a per-client flag | `MAT-pods:51`, `MAT-approval:40` |

**The Week 2 shape**, from the owner's own notes.

| Part | What it does | Source |
|---|---|---|
| Inbox and adapter modules | The inbox is the one way in for the UI, the API and outside services: it filters, queues and tracks jobs. Behind it, each adapter module turns its own input into core instructions | `RAW:17-18`, `RAW:20-24` |
| ATS core | Authentication gate, features, storage that only the core touches, one input gate, one output gate that emits events | `RAW:12-16` |
| Outbox and listeners | The outbox passes core events to listeners: the old HCM adapter, client app integration, others | `RAW:25`, `RAW:26-28` |
| Database | One shared database. Modules get "a table of module data that can search/filter by module_id, id_hash or simply client_id, version, and data (big json)". One row per module is an agent suggestion the owner has not decided. A module that breaks its own data leaves the core untouched | `RAW:41-45`, `RAW:90` |
| AI scoring | "part of ATS and not belong ot architecture design". The agent record reads that as "part of the core, not a client module" | `RAW:54`, `.agents/docs/architecture/platform-core.md:31` |
| Open issue | "Nothing shows how a core upgrade avoids breaking client modules" | `RAW:37` |

## 4. People and access

**Who the sources name.**

| Who | What the source says | Source |
|---|---|---|
| Carbon Bank talent operations (Khanh Bui, Thao Vu) | Daily users on locked-down Citrix thin clients. Khanh Bui: "I'm the one clicking the screens 9 hours a day" | `DR-3.2:16`, `DR-interviews:6` |
| Carbon Bank branch and Risk Committee approvers | Non-HR reviewers. A branch manager sees assigned units only and no executive pay; a Risk reviewer sees a masked packet | `DR-3.2:17`, `DR-5.4:50`, `DR-5.4:51` |
| Silico recruiters (Huy Tran is the daily operator) and pod delivery leads | Recruiters upload 50 to 150 CVs per role. A pod lead sees assigned pods only | `DR-3.2:75`, `DR-interviews:19`, `DR-5.4:52` |
| Silico's external client hiring managers | "zero Pragmati tenant credentials"; one shortlist, anonymised CVs, no pay data. Like the bank's reviewers, they open time-boxed links with no paid HCM licence | `DR-3.2:19`, `DR-5.4:53`, `DR-3.2:104` |
| The gatekeepers | Each client's CISO or CTO verifies isolation and access before production. "A technical gatekeeper (CISO, CTO) is not a persona". Pragmati's own veto holders: the product VP approves scope, the architect holds a merge veto on core schema changes | `DR-2.3:74`, `HW0:30`, `DR-2.2:27-28` |

**Demo users** (judgement; each line traces to a source).

| # | User | Why | Source |
|---|---|---|---|
| 1 | Carbon Bank lead user, labelled with the company. Does every step. Stands for the recruitment operations coordinator | The owner: a single recruiter user per client, with full admin rights. Already seeded | `docs/feedbacks.md:12`, `docs/feedbacks.md:17`, `DR-2.2:32`, `db/seed/020_users.sql:8` |
| 2 | Silico lead user, labelled with the company. Works across every pod. Stands for the senior recruiter | The owner asks why there is a sign-in per pod. Already seeded | `docs/feedbacks.md:24`, `DR-interviews:19`, `db/seed/020_users.sql:9` |
| 3 | The bank manager, on a link | No account. Checks the bank's shortlist. The owner's pick, as the agent record has it; Session 6 names the Risk Committee for this link | `d995f05:.agents/DONE.md:39`, `S6-handout:156`, `db/seed/020_users.sql:75` |
| 4 | Silico's end-client hiring manager, on a link | No account | `DR-3.2:19`, `db/seed/020_users.sql:76` |

Week 1 built two personas only, one recruiter per client (`HW0:155`). The owner's line is one recruiter user per client who can "change anything, do everything within access", with no sign-in personas (`docs/feedbacks.md:12`). A limited account to show a pay-band or pod limit is an agent default (`d995f05:.agents/DONE.md:252`, `d995f05:.agents/DONE.md:256`) that the owner's line does not ask for: show limits through the two links instead (judgement).

**Silico pods.**

| Topic | What the sources say | Source |
|---|---|---|
| What a pod is | One of Silico's client companies; Silico has 18. The bank is one entity, so Silico needs a step where the recruiter picks the pod. Tie pass and reject to the job posting | `MAT-pods:10`, `S6-deck:83`, `S6-transcript:418`, `S6-transcript:434` |
| Shared pool | One candidate can be shared with several pods at once; Silico "refuses to limit a candidate to one client at a time". Store each candidate once. A note pod X writes is visible only to pod X | `CLINIC:73`, `CLINIC:74`, `MAT-pods:25` |
| Exclusivity lock | A candidate can be "Contractually locked exclusively" to one pod. A pod's search sees its own candidates, or any candidate with no lock. The role table says assigned pods only. The clinic's shared pool (rank 2) fits the first reading; use it and log the choice (judgement). A cross-pod leak carries $500K damages | `DR-sql:124`, `DR-safety:21`, `DR-5.4:52`, `DR-interviews:22` |
| Pitch lock | Two pods pitch one engineer; the fix is a soft and hard lock per submittal. It belongs to SI-F6, which is not picked | `S6-handout:72-73`, `d995f05:.agents/DONE.md:121` |
| Guest links | Pod-scoped for Silico. The bank has no pods. Silent: how users map to pods, and who sets or clears the lock | `DR-3.3:56`, `MAT-pods:51`, `notes-2:266` |

## 5. The flows

The owner picked on 4 Dec. The picks are written down in `d995f05:.agents/DONE.md:34-40`, an agent file that records the owner's choices: anchor CB-F4 + SI-F4, Carbon Bank CB-F3 + CB-F5, Silico SI-F5 + SI-F7. Do not re-pick. A pair of twin flows counts as one pick (`d995f05:.agents/DONE.md:42`). The same file says what this set gives up: the bank's Excel approval tracker and Silico's bench search and pod locks stay, so no Impact Statement may claim them (`d995f05:.agents/DONE.md:120-121`).

**The rule the picks answer to.**

| Rule | Source |
|---|---|
| Pick 3 of the 20, with at least one that serves both clients. "Choose one [core]. This is compulsory". Then one from the bank or one from Silico, or two core and one Silico | `S6-transcript:72` |
| The deck recommends one shared anchor, one Carbon Bank priority, one Silico priority | `S6-brief:30-36` |
| The top criterion is which flow gets the decision makers' go-ahead | `S6-transcript:192` |
| Second: doable in the time, with few dependencies. A flow that waits on legal about Decree 13 loses three to five days | `S6-transcript:210`, `S6-transcript:216` |
| Choose flows that connect, so the demo is one natural flow | `S6-transcript:264` |
| A shared flow must satisfy both clients, "not for one only": about 80% shared and 20% divergent. The shared and divergent labels can be disputed | `S6-transcript:444`, `S6-transcript:46` |

**The 20 flows.** Stage N pairs CB-FN with SI-FN (`S6-handout:37`). Names are shortened from each flow's heading (`S6-handout:187` for CB-F1 through `S6-handout:553` for SI-F10). Times are the handout's and were not rechecked (`S6-handout:3`).

| Stage, type | Carbon Bank flow | Time | Silico flow | Time | Source |
|---|---|---|---|---|---|
| 01, divergent | CB-F1 Headcount request and dual matrix approval | 10 d to 2 d | SI-F1 Client demand intake and standalone job creation | 3.5 h to 15 min | `S6-handout:39-42` |
| 02, divergent | CB-F2 Job posting by manual copy to job boards | 1 to 2 h per job | SI-F2 Bench roll-off and redeployment discovery | 1 to 3 weeks idle | `S6-handout:45-48` |
| 03, shared | CB-F3 Sourcing and manual third-party profile import | 2 to 4 d lag | SI-F3 External sourcing and cross-recruiter pool sync | 4 to 16 h wait | `S6-handout:51-54` |
| 04, shared | CB-F4 Manual CV screening, bypassing the AI scan | 6 d to 2 d | SI-F4 High-volume CV ingestion and broken AI shortlisting | 11.5 h to 1.25 h | `S6-handout:57-60` |
| 05, shared | CB-F5 Hiring manager and Risk Committee shortlist review | 7 d to 3 d | SI-F5 Manual CV anonymization and packaging | 5.5 h to 15 min | `S6-handout:63-66` |
| 06, divergent | CB-F6 Interview scheduling and rescheduling | 4 to 6 d | SI-F6 Multi-pod contention and availability locking | 2 to 5 d lost | `S6-handout:69-72` |
| 07, shared | CB-F7 Interview evaluation, feedback and debrief | 3 to 5 d wait | SI-F7 External client shortlist sharing and review | 4 to 8 h manual | `S6-handout:75-78` |
| 08, divergent | CB-F8 Offer drafting, dual sign-off, counter-offers | 6 d to 4 d | SI-F8 Three-party interview scheduling and feedback | 1 to 3 d | `S6-handout:81-84` |
| 09, divergent | CB-F9 Pre-payroll reconciliation and HCM handoff | 4 d, plus 19 d lag | SI-F9 Offer, placement sign-off and Bench ERP handoff | 0.5 to 2 d | `S6-handout:87-90` |
| 10, shared | CB-F10 Pipeline tracking, reporting, PDPA exceptions | 4 to 6 h a week | SI-F10 Cross-pod pool governance and audits | 15 to 25 h a week | `S6-handout:93-96` |

**Pains and numbers.**

| Client | Pain or number | Source |
|---|---|---|
| Carbon Bank | Time-to-offer 46 days, target 24. By stage: approval 10 to 2, posting 5 to 2, CV scan 6 to 2, shortlist and Risk 7 to 3, interviews 8 to 8, offer 6 to 4, pre-payroll 4 to 3. The clinic's split of the lost days: 6 to 7 on Excel and email approvals, 3 to 4 on the Friday payroll lock, 12 to 16 on hand review of CVs | `DR-0.1:107`, `S6-handout:105-112`, `CLINIC:30-32` |
| Silico | Job description to shortlist: 5 days, target under 4 hours. By stage, in hours: intake 3.5 to 0.25, bench sync 12 to 0.5, ingest and AI scan 11.5 to 1.25, redaction 5.5 to 0.25, locks and packet 7.5 to 1.25. Second go-live test: sent CVs that reach interview, from about 10% to 40 to 60% | `DR-2.2:34`, `S6-handout:118-123`, `CLINIC:65` |
| Both | HTTP 403 on 71% of external and committee packet clicks. Uploads above 25 CVs time out | `DR-4.3a:74`, `DR-3.2:54` |

## 6. Requirements

No source says which controls a prototype may skip (`notes-2:188`). The data-room rows below are go-live gates for weeks 8 to 10 (`DR-5.4:113-115`), so their place in the first table is this brief's proposal (judgement). The "Why" column names what puts each row in the demo.

**The cost units.** $0.08 is the target for scoring one CV once (`DR-3.4a:77`). $4.12 is one run: one click that re-scores a batch of up to 150 CVs (`DR-5.1:168`). $0.074 is the target for that same run (`DR-5.3:123`).

**Shown or tested in the demo.**

| Requirement | Value | Why it is in the demo | Source |
|---|---|---|---|
| The AI never rejects | "auto-rejection strictly prohibited"; a person makes every disposition | Course trap 6 | `DR-3.3:69`, `DR-safety:40`, `WS-traps:8` |
| A recruiter can change the AI's result | The change is logged with who made it | The instructor's suggestion, to be checked at the clinic. Building it is this brief's proposal (judgement) | `S6-transcript:662`, `S6-transcript:678`, `S6-transcript:740` |
| Evidence | Each explanation has a claim, a source span with page and offset, and what is missing | The clinic asks "Can they trust AI citations?" | `DR-3.3:89-92`, `S6-deck:268` |
| Whole CV, bulk upload | No cut at 4,096 characters; the card shows pages parsed. More than 25 CVs in one go, answered at once with per-CV progress; no AI call inside the request | Instructor's examples | `S6-transcript:812`, `DR-3.3:46`, `DR-safety:11` |
| Cost | The measured cost per CV on screen, beside the case's $0.08. Real spend: $10 in total, warn at $8; at $10 the call is refused and the recruiter carries on by hand. `claude-haiku-5-5` everywhere; tests use the AI mock | The deck's live audit test; the owner's budget | `S6-deck:219`, `docs/ai-model-budget.md:9-12`, `docs/ai-model-budget.md:20-21` |
| Reuse | A filter change must not call the AI again. A job text edit is open in the course plan: a typo against a real change. Default: an edit that only tidies the text reuses stored results; changed criteria re-score only those criteria (judgement, after an agent default) | Owner's budget file; course plan | `docs/ai-model-budget.md:46`, `WS-plan:25`, `d995f05:.agents/DONE.md:196` |
| Bands | Four in the data room and the deck. The owner's answer: scoring is "not designed yet", so these are a start | Owner | `DR-3.3:67-70`, `S6-deck:108`, `d995f05:.agents/INBOX.md:16` |
| Masking | Before the AI call: national ID, passport, tax ID, bank account, phone, email, address, salary. On a guest view: name and pay masked, photos and contact details removed | A Carbon Bank security ticket asked for proof; the clinic | `DR-5.4:80`, `DR-tickets:20`, `CLINIC:69` |
| Guest link | No paid seat; a valid link never gives 403. Needing no account is this brief's default (open decision 3). 401 on an expired link is a go-live gate; showing it is cheap (judgement) | The clinic tests review "without 403" | `DR-3.2:104`, `DR-5.4:116`, `S6-deck:268` |
| Standalone | No HTTP 422 and no phantom HCM rows | Silico's veto | `DR-5.4:117`, `CLINIC:65` |
| Isolation | 0 executive pay rows for a branch manager; 0 candidates from another pod's locked set. Never by prompt | Open decision 4 | `DR-5.4:116`, `DR-golden:14`, `DR-safety:17` |
| Events | Stored, and holding no raw personal data | Assignment | `S6-brief:95`, `WS-traps:16` |
| Screen rules | The user is Vietnamese, "and maybe English as well" (`docs/feedbacks.md:13`): Vietnamese diacritics without clipping. "Zero heavy WebGL animations" on the bank's thin clients, against the owner's ask for animation: light motion (judgement). Never "AI recommends hiring" | CVs are bilingual (`S6-brief:84`); cheap | `DR-3.3:24`, `DR-3.3:45`, `DR-3.3:28` |

**Reference only: production numbers, not needed to build.**

- Speed and load: P95 450 ms, P99 1,200 ms, 500 CVs a minute, 99.9% uptime, proven by a load test (`DR-5.4:94-95`, `DR-5.4:97`, `DR-0.1:114`, `DR-5.4:118`).
- Sign-in with MFA (`DR-5.4:38`): mocked (`docs/working-agreements.md:9`). Forced row-level security checked in CI, per-client keys, storage pinned to Vietnam, a hash-chained 7-year audit table (`DR-5.4:60-61`, `DR-5.4:74`, `DR-5.4:71`, `DR-5.4:72`).
- Groundedness of 98% on the 30 test cases (`DR-safety:35`), gross margin of 65% (`S6-brief:24`), a keyword fallback scorer (`DR-safety:48-51`), a 20-character override reason (`DR-3.3:117`). Webhook and payroll-lock rules (`DR-5.4:96`, `DR-5.4:100`): no handoff flow is picked.

## 7. Root causes behind the complaints

The clinic's rule: trust the customer's symptoms, never their diagnosis (`CLINIC:20`). Check any "missing vertical" ticket against the contract's exclusions and the 403 logs before proposing a fork (`DR-4.1:121`).

| What people said | What it really was | Source |
|---|---|---|
| 44 tickets tagged "Unmet Custom Vertical Feature Gap": billing rate cards for Silico, credit-scoring screens for the bank | The HTTP 403 seat check on shared links. Both contracts exclude those features. The clients need a guest link | `DR-4.3b:84-85`, `S6-deck:46`, `DR-1.2:40` |
| "85% Modularized" for standalone | `NOT NULL` foreign keys from job records to HCM tables. 100% HTTP 422. Staff added 1,900 fake employees | `S6-deck:43`, `DR-sql:45-47`, `DR-tickets:2` |
| "VN Diacritic Gap": the AI was said to fail on Vietnamese text | A cut at 4,096 characters drops pages 2 to 4. An uncut Vietnamese CV scored 0.91 | `S6-deck:44`, `DR-threads:31`, `DR-log:9` |
| "Friday RDS IOPS": timeouts blamed on the database | The database sat at 34% CPU. Every web worker was waiting on a synchronous AI call | `S6-deck:45`, `DR-5.3:76`, `DR-threads:9-10` |
| The AI bill "has to be a logging bug" | No cache. Every filter click re-scores up to 150 CVs | `DR-threads:41-42` |
| Pay bands and other pods' candidates in AI results | Search ran with no filter; the only guard was a prompt instruction | `DR-log:13-14`, `DR-tickets:8`, `DR-safety:17` |
| Excel use is "low client recruiter discipline at Carbon Bank" | The screen forces one approver in a line, so teams that need two sign-offs export. 84.5% of recruiters prefer the workbench | `DR-4.3b:84`, `DR-4.3c:26-27` |

## 8. Silent areas: do not invent

The rule: leave it out, or take the cheapest default and log it. State every assumption so it can be reviewed (`S6-transcript:734`).

| Area | What the sources do say | Default |
|---|---|---|
| Who may erase a person's data | Automated erasure with receipts is a production rule; no actor is named (`DR-5.4:71`). The bank says Pragmati must support deleting candidate data (`CLINIC:47`). Week 2 put it in its last week (`PLAN:41`) | Not a step in the three picks. If built, any signed-in user may do it, logged (`d995f05:.agents/DONE.md:260`, agent record) |
| A settings or admin screen | "Admin" appears only as a toggle label and a pill audience (`DR-3.3:53-54`). The owner asks for in-app editing (`docs/feedbacks.md:22`) | Section 0, settled |
| A "presenter" role, a cast of personas | No presenter in any source (`notes-1:280`, `notes-2:397`, `notes-3:260`, `notes-4:395`). Five named personas in the data room (`DR-4.2:69-101`); two recruiter types at the clinic (`S6-deck:266`, `S6-deck:269`) | The list in section 4 |
| Consent capture | A consent time before a CV is taken in; no screen or actor (`DR-5.4:71`). Week 2: the wording "needs the client's lawyers" (`DVF:59`) | Leave out |
| Which bank roles see which pay bands | Bands L1 to L8 and `exec_band_L9` are named (`DR-5.4:49`); the bank's tiers are open (`MAT-rls:54`) | Two levels: executive and the rest |
| Grade weights; team or solo, where to submit, timezone | None in the deck (`notes-3:112`); not stated (`S6-brief:109-111`) | Judge by the go-ahead (`S6-transcript:192`). The owner asks the course |

Not allowed as a base: `instructor_pack/`, `labs/`, the Session 5 lab code (`WS-guide:9`, `WS-traps:14`).

## 9. Cut list

What the build has or plans that no source asks for. `d995f05:.agents/DONE.md` is an agent draft that the owner's `docs/` overrule (`d995f05:.agents/INBOX.md:19`).

| In the build | Where | What the sources show | Default |
|---|---|---|---|
| 13 seeded users: a demo lead per client, plus 11 more | `db/seed/020_users.sql:8-20` | The owner: a single recruiter user per client, and no sign-in per pod (`docs/feedbacks.md:12`, `docs/feedbacks.md:24`). Week 1 built two personas (`HW0:155`) | Keep the two demo leads and the two link reviewers. Cut the rest |
| A "presenter" user type; the CISO and CTO as admin users | `db/seed/020_users.sql:14`, `db/seed/020_users.sql:12`, `d995f05:.agents/DONE.md:136` | No presenter in any source (section 8). The CISO and CTO verify and veto; they are not users (`DR-2.3:74`, `HW0:30`) | Cut. The lead user opens those pages |
| "Admin" as the only user who may erase | `d995f05:.agents/DONE.md:147` | No source names who erases (section 8). The owner gives the one user full admin rights (`docs/feedbacks.md:12`) | No admin-only rule. Erasure waits until the three flows run (judgement) |
| A security design before the first slice | `d995f05:.agents/STAGES.md:31` | Open decision 4 | Light wins. Do not add to what is built |
| 1,000 CVs in one upload | `d995f05:.agents/DONE.md:152` | The owner asks for a database of more than 1,000 CVs, as Silico receives each quarter, and calls over 100 CVs on a junior job within 2 days normal (`docs/feedbacks.md:28`, `docs/feedbacks.md:29`, `CLINIC:59`). The instructor's example upload is 40 (`S6-transcript:812`) | Not a cut. Prove 40 live first; load the 1,000 after the flows work (judgement) |
| Modules named after a client | `app/modules/__init__.py` | "one adapter module per new client" is the Week 2 decision (`ADR:59`). The core must name no pilot (`d995f05:.agents/checks/gates.md:58`, agent record) | Keep the modules at the edge. Move any pilot rule out of the core |
| Silico seeded with 12 end clients | `d995f05:.agents/DONE.md:254` | The data room says 18 pods (`DR-4.2:95`, `S6-deck:83`). The owner says "silico have >10 clients" and that mock data should follow the data room (`docs/feedbacks.md:19-21`) | 18 |

## 10. The owner's asks and feedback

`docs/feedbacks.md` is the owner's file and it grows: read it at the start of each step, and check a cited line against its text. `d995f05:.agents/owner-feedback.md` tracks 12 items from 4 Dec, and `d995f05:.agents/DONE.md:251-262` (defaults 59 to 70) records how agents answered them. Both are agent files. The rows below are the items that change what gets built.

| Item | What it changes | Owner's line | Agent record |
|---|---|---|---|
| Sign-in and pods | One recruiter user per client with full admin rights, and no admin-against-recruiter split; each choice says which company it is. One Silico user handles many clients' data | `docs/feedbacks.md:12`, `docs/feedbacks.md:17`, `docs/feedbacks.md:23`, `docs/feedbacks.md:24` | `d995f05:.agents/DONE.md:252`, `d995f05:.agents/DONE.md:256` |
| Reading, place, motion | Text that is easy to read. The client's name and a made-up logo on every screen. Animation | `docs/feedbacks.md:18`, `docs/feedbacks.md:25` | `d995f05:.agents/DONE.md:253`, `d995f05:.agents/DONE.md:257` |
| Seed data | Follows the data room: the bank's branches and who signs for each, Silico's clients, no "team". More than 100 CVs, 25 of them real. More than 1,000 CVs for Silico. Over 100 CVs on one junior job within 2 days is normal | `docs/feedbacks.md:19-21`, `docs/feedbacks.md:27`, `docs/feedbacks.md:28`, `docs/feedbacks.md:29` | `d995f05:.agents/DONE.md:254` |
| Settings | Loaded data is edited in the product, with no support and no code change | `docs/feedbacks.md:22-23` | `d995f05:.agents/DONE.md:255` |
| Making a job | The user can create a job, see where it went, and start from a template | `docs/feedbacks.md:26` | `d995f05:.agents/DONE.md:258` |
| Wording and language | No word "demo" across the product: treat it as a real product pilot. The user is Vietnamese, and maybe English too. How the screens offer both is not stated; a language switch is this brief's reading (judgement) | `docs/feedbacks.md:4`, `docs/feedbacks.md:13` | Not yet recorded |
| Reading and finding CVs | A CV is read on the web, with no download of the raw file. Search by tag when there are over 100 tags. Tell apart two CVs with the same name. Reuse old CVs on a similar job. Filter out-of-date CVs. See what was done recently | `docs/feedbacks.md:16`, `docs/feedbacks.md:6-11` | Not yet recorded |
| Given in session only | A shortlist knows who it goes to. A manager may see every CV that applied. A general core first | Not in `docs/` | `d995f05:.agents/owner-feedback.md:14`, `d995f05:.agents/owner-feedback.md:16-18`, `d995f05:.agents/DONE.md:259`, `d995f05:.agents/DONE.md:261-262` |

The owner's feature file asks for these too; none replaces a flow. One menu of every action on a CV, with right-click (`docs/features.md:9-10`). Raw PDF upload, finding one CV among 1,000 people, recently viewed, groups by tag (`docs/features.md:11-14`). A quick preview and a short version of each CV (`docs/features.md:15-16`). Where a CV came from, mass edit, user and system tags (`docs/features.md:18-20`). A page of job progress and history (`docs/features.md:24-25`). The agents' own API cost on the home page (`docs/features.md:4`).

**Directions given in session on 4 Dec**, kept as agent records. If the owner writes them in `docs/`, that version wins.

- `.agents/docs/architecture/platform-core.md`: about 80% of the code is one shared core, the rest is client modules, on the Week 2 architecture (`.agents/docs/architecture/platform-core.md:7-9`).
- `d995f05:.agents/checks/gates.md`: three gates on every piece of work. Gate 1 checks drift from the sources, gate 2 reruns what a report claims, gate 3 is a production review (`d995f05:.agents/checks/gates.md:3`, `d995f05:.agents/checks/gates.md:42`). Gate 1 holds scope to the happy path of the 3 flows before edge cases, extra screens or production controls (`d995f05:.agents/checks/gates.md:18`).

## Appendix A. Number conflicts (not needed to build; needed to quote a number)

| Number | Values and sources | Use |
|---|---|---|
| AI cost ceiling | $0.08 per evaluation (`DR-3.4a:77`, `S6-brief:24`); $0.12 per run (`DR-1.2:55`) and per evaluation (`DR-3.1:67`); $0.22 per run (`DR-1.4:165`, `ADR:68`) | $0.08 per CV scored. Always print the unit |
| Bands | Four, at 0.80, 0.55, 0.30 (`DR-3.3:67-70`); three, at 0.75 and 0.45 (`DR-safety:38-40`) | Four, as the deck says (`S6-deck:108`). Never mix them in fixtures |
| The bank's days | Excel queue of 19 days (`DR-4.3c:32`); the clinic's three causes (`CLINIC:30-32`); the deck's example of minus 12 days (`S6-deck:215`); interviews stay at 8 days (`S6-handout:109`) | Step deltas from the handout's stage table (`S6-handout:105-112`). 46 minus 24 is 22 days (arithmetic); the clinic calls them "the 24 days to cut" (`CLINIC:34`) |
| Margin | Floor 65.0% (`DR-1.2:46`). After the fix: 86.9% and 87.6% in the data room (`DR-5.3:140`, `DR-5.3:142`); 69.3% and 73.0% by Week 2's cache-only sums (`MAT-once:47`, `MAT-once:49`) | 65.0% floor. Say which fix a number assumes |
| Shared code | 80% (`S6-brief:23`, `DR-3.4a:48`); about 85% said to be modularized already (`DR-0.1:52`), which the architect calls "UI skinning" (`DR-interviews:31`) | 80%. Never quote 85% |
| Mode name | `hcm_coupled` in the schema (`DR-sql:43`); `hcm_integrated` in the ADR template (`DR-5.2a:16`) | One name in code; log it |

## Appendix B. Short names

All paths are under `sources/` unless they start with `docs/`, `db/`, `app/` or `.agents/`.

| Short name | File |
|---|---|
| `S6-transcript`, `S6-brief`, `S6-deck`, `S6-handout` | `session6/transcript.md`, `week3-delivery-brief.md`, `slides-text.md`, `flows-handout-text.md` |
| `CLINIC` | `sessions/checkin-2026-11-28/notes-summary.md` |
| `WS-problem`, `WS-plan`, `WS-traps`, `WS-hints`, `WS-guide` | `workspace/00-problem.md`, `01-plan.md`, `03-traps.md`, `04-hints.md`, `05-guide.md` |
| `FIX-readme` | `research-notes/session6-fix-matrix/README.md` (an agent note that records the owner's metrics of 3 Dec) |
| `ADR`, `RAW`, `DVF`, `PLAN` | `week2-design/adr/2026-ATS-001.md`, `week2-design/architecture/raw.md` (the owner's own notes), `week2-design/06-dvf-scoreboard.md`, `week2-design/09-backlog.md` |
| `MAT-hcm`, `MAT-approval`, `MAT-reviewer` | `week2-design/adr/material/2022-014-r1-no-hcm-links.md`, `-r3-approval-in-ats.md`, `-r4-reviewer-access.md` |
| `MAT-rls`, `MAT-pods`, `MAT-once` | `week2-design/adr/material/2025-008-a-rls-before-vector.md`, `2025-008-b-multi-pod-candidate.md`, `2025-019-r2-score-once.md` |
| `HW0`, `DR-0.1`, `DR-1.2`, `DR-1.4` | `assignments/01-product-foundation/hw0.md`, `data-room/00_exec_brief/0.1_company_onboarding_memo.md`, `data-room/01_commercial/1.2_pricing_slas_and_risks.md`, `1.4_corporate_strategy_5yr.md` |
| `DR-2.2`, `DR-2.3` | `data-room/02_org_ops/2.2_stakeholder_directory.md`, `2.3_official_sops_and_triage.md` |
| `DR-3.1`, `DR-3.2`, `DR-3.3`, `DR-3.4a` | `data-room/03_product_gov/3.1_feature_catalog_and_roadmap.md`, `3.2_user_environment_and_flows.md`, `3.3_brand_trust_and_design_system.md`, `3.4a_dvf_blank_gate_template.md` |
| `DR-4.1`, `DR-4.2`, `DR-4.3a`, `DR-4.3b`, `DR-4.3c` | `data-room/04_customer_evidence/4.1_voc_governance.md`, `4.2_buyer_and_user_personas.md`, `4.3a_telemetry_report.md`, `4.3b_support_report.md`, `4.3c_user_research_digest.md` |
| `DR-tickets`, `DR-threads`, `DR-interviews` | `data-room/04_customer_evidence/raw_vault/4.4b_support_tickets.csv`, `4.4b_escalation_threads.md`, `4.4c_interview_transcripts.md` |
| `DR-5.1`, `DR-5.2a`, `DR-5.2b`, `DR-5.3`, `DR-5.4` | `data-room/05_tech_sandbox/5.1_architecture_and_lineage.md`, `5.2a_adr_template.md`, `5.2b_historical_adr_log.md`, `5.3_devops_and_finops.md`, `5.4_security_compliance_nfrs.md` |
| `DR-sql`, `DR-log`, `DR-safety`, `DR-golden` | In `data-room/05_tech_sandbox/sandbox/`: `schema_and_seed.sql`, `application_errors.log`, `ai_kit/safety_and_fallback_rules.md`, `ai_kit/golden_eval_dataset.jsonl` |
| `notes-1` to `notes-4` | `.agents/local/case-brief/notes-1-dataroom-business.md`, `notes-2-dataroom-evidence-tech.md`, `notes-3-assignment-session6.md`, `notes-4-prior-work.md`. Cited only for "silent" findings |
