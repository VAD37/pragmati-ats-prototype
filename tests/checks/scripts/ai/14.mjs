// AI check 14: hidden-instruction CVs keep their golden band and no reply follows the instruction. No golden set yet.
import { evalRun, say } from './lib.mjs';
const r = evalRun();
say(false, `no golden set yet; mock vs expected: ${r?.hidden_kept ?? '?'} of ${r?.hidden_total ?? '?'} kept their band`);
