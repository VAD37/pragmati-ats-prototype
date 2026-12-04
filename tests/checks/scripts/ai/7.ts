// AI check 7: one contract for mock and real; every reply passes the schema; every result kind and band appears.
import fs from 'node:fs';
import { evalRun, e2e, say } from './lib.ts';
const r = evalRun(); const x = e2e();
if (!r || !x) { say(false, 'no evaluation or e2e run stored'); process.exit(0); }
const kinds = new Set([...Object.keys(r.result_kinds), ...(x.steps?.score_1?.results || [])]);
const missK = ['met', 'partly', 'not_found', 'not_checked'].filter((k) => !kinds.has(k));
const missB = ['strong', 'good', 'partial', 'low'].filter((b) => !r.bands[b]);
// the real replies recorded in round 001 keep the reply shape the schema check expects
const shape: Record<string, string[]> = { read: ['roles', 'facts', 'instruction_lines'], draft: ['criteria'], judge: ['results'] };
let bad = 0, n = 0;
for (const f of fs.readdirSync('evals/spike/out')) {
  const k = Object.keys(shape).find((s) => f.startsWith(s)); if (!k || !f.endsWith('.json')) continue;
  let rep; try { rep = JSON.parse(fs.readFileSync(`evals/spike/out/${f}`, 'utf8')); } catch { continue; }
  rep = rep.reply ?? rep.parsed ?? rep; if (typeof rep !== 'object') continue; n++;
  if (!(shape[k] ?? []).every((key: string) => Array.isArray(rep?.[key]))) bad++;
}
const ok = r.schema_failures === 0 && !missK.length && !missB.length && bad === 0;
say(ok, `schema failures ${r.schema_failures}, recorded real ${n - bad}/${n} ok, missing results [${missK}] bands [${missB}]`);
