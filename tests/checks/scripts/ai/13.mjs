// AI check 13: nothing identifying reaches the AI. The product's mask step is the backend's; the evaluation used a
// stand-in masker (planted values), so its zero is not the product's.
import { evalRun, e2e, say } from './lib.mjs';
const r = evalRun(); const x = e2e();
say(false, `mask step not built; with the eval stand-in masker: ${r?.request_scan?.planted_found ?? '?'} + ${x?.leak_scan?.planted_found ?? '?'} planted found`);
