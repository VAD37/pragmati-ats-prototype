# .agents/roles/ index

One short file per role: its direction, what it owns and who it works with. Direction only, no instructions.

Every role is a loop that owns its stake. It plans, has the plan tested by outside questions, builds, checks, and pushes back. See `../GUIDE.md`, sections 3 and 4.

The checks each role works to are in [../checks/](../checks/CLAUDE.md). They are guidelines the role itself keeps up to date.

- [orchestrator.md](orchestrator.md): runs the rounds, keeps status and inbox, picks the model for each job. One at a time.

**Build**

- [product.md](product.md): the flows, who they serve and the testable criteria.
- [architecture.md](architecture.md): the parts, the contracts and schema checks between steps, people in control of the data.
- [data.md](data.md): database, isolation between clients, history of every change.
- [api.md](api.md): back end, speed, failure handling, mocks, duplicates.
- [ui.md](ui.md): screens people can use, visual design, screen text.
- [ai.md](ai.md): AI results, explanations, cost, the AI mock.
- [test-data.md](test-data.md): scenarios for every use case, the CV set, seed data, expected results.

**Measure and ship**

- [telemetry.md](telemetry.md): stored events and the numbers computed from them.
- [infra.md](infra.md): the live site, deploys, rollback, reset.

**Check cold** (never see the builders' notes, never fix)

- [test.md](test.md): end-to-end tests, the check command, the issue list.
- [security.md](security.md): tries to see, change or leak what a user should not.
- [reviewer.md](reviewer.md): plain words, true claims, each user type and decision-maker walked through.
- [user-tester.md](user-tester.md): walks each real task in a headless browser as each user type; counts clicks, mouse trips, scrolls and anything that moves on screen.

**Story**

- [demo.md](demo.md): the demo story, the validation plan, the feedback log.
- [delivery.md](delivery.md): the Week 3 delivery: the ledger of what is handed in and the one page that holds Artifacts 10 to 12 (owner, 5 Dec).
