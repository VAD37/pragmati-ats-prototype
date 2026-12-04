import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import JSZip from 'jszip';
import path2 from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from './data.mjs';
import { sha256 } from './util.mjs';

const ROOT = path2.resolve(path2.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'dejavu-fonts-ttf', 'ttf');

const RESP = {
  teller: { vi: ['Thực hiện giao dịch tiền gửi, rút tiền, chuyển khoản tại quầy', 'Kiểm đếm, cân quỹ cuối ngày và bàn giao quỹ', 'Hướng dẫn khách mở tài khoản, thẻ và dịch vụ ngân hàng điện tử', 'Giới thiệu sản phẩm phù hợp cho khách đến quầy'] },
  risk: { vi: ['Thẩm định và chấm điểm rủi ro hồ sơ tín dụng doanh nghiệp, SME', 'Lập báo cáo rủi ro tín dụng hằng tháng cho Giám đốc khối', 'Hỗ trợ kiểm tra sức chịu đựng và báo cáo vốn theo quy định', 'Phối hợp với khối kinh doanh về hạn mức và cảnh báo sớm'] },
  ops: { en: ['Process domestic and cross-border payments before the daily cut-off', 'Reconcile nostro and settlement accounts and clear breaks', 'Prepare daily and month-end operations reports', 'Work with branches and the risk team on payment exceptions'] },
  branch_manager: { vi: ['Điều hành hoạt động kinh doanh của phòng giao dịch', 'Xây dựng và theo dõi kế hoạch kinh doanh, chi phí hằng tháng', 'Phê duyệt tín dụng bán lẻ trong hạn mức được ủy quyền', 'Tuyển dụng, đào tạo và đánh giá nhân viên trong đơn vị'] },
  executive: { en: ['Run the treasury division and its annual budget', 'Own the funding plan, liquidity ratios and the capital plan', 'Report to the Board and the Asset-Liability Committee each quarter', 'Lead and develop a team of senior treasury managers'] },
  compliance: { vi: ['Giám sát giao dịch và rà soát hồ sơ theo quy định phòng chống rửa tiền', 'Sàng lọc khách hàng và giao dịch theo danh sách cấm vận', 'Lập và nộp báo cáo định kỳ cho cơ quan quản lý', 'Soạn thảo và cập nhật chính sách tuân thủ nội bộ'] },
  backend: { en: ['Build and run backend services for the client\'s payments platform', 'Design APIs and data models with the product team', 'Review code and mentor two junior engineers', 'Take part in the on-call rota for the pod'] },
  frontend: { en: ['Build customer-facing web screens for the client\'s dashboard', 'Work with designers to turn mock-ups into reusable components', 'Review pull requests and keep the component library tidy', 'Help QA to reproduce UI bugs'] },
  qa: { en: ['Own the automated test suites for the pod\'s web and API releases', 'Plan test cycles with the product owner before each release', 'Report and triage defects with the developers', 'Keep test results visible to the client every sprint'] },
  devops: { en: ['Run the pod\'s cloud environments and deployment pipelines', 'Keep services observable with dashboards and alerts', 'Help teams cut deployment time and cloud cost', 'Respond to incidents and write short post-mortems'] },
  data: { en: ['Build and run data pipelines that feed the client\'s reports', 'Model tables and keep data quality checks green', 'Work with analysts to define metrics', 'Document data sources and owners'] },
  architect: { en: ['Set the technical direction for the pod\'s platform', 'Run design reviews and write architecture decision records', 'Work with the client\'s architects on roadmaps and risks', 'Coach senior engineers on design and delivery'] },
};
const PAY_LINE = {
  cb_band_staff: { vi: 'Thu nhập: 12 - 18 triệu đồng/tháng + thưởng KPI', en: 'Pay: 12 to 18 million VND per month + KPI bonus' },
  cb_band_specialist: { vi: 'Thu nhập: 22 - 38 triệu đồng/tháng, thỏa thuận theo năng lực', en: 'Pay: 22 to 38 million VND per month, depending on experience' },
  cb_band_manager: { vi: 'Thu nhập: 55 - 85 triệu đồng/tháng + thưởng kinh doanh', en: 'Pay: 55 to 85 million VND per month + sales bonus' },
  cb_band_executive: { vi: 'Thu nhập: bảo mật, trao đổi trực tiếp', en: 'Package: confidential, to be discussed directly' },
};

