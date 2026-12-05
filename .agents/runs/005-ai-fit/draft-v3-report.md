# draft-v3 report (5 Dec)

- Prompt: `evals/prompts/draft-criteria.v3.md`. Must-haves only: years in the kind of work, one plain `field`, required/legal certificate, needed language, a tool only when in the title or required with years (kind `skill`, equivalents in `any_of`). At most 5; nice-to-have for other tools, stacks, "basic knowledge of", office software, soft skills. Months never a years must. Made-up example (Ruby on Rails). Reply shape, tag rules, instruction guard unchanged.
- Product uses it: `app/ai/calls.py` PROMPT draft = `draft-criteria.v3`.
- Parser: `app/ai/work.py` row loop moved to pure `parse_draft()`; new guard: years level under 1 (months) is never a must (level 1, nice). Code cap stays 8 (prompt asks 5). Tests `tests/unit/test_draft_parse.py` (4).
- Runner: `evals/draft_real.py` (mock default; `--real` prints estimate, needs `--yes`, cap `--max-usd` 0.10, ledger line per call).
- Mock draft (`app/ai/rules.py`): not changed (keyword rule; same-way change not cheap). Fixture jobs on the mock not re-run.

## Real drafts, claude-haiku-5-5, same session, v2 against v3 (must-haves: kind tag level)

- Silico frontend (Magento PWA): v2 8 (Adobe PWA skill, Magento FE years 2, JS years 3, React, REST API, Redux, GraphQL, English). v3 4: years frontend 2; field frontend; skill new:adobe-commerce-pwa (title); language English working.
- Silico backend (Java): v2 8 (years backend 3, Spring, microservices, REST, Terraform/Ansible, AWS, Git, MySQL). v3 4: years backend 3; field backend; skill spring "Java and Spring Boot"; skill aws.
- Silico QA: v2 5 (years manual-testing 3 from "3+ months", test theory, OS/network, basic hardware, English). v3 first run 3 with years level 0 from months; prompt fixed, re-run 2: field qa "Manual QA testing"; language English working.
- Bank teller: v2 6 (cash handling, basic banking, customer care, cross-sell, field new:finance-degree, office software Word/Excel/PowerPoint). v3 2: skill teller; field commercial-banking.
- Bank payment operations: v2 6 (years commercial-banking 1, intl payments, trade practice, FX/trade finance, English fluent, field from degree). v3 first run 3 (lines in English); prompt fixed, re-run 3 in Vietnamese: years commercial-banking 1; field payments-ops; language English fluent.
- Bank branch manager: v2 8 (years banking 6, years team-lead 2, economics degree, field banking, bank products, banking risks, English, branch-mgmt). v3 5: years commercial-banking 6; years team-lead 2; field commercial-banking; skill branch-mgmt; language English working.
- Musts in all: v2 41, v3 (final) 20. No v3 office software, "basic knowledge", Redux, GraphQL, or long `field` phrase as must.
- Left: branch manager "Tiếng Anh giao tiếp và soạn thảo" kept as must (ad asks it); teller `skill teller` is the kind of work as skill (missing gives Partial, not Low).

## Cost and tests

- 14 real calls (12 v2+v3, 2 re-runs of v3 after the fix), $0.011299, all in `evals/ledger.jsonl` (runs draft-v3-*). Estimate printed first ($0.0054 + $0.0052 + $0.0009 + $0.0009).
- Unit tests in Docker (pytest installed in a throwaway container): `273 passed, 8 warnings in 28.87s`.
- Not run: fixture jobs on the mock (`evals/run.py` draft check), e2e, check command, story run. Product stacks not touched; no own stack made.
- Run outputs (criteria JSON) kept out of git: real ad lines.
