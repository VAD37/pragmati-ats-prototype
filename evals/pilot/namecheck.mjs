// Is any word of the person's name (from the file name) in the text the AI was sent? Usage: PILOT_PSQL=... node evals/pilot/namecheck.mjs <pilot json>
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { manifest } from '../../tests/api/lib.mjs';
/** @type {any} */ const real = JSON.parse(readFileSync(process.argv[2] ?? '', 'utf8'));
const mf = manifest();
const fold = (/** @type {any} */ s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
for (const p of real.pairs) {
  const t = execSync(process.env.PILOT_PSQL ?? '', { input: `select c.request_text from cv_reads cr join keep.ai_usage u on u.id=cr.usage_id join keep.ai_calls c on c.call_key=u.call_key where cr.cv_id='${p.cv_id_product}' and u.origin='product' and u.status='ok';`, encoding: 'utf8', maxBuffer: 1e8 });
  const f = mf.find((/** @type {any} */ x) => x.id === p.cv);
  const words = f.file.split('/').pop().replace(/\.[a-z]+$/, '').split('_').slice(1).filter((/** @type {any} */ w) => !/^(cv|resume|profile|ho|so|hồ|sơ)$/i.test(w) && w.length > 2 && !/^d+$/.test(w));
  const hit = words.filter((/** @type {any} */ w) => new RegExp('(^|[^a-z0-9])' + fold(w).replace(/-/g, '[- ]') + '([^a-z0-9]|$)').test(fold(t)));
  console.log(p.pair, words.join(' '), '->', hit.length ? 'FOUND ' + hit.join(',') : 'none in the sent text', '| chars', t.length);
}
