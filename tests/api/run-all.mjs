// Runs every API test in order against one base URL. node tests/api/run-all.mjs [base URL]
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(here).filter((f) => /^(step\d+|cross|signin|plain-client|modules).*\.mjs$/.test(f)).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [join(here, f), ...process.argv.slice(2)], { encoding: 'utf8' });
  const last = (r.stdout || '').trim().split('\n').pop();
  console.log(`${f.padEnd(22)} ${last}`);
  if (r.status !== 0) { failed++; process.stdout.write((r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL') || l.startsWith('  leak')).map((l) => `    ${l}\n`).join('') + (r.stderr ? `    ${r.stderr.split('\n')[0]}\n` : '')); }
}
console.log(failed ? `${failed} of ${files.length} failed` : `all ${files.length} passed`);
process.exitCode = failed ? 1 : 0;
