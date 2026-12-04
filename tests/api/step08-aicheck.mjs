// Step 8: the AI check page reads the stored evaluation rounds and the golden set.
import { Client, LEAD, test } from './lib.mjs';

test('step 8 AI check', async (check) => {
  const si = await Client.as(LEAD.silico);
  const a = await si.ok('GET', '/api/ai-check');
  check(a.pass_line_pct === 60, 'pass line 60%');
  check(Array.isArray(a.rounds), `rounds listed (${a.rounds.length})`);
  for (const r of a.rounds) check(r.pairs >= 0 && r.same_band_pct >= 0 && r.same_band_pct <= 100 && r.within_one_pct >= r.same_band_pct, `round ${r.round}: same band ${r.same_band_pct}%, within one ${r.within_one_pct}%`);
  check(a.golden === null || (a.golden.pairs > 0 && a.golden.model), `golden set ${a.golden ? `${a.golden.pairs} pairs by ${a.golden.model}` : 'not stored yet'}`);
});
