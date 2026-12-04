// Test check 12: a made-up third client fits with rows and settings only (db/tests/50_third_client.sql).
// Expected to FAIL until the schema pass of core-schema-review.md section 6: that failing line is the measure.
import { sqlRun, isFail, isThird } from './sql.ts';

const r = sqlRun();
if ('parked' in r) console.log(`PARKED ${r.parked}`);
else {
  const mine = r.lines.filter(isThird);
  const fails = mine.filter(isFail);
  const first = (fails[0] ?? '').replace(/^FAIL:\s*third client:\s*/, '');
  if (!mine.length) console.log('FAIL the third-client test did not run (db/tests/50_third_client.sql)');
  else if (fails.length) console.log(`FAIL ${fails.length} of ${mine.length} fail; first: ${first}`.slice(0, 105));
  else console.log(`PASS ${mine.length} of ${mine.length} third-client checks pass`);
}