export function jobText(job) {
  const lang = job.lang, vi = lang === 'vi';
  const L = [];
  const title = vi ? job.title_vi : job.title_en;
  const musts = job.criteria.filter((c) => c.must), nices = job.criteria.filter((c) => !c.must);
  const resp = (RESP[job.role] || {})[lang] || (RESP[job.role] || {}).vi || (RESP[job.role] || {}).en;
  const client = job.client === 'bank' ? (vi ? 'Ngân hàng Carbon Bank Việt Nam' : 'Carbon Bank Vietnam') : 'Silico Offshore Engineering Hub';
  L.push(vi ? `TUYỂN DỤNG: ${title}` : `HIRING: ${title}`);
  L.push(`${vi ? 'Đơn vị' : 'Company'}: ${client}${job.pod ? ` (${job.pod.replace('pod_', 'pod ').replace(/_/g, ' ')})` : ''}`);
  L.push(`${vi ? 'Địa điểm' : 'Location'}: ${job.place}`);
  L.push(`${vi ? 'Cấp bậc' : 'Level'}: ${job.level}`);
  if (job.pay_band) L.push(PAY_LINE[job.pay_band][lang]);
  if (job.position_id) L.push(`${vi ? 'Mã vị trí ngân sách' : 'Budgeted position'}: ${job.position_id}`);
  L.push('');
  L.push(vi ? 'MÔ TẢ CÔNG VIỆC' : 'ABOUT THE ROLE');
  for (const r of resp) L.push(`- ${r}`);
  L.push('');
  L.push(vi ? 'YÊU CẦU BẮT BUỘC' : 'MUST HAVE');
  for (const c of musts) L.push(`- ${vi ? c.vi || c.en : c.en}`);
  if (nices.length) { L.push(''); L.push(vi ? 'LÀ MỘT LỢI THẾ' : 'NICE TO HAVE'); for (const c of nices) L.push(`- ${vi ? c.vi || c.en : c.en}`); }
  if (job.notTheCriteria.length) { L.push(''); L.push(vi ? 'KHÁC' : 'ALSO'); for (const n of job.notTheCriteria) L.push(`- ${n.split(':')[0]}`); }
  L.push('');
  L.push(vi ? 'QUYỀN LỢI: bảo hiểm sức khỏe, 13 tháng lương, đào tạo nội bộ.' : 'BENEFITS: health cover, 13th-month pay, learning budget.');
  L.push(vi ? 'Gửi CV về địa chỉ tuyển dụng của đơn vị, ghi rõ vị trí ứng tuyển.' : 'Send your CV to the hiring address and name the role you apply for.');
  return L;
}

function pdfBuf(lines) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56, info: { CreationDate: new Date('2026-12-01T00:00:00Z'), ModDate: new Date('2026-12-01T00:00:00Z'), Producer: 'cv-generator', Creator: 'cv-generator' } });
    const ch = []; doc.on('data', (c) => ch.push(c)); doc.on('end', () => resolve(Buffer.concat(ch)));
    doc.registerFont('r', path2.join(ROOT, 'DejaVuSans.ttf')); doc.registerFont('b', path2.join(ROOT, 'DejaVuSans-Bold.ttf'));
    lines.forEach((l, i) => { const head = i === 0 || /^[A-ZÀ-Ỹ ]{6,}$/.test(l); doc.font(head ? 'b' : 'r').fontSize(i === 0 ? 15 : head ? 10.5 : 10).fillColor('#111').text(l || ' ', { lineGap: 2 }); });
    doc.end();
  });
}
async function docxBuf(lines) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = lines.map((l, i) => `<w:p><w:r><w:rPr>${i === 0 || /^[A-ZÀ-Ỹ ]{6,}$/.test(l) ? '<w:b/>' : ''}<w:sz w:val="${i === 0 ? 30 : 21}"/></w:rPr><w:t xml:space="preserve">${esc(l)}</w:t></w:r></w:p>`).join('');
  const zip = new JSZip(); const o = { date: new Date('2026-12-01T00:00:00Z'), createFolders: false };
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>', o);
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>', o);
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`, o);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 }, platform: 'UNIX' });
}

export async function generateJobs(root) {
  const dir = path.join(root, 'jobs');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^(cb|si)_/.test(f)) fs.rmSync(path.join(dir, f));
  const meta = [];
  for (const job of D.JOBS) {
    const lines = jobText(job);
    let buf, ext = job.file;
    if (ext === 'txt') buf = Buffer.from(lines.join('\n') + '\n', 'utf8');
    else if (ext === 'md') buf = Buffer.from(lines.map((l, i) => (i === 0 ? `# ${l}` : /^[A-ZÀ-Ỹ ]{6,}$/.test(l) ? `\n## ${l}` : l)).join('\n') + '\n', 'utf8');
    else if (ext === 'pdf') buf = await pdfBuf(lines);
    else buf = await docxBuf(lines);
    const file = `${job.id}.${ext}`;
    fs.writeFileSync(path.join(dir, file), buf);
    meta.push({
      id: job.id, client: job.client, file, format: ext, language: job.lang, title: job.lang === 'vi' ? job.title_vi : job.title_en, level: job.level, place: job.place,
      pod: job.pod || null, position_id: job.position_id || null, pay_band: job.pay_band || null, role_family: job.role, confidential: job.confidential || undefined,
      confirmed_criteria: job.criteria.map((c, i) => ({ n: i + 1, must: c.must, kind: c.kind, tag: c.tag, level: c.level, text_en: c.en, text_vi: c.vi || undefined })),
      not_criteria: job.notTheCriteria, bytes: buf.length, sha256: sha256(buf),
    });
  }
  fs.writeFileSync(path.join(dir, 'jobs.json'), JSON.stringify({ note: 'Criteria a careful recruiter confirms from each job text. kind: skill, years (level = minimum years), certificate, language (level 1 basic, 2 working, 3 fluent), field. must=false means nice-to-have. Pay band is never sent to the AI.', jobs: meta }, null, 2) + '\n');
  return meta;
}
