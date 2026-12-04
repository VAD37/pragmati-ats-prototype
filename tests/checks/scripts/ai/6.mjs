// AI check 6: AI down, slow or at the budget: work kept, refused call $0. The AI part is measured end to end
// (evals/e2e.py); the product's plain line and the by-hand path are screens (backend, UI), so this stays a fail.
import { e2e, say } from './lib.mjs';
const r = e2e();
if (!r) { say(false, 'no e2e run stored (evals/runs/e2e-latest.json)'); process.exit(0); }
const s = r.switches || {};
const ai = r.budget_zero?.work?.last_error_code === 'ai_budget_reached' && r.budget_zero?.calls_made === 0
  && r.budget_zero?.usage?.cost_usd === 0 && s.down?.work?.state === 'ready' && s.down_then_back?.[0]?.outcome === 'ok'
  && s.slow?.work?.state === 'done' && s.malformed?.work?.last_error_code === 'ai_reply_malformed';
say(false, `ai part ${ai ? 'ok' : 'BROKEN'} (budget $0, down, slow, malformed); plain line and by-hand path wait for UI`);
