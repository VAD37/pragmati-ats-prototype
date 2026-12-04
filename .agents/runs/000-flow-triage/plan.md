# Round 000: flow triage

Started 4 Dec by the orchestration maintainer, on the owner's instruction: "some subagents must triage and review the impact and effort matrix".

**Goal:** score all 20 flows of the Session 6 handout, place each on the deck's impact and effort matrix (page 8), and name 3 picks in the deck's shape (page 6): one shared anchor, one Carbon Bank priority, one Silico priority.

**Why a new pass:** `DONE.md` scored the 10 paired stages and picked three shared stages. That is six or seven flows, not three, and it skipped the matrix. Earlier work exists and is reused: `sources/research-notes/session6-fix-matrix/` (per-client matrices, 3 Dec, never merged, security left out) and the Week 2 scoreboard.

**Impact score, 1 to 5 each (owner's order, 4 Dec; weights are an agent default):** AI cost and AI proof 35. Hours and outside tools 30. Security decision-makers 20. Shared leverage 15.

**Effort, 1 to 5:** a real full-stack slice in about two days of agent work.

| Agent | Model | Sees | Writes |
|---|---|---|---|
| Carbon Bank triage | Sonnet | Sources only. Not `DONE.md` | `carbon-report.md` |
| Silico triage | Sonnet | Sources only. Not `DONE.md` | `silico-report.md` |
| Cold review | Opus | The two reports and the sources. Not `DONE.md`, not this plan's "why" | `review-report.md` |

The maintainer then writes the picks into `DONE.md`.
