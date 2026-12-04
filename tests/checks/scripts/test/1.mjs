import { mustIds, exists } from '../../lib.mjs';
const ids = mustIds(); const none = ids.filter(id => !exists(`tests/checks/steps/${id}.mjs`) && !exists(`tests/checks/steps/${id}.ts`));
console.log(`${none.length ? 'FAIL' : 'PASS'} ${none.length} of ${ids.length} must steps have no script in steps/`);
