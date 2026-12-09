Agent draft.

# Decision 007: a mock sign-in with our own sessions

4 Dec, architecture owner. Differs from data room 5.4, section 2.1 (the client's sign-in service with a second factor).

| | |
|---|---|
| Options | (a) A real sign-in service. (b) A mock that lists the seeded users, and real sessions in our database |
| Choice | (b) |
| Why | Sign-in is an outside system, and outside systems are mocked (`docs/working-agreements.md`; `DONE@d995f05` default 11). The site is public and anyone may use the seeded users (default 28). Everything after sign-in is real: the session, the idle limit (bank 15 minutes, Silico 30), the database role and row filters |
| Cost | No proof of who a user is. The demo sheet says so |
| How to undo | Replace the mock's two routes with the real service's. The session functions stay |
