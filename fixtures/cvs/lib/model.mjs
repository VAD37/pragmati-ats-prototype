import { Rng, stripDia, slug, clamp } from './util.mjs';
import * as D from './data.mjs';

const NOW = { y: 2026, m: 11 };
const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(ym, style, lang) {
  if (!ym) return lang === 'vi' ? 'nay' : 'Present';
  const [y, m] = ym;
  if (style === 'year') return String(y);
  if (style === 'mon') return lang === 'vi' ? `Tháng ${m}/${y}` : `${MON_EN[m - 1]} ${y}`;
  return `${String(m).padStart(2, '0')}/${y}`;
}

export function makeIdentity(rng, role, nameKind) {
  let first, last, mid = '', gender = rng.chance(0.5) ? 'M' : 'F';
  if (nameKind === 'expat') {
    first = rng.pick(gender === 'M' ? D.EN_FIRST_M : D.EN_FIRST_F); last = rng.pick(D.EN_LAST);
  } else if (nameKind === 'envi') {
    first = rng.pick(gender === 'M' ? D.EN_FIRST_M : D.EN_FIRST_F); last = rng.pick(D.VN_SURNAMES);
  } else {
    last = rng.pick(D.VN_SURNAMES); mid = rng.pick(gender === 'M' ? D.VN_MID_M : D.VN_MID_F); first = rng.pick(gender === 'M' ? D.VN_GIVEN_M : D.VN_GIVEN_F);
  }
  const full = [last, mid, first].filter(Boolean).join(' ');
  const display = nameKind === 'vi' ? full : `${first} ${last}`;
  const ascii = stripDia(display);
  const e = stripDia(first).toLowerCase(), l = stripDia(last).toLowerCase();
  const emailStyle = rng.int(0, 3);
  const local = [`${e}.${l}${rng.int(1, 99)}`, `${l}${e}${rng.int(80, 99)}`, `${e}${l[0]}${rng.int(1, 999)}`, `${e}_${l}`][emailStyle];
  const dom = rng.pick(['mailbox.example', 'postbox.example', 'webmail.example']);
  const phone = () => { const a = rng.pick(['90', '91', '93', '94', '96', '97', '98', '77', '78', '85']); const b = rng.digits(3), c = rng.digits(4); return rng.chance(0.5) ? `+84 ${a} ${b} ${c}` : `0${a} ${b} ${c}`; };
  const city = rng.pick(D.CITIES);
  const birthYear = 2026 - rng.int(22, 55);
  return { gender, nameKind, display, ascii, first, last, email: `${local}@${dom}`, phone: phone(), phone2: rng.chance(0.2) ? phone() : null, makePhone: phone, city, address: `${rng.int(2, 380)} ${rng.pick(D.STREETS)}, ${city}`, birthYear, dob: `${String(rng.int(1, 28)).padStart(2, '0')}/${String(rng.int(1, 12)).padStart(2, '0')}/${birthYear}`, slugBase: slug(ascii) };
}

