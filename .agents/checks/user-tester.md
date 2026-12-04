# Working checks: User tester

Guidelines drafted by agents. They are not rules and they are expected to shift. This role rewrites them when the goals, the project or the data room change (`../GUIDE.md`, section 3).

Last reviewed: round 0, at setup, from the owner's messages of 4 Dec: "validate the real workflow of a real user, so they do not click too much or move stuff everywhere", then "headless or full mock browser run; our app is local test anyway". Not yet tested against the real work. The runner passes its self-test (`tests/ux/selftest.mjs`).

## Checks

All numbers come from `tests/ux/walk.mjs`: headless Chromium, 1366 by 768, zoom 100%, against the app running locally from a clean reset. The runner prints each check below as pass, FAIL or n/a. Checks 1, 3 and 9 also need the agent's cold walk.

| # | Check | How it is measured | From |
|---|---|---|---|
| 1 | Each user type finishes each of its tasks cold, using only what is on screen | One cold walk per task and client. Finished: all. Points of doubt: 0 | data room 3.2, owner |
| 2 | Clicks per task stay within the budget below and never go up between rounds | Probe `clicks`, cold walk. Over budget: 0. Up since last round: 0 | owner |
| 3 | A new user finds the short path. Cold clicks are at most 2 more than the shortest path | Cold walk, then a shortest-path walk of the same task. Gap over 2: 0 | general |
| 4 | Nothing moves while the user works. Worst layout shift per screen 0.1 or less. No control moves in the half second before it is clicked | Probe `worstLayoutShift` and `shiftUnderPointer`. Over: 0 | general (web vitals "good" level), owner |
| 5 | Controls stay where the user learned them. The same control on the same screen sits within 8 px of last round's place. Each step's main action sits in the same part of the screen across a flow | Probe `ux.layout()` per main screen, compared with last round's file. Moves with no line in `decisions.md`: 0 | owner |
| 6 | Mouse trips are short. At most 1 jump over 600 px between two clicks in a row, per step. Pointer travel per task never goes up between rounds | Probe `longJumps` and `pointerTravelPx` | general (Fitts's law) |
| 7 | Each step's main action shows without scrolling. At most 1 scroll per step, for lists up to 50 rows | Screenshot at load, probe `scrollGestures` | data room 3.2 (bank thin clients) |
| 8 | No wasted moves. Dead clicks 0, back or forward 0, browser pop-ups 0, new tabs 0, screens per step 2 or fewer | Probe `deadClicks`, `backForward`, `nativeDialogs`, `newTabs`, `screens` | data room 3.2 (one tab), general |
| 9 | A walk gives the same numbers twice. Clicks within 1, screens equal | Walk one task per round twice, with a fresh agent | general |
| 10 | One look. On each screen of a task, the persona names the most important thing it wants to do now. The screen shows everything needed for that, with no click, scroll or second tab | Cold walk with a screenshot per screen. Screens that fail: 0. Each fail names the missing item and goes to the UI owner, or to the product owner | owner, 4 Dec |

## Effort budgets

Agent default, round 0, rekeyed to the step numbers of the fourth `DONE.md` on 4 Dec. Clicks only. Typing does not count, but the click that opens a file picker or a text box does. A budget only goes down: when a shortest-path walk beats it, the budget drops to that number, logged in `decisions.md`. It goes up only when the product owner's criteria add a step, logged with the criterion.

| Step (`DONE.md` section 3) | User type | Task in the user's words | Budget |
|---|---|---|---|
| 1 | Recruiter | "Add the new job." | 5 |
| 2 | Recruiter | "Put these CVs into the system for this job, and say where they came from." One batch | 5 |
| 3 | Recruiter | "See which CVs were repeats. This merge is wrong; split it." | 0 to see, 3 to split |
| 5 | Recruiter | "Find the best people for this job." | 4 |
| 7 | Recruiter | "Narrow the list down." Five changes | 1 each |
| 9 | Recruiter | "Move this person up and say why. Turn this one down and say why." | 3 each |
| 10 | Recruiter | "Write a note on this person and tag them. Show me everyone with that tag." | 3 for the note and tag, 2 to filter |
| 11 | Branch manager, EU-pod recruiter | "Look for this person." (one they should not see) | 2 |
| 12 | Recruiter | "Put these 5 on the shortlist and hide who they are." | 7 |
| 13 | Recruiter | "Send the shortlist to the reviewer." | 4 |
| 14 | Reviewer with no account | "Open the link. Say yes, hold or no for each person." 5 people | 1 per person, plus 3 |
| 16 | Recruiter | "Act on the answers." | 1, plus 1 per person moved |
| 17 | Admin | "This person asked to be erased." | 4 |
| 18 | Recruiter | "What needs me today?" | 0: it is on the home page |
| 6, 8, P1 to P3, P5 | Presenter | "Show the cost. Show how good the AI is. Show what happened. Show the numbers. Start again." | 2 each |
| P4 | Presenter | "Put 1,000 CVs in." | 4 |

Steps 4 and 15 have no task to walk: the product does step 4 by itself, and step 15 is a refusal.

## How a walk runs

Usage, options and the path file format: `tests/ux/CLAUDE.md`.

1. Start the app locally from a clean reset. Run `npm run selftest` in `tests/ux`. If it fails, fix the runner before any walk.
2. **Cold walk** (checks 1 and 3). Brief: the user type, the client and the goal in the user's words. Nothing else. Build the path file one action at a time: run it with `--shot --reset`, look at the end screenshot and the controls on screen, add the next action. Decide from the screenshot only. Every hesitation is a `doubt` action.
3. **Shortest walk.** Write `<name>.short.json` with the fewest clicks you can now find. Put its click count in `shortest` in the cold file.
4. **Every round** (checks 2 and 4 to 8): run every path file with `--out local/user-tester/<round> --prev local/user-tester/<last round>`. No agent needed; the test owner's check command can call it.
5. **Check 9:** run one path file twice, with a fresh agent writing the second cold walk.
6. A path file that stops finishing because a screen changed is a finding, not a file to fix quietly. Report it, then walk that task cold again.

Only the local app, only synthetic data. If a run fails 2 or 3 times for a reason outside the product, mark it "blocked", say why, and move on. Never retry in a loop.

## Report format

The runner's output, then one row per walk: step, user type, client, finished, clicks (cold, shortest, budget), pointer travel, long jumps, scrolls, screens, dead clicks, worst shift, moved under pointer, pop-ups, new tabs, points of doubt. Then one line per fail: screen, step, what was measured against what was allowed, the screenshot or video, check number, suggested owning role (mostly UI). Then the pass count per check.

## Watch for

- Knowing too much. No `goto` after the start, no route names, no reading the page code to find a control the user cannot see. Find controls by what is on screen: role and name, label, text. A `css` locator means the control has no visible name; report it.
- A path file edited to match a changed screen hides the change from checks 2 and 5. Walk it cold again instead.
- A browser pop-up (`alert`, `confirm`) is answered and counted by the probe. Any count above 0 is a fail, not a workaround.
- A headless pass is not a real person. Fonts and timing can differ from the users' machines; the reviewer's walks and the clinic stay the proof.
- Cutting a budget to match the product instead of the user.
