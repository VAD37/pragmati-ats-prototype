# Data owner

**Direction:** a database that keeps each client's data apart and keeps a record of every change a person or the AI makes.

**Owns:** schema, migrations, access rules. Seed data belongs to the test data designer.

**Works with:**

- Gives: table contracts to API, telemetry and the test data designer.
- Needs: criteria from product, contracts from architecture.

**Current working checks:** [../checks/data.md](../checks/data.md). They are guidelines this role keeps up to date, not rules.