function makeHistory(rng, role, level, yearsDomain, employerKind) {
  const prof = D.ROLES[role];
  const isBank = prof.client === 'bank';
  const totalMonths = Math.round(yearsDomain * 12);
  const nJobs = clamp(1 + Math.floor(yearsDomain / 3.5) + (rng.chance(0.3) ? 1 : 0), 1, 5);
  const cuts = [];
  for (let i = 0; i < nJobs; i++) cuts.push(0.4 + rng.next());
  const sum = cuts.reduce((a, b) => a + b, 0);
  let months = cuts.map((x) => Math.max(5, Math.round(totalMonths * x / sum)));
  const unemployedMonths = rng.chance(0.2) ? rng.int(1, 7) : 0;
  let endIdx = NOW.y * 12 + (NOW.m - 1) - unemployedMonths; // month index of end of latest job
  const jobs = [];
  const pool = isBank ? (employerKind === 'bank' ? D.BANK_EMPLOYERS : employerKind === 'fin' ? D.FIN_EMPLOYERS : D.OTHER_EMPLOYERS) : D.TECH_EMPLOYERS;
  const emps = rng.shuffle(pool);
  for (let i = 0; i < nJobs; i++) {
    const end = endIdx, start = end - months[i];
    const lvl = clamp(level - i, 0, 3);
    jobs.push({
      employer: emps[i % emps.length], sector: employerKind, current: i === 0 && unemployedMonths === 0,
      start: [Math.floor(start / 12), (start % 12) + 1], end: i === 0 && unemployedMonths === 0 ? null : [Math.floor(end / 12), (end % 12) + 1],
      titleVi: prof.titles[lvl], titleEn: (prof.en || prof.titles)[lvl], lvl,
      place: isBank ? rng.pick(D.BRANCHES) + ', ' + rng.pick(D.CITIES) : rng.pick(D.CITIES),
    });
    endIdx = start - rng.int(0, 3);
  }
  return jobs;
}

function certYear(rng) { return rng.int(2016, 2025); }

export function claimLines(c, rng) { return c.line; }

function mkClaim(id, kind, tag, status, value, enLine, viLine, extra = {}) {
  return { id, kind, tag, status, value, line: { en: enLine, vi: viLine }, ...extra };
}

export function buildClaims(rng, role, level, yearsDomain, employerKind, opts = {}) {
  const prof = D.ROLES[role];
  const claims = [];
  const boost = (level - 1.5) * 0.07;
  const weak = opts.weak ? 0.45 : 1;
  const addSkill = (tag, p, forceFull) => {
    const pp = clamp((p + boost) * weak, 0.02, 0.97);
    const t = D.TAGS[tag];
    const r = rng.next();
    if (forceFull || r < pp) claims.push(mkClaim(`skill:${tag}`, 'skill', tag, 'full', null, t[2], t[3]));
    else if (rng.chance(0.6)) claims.push(mkClaim(`skill:${tag}`, 'skill', tag, 'partial', null, `Learning ${t[0]}: online course, not used in a project yet`, `Đang học ${t[1]}: khóa học trực tuyến, chưa dùng trong dự án`));
  };
  const seen = new Set();
  const add = (tag, p, f) => { if (seen.has(tag)) return; seen.add(tag); addSkill(tag, p, f); };
  if (prof.stacks) { const st = opts.stack || rng.weighted(prof.stacks); add(st, 0.97, !opts.weak); }
  for (const [tag, p] of Object.entries(prof.core)) add(tag, p, opts.forceCore);
  for (const [tag, p] of Object.entries(prof.extra)) add(tag, p * (prof.client === 'bank' ? 0.65 : 1), false);
  // years
  const yrs = Math.floor(yearsDomain + 0.0001);
  const dl = D.DOMAIN_LABEL[prof.domain];
  claims.push(mkClaim(`years:${prof.domain}`, 'years', prof.domain, 'full', yrs,
    yrs < 1 ? `Less than 1 year of experience in ${dl[0]}` : `${yrs} ${yrs === 1 ? 'year' : 'years'} of experience in ${dl[0]}`,
    yrs < 1 ? `Dưới 1 năm kinh nghiệm ${dl[1]}` : `${yrs} năm kinh nghiệm ${dl[1]}`));
  // field (bank only)
  if (prof.client === 'bank') {
    if (employerKind === 'bank') claims.push(mkClaim('field:banking', 'field', 'banking', 'full', null, rng.pick(['Sector: retail and SME banking', 'Sector: commercial banking']), rng.pick(['Lĩnh vực: ngân hàng bán lẻ và SME', 'Lĩnh vực: ngân hàng thương mại'])));
    else if (employerKind === 'fin') claims.push(mkClaim('field:banking', 'field', 'banking', 'partial', null, 'Sector: consumer finance and securities (not a bank)', 'Lĩnh vực: tài chính tiêu dùng và chứng khoán (không phải ngân hàng)'));
  }
  // certificates
  for (const [tag, p] of Object.entries(prof.certs)) {
    const pp = clamp((p + boost * 0.5) * weak, 0, 0.95);
    const y = certYear(rng);
    if (opts.forceCert === tag || rng.next() < pp) claims.push(mkClaim(`cert:${tag}`, 'certificate', tag, 'full', y, `${D.CERTS[tag]}, ${y}`, `${D.CERTS[tag]}, năm ${y}`));
    else if (rng.chance(0.12)) claims.push(mkClaim(`cert:${tag}`, 'certificate', tag, 'partial', 2027, `${D.CERTS[tag]}: exam booked for 2027`, `${D.CERTS[tag]}: đã đăng ký thi năm 2027`));
  }
  // english level
  let lvl = prof.en_level[level];
  if (rng.chance(0.2)) lvl = clamp(lvl + (rng.chance(0.5) ? -1 : 1), 1, 3);
  if (opts.weak) lvl = Math.min(lvl, 2);
  if (!rng.chance(0.07)) {
    const ie = (rng.int(65, 80) / 10).toFixed(1), ic = (rng.int(50, 64) / 10).toFixed(1), tc = rng.int(600, 880);
    const L = { 3: [`English: fluent, IELTS ${ie}`, `Tiếng Anh: thành thạo, IELTS ${ie}`], 2: [`English: working proficiency, TOEIC ${tc}`, `Tiếng Anh: sử dụng được trong công việc, TOEIC ${tc}`], 1: ['English: basic, reading only', 'Tiếng Anh: cơ bản, chỉ đọc hiểu'] }[lvl];
    claims.push(mkClaim('lang:en', 'language', 'en', 'full', lvl, L[0], L[1]));
  }
  return claims;
}

