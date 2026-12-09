Agent draft.

# .agents/docs/delivery/ index

The Week 3 delivery: what is handed in on Sun 6 Dec (Artifacts 10, 11, 12 and the Clinic Change Log), kept by the delivery owner (the old delivery role (git d995f05)).

- [ledger.md](ledger.md): one row per thing the assignment asks for: where it sits, its state (proved, written not proved, failing, missing, left out), its proof and who closes the gap. The plan line (outcome.md Check 1) is at the top.
- `site/`: the one page and its sources, in the shape of the course site's v2 builder, so the owner can add them to the course site unchanged.
  - `00-overview.md`, `10-prototype.md`, `11-validation.md`, `12-telemetry.md`, `90-source.md`: the page sources. Front matter as v2 (`tab`, `id`, `status`, `lint`), after the `Agent draft.` line.
  - `img/`: screenshots of the live site (JPEG, under 120 KB each, synthetic data), embedded in the page.
  - `build.py`: a copy of `sources/reports/fde-proposal/v2/build.py` cut to these files. Adds: Source rows get `#ref-SR-NN` ids; images are embedded as data URIs; the lint also flags flow codes, number-check codes, source codes and routes in the prose.
  - `site-template.html`: a copy of v2's template; only the title, brand line and the Source row selector differ.
  - `index.html`: **generated, never edit by hand.**

**Rebuild** from the repo root: `uv run .agents/docs/delivery/site/build.py`. It prints the page count, every `#link` that does not resolve and every prose warning. Done means 0 unresolved and 0 warnings.

**Rules.** Every number on a page links to its Source row: `[46 days](#ref-SR-01)`. A new number gets a new row in `90-source.md` first. A claim that the prototype does something takes its proof from gate 4 (git d995f05 runs/003-build-all/gate4-r2.md, live at 6572cf6, and the narrow reruns git d995f05 gate4-r3.md at 891388e and git d995f05 gate4-r4.md at 60ba881 where they reran a check; the first run git d995f05 gate4.md at efead90 only where not rerun) and names the commit it was checked at; a fix made after that commit is "fixed, not yet re-proved". Not published: the owner reviews the page, then the orchestrator publishes it.
