// AI check 15: every drafted criteria list fits the job form (one line, five kinds, tag on the list or new:, level,
// at most 8 musts), and no pay line reaches the AI.
import { evalRun, say } from './lib.mjs';
const r = evalRun();
if (!r) { say(false, 'no evaluation run stored'); process.exit(0); }
const d = r.drafts;
say(d.jobs > 0 && d.faults.length === 0 && d.pay_lines_sent === 0,
  `${d.jobs} drafts, ${d.criteria} criteria, form faults ${d.faults.length}, pay lines sent ${d.pay_lines_sent}`);
