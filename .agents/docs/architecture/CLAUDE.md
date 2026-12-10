Agent draft.

# .agents/docs/architecture/ index

Written by the architecture owner. The contracts every builder codes against. Decision notes are in [../decisions/](../decisions/CLAUDE.md).

- [system-map.md](system-map.md): every part, what it talks to, which are mocks, memory per part, what might not fit on the node, how a run moves, the folders and who builds in each, the start and reset commands, how a commit reaches the live site.
- [tables.md](tables.md): the table layout, the database roles and row filters, the functions, where each architecture rule is met.
- [security-design.md](security-design.md): the nine security answers, each with a mechanism and a test; the paper walk of erasing a person.
- [api.md](api.md): one row per route for all 23 must steps; shapes for slice A.
- [events.md](events.md): every stored event, its fields, and the must step that writes it.
- [mocks.md](mocks.md): each mock, its contract and its fail switch.
- [vision.md](vision.md): the owner's three Week 2 pictures (in `vision/`), a box-by-box comparison with this build, the 80% rule, and what changes because of it.
- [Crash recovery](crash-recovery.md) records the outcome at each processing stage and the local restore drill.
