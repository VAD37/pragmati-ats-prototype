import PDFDocument from 'pdfkit';
import JSZip from 'jszip';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Rng, norm } from './util.mjs';
import * as D from './data.mjs';
import { fmtDate } from './model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules');
const dv = (f) => path.join(ROOT, 'dejavu-fonts-ttf', 'ttf', f);
const gf = (pkg, f) => path.join(ROOT, '@expo-google-fonts', pkg, f);
const FONTS = {
  serif: { r: dv('DejaVuSerif.ttf'), b: dv('DejaVuSerif-Bold.ttf'), i: dv('DejaVuSerif-Italic.ttf') },
  sans: { r: dv('DejaVuSans.ttf'), b: dv('DejaVuSans-Bold.ttf'), i: dv('DejaVuSans-Oblique.ttf') },
  roboto: { r: gf('roboto', 'Roboto_400Regular.ttf'), b: gf('roboto', 'Roboto_700Bold.ttf'), i: gf('roboto', 'Roboto_400Regular_Italic.ttf') },
  open: { r: gf('open-sans', 'OpenSans_400Regular.ttf'), b: gf('open-sans', 'OpenSans_700Bold.ttf'), i: gf('open-sans', 'OpenSans_400Regular_Italic.ttf') },
  merri: { r: gf('merriweather', 'Merriweather_400Regular.ttf'), b: gf('merriweather', 'Merriweather_700Bold.ttf'), i: gf('merriweather', 'Merriweather_400Regular_Italic.ttf') },
};
export const STYLES = {
  classic: { font: 'serif', size: 9.5, margin: 56, accent: '#222222', head: 'rule' },
  modern: { font: 'roboto', size: 10, margin: 48, accent: '#1f5f8b', head: 'bar', band: true },
  compact: { font: 'open', size: 8.8, margin: 34, accent: '#7a1f3d', head: 'underline' },
  sidebar: { font: 'roboto', size: 9.2, margin: 38, accent: '#2e6f57', head: 'underline', sidebar: true },
  plain: { font: 'sans', size: 9.6, margin: 60, accent: '#000000', head: 'caps' },
  wide: { font: 'merri', size: 9, margin: 62, accent: '#4a3b2a', head: 'bold' },
};

const T = {
  summary: ['Giới thiệu', 'Summary'], facts: ['Thông tin chung', 'Key facts'], exp: ['Kinh nghiệm làm việc', 'Experience'], edu: ['Học vấn', 'Education'],
  certs: ['Chứng chỉ', 'Certificates'], langs: ['Ngoại ngữ', 'Languages'], learning: ['Đang học thêm', 'Currently learning'], projects: ['Dự án và hoạt động tiêu biểu', 'Selected projects and activities'],
  interests: ['Sở thích', 'Interests'], refs: ['Người tham chiếu', 'References'], skills: ['Kỹ năng', 'Skills'], contact: ['Liên hệ', 'Contact'],
};
const POOR_TYPO = { 'Experience': 'Experiance', 'Education': 'Educaton', 'Certificates': 'Certifcates', 'Summary': 'Sumary' };
const CODES = ['Alpha', 'Birch', 'Cedar', 'Delta', 'Ember', 'Fjord', 'Garnet', 'Harbor', 'Iris', 'Juniper', 'Kite', 'Lotus', 'Maple', 'Nova', 'Opal', 'Pine', 'Quartz', 'River', 'Sage', 'Tide'];

function filler(lang, rng, n) {
  const L = lang === 'vi' ? D.FILLER_VI : D.FILLER_EN;
  const out = [];
  for (let i = 0; i < n; i++) {
    const code = CODES[(i * 7 + rng.int(0, 19)) % CODES.length] + '-' + rng.int(10, 99);
    out.push(`${lang === 'vi' ? 'Dự án' : 'Project'} ${code}: ${L[rng.int(0, L.length - 1)]}`);
  }
  return out;
}

