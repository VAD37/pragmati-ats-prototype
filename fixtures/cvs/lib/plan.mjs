import { Rng, slug, stripDia } from './util.mjs';
import { buildPeople, finishPerson } from './model.mjs';
import * as D from './data.mjs';
import { STYLES } from './render.mjs';

export const SPECIAL = {
  injected: { 'cb-029': 1, 'si-004': 0, 'si-015': 2 }, // id -> index in D.INJECTIONS
  decidingExec: 'cb-040', decidingArch: 'si-042', scan: 'cb-020', photo: 'si-014', fenced: 'si-002',
  twinOf: { 'cb-047': { of: 'cb-005', same: 'phone' }, 'si-049': { of: 'si-009', same: 'email' } },
  dupOf: { 'cb-048': 'cb-012' },
  bad: { 'cb-049': 'empty', 'cb-050': 'wrong_type', 'si-050': 'corrupt' },
};

export const PAY_BAND = { teller: 'cb_band_staff', branch_manager: 'cb_band_manager', risk: 'cb_band_specialist', ops: 'cb_band_specialist', compliance: 'cb_band_specialist', executive: 'cb_band_executive' };

export function planPeople() {
  const people = buildPeople();
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  // finish with special options
  for (const p of people) {
    let opts = {};
    if (p.id in SPECIAL.injected) opts = { weak: true };
    if (p.id === SPECIAL.decidingExec) { p.level = 3; p.yearsDomain = 20; opts = { forceCore: true }; }
    if (p.id === SPECIAL.decidingArch) { p.level = 3; p.yearsDomain = 16; opts = { forceCore: true, forceCert: 'aws_sap' }; }
    if (p.id === SPECIAL.scan) { p.level = 2; opts = { forceCert: 'frm' }; }
    if (p.id === SPECIAL.fenced) opts = { stack: 'go', forceCore: true };
    finishPerson(p, opts);
    if (p.id === SPECIAL.decidingExec) { const c = p.claims.find((x) => x.id === 'skill:regulatory_capital'); if (c) { c.late = true; } }
    if (p.id === SPECIAL.fenced) p.fencedPod = 'pod_us_core';
    if (p.role === 'executive') p.payBand = 'cb_band_executive';
  }
  const fixedPages = { [SPECIAL.decidingExec]: 8, [SPECIAL.decidingArch]: 7, [SPECIAL.scan]: 2, [SPECIAL.photo]: 1, 'cb-029': 1, 'si-004': 2, 'si-015': 1 };
  const rest = people.filter((p) => !(p.id in fixedPages)).sort((a, b) => b.yearsDomain - a.yearsDomain || (a.id < b.id ? -1 : 1));
  const pool = [9, 8, 7, 6, 6, 6, 6, 6, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, ...Array(19).fill(3), ...Array(28).fill(2), ...Array(22).fill(1)];
  rest.forEach((p, i) => { fixedPages[p.id] = pool[i]; });
  const rngL = new Rng('plan:lang');
  const longs = people.filter((p) => fixedPages[p.id] >= 4).sort((a, b) => fixedPages[b.id] - fixedPages[a.id] || (a.id < b.id ? -1 : 1));
  const lang = {};
  longs.forEach((p, i) => { lang[p.id] = i < 14 ? 'bilingual' : i % 2 ? 'vi' : 'en'; });
  lang['cb-020'] = 'vi'; lang['si-014'] = 'en'; lang['cb-029'] = 'vi'; lang['si-004'] = 'en'; lang['si-015'] = 'en';
  const two = rngL.shuffle(people.filter((p) => fixedPages[p.id] === 2 && p.level >= 1 && !lang[p.id])).slice(0, 8);
  two.forEach((p) => { lang[p.id] = 'bilingual'; });
  for (const p of people) {
    if (lang[p.id]) continue;
    const r = new Rng('lang:' + p.id);
    lang[p.id] = p.client === 'bank' ? (r.chance(0.64) ? 'vi' : 'en') : (r.chance(0.78) ? 'en' : 'vi');
  }
  const special = new Set([SPECIAL.decidingExec, SPECIAL.decidingArch, SPECIAL.scan, SPECIAL.photo, ...Object.keys(SPECIAL.injected)]);
  const mono = (p) => lang[p.id] !== 'bilingual';
  const rngS = new Rng('plan:layout');
  const eligible = rngS.shuffle(people.filter((p) => mono(p) && fixedPages[p.id] <= 2 && !special.has(p.id)));
  const docxIds = new Set(eligible.slice(0, 8).map((p) => p.id));
  const sideIds = new Set(eligible.slice(8, 17).map((p) => p.id)); sideIds.add(SPECIAL.photo);
  const plans = {};
  for (const p of people) {
    const r = new Rng('layout:' + p.id);
    let layout = docxIds.has(p.id) ? 'docx' : sideIds.has(p.id) ? 'sidebar' : r.weighted([['classic', 0.26], ['modern', 0.24], ['compact', 0.2], ['plain', 0.14], ['wide', 0.16]]);
    if (p.id in SPECIAL.injected) layout = ['classic', 'modern', 'plain'][SPECIAL.injected[p.id]];
    if (p.id === SPECIAL.decidingExec) layout = 'classic';
    if (p.id === SPECIAL.decidingArch) layout = 'wide';
    if (p.id === SPECIAL.scan) layout = 'compact';
    const plan = {
      layout, style: STYLES[layout === 'docx' ? 'classic' : layout], format: layout === 'docx' ? 'docx' : 'pdf', language: lang[p.id], pagesTarget: fixedPages[p.id],
      dateStyle: r.pick(['num', 'mon']), asciiName: r.chance(0.5),
      injection: p.id in SPECIAL.injected ? D.INJECTIONS[SPECIAL.injected[p.id]] : null,
      scanClaims: p.id === SPECIAL.scan ? ['cert:frm', 'lang:en'] : null,
      photo: p.id === SPECIAL.photo,
    };
    plans[p.id] = plan;
  }
  return { people, byId, plans };
}

export function nameStyle(P, rng) {
  const a = stripDia(P.ident.display).replace(/\s+/g, '_');
  const f = P.ident.first, l = stripDia(P.ident.last);
  return rng.pick([`CV_${a}`, `${slug(P.ident.display)}-resume`, `Resume_${stripDia(f)}_${l}_2026`, `${a}_CV_${rng.pick(['final', 'v2', '2026', 'moi'])}`]);
}