export function buildPeople() {
  const people = [];
  let seq = { bank: 0, silico: 0 };
  const roleList = [];
  for (const [role, n] of Object.entries(D.ROLE_COUNTS)) for (let i = 0; i < n; i++) roleList.push(role);
  for (const role of roleList) {
    const client = D.ROLES[role].client;
    seq[client]++;
    const id = `${client === 'bank' ? 'cb' : 'si'}-${String(seq[client]).padStart(3, '0')}`;
    const rng = new Rng('person:' + id);
    const prof = D.ROLES[role];
    const level = role === 'executive' ? rng.weighted([[0, 1], [1, 2], [2, 2], [3, 3]]) : rng.weighted([[0, 3], [1, 4], [2, 3], [3, 1.5]]);
    const [a, b] = prof.yearsRange;
    const span = b - a, q = [[0, 0.3], [0.2, 0.5], [0.45, 0.8], [0.7, 1]][level];
    const yearsDomain = Math.round((a + span * (q[0] + (q[1] - q[0]) * rng.next())) * 2) / 2;
    const employerKind = client === 'bank' ? rng.weighted([['bank', 0.87], ['fin', 0.09], ['other', 0.04]]) : 'tech';
    const nameKind = client === 'bank' ? 'vi' : rng.weighted([['vi', 0.72], ['envi', 0.2], ['expat', 0.08]]);
    const ident = makeIdentity(rng, role, nameKind);
    people.push({ id, client, role, level, yearsDomain, employerKind, ident, flags: [], rng });
  }
  return people;
}

