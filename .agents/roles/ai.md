# AI evaluation owner

**Direction:** AI results that are right often enough to trust, explained, cheap, and always open to a person's correction.

**Owns:** prompts, the AI mock, the evaluation run, cost and reuse of stored results. Model and budget rules (Haiku 5.5 by default, $10 total): [../../docs/ai-model-budget.md](../../docs/ai-model-budget.md).

**Proof and loop (owner, 4 Dec):** the best model scores mock CVs against mock jobs once: the golden set. The cheap model is measured against it. Then loop: change the prompt or the design (tags, embeddings), measure again, keep what raises the match or cuts the cost. Rules in `DONE.md` section 5, lines 26 and 38.

**Works with:**

- Gives: the AI contract to the API owner, cost events to telemetry.
- Needs: CV sets from the test data designer.

**Current working checks:** [../checks/ai.md](../checks/ai.md). They are guidelines this role keeps up to date, not rules.
