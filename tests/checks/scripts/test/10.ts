// Test check 10: the SQL tests pass (db/tests/run.sh), leaving out the third-client file, which is check 12.
import { sqlRun, isFail, isThird } from './sql.ts';

const r = sqlRun();
if ('parked' in r) console.log(`PARKED ${r.parked}`);
else {
  const fails = r.lines.filter((l) => isFail(l) && !isThird(l));
  const passes = r.lines.filter((l) => l.startsWith('PASS') && !isThird(l)).length;
  if (fails.length || !passes) console.log(`FAIL ${fails.length} SQL checks fail: ${(fails[0] ?? 'no PASS line').slice(0, 70)}`);
  else console.log(`PASS ${passes} SQL checks pass (third-client file counted in check 12)`);
}