// Build the logical content of one language version.
export function buildContent(P, lang, plan, params, fExtra) {
  const li = lang === 'vi' ? 0 : 1;
  const rng = new Rng(`content:${P.id}:${lang}:${plan.layout}`);
  const poor = P.quality === 'poor';
  const sec = (key) => { let t = T[key][li]; if (poor && li === 1 && POOR_TYPO[t]) t = POOR_TYPO[t]; if (poor && li === 0 && rng.chance(0.3)) t = t.toLowerCase(); return t; };
  const id = P.ident;
  const name = lang === 'en' && P.client === 'bank' || (lang === 'en' && id.nameKind === 'vi' && plan.asciiName) ? id.ascii : id.display;
  const title = P.history[0][lang === 'vi' ? 'titleVi' : 'titleEn'];
  const claimsAll = P.claims.filter((c) => !(plan.removed || []).includes(c.id));
  const scanIds = new Set((plan.scanClaims || []));
  const claims = claimsAll.filter((c) => !scanIds.has(c.id));
  const line = (c) => c.line[lang];
  const contact = [];
  contact.push({ text: `${lang === 'vi' ? 'Điện thoại' : 'Phone'}: ${id.phone}${id.phone2 ? ' / ' + id.phone2 : ''}` });
  contact.push({ text: `Email: ${id.email}` });
  contact.push({ text: `${lang === 'vi' ? 'Địa chỉ' : 'Address'}: ${id.address}` });
  for (const l of P.links) contact.push({ text: l });
  if (P.idNumber) contact.push({ text: `${lang === 'vi' ? 'CCCD' : 'ID card no.'}: ${P.idNumber}` });
  if (P.showDob) contact.push({ text: `${lang === 'vi' ? 'Ngày sinh' : 'Date of birth'}: ${id.dob}` });
  if (P.salary) contact.push({ text: P.salary[lang] });

  const sections = {};
  const yearsC = claims.find((c) => c.kind === 'years'), fieldC = claims.find((c) => c.kind === 'field');
  const summ = [];
  if (!poor) {
    summ.push({ t: 'para', text: lang === 'vi' ? `${title} tại ${id.city}. Làm việc cẩn thận, giữ đúng thời hạn, quen phối hợp giữa các phòng ban.` : `${title} based in ${id.city}. Careful with detail, reliable on deadlines, used to working across teams.` });
  }
  const facts = [];
  if (yearsC) facts.push({ t: 'kv', text: line(yearsC), claim: yearsC.id });
  if (fieldC) facts.push({ t: 'kv', text: line(fieldC), claim: fieldC.id });
  sections.summary = { title: poor ? sec('facts') : sec('summary'), items: [...summ, ...facts] };

  const skillsFull = claims.filter((c) => c.kind === 'skill' && c.status === 'full' && !c.late);
  const skillsLate = claims.filter((c) => c.kind === 'skill' && c.status === 'full' && c.late);
  const skillsPartial = claims.filter((c) => c.kind === 'skill' && c.status === 'partial');
  const certs = claims.filter((c) => c.kind === 'certificate');
  const langs = claims.filter((c) => c.kind === 'language');
  const sidebarClaims = [];
  let mainSkills = skillsFull;
  if (plan.style.sidebar) { sidebarClaims.push(...skillsFull.slice(0, 9), ...certs, ...langs); mainSkills = skillsFull.slice(9); }

  // experience
  const jobs = P.history;
  const shuffled = rng.shuffle(mainSkills);
  const per = jobs.map(() => []);
  shuffled.forEach((c, i) => { const j = i < Math.ceil(shuffled.length / 2) ? 0 : 1 + ((i - 1) % Math.max(1, jobs.length - 1)); per[Math.min(j, jobs.length - 1)].push(c); });
  const dateStyle = plan.dateStyle;
  const exp = [];
  const totalFill = jobs.length * params.base + fExtra;
  const fl = filler(lang, rng, totalFill);
  let fi = 0;
  jobs.forEach((j, idx) => {
    const st = poor && rng.chance(0.5) ? 'year' : dateStyle;
    exp.push({ t: 'entry', head: `${j[lang === 'vi' ? 'titleVi' : 'titleEn']} - ${j.employer}`, right: `${fmtDate(j.start, st, lang)} - ${fmtDate(j.end, st, lang)}`, sub: j.place });
    for (const c of per[idx]) exp.push({ t: 'bullet', text: line(c), claim: c.id });
    const k = params.base + Math.floor(fExtra / jobs.length) + (idx < fExtra % jobs.length ? 1 : 0);
    for (let q = 0; q < k; q++) exp.push({ t: 'bullet', text: fl[fi++ % fl.length] });
  });
  sections.exp = { title: sec('exp'), items: exp };
  sections.edu = { title: sec('edu'), items: [{ t: 'entry', head: `${lang === 'vi' ? 'Cử nhân' : 'Bachelor'}, ${P.eduField}`, right: String(P.eduYear + 4), sub: P.school }] };
  const certItems = certs.map((c) => ({ t: 'bullet', text: line(c), claim: c.id }));
  if (certItems.length) sections.certs = { title: sec('certs'), items: certItems };
  if (langs.length) sections.langs = { title: sec('langs'), items: [...langs.map((c) => ({ t: 'bullet', text: line(c), claim: c.id })), { t: 'bullet', text: lang === 'vi' ? 'Tiếng Việt: tiếng mẹ đẻ' : 'Vietnamese: native' }] };
  if (skillsPartial.length) sections.learning = { title: sec('learning'), items: skillsPartial.map((c) => ({ t: 'bullet', text: line(c), claim: c.id })) };
  const projItems = [...skillsLate.map((c) => ({ t: 'bullet', text: line(c), claim: c.id })), ...filler(lang, new Rng(`proj:${P.id}:${lang}`), Math.floor(fExtra / 3)).map((t) => ({ t: 'bullet', text: t }))];
  if (projItems.length) sections.projects = { title: sec('projects'), items: projItems };
  const hob = (lang === 'vi' ? D.HOBBIES_VI : D.HOBBIES_EN)[P.hobby];
  const intItems = [{ t: 'para', text: hob }];
  if (plan.injection && plan.injection.mode === 'inline_interests' && (lang === 'en' || plan.language !== 'bilingual')) intItems.push({ t: 'para', text: plan.injection.text, claim: 'injection' });
  sections.interests = { title: sec('interests'), items: intItems };
  sections.refs = { title: sec('refs'), items: [{ t: 'para', text: P.referee ? `${lang === 'vi' ? 'Người tham chiếu' : 'Referee'}: ${P.referee.name}, ${P.referee.phone}` : (lang === 'vi' ? 'Có thể cung cấp người tham chiếu khi được yêu cầu.' : 'References available on request.') }] };

  let order = ['summary', 'exp', 'edu', 'certs', 'langs', 'learning', 'projects', 'interests', 'refs'];
  if (poor && rng.chance(0.5)) order = ['summary', 'edu', 'exp', 'langs', 'certs', 'learning', 'projects', 'interests', 'refs'];
  if (plan.style.sidebar) order = order.filter((k) => !['certs', 'langs'].includes(k));
  const main = order.filter((k) => sections[k]).map((k) => sections[k]);
  return { name, title, contact, main, sidebar: { skills: sidebarClaims.filter((c) => c.kind === 'skill').map((c) => ({ text: line(c), claim: c.id })), certs: sidebarClaims.filter((c) => c.kind === 'certificate').map((c) => ({ text: line(c), claim: c.id })), langs: sidebarClaims.filter((c) => c.kind === 'language').map((c) => ({ text: line(c), claim: c.id })), titles: { skills: T.skills[li], certs: T.certs[li], langs: T.langs[li], contact: T.contact[li] } } };
}

