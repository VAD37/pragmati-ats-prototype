# tests/checks/steps/ index

`<step id>.ts`: one story script per must step (`1` to `18`, `P1` to `P5`). Each is two lines that call `_story.ts`, which reads `.agents/local/stories/results.json` (written by `node tests/story/run.ts <base URL>`, see [../../story/CLAUDE.md](../../story/CLAUDE.md)): the step passes only when its newest row is PASS for both Carbon Bank and Silico. No row, no file or a failed row is FAIL, with the first reason. A step passes when its script passes and no check that guards it fails. Format: see [../CLAUDE.md](../CLAUDE.md).
