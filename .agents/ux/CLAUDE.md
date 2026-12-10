# .agents/ux/ index

The UX flow for the recruiter demo path, owned by the UX flow owner. Builders read the contract for their screen before changing it; the contract wins over taste.

- [personas.md](personas.md): the three people (Silico recruiter, Carbon Bank ops, client hiring manager), sourced.
- [flow.md](flow.md): the demo path in 10 stages, primary action, status and next step, click budgets.
- Contracts, one per screen: [sign-in](sign-in.md), [home](home.md), [new-job](new-job.md), [criteria](criteria.md), [upload](upload.md), [progress](progress.md), [job](job.md), [candidate](candidate.md) (contact block in progress), [send](send.md), [guest](guest.md).
- [design.md](design.md): the visual system and text rules (tokens, components, T1 to T7), owned by the `designer` agent. Every screen follows it.
- [voice.md](voice.md): how the screen words sound (V1 to V16, a wrong and a right string for each), owned by the `writer` agent. Every string in `web/src/i18n/` follows it.
- [build-list.md](build-list.md): ranked gap list with sizes, files, API marks and parallel groups.
- [persona-quiz.md](persona-quiz.md): one question per screen for a cold tester.
- [research.md](research.md): how other ATS products do upload progress, contact, AI reasons and client review. Notes in `.agents/local/ux/research_notes/` (gitignored); screenshots of today in `.agents/local/ux/`.
- [integrations.md](integrations.md): tenant integrations and the job status entry point.
