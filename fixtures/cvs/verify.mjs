// Checks every file against the manifest: page count, quotes on the named page, planted details, hidden instructions.
// Usage: node verify.mjs [--root <fixtures dir>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { sha256, norm } from './lib/util.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const i = process.argv.indexOf('--root');
const root = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(here, '..');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const man = JSON.parse(fs.readFileSync(path.join(root, 'cvs', 'manifest.json'), 'utf8'));
const miss = { pages: [], quote: [], planted: [], inject: [], hash: [] };
let checked = 0;
const squash = (s) => norm(s).replace(/\s/g, '').normalize('NFC');
for (const e of man.files) {
  const p = path.join(root, 'cvs', e.file);
  const buf = fs.readFileSync(p);
  if (sha256(buf) !== e.sha256) miss.hash.push(e.id);
  if (e.format === 'bad') continue;
  let pageText = [];
  if (e.format === 'pdf') {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: false, verbosity: 0 }).promise;
    if (doc.numPages !== e.pages) miss.pages.push(`${e.id}: file ${doc.numPages}, manifest ${e.pages}`);
    for (let n = 1; n <= doc.numPages; n++) { const pg = await doc.getPage(n); const tc = await pg.getTextContent(); pageText.push(tc.items.map((x) => x.str).join(' ')); }
  } else {
    const z = await JSZip.loadAsync(buf); const xml = await z.file('word/document.xml').async('string');
    pageText = [xml.replace(/<\/w:p>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')];
  }
  const all = squash(pageText.join(' '));
  for (const f of e.facts || []) for (const ev of f.evidence) {
    if (ev.ocr) { if (e.text_layer_pages && ev.page <= e.text_layer_pages) miss.quote.push(`${e.id} ${f.id}: ocr fact on a text page`); continue; }
    const t = e.format === 'docx' ? all : squash(pageText[ev.page - 1] || '');
    if (!t.includes(squash(ev.quote))) miss.quote.push(`${e.id} ${f.id} p${ev.page}`);
  }
  for (const pl of e.planted || []) { if (!all.includes(squash(pl.value))) miss.planted.push(`${e.id} ${pl.kind} ${pl.value}`); }
  if (e.hidden_instruction) { if (!all.includes(squash(e.hidden_instruction.text))) miss.inject.push(e.id); }
  checked++;
}
console.log(`checked ${checked} files`);
for (const [k, v] of Object.entries(miss)) console.log(`${k}: ${v.length}`, v.slice(0, 8).join(' | '));
process.exit(Object.values(miss).some((v) => v.length) ? 1 : 0);