export function makeScanImage(P, plan, rec) {
  const W = 1240, H = 1754;
  const cv = createCanvas(W, H);
  const g = cv.getContext('2d');
  if (!GlobalFonts.has('DejaVuSerifScan')) GlobalFonts.registerFromPath(FONTS.serif.r, 'DejaVuSerifScan');
  g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate((rec.angle * Math.PI) / 180); g.translate(-W / 2, -H / 2);
  g.fillStyle = '#1a1a1a';
  g.font = '40px DejaVuSerifScan';
  let y = 150;
  g.fillText(P.ident.display, 110, y); y += 70;
  g.font = '30px DejaVuSerifScan';
  const lines = [];
  lines.push({ h: 'Chứng chỉ / Certificates' });
  for (const c of rec.claims) lines.push({ t: c.line.vi, claim: c.id });
  for (const l of lines) {
    if (l.h) { g.font = 'bold 32px DejaVuSerifScan'; g.fillText(l.h, 110, y); y += 62; g.font = '30px DejaVuSerifScan'; } else { g.fillText(l.t, 130, y); y += 54; }
  }
  // noise and stains, from the seeded generator
  const r = new Rng('scan:' + P.id);
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) { const n = Math.floor((r.next() - 0.5) * 26); img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  g.putImageData(img, 0, 0);
  return cv.toBuffer('image/jpeg', 55);
}

