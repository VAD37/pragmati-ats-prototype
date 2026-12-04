import { exists, read, list } from '../lib.mjs';
if (!exists('.agents/docs/architecture/security-design.md')) { console.log('FAIL security design note missing'); process.exit(0); }
const named = list('.agents/runs').some(d => /security-design/.test(read(`.agents/runs/${d}/security-report.md`)));
console.log(named ? 'PASS note exists and the security report names it' : 'FAIL note exists, attack not on file');
