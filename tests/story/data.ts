// The CV files of the story: the tracked CV set of the client (bad files left out) topped up with variants, and a ZIP.
import fs from 'node:fs';
import type { Json } from './lib.ts';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, OUT } from './lib.ts';
import type { Client } from './lib.ts';

export type CvFile = { id: string; file: string; abs: string; role: string; sha256?: string };

const cvs = path.join(ROOT, 'fixtures', 'cvs');

/** Files for the hand upload: every readable file of the client's set (the byte copy and the second file of one person included, which step 3 needs), then variants up to `want`. */
export function handFiles(client: Client, want: number): CvFile[] {
  const man = JSON.parse(fs.readFileSync(path.join(cvs, 'manifest.json'), 'utf8'));
  const base: CvFile[] = man.files
    .filter((f: Json) => f.client === client.fixture && f.format !== 'bad' && !f.bad_kind && !f.duplicate_of)
    .map((f: Json) => ({ id: f.id, file: path.basename(f.file), abs: path.join(cvs, f.file), role: f.role, sha256: f.sha256}));
  const out = base.slice(0, want);
  const vdir = path.join(cvs, 'variants', client.fixture === 'bank' ? 'bank' : 'silicovol');
  try {
    const vm = JSON.parse(fs.readFileSync(path.join(vdir, 'manifest.json'), 'utf8'));
    for (const v of vm.files) {
      if (out.length >= want) break;
      if (v.expect !== 'ok' || v.bad_kind || v.duplicate_of || v.same_person_as) continue;
      out.push({ id: v.id, file: v.file, abs: path.join(vdir, v.file), role: v.role});
    }
  } catch { /* no variants made here: the hand batch is the tracked set only */ }
  return out;
}

/** A ZIP with the given files, stored (no compression), written under .agents/local/stories/. */
export function makeZip(name: string, files: CvFile[], copies: { of: CvFile; as: string }[] = []): string {
  const all: CvFile[] = [...files, ...copies.map(c => ({ ...c.of, file: c.as }))];
  return writeZip(name, all);
}
function writeZip(name: string, files: CvFile[]): string {
  const parts: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
  for (const f of files) {
    const data = fs.readFileSync(f.abs); const nm = Buffer.from(f.file, 'utf8'); const crc = zlib.crc32(data);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6);
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(nm.length, 26);
    parts.push(head, nm, data);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nm.length, 28); cd.writeUInt32LE(offset, 42);
    central.push(cd, nm); offset += 30 + nm.length + data.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
  fs.mkdirSync(OUT, { recursive: true });
  const p = path.join(OUT, name);
  fs.writeFileSync(p, Buffer.concat([...parts, cdBuf, end]));
  return p;
}

/** The people the story looks for by name: the pair that is one person in two files, and the one the other pod or branch may not see. */
export const PEOPLE: Record<'bank' | 'silico', { merged: string; mergedIds: string[]; fenced: string; fencedIds: string[] }> = {
  bank: { merged: 'Bui Ngoc Chi', mergedIds: ['cb-005', 'cb-047'], fenced: 'Thái Hoàng Lâm', fencedIds: ['cb-036'] },
  silico: { merged: 'Leon Phan', mergedIds: ['si-009', 'si-049'], fenced: 'Rachel Whitfield', fencedIds: ['si-002'] },
};

export type Planted = { kind: string; value: string };
export type ManifestRow = { id: string; file: string; client: string; role: string; pages: number; flags: string[]; planted: Planted[]; hidden_instruction?: unknown; expected_band?: string };
let cache: Map<string, ManifestRow> | null = null;
/** The tracked CV set's manifest by file name (without folders) and by id. */
export function manifestRows(): Map<string, ManifestRow> {
  if (cache) return cache;
  const m = JSON.parse(fs.readFileSync(path.join(cvs, 'manifest.json'), 'utf8'));
  cache = new Map();
  for (const f of m.files) { cache.set(f.id, f); cache.set(path.basename(f.file), f); }
  for (const set of ['bank', 'silicovol']) {
    try {
      const vm = JSON.parse(fs.readFileSync(path.join(cvs, 'variants', set, 'manifest.json'), 'utf8'));
      for (const v of vm.files) if (!cache.has(v.file)) cache.set(v.file, { id: v.id, file: v.file, client: v.client, role: v.role, pages: v.pages, flags: [], planted: v.planted ?? [] });
    } catch { /* not made here */ }
  }
  return cache;
}
/** The expected band of a CV against the story job's role, from fixtures/expected (written before any product ran), if it names one. */
export function plantedOf(fileName: string): Planted[] { return manifestRows().get(fileName)?.planted ?? []; }

/** The band a careful reading gives a CV for a job (fixtures/expected/pairs.json), or null when that pair is not in the file. */
export function expectedBand(cvId: string, jobId: string): string | null {
  const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures', 'expected', 'pairs.json'), 'utf8'));
  return p.pairs.find((x: Json) => x.cv_id === cvId && x.job_id === jobId)?.expected_band ?? null;
}
export const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
