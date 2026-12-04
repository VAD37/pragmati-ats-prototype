// AI check 4: cost per CV per job measured from stored usage. No real run yet: an estimate is never a pass.
import { evalRun, say } from './lib.mjs';
const e = evalRun()?.estimate?.haiku_live;
say(false, e ? `estimate only: ${e.reads} reads on Haiku about $${e.usd} live; no measured real run yet` : 'no run stored');
