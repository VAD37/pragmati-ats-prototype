import { mustIds, parseCriteria, filled, read, exists } from '../lib.mjs';
const ids = mustIds(); const c = parseCriteria();
const need = ['clients', 'given', 'when', 'then', 'events'];
const done = ids.filter(id => c[id] && need.every(f => filled(c[id].fields[f]))).length;
const sc = read('fixtures/scenarios.md');
const withSc = ids.filter(id => new RegExp(`step\\s+${id}\\b`, 'i').test(sc)).length;
const ok = done === ids.length && withSc === ids.length;
console.log(`${ok ? 'PASS' : 'FAIL'} criteria ${done} of ${ids.length} complete, scenarios: ${exists('fixtures/scenarios.md') ? withSc + ' of ' + ids.length : 'none'}`);
