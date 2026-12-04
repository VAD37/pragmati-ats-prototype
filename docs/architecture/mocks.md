Agent draft.

# Mocks

Round 001, 4 Dec. Only systems outside the product are mocked (`docs/working-agreements.md`). The front end, the back end, the database and the guest link are real.

All four mocks run in one part, `mocks`, from the same image as the back end (`app/mocks/`). They keep their state in memory. The reset clears it. A restart clears it too.

## The mocks

| Mock | Stands for | Called by | Contract | Fail switch | When it fails, the product |
|---|---|---|---|---|---|
| Sign-in | The client's sign-in service (data room 5.4, 2.1) | api | `GET /mock/idp/users` returns the seeded users: `code`, `name`, `client`, `role`. `POST /mock/idp/assert {user_code}` returns the same for one user, or 404 | `down`, `slow` | Says "Sign-in is not answering. Try again." People already signed in carry on |
| HR positions | Carbon Bank's HR system | api, the bank module | `GET /mock/hr/positions` returns budgeted positions: `id`, `title`, `unit_code`, `pay_band`. `GET /mock/hr/positions/{id}` returns one, or 404 | `down`, `slow` | Keeps the job as a draft and says "The HR system is not answering. The job is saved. Confirm it later." Silico never calls it |
| Message box | Mail or text to a person with no account | jobs | `POST /mock/messages {to, kind, body}`, `kind` is `link` or `password`; returns `id`. `GET /mock/messages` lists them, newest first | `down`, `slow` | Shows the link as "not sent yet" on the Waiting list and tries again, 3 times |
| AI | The AI provider | ai | `POST /mock/ai/v1/messages`, the same request and reply shape as the real call (AI contract, sections 4 and 4.5). A recorded reply when one matches, else the keyword rules. Usage comes back with model `mock` and cost $0 | `down`, `slow`, `budget`, `malformed` | Down or slow: the run shows "waiting for the AI" and tries again. Budget: the call is refused at $0 and the recruiter carries on by hand. Malformed: that one CV fails with a plain message |

The AI mock's rules and recorded replies are the AI owner's (`docs/ai/ai-contract.md`, section 4.5; `evals/spike/out/`). `AI_MODE=mock` points `ai` at this mock. `AI_MODE=real` points it at the provider. Both replies pass the same schema check.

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
| `GET /mock/messages` | Yes, through the proxy | The demo shows the two messages. On the public site anyone can read them, so anyone can open a demo link (security design, question 5) |
| Everything else under `/mock/` | No. Inside the Docker network only. On a local start the port is also open on `localhost` for tests | A visitor must not flip a fail switch or post a message. Fail-switch tests run locally, not on the live site |

## Not mocked, because no must step calls it

| Outside system | Where it would come in |
|---|---|
| Job boards | A source is a label on the upload. Reading export files is should step 8 |
| The bank's risk committee channel, the handover to HR | Should step 10 |
| Silico's bench system, payroll | Named on screen as the next stage, not built (`DONE.md` section 6) |
