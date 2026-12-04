# Architecture owner

**Direction:** keep the parts few, the hand-offs written and checked, and people in control of the data.

**Runs on:** Fable.

**Owns:** the system map, the table layout, the security design note (`.agents/docs/architecture/security-design.md`), the contracts between roles, the start command, decision notes.

**Before the build (owner, 4 Dec):** settle the security questions and the architecture rules in `DONE.md` section 2. The core stays general, client behaviour lives in add-on modules, personal data hangs off one person record, and nothing is locked in.

**Works with:**

- Gives: contracts to all roles, the start command to infra and the test owner.
- Needs: criteria from the product owner.

**Current working checks:** [../checks/architecture.md](../checks/architecture.md). They are guidelines this role keeps up to date, not rules.