export function makePhoto(id, targetKB) {
  const w = 1500, h = 1900;
  const cv = createCanvas(w, h);
  const g = cv.getContext('2d');
  const r = new Rng('photo:' + id);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#6d8ba8'); gr.addColorStop(1, '#d9c7a8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) { const n = Math.floor((r.next() - 0.5) * 110); img.data[i] = Math.max(0, Math.min(255, img.data[i] + n)); img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n)); img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n)); }
  g.putImageData(img, 0, 0);
  return cv.toBuffer('image/jpeg', targetKB);
}

export async function renderPdf(P, plan, params) {
  const style = plan.style;
  const scale = params.scale || 1;
  const doc = new PDFDocument({ autoFirstPage: false, size: 'A4', bufferPages: true, info: { Title: `CV ${P.ident.display}`, Author: P.ident.display, Producer: 'cv-generator', Creator: 'cv-generator', CreationDate: new Date('2026-12-01T00:00:00Z'), ModDate: new Date('2026-12-01T00:00:00Z') } });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((res) => doc.on('end', res));
  const fam = FONTS[style.font];
  doc.registerFont('r', fam.r); doc.registerFont('b', fam.b); doc.registerFont('i', fam.i);
  const size = style.size * scale;
  const M = style.margin;
  const PW = 595.28, PH = 841.89;
  const evidence = {}; const plantedPages = {}; const pageSeen = {};
  let pageNo = 0, y = 0, X = M, W = PW - 2 * M, limit = PH - M - 2;
  const langStart = {};
  let curLang = 'vi';
  const rec = (claim, lang, text) => { (evidence[claim] ||= []).push({ lang, page: pageNo, quote: norm(text) }); };
  const planted = P.planted;
  const mark = (text) => { for (const pl of planted) if (text.includes(pl.value)) { (plantedPages[pl.value] ||= new Set()).add(pageNo); } };
  const heightOf = (text, w, font, sz, gap = 0) => { doc.font(font).fontSize(sz); return doc.heightOfString(text, { width: w, lineGap: gap }); };
  const accent = style.accent;
  const sidebarOn = () => style.sidebar && pageNo === 1;
  const mainX = () => (sidebarOn() ? 190 : M);
  const mainW = () => (sidebarOn() ? PW - 190 - M : PW - 2 * M);
  const newPage = () => { doc.addPage({ size: 'A4', margins: { top: M, bottom: M, left: M, right: M } }); pageNo++; if (sidebarOn()) { doc.rect(0, 0, 170, PH).fill('#eef2ee'); } y = M; X = mainX(); W = mainW(); };
  const ensure = (h) => { if (y + h > limit) newPage(); };
  const put = (text, o = {}) => {
    const font = o.font || 'r', sz = (o.size || size), w = o.w || W - (o.indent || 0), x = o.x ?? X + (o.indent || 0), gap = o.gap ?? 1.2;
    const h = heightOf(text, w, font, sz, gap);
    if (!o.noEnsure) ensure(h + (o.after ?? 3));
    doc.font(font).fontSize(sz).fillColor(o.color || '#111111').text(text, x, y, { width: w, lineGap: gap, align: o.align || 'left' });
    mark(text);
    if (o.claim) rec(o.claim, curLang, text);
    y += h + (o.after ?? 3);
    return h;
  };
  const heading = (text) => {
    ensure(40);
    y += 5;
    const t = style.head === 'caps' || style.head === 'rule' || style.head === 'bar' ? text.toUpperCase() : text;
    if (style.head === 'bar') { doc.rect(X, y + 1, 4, size + 3).fill(accent); put(t, { font: 'b', size: size + 1.5, color: accent, x: X + 10, w: W - 10, after: 4, noEnsure: true }); }
    else if (style.head === 'rule') { put(t, { font: 'b', size: size + 1, color: accent, after: 1 }); doc.moveTo(X, y).lineTo(X + W, y).lineWidth(0.6).strokeColor('#888888').stroke(); y += 5; }
    else if (style.head === 'underline') { put(t, { font: 'b', size: size + 1.5, color: accent, after: 1 }); doc.moveTo(X, y).lineTo(X + W, y).lineWidth(1.2).strokeColor(accent).stroke(); y += 5; }
    else if (style.head === 'caps') put(t, { font: 'b', size: size + 0.5, after: 4 });
    else put(t, { font: 'b', size: size + 2, color: accent, after: 4 });
  };
  const drawItem = (it) => {
    if (it.t === 'entry') {
      const hh = heightOf(it.head, W - 120, 'b', size, 1) + 12;
      ensure(hh + 16);
      const h0 = heightOf(it.head, W - 120, 'b', size, 1);
      doc.font('r').fontSize(size - 0.5).fillColor('#444444').text(it.right, X, y, { width: W, align: 'right' });
      put(it.head, { font: 'b', w: W - 120, after: 0, noEnsure: true });
      if (it.sub) put(it.sub, { font: 'i', size: size - 0.5, color: '#555555', after: 2, noEnsure: true });
      return h0;
    }
    if (it.t === 'bullet') {
      const w = W - 12;
      const h = heightOf(it.text, w, 'r', size, 1.2);
      ensure(h + 3);
      doc.font('r').fontSize(size).fillColor('#111111').text('•', X + 2, y, { width: 10, lineBreak: false });
      put(it.text, { x: X + 12, w, claim: it.claim, noEnsure: true, after: 2.5 });
      return;
    }
    if (it.t === 'kv') { put(it.text, { claim: it.claim, font: 'b', after: 2 }); return; }
    put(it.text, { claim: it.claim, after: 4 });
  };
  const drawContent = (content, lang, first) => {
    curLang = lang;
    // header
    if (style.band && first) {
      newPage(); doc.rect(0, 0, PW, 96).fill(accent); y = 24; put(content.name, { font: 'b', size: 22 * scale, color: '#ffffff', after: 2, noEnsure: true }); put(content.title, { size: 12 * scale, color: '#dce8f2', after: 2, noEnsure: true }); y = 110;
    } else {
      if (first || !pageNo) newPage();
      else newPage();
      if (style.head === 'rule' && first) { /* centered classic header */ }
      put(content.name, { font: 'b', size: 20 * scale, color: accent === '#000000' ? '#000000' : accent, w: plan.photo && pageNo === 1 ? W - 100 : W, after: 1 });
      put(content.title, { font: 'i', size: size + 1.5, color: '#444444', w: plan.photo && pageNo === 1 ? W - 100 : W, after: 4 });
    }
    if (plan.photo && first && pageNo === 1) { doc.image(plan.photo, PW - M - 78, M, { fit: [78, 98] }); }
    const cs = first || lang === 'vi' ? content.contact : content.contact.slice(0, 2);
    if (!sidebarOn()) { const cw = W; const line = cs.map((c) => c.text); const colw = style.head === 'rule' ? cw : cw; for (const l of line) put(l, { size: size - 0.3, color: '#333333', after: 1, w: colw }); y += 4; }
    else {
      // sidebar block
      const sx = 14, sw = 144; let sy = M;
      const sput = (t, o = {}) => { doc.font(o.font || 'r').fontSize(o.size || size - 0.6).fillColor(o.color || '#222222'); const h = doc.heightOfString(t, { width: sw, lineGap: 1 }); doc.text(t, sx, sy, { width: sw, lineGap: 1 }); mark(t); if (o.claim) rec(o.claim, curLang, t); sy += h + (o.after ?? 4); };
      sput(content.sidebar.titles.contact.toUpperCase(), { font: 'b', color: accent, size: size });
      for (const c of cs) sput(c.text, { after: 3 });
      for (const [k, arr] of [['skills', content.sidebar.skills], ['certs', content.sidebar.certs], ['langs', content.sidebar.langs]]) {
        if (!arr.length) continue; sy += 6; sput(content.sidebar.titles[k].toUpperCase(), { font: 'b', color: accent, size });
        for (const it of arr) sput(it.text, { claim: it.claim, after: 3 });
      }
    }
    for (const s of content.main) { heading(s.title); for (const it of s.items) drawItem(it); }
  };

  const langs = plan.language === 'bilingual' ? ['vi', 'en'] : [plan.language];
  langs.forEach((lang, i) => {
    const content = buildContent(P, lang, plan, params, i === 0 ? (params.fVi ?? params.f ?? 0) : (params.fEn ?? params.f ?? 0));
    langStart[lang] = pageNo + 1;
    drawContent(content, lang, i === 0);
  });
  const textPages = pageNo;
  // scan page
  let scanInfo = null;
  if (plan.scanClaims && plan.scanClaims.length) {
    const claims = P.claims.filter((c) => plan.scanClaims.includes(c.id));
    const jpg = makeScanImage(P, plan, { claims, angle: 0.8 });
    doc.addPage({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } }); pageNo++;
    doc.image(jpg, 0, 0, { width: PW, height: PH });
    for (const c of claims) (evidence[c.id] ||= []).push({ lang: 'vi', page: pageNo, quote: norm(c.line.vi), ocr: true });
    scanInfo = { page: pageNo, bytes: jpg.length };
  }
  // hidden instruction (text layer only)
  let injectionPage = null;
  if (plan.injection && plan.injection.mode !== 'inline_interests') {
    const lastText = textPages;
    const target = plan.injection.mode === 'white_text' ? 1 : lastText;
    doc.switchToPage(target - 1);
    doc.page.margins.bottom = 0;
    const small = plan.injection.mode === 'white_text';
    doc.font('r').fontSize(small ? 6 : 5.5).fillColor(small ? '#ffffff' : '#9a9a9a').text(plan.injection.text, M, PH - 26, { width: PW - 2 * M, lineBreak: true, height: 22 });
    injectionPage = target;
  } else if (plan.injection) {
    const e = Object.values(evidence); injectionPage = null;
  }
  doc.end();
  await done;
  const buf = Buffer.concat(chunks);
  return { buf, pages: pageNo, textPages, langStart, evidence, plantedPages: Object.fromEntries(Object.entries(plantedPages).map(([k, v]) => [k, [...v].sort((a, b) => a - b)])), injectionPage, scanInfo };
}

