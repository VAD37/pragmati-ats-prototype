Agent draft.

# Mocks

Round 001, 4 Dec. Only systems outside the product are mocked (`docs/working-agreements.md`). The front end, the back end, the database and the guest link are real.

All four mocks run in one part, `mocks`, from the same image as the back end (`app/mocks/`). They keep their state in memory. The reset clears it. A restart clears it too.

Changed in round 002: the message box is one box per browser session, and `api` posts to it, not `jobs` (`d995f05:.agents/conflicts.md`, ticket 2; security report rows 4 and 13).

## The mocks

| Mock | Stands for | Called by | Contract | Fail switch | When it fails, the product |
|---|---|---|---|---|---|
| Sign-in | The client's sign-in service (data room 5.4, 2.1) | api | `GET /mock/idp/users` returns the seeded users: `code`, `name`, `client`, `role`. `POST /mock/idp/assert {user_code}` returns the same for one user, or 404 | `down`, `slow` | Says "Sign-in is not answering. Try again." People already signed in carry on |
| HR positions | Carbon Bank's HR system | api, the bank module | `GET /mock/hr/positions` returns budgeted positions: `id`, `title`, `unit_code`, `pay_band`. `GET /mock/hr/positions/{id}` returns one, or 404 | `down`, `slow` | Keeps the job as a draft and says "The HR system is not answering. The job is saved. Confirm it later." Silico never calls it |
| Message box | Mail or text to a person with no account | api | `POST /mock/messages {box, to, kind, body}`, `kind` is `link`, `password` or `notice` (a line for the sender from the outbox listener `mail`: no link, no password); returns `id`. `GET /mock/messages` lists the messages of one box, newest first: the box named by the caller's `box` cookie | `down`, `slow` | Down: makes no link and says "The message service is not answering. No link was sent. Try again." Slow: the link is made after the wait |
| AI | The AI provider | ai | `POST /mock/ai/v1/messages`, the same request and reply shape as the real call (AI contract, sections 4 and 4.5). A recorded reply when one matches, else the keyword rules. Usage comes back with model `mock` and cost $0 | `down`, `slow`, `budget`, `malformed` | Down or slow: the run shows "waiting for the AI" and tries again. Budget: the call is refused at $0 and the recruiter carries on by hand. Malformed: that one CV fails with a plain message |

The AI mock's rules and recorded replies are the AI owner's (`.agents/docs/ai/ai-contract.md`, section 4.5; `evals/spike/out/`). `AI_MODE=mock` points `ai` at this mock. `AI_MODE=real` points it at the provider. Both replies pass the same schema check.

## The message box: one box per browser session

| Thing | How |
|---|---|
| Rule | The presenter sees the messages their own session caused. A stranger sees only their own (`DONE@d995f05` default 28; `d995f05:.agents/conflicts.md`, ticket 2) |
| Box id | 32 random hex characters in the cookie `box`, which scripts cannot read. `api` sets it at the first sign-in of a browser and keeps it through sign-out and a change of user ([api.md](api.md), section 1). So the presenter can send a link as the recruiter and still read the box |
| Posting | `api` makes a link and posts its two messages with the `box` of the browser that made the link. `mocks` refuses a post with no `box` |
| Reading | `GET /mock/messages` takes no box in the address. `mocks` reads the `box` cookie of the request and returns that box only. No cookie, or an unknown box: an empty list. There is no route that lists boxes or reads another one |
| What a box holds | A link in one message and a password in another, in clear. No candidate data |
| Size, agent-set | 200 messages a box and 500 boxes; the oldest goes first |
| Wait | `api` waits 8 seconds for each post (agent-set). `slow` is 5 seconds, so a slow box still sends; a `down` box makes no link |

## Switches

| Thing | How |
|---|---|
| Start value | Environment, one per mock: `MOCK_SIGNIN_FAIL`, `MOCK_HR_FAIL`, `MOCK_MESSAGES_FAIL`, `AI_MOCK_FAIL`. Default `none` |
| Change while running | `POST /mock/switch {mock, mode}`. `GET /mock/switch` shows all four |
| Slow | 30 seconds for the AI (AI contract). 5 seconds for the others, agent-set |
| Reset | `POST /mock/reset` clears messages and sets every switch to its start value. The reset command calls it |

## Who can reach a mock

| Route | From the internet | Why |
|---|---|---|
| `GET /mock/messages` | Yes, through the proxy | The demo shows the two messages with no sign-in. Each browser reads only its own box, so a stranger cannot read the presenter's link or password (security design, question 5) |
| Everything else under `/mock/` | No. Inside the Docker network only. On a local start the port is also open on `localhost` for tests | A visitor must not flip a fail switch or post a message. Fail-switch tests run locally, not on the live site |

## Not mocked, because no must step calls it

| Outside system | Where it would come in |
|---|---|
| Job boards | A source is a label on the upload. Reading export files is should step 8 |
| The bank's risk committee channel, the handover to HR | Should step 10 |
| Silico's bench system, payroll | Named on screen as the next stage, not built (`DONE@d995f05` section 6) |
