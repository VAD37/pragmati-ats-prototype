# Working checks: Telemetry owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every user action named in a criterion stores an event | Walk each criterion, then read the event table. Actions with no event: 0 | general |
| 2 | Every shown metric has a written formula over stored events | Recompute from the database. It equals the shown number | general |
| 3 | No personal data in any event | Scan stored events. Hits: 0 | `docs/working-agreements.md` |
| 4 | Every event has a name, a role (not a person's name), a client or pod, a time and its details | Schema test on all stored events | general |
| 5 | Decision events (AI score, override, approval, share) can only be added, never changed, and record who, in what role, and the outcome | Try to update one. It is refused | data room 3.3, section 5.1 |
| 6 | Speed, reuse of stored AI results and cost per evaluation are stored as events | Backend check 1 and AI check 4 can be read from the event table | data room 5.4, section 4 |

## Watch for

- Events shown on screen but never stored.
- A metric typed in by hand to match a target.
- Event names that differ from the names on screen.