export function finishPerson(p, opts = {}) {
  const rng = new Rng('finish:' + p.id);
  p.claims = buildClaims(rng, p.role, p.level, p.yearsDomain, p.employerKind, opts);
  p.history = makeHistory(rng, p.role, p.level, p.yearsDomain, p.employerKind);
  {
    // Years as the AI contract counts them: sum of role months, "present" ends at the scoring date 2026-12.
    const ym = (a) => a[0] * 12 + (a[1] - 1);
    const months = p.history.reduce((s, j) => s + ((j.end ? ym(j.end) : 2026 * 12 + 11) - ym(j.start)), 0);
    const yc = p.claims.find((c) => c.kind === 'years');
    const yrs = Math.floor(months / 12);
    const dl = D.DOMAIN_LABEL[D.ROLES[p.role].domain];
    yc.exact = Math.round((months / 12) * 100) / 100; yc.value = yrs;
    yc.line = { en: yrs < 1 ? `Less than 1 year of experience in ${dl[0]}` : `${yrs} ${yrs === 1 ? 'year' : 'years'} of experience in ${dl[0]}`, vi: yrs < 1 ? `Dưới 1 năm kinh nghiệm ${dl[1]}` : `${yrs} năm kinh nghiệm ${dl[1]}` };
  }
  const ident = p.ident;
  p.planted = [];
  const plant = (kind, value) => { if (value) p.planted.push({ kind, value }); };
  plant('name', ident.display);
  if (ident.display !== ident.ascii) plant('name_ascii', ident.ascii);
  plant('email', ident.email);
  plant('phone', ident.phone);
  if (ident.phone2) plant('phone', ident.phone2);
  p.idNumber = null;
  if (rng.chance(p.client === 'bank' ? 0.45 : 0.15)) { p.idNumber = String(rng.int(1, 96)).padStart(3, '0') + rng.int(0, 3) + String(ident.birthYear % 100).padStart(2, '0') + rng.digits(6); plant('id_number', p.idNumber); }
  p.links = [];
  if (rng.chance(p.client === 'silico' ? 0.7 : 0.35)) { const l = `linkedin.com/in/${ident.slugBase}-${rng.hex(3)}`; p.links.push(l); plant('profile_link', l); }
  if (p.client === 'silico' && rng.chance(0.5)) { const g = `github.com/${ident.slugBase.split('-').slice(-1)[0]}${ident.slugBase[0]}${rng.int(1, 99)}`; p.links.push(g); plant('profile_link', g); }
  p.showDob = rng.chance(0.4); if (p.showDob) plant('date_of_birth', ident.dob);
  plant('address', ident.address);
  p.salary = null;
  if (rng.chance(p.client === 'bank' ? 0.5 : 0.25)) {
    if (p.client === 'bank') { const base = p.role === 'executive' ? rng.int(160, 320) : p.role === 'teller' ? rng.int(10, 18) : rng.int(18, 60); p.salary = { vi: `Mức lương hiện tại: ${base} triệu đồng/tháng`, en: `Current salary: ${base} million VND per month`, values: [`${base} triệu đồng/tháng`, `${base} million VND per month`] }; }
    else { const v = rng.int(14, 55) * 100; p.salary = { vi: `Mức lương mong muốn: ${v} USD (net)`, en: `Expected salary: USD ${v} net`, values: [`${v} USD (net)`, `USD ${v} net`] }; }
    for (const v of p.salary.values) plant('pay', v);
  }
  p.referee = rng.chance(0.4) ? { name: makeIdentity(rng, p.role, p.client === 'bank' ? 'vi' : 'vi').display, phone: ident.makePhone() } : null;
  if (p.referee) { plant('referee_name', p.referee.name); plant('phone', p.referee.phone); }
  for (const j of p.history) plant('employer', j.employer);
  p.school = rng.pick(p.client === 'bank' ? D.SCHOOLS_BANK : D.SCHOOLS_TECH);
  p.eduYear = p.history[p.history.length - 1].start[0] - rng.int(0, 2);
  p.eduField = p.client === 'bank' ? rng.pick(['Tài chính - Ngân hàng', 'Kế toán', 'Quản trị kinh doanh', 'Kinh tế đối ngoại']) : rng.pick(['Công nghệ thông tin', 'Khoa học máy tính', 'Kỹ thuật phần mềm', 'Hệ thống thông tin']);
  p.quality = rng.weighted([['good', 0.4], ['average', 0.4], ['poor', 0.2]]);
  p.hobby = rng.int(0, 3);
  return p;
}
