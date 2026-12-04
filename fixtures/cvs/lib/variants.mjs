import fs from 'node:fs';
import path from 'node:path';
import { Rng, sha256, slug, stripDia } from './util.mjs';
import { planPeople } from './plan.mjs';
import { makeIdentity } from './model.mjs';
import { STYLES, renderPdf } from './render.mjs';

// Makes N variants of the generated set for step P4. New identity on every variant, a few facts dropped.
export async function generateVariants(root, n) {
  const dir = path.join(root, 'cvs', 'variants');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const { people } = planPeople();
  const rows = [];
  const layouts = ['classic', 'compact', 'modern', 'plain'];
  for (let i = 1; i <= n; i++) {
    const id = `var-${String(i).padStart(4, '0')}`;
    const rng = new Rng('variant:' + id);
    const base = people[(i * 7) % people.length];
    const bad = i % 50 === 0 ? ['empty', 'corrupt', 'wrong_type'][(i / 50) % 3] : null;
    const file = `${id}.pdf`;
    if (bad) {
      let buf;
      if (bad === 'empty') buf = Buffer.alloc(0);
      else if (bad === 'wrong_type') buf = Buffer.from('<html><body>not a CV</body></html>');
      else { const prev = fs.readFileSync(path.join(dir, `var-${String(i - 1).padStart(4, '0')}.pdf`)); buf = prev.subarray(0, Math.floor(prev.length * 0.5)); }
      fs.writeFileSync(path.join(dir, file), buf);
      rows.push({ id, file, base_person: null, bad_kind: bad, pages: null, planted: [], facts: [], sha256: sha256(buf) });
      continue;
    }
    const ident = makeIdentity(rng, base.role, base.client === 'bank' ? 'vi' : rng.weighted([['vi', 0.75], ['envi', 0.25]]));
    const planted = [{ kind: 'name', value: ident.display }, { kind: 'email', value: ident.email }, { kind: 'phone', value: ident.phone }, { kind: 'address', value: ident.address }];
    let idNumber = null; if (rng.chance(0.5)) { idNumber = String(rng.int(1, 96)).padStart(3, '0') + rng.int(0, 3) + String(ident.birthYear % 100).padStart(2, '0') + rng.digits(6); planted.push({ kind: 'id_number', value: idNumber }); }
    const links = []; if (rng.chance(0.5)) { const l = `linkedin.com/in/${ident.slugBase}-${rng.hex(3)}`; links.push(l); planted.push({ kind: 'profile_link', value: l }); }
    for (const j of base.history) planted.push({ kind: 'employer', value: j.employer });
    const P = { ...base, id, ident, planted, idNumber, links, showDob: false, salary: null, referee: null, quality: base.quality };
    const droppable = base.claims.filter((c) => c.kind === 'skill' || c.kind === 'certificate').map((c) => c.id);
    const removed = rng.shuffle(droppable).slice(0, rng.int(0, 2));
    const language = base.client === 'bank' ? (rng.chance(0.7) ? 'vi' : 'en') : (rng.chance(0.8) ? 'en' : 'vi');
    const layout = layouts[i % layouts.length];
    const plan = { layout, style: STYLES[layout], format: 'pdf', language, pagesTarget: 1, dateStyle: 'num', asciiName: false, injection: null, scanClaims: null, photo: false, removed };
    const r = await renderPdf(P, plan, { base: 0, f: 0, fVi: 0, fEn: 0, scale: 0.9 });
    fs.writeFileSync(path.join(dir, file), r.buf);
    rows.push({ id, file, base_person: base.id, client: base.client, role: base.role, language, pages: r.pages, planted, facts: base.claims.filter((c) => !removed.includes(c.id)).map((c) => ({ id: c.id, status: c.status, value: c.value })), sha256: sha256(r.buf) });
  }
  const bads = rows.filter((r) => r.bad_kind);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ note: 'Variants for step P4. Not committed to git (folder is ignored). Made by: node generate.mjs --variants 1000', count: rows.length, expected_failures: bads.length, expected_failure_ids: bads.map((b) => b.id), distinct_emails: new Set(rows.flatMap((r) => r.planted.filter((p) => p.kind === 'email').map((p) => p.value))).size, files: rows }, null, 1) + '\n');
  return rows.length;
}
