// Shared readers for the check command and the stage scripts. Node built-ins only.
// Every reader returns empty data for a missing, empty or half-written file. Nothing here throws.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT: string = process.env.REPO_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fallbackIds = [...Array.from({ length: 18 }, (_, i) => String(i + 1)), 'P1', 'P2', 'P3', 'P4', 'P5'];

export type Guards = { ids: string[]; label: string };
export type GuardsParse = Guards | { bad: string[] };
export type CheckRow = { n: number; title: string; guards: Guards | null; guardsSrc: string; badGuards: boolean; parked: string | null };
export type RoleChecks = { stem: string; group: string; role: string; rows: CheckRow[]; state: 'ok' | 'nofile' | 'notable' };
export type Criteria = Record<string, { fields: Record<string, string> }>;

export function read(rel: string): string {
  try { return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; }
}
export function exists(rel: string): boolean { try { return fs.existsSync(path.join(ROOT, rel)); } catch { return false; } }
export function list(rel: string): string[] { try { return fs.readdirSync(path.join(ROOT, rel)).sort(); } catch { return []; } }

// Split one markdown table row into cells. `\|` stays inside a cell.
export function splitRow(line: string): string[] {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = []; let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; }
    else if (s[i] === '|') { cells.push(cur.trim()); cur = ''; }
    else cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

