import { loadChecks, guardsJson, mustIds, exists } from '../lib.ts';
const roles = loadChecks(mustIds()); const gj = guardsJson();
const keys = new Set<string>(); const bad: string[] = [];
for (const r of roles) { if (r.state !== 'ok') { bad.push(`${r.stem}: ${r.state}`); continue; } for (const w of r.rows) { keys.add(`${r.stem}/${w.n}`); if (!w.guards) bad.push(`${r.stem}/${w.n}`); } }
const gone = Object.keys(gj).filter(k => !keys.has(k));
if (!exists('tests/checks/run.ts')) bad.push('no command');
const ok = !bad.length && !gone.length;
console.log(`${ok ? 'PASS' : 'FAIL'} ${bad.length} checks with no guards${gone.length ? ', ' + gone.length + ' guard entries for gone checks: ' + gone.slice(0, 3).join(' ') : ''}${bad.length ? ': ' + bad.slice(0, 3).join(' ') : ''}`);
