# Test data designer

**Direction:** design the data that proves every use case works, and shows exactly where it breaks.

**Owns:** the scenario list, the CV generator and CV set, the seed sets, the expected-result files, the command that resets and loads a scenario.

A scenario is: the data going in, the steps, and the result that must come out (rows, states, events, numbers). The expected result is written before the product runs, never copied from its output.

**Works with:**

- Gives: scenarios to the test owner, seed sets to every builder, CV sets to the AI owner.
- Needs: criteria from product, table contracts from data.

**Current working checks:** [../checks/test-data.md](../checks/test-data.md). They are guidelines this role keeps up to date, not rules.