// Section text: from a heading matching `re` to the next heading of the same or higher level.
export function section(text: string, re: RegExp): string {
  const lines = text.split('\n'); let out: string[] | null = null; let level = 0;
  for (const l of lines) {
    const m = /^(#+)\s/.exec(l);
    if (out === null) { if (m && m[1] && re.test(l)) { out = []; level = m[1].length; } continue; }
    if (m && m[1] && m[1].length <= level) break;
    out.push(l);
  }
  return out ? out.join('\n') : '';
}

export function mustIds(): string[] {
  const sec = section(read('.agents/DONE.md'), /^##\s+3\./);
  const ids: string[] = [];
  for (const l of sec.split('\n')) {
    const m = /^\|\s*(P?\d+)\s*\|/.exec(l);
    if (m && m[1] && !ids.includes(m[1])) ids.push(m[1]);
  }
  return ids.length ? ids : fallbackIds;
}
export function mustIdsFound(): boolean {
  const sec = section(read('.agents/DONE.md'), /^##\s+3\./);
  return /^\|\s*(P?\d+)\s*\|/m.test(sec);
}

// Parse a guards text ("2, 14, P4", "1 to 18, P1 to P5", "none (reason)", "all"). Returns ids list or null if nothing readable.
export function parseGuards(text: string, ids: string[]): GuardsParse | null {
  let s = (text || '').trim(); const out: string[] = []; let sawNone = false; let sawAll = false; const bad: string[] = [];
  const tok = /^(?:,|and|\s)+/i;
  for (let guard = 0; s && guard < 200; guard++) {
    s = s.replace(tok, '');
    let m: RegExpExecArray | null;
    if (/^none\b/i.test(s)) { sawNone = true; break; }
    if ((m = /^all\b/i.exec(s))) { sawAll = true; s = s.slice(m[0].length); continue; }
    if ((m = /^(P?\d+)(?:\s*(?:to|-|–)\s*(P?\d+))?/.exec(s))) {
      const a = m[1] ?? '', b = m[2] || a;
      const ia = ids.indexOf(a), ib = ids.indexOf(b);
      if (ia < 0 || ib < 0) bad.push(m[0]);
      else for (let i = Math.min(ia, ib); i <= Math.max(ia, ib); i++) { const id = ids[i]; if (id !== undefined && !out.includes(id)) out.push(id); }
      s = s.slice(m[0].length); continue;
    }
    break;
  }
  if (bad.length) return { bad };
  if (sawAll) return { ids: [...ids], label: 'all' };
  if (sawNone && !out.length) return { ids: [], label: 'none' };
  if (out.length) { const o = ids.filter(i => out.includes(i)); return { ids: o, label: o.join(',') }; }
  return null;
}

export function guardsJson(): Record<string, unknown> {
  try { const o: Record<string, unknown> | null = JSON.parse(read('tests/checks/guards.json')); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}

function roleName(first: string | undefined, stem: string): string {
  const m = /^#\s*Working checks:\s*(.+?)\s*$/.exec(first || '');
  if (!m || !m[1]) return stem;
  return m[1].replace(/\s+(owner|designer)$/i, '');
}
function clean(s: string): string { return s.replace(/`/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(); }

// Roles in index order with their groups.
export function roleIndex(): { stem: string; group: string }[] {
  const out: { stem: string; group: string }[] = []; let group = 'Run';
  for (const l of read('.agents/roles/CLAUDE.md').split('\n')) {
    let m: RegExpExecArray | null;
    if ((m = /^\*\*(.+?)\*\*(?:\s.*)?$/.exec(l))) group = m[1] ?? group;
    else if ((m = /^- \[([a-z0-9-]+)\.md\]/i.exec(l)) && m[1]) out.push({ stem: m[1], group });
  }
  return out;
}

// All checks, in role-index order. Each role: { stem, group, role, state: 'ok'|'nofile'|'notable', rows: [...] }.
export function loadChecks(ids: string[] = mustIds()): RoleChecks[] {
  const gj = guardsJson();
  const idx = roleIndex();
  const present = list('.agents/checks').filter(f => f.endsWith('.md') && f !== 'CLAUDE.md' && f !== 'gates.md').map(f => f.slice(0, -3));
  const order = idx.map(r => r.stem);
  for (const p of present) if (!order.includes(p)) order.push(p);
  const roles: RoleChecks[] = [];
  for (const stem of order) {
    const g = idx.find(r => r.stem === stem);
    const group = g ? g.group : 'Other';
    const text = present.includes(stem) ? read(`.agents/checks/${stem}.md`) : '';
    const role: RoleChecks = { stem, group, role: roleName(text.split('\n')[0], stem), rows: [], state: 'ok' };
    if (!text.trim()) { role.state = 'nofile'; roles.push(role); continue; }
    const sec = section(text, /^##\s+Checks\s*$/);
    let cols: Record<string, number> | null = null;
    for (const line of sec.split('\n')) {
      if (!line.trim().startsWith('|')) continue;
      const cells = splitRow(line);
      if (cells[0] === '#') { const c: Record<string, number> = {}; cells.forEach((x, i) => { c[x.toLowerCase()] = i; }); cols = c; continue; }
      if (!/^\d+$/.test(cells[0] ?? '')) continue;
      const n = Number(cells[0]);
      const ci = cols && cols.check !== undefined ? cols.check : 1;
      const rowText = cells.join(' | ');
      const row: CheckRow = { n, title: clean(cells[ci] || '').slice(0, 80), guards: null, guardsSrc: '?', badGuards: false, parked: null };
      const pm = /Parked:\s*(.*?)(?:\.\s|\.$|\||$)/.exec(rowText);
      if (pm) row.parked = clean(pm[1] ?? '').slice(0, 80) || 'no reason given';
      let g1: GuardsParse | null = null;
      const gm = /Guards:\s*([^|]*)/.exec(rowText);
      if (gm) { g1 = parseGuards((gm[1] ?? '').replace(/^\s*(?=\S)/, '').replace(/\.(\s|$).*/, ''), ids); row.guardsSrc = 'row'; }
      const gc = cols ? cols.guards : undefined;
      if (!g1 && gc !== undefined && cells[gc]) { g1 = parseGuards(cells[gc] ?? '', ids); row.guardsSrc = 'column'; }
      if (!g1 && gj[`${stem}/${n}`] !== undefined) { g1 = parseGuards(String(gj[`${stem}/${n}`]), ids); row.guardsSrc = 'guards.json'; }
      if (g1 && 'bad' in g1) { row.badGuards = true; g1 = null; }
      if (g1) row.guards = g1; else row.guardsSrc = '?';
      role.rows.push(row);
    }
    if (!role.rows.length) role.state = 'notable';
    roles.push(role);
  }
  return roles;
}

// Criteria file: { id: { fields: { clients, given, ... } } }.
export function parseCriteria(rel = '.agents/docs/product/criteria.md'): Criteria {
  const text = read(rel); const out: Criteria = {}; let cur: { fields: Record<string, string> } | null = null; let field: string | null = null;
  for (const l of text.split('\n')) {
    let m: RegExpExecArray | null;
    if ((m = /^##\s+Step\s+(P?\d+)\b/i.exec(l))) { cur = out[(m[1] ?? '').toUpperCase()] = { fields: {} }; field = null; continue; }
    if (/^#{1,2}\s/.test(l)) { cur = null; field = null; continue; }
    if (!cur) continue;
    if ((m = /^\s*(?:[-*]\s+)?\*\*([^*:]+?)\s*:\s*\*\*:?\s*(.*)$/.exec(l)) || (m = /^\s*(?:[-*]\s+)?\*\*([^*:]+?)\*\*\s*:\s*(.*)$/.exec(l))) {
      field = (m[1] ?? '').trim().toLowerCase(); cur.fields[field] = (m[2] ?? '').trim(); continue;
    }
    if (field && l.trim()) cur.fields[field] += ' ' + l.trim();
  }
  return out;
}

const EMPTY = /^(?:tbd|todo|n\/a|none yet|\?+|-+|…|\.\.\.)?\.?$/i;
export function filled(v: unknown): v is string { return typeof v === 'string' && !EMPTY.test(v.trim()); }
