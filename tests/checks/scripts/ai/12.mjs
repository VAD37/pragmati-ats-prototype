// AI check 12: facts reused across jobs; a criterion never asked about shows not checked. A second job over the same
// CVs needs the backend's score kind and runs; the rule itself is app/ai/scoring.py.
import { e2e, say } from './lib.mjs';
const nc = e2e()?.steps?.score_1?.results?.includes('not_checked');
say(false, `second-job run waits for backend score kind; not_checked shown before the judge: ${!!nc}`);
