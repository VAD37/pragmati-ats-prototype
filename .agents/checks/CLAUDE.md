# .agents/checks/ index

One file per role: the checks that role is working to right now.

These are guidelines drafted by agents, not rules. Each role keeps its own file up to date and rewrites it when the goals, the project or the data room change. Every change is logged in `../decisions.md`. How: `../GUIDE.md`, section 3.

Each check names where it comes from (a data-room document, the owner, or "general"), so a change in that source shows which checks to look at again.

- [orchestrator.md](orchestrator.md), [product.md](product.md), [architecture.md](architecture.md), [data.md](data.md), [api.md](api.md), [ui.md](ui.md), [ai.md](ai.md), [test-data.md](test-data.md)
- [telemetry.md](telemetry.md), [infra.md](infra.md)
- [test.md](test.md), [security.md](security.md), [reviewer.md](reviewer.md), [user-tester.md](user-tester.md)
- [demo.md](demo.md)
- [gates.md](gates.md): the four gates. The source drift check, the validator check and the production review run on every role's work before it is committed; the assignment check (what Artifacts 10 to 12 ask for, proved by runs and examples) runs at a stage exit, before the clinic and before the submission. Owner-set; no role rewrites it.
