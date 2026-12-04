# Working checks: AI evaluation owner

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup. Not yet tested against the real work.

## Checks

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | The 30 data-room test cases pass: score inside the expected range and the right band | Evaluation run. Report passes out of 30, next to the old model's result recorded in the same file | data-room sandbox, AI kit |
| 2 | Long CVs are read in full. A fact on a late page is found | Test CVs with the key fact on the last page. Found: all | data room 3.2 and 5.4, section 5 |
| 3 | Every AI explanation has three parts: the claim, the page it came from, and what is missing | Check every stored explanation. Missing a part: 0 | data room 3.3, section 5.2 |
| 4 | An evaluation costs $0.08 or less. A filter change reuses stored results at least 85 times in 100 | Computed from stored events | data room 5.4, section 4.2 |
| 5 | The AI only suggests. A person confirms before anything is shared or sent, and can change any AI result | Try to share without confirming. Refused | owner, data-room sandbox safety rules, section 4 |
| 6 | When the AI is down or slow, the product says so, keeps the work, and the recruiter can carry on by hand | Switch the mock to fail. Run each flow | data-room sandbox, safety rules |
| 7 | Mock and real AI share one contract. Switching is a setting. The mock's answers come from the 30 test cases | Contract test on both | general |

## Watch for

- A mock that always returns the easy answer.
- Cost claimed from a formula instead of from stored events.
- Scores worded as certain.
