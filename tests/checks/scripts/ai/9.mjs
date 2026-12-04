// AI check 9: no request carries job text with CV text; the judge gets open criteria and picked lines only.
import { evalRun, e2e, say } from './lib.mjs';
const r = evalRun(); const x = e2e();
if (!r || !x) { say(false, 'no evaluation or e2e run stored'); process.exit(0); }
const both = r.request_scan.job_and_cv_together + x.leak_scan.job_and_cv_together;
say(both === 0, `requests with job text and CV text together: ${both} of ${r.request_scan.requests + x.leak_scan.requests}`);
