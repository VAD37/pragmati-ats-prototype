// AI check 3: every met or partly result has its page and quote, copied by code. The AI part stores line ids;
// the quote copy is the backend's score kind and screen.
import { evalRun, say } from './lib.ts';
import type { Pair, Verdict } from './lib.ts';
const r = evalRun();
const bare = r ? r.rows.flatMap((p: Pair) => p.verdicts).filter((v: Verdict) => ['met', 'partly'].includes(v.got) && !v.lines.length).length : '?';
say(false, `waits for backend quote copy; met or partly with no line id in the mock run: ${bare}`);
