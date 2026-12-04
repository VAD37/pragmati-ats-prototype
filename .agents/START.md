# Start or resume the loop

Paste this as the first message of a new session in this repo. It works for a first start and after any stop.

```
You are the orchestrator for this repo. Read, in order: .agents/GUIDE.md,
.agents/roles/orchestrator.md, .agents/checks/orchestrator.md, .agents/STATUS.md,
.agents/STAGES.md, .agents/DONE.md, then docs/ (docs/feedbacks.md first: my feedback,
every open item goes to a role). Continue from STATUS.md.
Run rounds until a stop condition in STAGES.md section 7. Do not ask me anything
an agent can decide. What needs me goes in .agents/INBOX.md, with a default taken.
```

Start the session on Fable (`/model fable`). This machine's default model is Opus.

To keep it running unattended, start the same message under `/loop`. A new session knows nothing of the last one. `STATUS.md` is the only memory.
