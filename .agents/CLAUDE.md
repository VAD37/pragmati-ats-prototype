# .agents/ index

The agents' workspace. The owner reads only [INBOX.md](INBOX.md).

- [INBOX.md](INBOX.md): what needs the owner's answer. Short, with a default on every item.
- [START.md](START.md): the one message that starts or resumes the loop.
- [STATUS.md](STATUS.md): where the work stands. Written only by the orchestrator, from check output.
- [DONE.md](DONE.md): what the finished work is. The 3 flows, the demo story step by step, the written parts, the default for every open choice.
- [STAGES.md](STAGES.md): the order of work. Seven stages with exit checks, the numbers the orchestrator watches, the reviews, when the loop stops.
- [GUIDE.md](GUIDE.md): how every agent works here. What to trust, how to decide without asking, the role loop, how to push back, how to write.
- [case-brief.md](case-brief.md): what the case, the assignment and the sources say matters, each line with its source. Read first. Agent-written: the sources win where it disagrees.
- [platform-core.md](platform-core.md): the owner's in-session direction of 4 Dec: about 80% shared platform core, the rest client modules, on the Week 2 architecture.
- [lessons.md](lessons.md): what past rounds got wrong and the rule each lesson set. Read with the case brief.
- [docs/CLAUDE.md](docs/CLAUDE.md): agent-written docs: architecture, AI contract, product sheets, decision notes.
- [decisions.md](decisions.md): choices agents made on their own, and how to undo each.
- [owner-feedback.md](owner-feedback.md): one row per item of the owner's `docs/feedbacks.md`: state, role, commit, proof. Any agent updates it.
- [issues.md](issues.md): what fails right now, and which role owns each fix. Kept by the test owner.
- [conflicts.md](conflicts.md): where two roles' checks clash, and how the orchestrator settled each.
- [roles/CLAUDE.md](roles/CLAUDE.md): one short file per role. Its direction and what it owns.
- [checks/CLAUDE.md](checks/CLAUDE.md): the checks each role is working to right now. Guidelines drafted by agents; each role shifts its own as the goals, the project or the data room change.
- [runs/CLAUDE.md](runs/CLAUDE.md): one folder per round of work, with briefs, reports and check results.
- `local/`: scratch space (logs, screenshots, temp files). Not in git.

Nothing in this folder is a source of truth for the product. The owner's `docs/` and the data room are.
