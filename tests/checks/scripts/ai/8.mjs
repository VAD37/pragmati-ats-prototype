// AI check 8: claude-haiku-5-5 is the one model constant in the product; every call stores usage; spend under $10.
import fs from 'node:fs';
import { e2e, say } from './lib.mjs';
const src = fs.readFileSync('app/ai/calls.py', 'utf8');
const model = /^MODEL = "claude-haiku-5-5"/m.test(src) && !/environ[^\n]*MODEL/.test(src);
const ledger = fs.readFileSync('evals/ledger.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const spent = ledger.reduce((s, l) => s + (Number(l.cost_usd) || 0), 0);
const other = ledger.filter((l) => l.model && l.model !== 'claude-haiku-5-5' && !/golden|bench/i.test(JSON.stringify(l))).length;
const x = e2e(); const calls = x?.final?.ai_calls ?? -1; const usage = x?.final?.usage_ok ?? -2;
say(model && other === 0 && spent < 10 && calls === usage,
  `model const ${model}, other-model calls ${other}, spent $${spent.toFixed(4)}, calls ${calls} with usage ${usage}`);
