// AI check 11: repeat work makes no AI call. The AI part is measured (repeat run, reuse after a reset); filter,
// re-sort, duplicate file and other-job fit are backend routes, so this stays a fail until they exist.
import { e2e, say } from './lib.mjs';
const x = e2e();
if (!x) { say(false, 'no e2e run stored'); process.exit(0); }
const ok = x.repeat.new_calls === 0 && x.repeat.new_usd === 0 && x.reuse_after_reset.new_calls === 0;
say(false, `ai part: repeat ${x.repeat.new_calls} calls, after reset ${x.reuse_after_reset.new_calls} (${ok ? 'ok' : 'BROKEN'}); filters wait for backend`);
