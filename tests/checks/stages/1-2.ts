import { mustIds, parseCriteria, filled } from '../lib.ts';
const ids = mustIds(); const c = parseCriteria();
const bad = /\b(tbd|todo|n\/a)\b|\?/i;
const real = (v: unknown): boolean => filled(v) && !bad.test(v) && /\d|\b(yes|no|all|none)\b/i.test(v);
const done = ids.filter(id => c[id] && filled(c[id].fields['proof']) && real(c[id].fields['pass line']) && filled(c[id].fields['pass line from'])).length;
console.log(`${done === ids.length ? 'PASS' : 'FAIL'} ${done} of ${ids.length} steps have a proof and a real pass line`);
