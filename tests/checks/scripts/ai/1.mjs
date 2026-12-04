// AI check 1: the cheap model's band against the golden set. No golden set yet: fail, with the mock's numbers.
import { evalRun, say, pct } from './lib.mjs';
const r = evalRun();
if (!r) say(false, 'no evaluation run stored (evals/runs/latest-mock.json)');
else say(false, `no golden set yet; mock vs expected: same ${pct(r.same_band, r.pairs)}, within one ${pct(r.within_one, r.pairs)}`);
