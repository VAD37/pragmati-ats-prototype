# Brief: test, round 001

**Goal:** one command prints one line per check, for every role and for the current stage's exit lines. A check with nothing behind it prints as a fail.

**Read first:** `.agents/GUIDE.md`, `.agents/roles/test.md`, `.agents/checks/test.md`, `.agents/runs/001-contract/plan.md`, then:
- `.agents/STAGES.md` (sections 2, 4 and 6) and `.agents/STATUS.md` (the scoreboard the output must fill)
- Every file in `.agents/checks/` (the checks the command lists)
- `.agents/DONE.md` section 3 (the 23 must steps)
- `tests/CLAUDE.md` and `tests/ux/CLAUDE.md` (the user tester's walk, which prints its own checks)

**Your files:**
- `tests/checks/` and everything under it, with its `CLAUDE.md` index
- `tests/CLAUDE.md` (add one index line)
- `.agents/checks/test.md`
- `.agents/issues.md`
- `.agents/runs/001-contract/test-plan.md` and `test-report.md`

**Do not touch:** `docs/`, `sources/`, other roles' checks files, `tests/ux/` (the user tester's), `.agents/STATUS.md`, `.agents/decisions.md`.

**What changed since your last round:** everything. Your checks date from round 0. `DONE.md` now has 23 must steps with new numbers. A user tester role with 10 checks was added. Stage 1 gained exit lines (`STAGES.md`). Bring the checks up to date first.

**What to build:**

1. The command. It reads the check tables in `.agents/checks/*.md`, so a role that adds, drops or rewrites a check changes the output with no edit to the command. For each check it runs the script registered for it, if one exists. No script: the line says fail, missing. Other roles' checks files are read, never written.
2. One line per check: group, role, check number, pass or fail or parked, the must steps it guards if the checks file says, and a few words of why.
3. A stage group: one line per exit line of the current stage in `STAGES.md` section 2. This round, write the scripts for the stage 1 lines that files alone can prove: the sheets exist; `.agents/docs/product/criteria.md` has 23 steps with every field (shape in `plan.md`, hand-off 1); every proof has a pass line; the security design note exists; each checks file names the must steps it guards or says none. The rest print fail, missing.
4. A summary that fills the `STATUS.md` scoreboard with no hand editing: checks, pass, fail and parked per role, plus must steps passing and exit lines true.
5. A place for other roles to register a script for one of their checks, described in `tests/checks/CLAUDE.md` in a few lines.
6. `issues.md`: one line for each failing stage 1 exit line, with its owner role.

The other three roles are writing their files while you build. A file that is not there yet is a fail, not an error. The command must never crash on a missing or half-written file.

**Done when:**
- Test check 2 passes: run the command, paste the full output in your report.
- Run it three times with no change in between. The output is the same each time.
- Delete or rename one registered script, run again: that check prints fail, missing. Put it back.
- The command needs no service, no Docker and no network to print its lines. Node is on this machine; Python 3.11 is not.

**Step:** given in the message that starts you: plan, settle, or build (guide, section 3).

**If stuck:** use the stuck rule in the guide. Do not wait for a person.

**If this brief would break one of your checks:** push back in your report (guide, section 4). Do not quietly comply.

**Report to:** `.agents/runs/001-contract/test-report.md`. Put there, not in other files: decisions made, checks shifted, and what you need from other roles.