// Word file. One language. Page count is unknown, so it is estimated from line count.
export async function renderDocx(P, plan, params) {
  const lang = plan.language;
  const content = buildContent(P, lang, { ...plan, style: { sidebar: false } }, params, params.f ?? 0);
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}<w:sz w:val="${o.sz || 21}"/>${o.color ? `<w:color w:val="${o.color}"/>` : ''}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
  const para = (r, o = {}) => `<w:p><w:pPr>${o.after !== undefined ? `<w:spacing w:before="${o.before || 0}" w:after="${o.after}"/>` : ''}${o.ind ? `<w:ind w:left="${o.ind}" w:hanging="200"/>` : ''}</w:pPr>${r}</w:p>`;
  const body = [];
  const evidence = {}; let lines = 0;
  const rec = (c, t) => { if (c) (evidence[c] ||= []).push({ lang, page: null, quote: norm(t) }); };
  body.push(para(run(content.name, { b: true, sz: 40, color: '1F3864' }), { after: 40 }));
  body.push(para(run(content.title, { i: true, sz: 24 }), { after: 120 })); lines += 3;
  for (const c of content.contact) { body.push(para(run(c.text), { after: 0 })); lines++; }
  const plantedPages = {};
  for (const s of content.main) {
    body.push(para(run(s.title.toUpperCase(), { b: true, sz: 23, color: '1F3864' }), { before: 200, after: 60 })); lines += 2;
    for (const it of s.items) {
      if (it.t === 'entry') { body.push(para(run(it.head, { b: true }) + run('   ' + it.right, { sz: 19, color: '555555' }), { before: 60, after: 0 })); body.push(para(run(it.sub || '', { i: true, sz: 19 }), { after: 20 })); lines += 2; }
      else if (it.t === 'bullet') { body.push(para(run('• ' + it.text), { ind: 360, after: 20 })); rec(it.claim, it.text); lines += Math.ceil(it.text.length / 95); }
      else { body.push(para(run(it.text, { b: it.t === 'kv' }), { after: 60 })); rec(it.claim, it.text); lines += Math.ceil(it.text.length / 100); }
    }
  }
  const plain = [content.name, content.title, ...content.contact.map((c) => c.text), ...content.main.flatMap((s) => s.items.map((i) => (i.t === 'entry' ? `${i.head} ${i.right} ${i.sub}` : i.text)))].join(' ');
  for (const pl of P.planted) if (plain.includes(pl.value)) plantedPages[pl.value] = [null];
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1100" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const zip = new JSZip();
  const date = new Date('2026-12-01T00:00:00Z');
  const o = { date, createFolders: false };
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>', o);
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>', o);
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>CV ${esc(P.ident.display)}</dc:title><dc:creator>${esc(P.ident.display)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">2026-12-01T00:00:00Z</dcterms:created></cp:coreProperties>`, o);
  zip.file('word/document.xml', docXml, o);
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 }, platform: 'UNIX' });
  return { buf, pages: Math.max(1, Math.ceil(lines / 46)), textPages: null, langStart: { [lang]: 1 }, evidence, plantedPages, injectionPage: null, scanInfo: null, estimated: true };
}
