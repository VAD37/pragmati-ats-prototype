# Working checks: Product owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Every flow names its user, the steps today, the steps after, and what happens when a step fails | Count flows missing any of the four. Target 0 | general |
| 2 | Every criterion is one "given, when, then" sentence with a test behind it | Count criteria with no test. Target 0 | general |
| 3 | Every number points to a data-room file and section, or is marked "unknown" with a range | Count numbers with neither. Target 0 | owner |
| 4 | Every feature traces to a pain or a rule written in the data room | Count features with no source. Target 0 | owner |

## Watch for

- Features nobody in the data room asked for.
- Criteria that need a person's opinion to judge ("easy to use").
- A flow written for one client and assumed to fit the other. The two clients are set up differently (data room 5.4, section 1).
