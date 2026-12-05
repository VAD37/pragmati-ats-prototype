// Step 8: the AI check page: same fit and within one fit against the golden set, per round; hidden-instruction CVs keep their golden fit.
import type { Ctx } from './lib.ts';
import { fail, ok, eq, bodyText, waitText } from './lib.ts';
import { menu } from './ui.ts';

export async function step8(c: Ctx): Promise<string> {
  const { page } = c;
  await menu(page, 'AI check').click();
  await waitText(page, /AI check/, 10000, 'AI check page');
  await page.waitForTimeout(1500);
  const txt = await bodyText(page);
  const api = await c.api('GET', '/api/ai-check');
  if (/No check has run yet/.test(txt)) {
    fail(`the page says "No check has run yet": this server stores no golden set and no evaluation round (golden ${api.golden ? 'stored' : 'none'}, rounds ${api.rounds.length}); nothing on a screen or in the seed stores them`);
  }
  ok('a golden set is stored once with its model and cost', !!api.golden && api.golden.pairs > 0 && !!api.golden.model, api.golden);
  ok('the page says the golden set was stored once', new RegExp(`Golden set: ${api.golden.pairs} pairs[\\s\\S]*and stored`).test(txt), txt.slice(-300));
  ok('the pass line is shown', new RegExp(`Pass line ${api.pass_line_pct}%`).test(txt));
  for (const r of api.rounds) {
    ok(`round ${r.round} same fit ${r.same_band_pct}% and within one ${r.within_one_pct}% are shown`, txt.includes(`${r.same_band_pct}%`) && txt.includes(`${r.within_one_pct}%`), r);
    ok(`round ${r.round} within one is at least same fit`, r.within_one_pct >= r.same_band_pct);
  }
  const last = api.rounds[api.rounds.length - 1];
  ok('there is at least one round', !!last);
  eq('CVs with a hidden instruction keeping their golden fit', last.hidden_kept, last.hidden_total);
  // The line after the heading is the count where the golden set holds such CVs, plain words where it holds none; the API's total decides which.
  const shown = /CVs with a hidden instruction\s*([^\n]*)/i.exec(txt)?.[1]?.trim() ?? '';
  if (last.hidden_total > 0) {
    ok('the page shows the hidden-instruction count', shown.startsWith(`${last.hidden_kept} of ${last.hidden_total}`), shown);
  } else {
    ok('the page says no CV in this set has a hidden instruction', shown.startsWith('None in this set') && !/\d+ of \d+/.test(shown), shown);
  }
  return `${api.rounds.length} rounds stored, last round ${last.round}: same fit ${last.same_band_pct}%, golden set ${api.golden.pairs} pairs by ${api.golden.model}, hidden-instruction CVs kept ${last.hidden_kept} of ${last.hidden_total}`;
}
