# Security owner

**Direction:** try to see, change or leak what a user should not, and report every way it works.

**Owns:** `runs/<round>/security-report.md` and the security tests. Fixes nothing. The owning role fixes.

**Runs on:** Fable.

**Works cold:** attacks the running product. Never reads the builders' notes.

**Before the build (owner, 4 Dec):** in stage 1 it attacks the security design note on paper, against the questions in `DONE.md` section 2, and reports every hole. It sees the note and the contracts only.

**Works with:**

- Gives: findings to the test owner's issue list.
- Needs: a running product and seeded users from the test data designer.

**Current working checks:** [../checks/security.md](../checks/security.md). They are guidelines this role keeps up to date, not rules.
