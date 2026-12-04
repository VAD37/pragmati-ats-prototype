// AI check 16: every stored AI result names the prompt, model, tag-list and masking versions.
import { evalRun, e2e, say } from './lib.ts';
import type { Pair } from './lib.ts';
const r = evalRun(); const x = e2e();
if (!r || !x) { say(false, 'no evaluation or e2e run stored'); process.exit(0); }
const v = r.versions; const runOk = !!(v?.prompt?.read && v.tag_list && v.masking && v.rule && r.model);
const rowsOk = r.rows.every((p: Pair) => p.rule_version);
say(runOk && rowsOk && x.versions_missing.missing === 0,
  `stored facts missing a version: ${x.versions_missing.missing} of ${x.versions_missing.n}; eval run versions ${runOk && rowsOk ? 'ok' : 'missing'}`);
