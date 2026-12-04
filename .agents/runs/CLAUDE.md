# .agents/runs/ index

One folder per round, named `NNN-short-name` (for example `001-flows-and-criteria`).

Each round folder holds:

- `plan.md`: the round's goal, the roles started, and which files each may edit. Written by the orchestrator.
- `<role>-brief.md`: what one agent must do. Copy [_brief-template.md](_brief-template.md).
- `<role>-plan.md`: the role's plan, its outside questions and the answers. Copy [_plan-template.md](_plan-template.md).
- `<role>-report.md`: what that agent did. Copy [_report-template.md](_report-template.md).
- `checks.md`: check output after the round. `STATUS.md` is filled from this file.

Rounds so far: `000-flow-triage` (flow scores, a cold review, CV sources). It ran before the templates, so it has no briefs and no `checks.md`.

`001-contract`: stage 1, first half. Product, architecture, AI evaluation and test: flows and criteria, stack and security design, AI contract, check command.
