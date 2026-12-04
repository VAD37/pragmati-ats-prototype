// A one-page PDF no earlier run has read, so no stored AI reply can answer for it: a short CV with a random name and number.
import fs from 'node:fs';
import path from 'node:path';
import { OUT } from './lib.ts';

export function uniquePdf(): string {
  const n = Math.floor(Math.random() * 900000 + 100000);
  const lines = [`Story Limit ${n}`, 'Operations Officer', `Email: limit${n}@example.org`, 'Experience', `2019-2025 Operations Officer, Example Works ${n}`, 'Handled payment operations, reconciliation and daily reports for 6 years.', 'Skills: banking operations, reconciliation, Advanced Excel'];
  const body = 'BT /F1 12 Tf 14 TL 50 780 Td ' + lines.map(l => `(${l}) Tj T*`).join(' ') + ' ET';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const off: number[] = [];
  objs.forEach((o, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  fs.mkdirSync(OUT, { recursive: true });
  const f = path.join(OUT, `Story_Limit_${n}.pdf`);
  fs.writeFileSync(f, pdf, 'latin1');
  return f;
}
