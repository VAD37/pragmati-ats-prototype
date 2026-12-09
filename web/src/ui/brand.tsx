import { useState, type CSSProperties } from 'react';
import type { Brand, Job, Unit } from '../api/types';
import { getLang, isKey, t } from '../i18n';

// The client's look comes from data (session.client.accent and .logo), never from a client code.

const FALLBACK = '#2A4D8F';
const HEX = /^#[0-9a-f]{6}$/i;

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const toHex = (c: number[]) => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;
/** Relative luminance of a #rrggbb colour (WCAG 2). */
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Contrast ratio of two #rrggbb colours, 1 to 21. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Text colour on a fill of this accent: black or white, whichever reads better. Always at least 4.5 to 1. */
export const onAccent = (hex: string) => (contrast(hex, '#000000') >= contrast(hex, '#ffffff') ? '#000000' : '#ffffff');
/** The accent made darker, only far enough, so text in it holds `min` to 1 on white. A dark accent comes back as it is. */
export function accentText(hex: string, min = 5) {
  let c: number[] = rgb(hex);
  for (let i = 0; i < 40 && contrast(toHex(c), '#ffffff') < min; i++) c = c.map((x) => x * 0.93);
  return toHex(c);
}

/** CSS variables for one client's accent. Put the result on a wrapper element. Text on the accent and accent text on the page are chosen by luminance, so any colour holds 4.5 to 1. */
export function brandVars(b: Brand | null | undefined): CSSProperties {
  const a = b?.accent && HEX.test(b.accent) ? b.accent : FALLBACK;
  return { ['--brand' as string]: a, ['--on-brand' as string]: onAccent(a), ['--brand-text' as string]: accentText(a) } as CSSProperties;
}

/** The mark for a client with no logo file: the first letters of its first two words ("Northwind Retail Group" gives "NR"). */
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || '?';
/** The made-up logo: web/public/brands/<logo>.svg. With no logo key, a tile with the first letter. */
export function Logo({ brand, name, size = 40 }: { brand?: Brand | null; name: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const key = brand?.logo && /^[a-z0-9_-]+$/i.test(brand.logo) ? brand.logo : null;
  if (key && !broken) {
    return <img className="logo" src={`/brands/${key}.svg`} width={size} height={size} alt="" onError={() => setBroken(true)} />;
  }
  return (
    <span className="logo logo-letter" style={{ width: size, height: size, fontSize: size * (initials(name).length > 1 ? 0.4 : 0.5) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

// ---------- words for units: from the client's data (unit.kind_label), never a word list in code ----------
/** The word for one unit, or several of the same kind. Without a label, the kind sent by the server. */
export function unitWord(u: Unit | undefined, n = 1) {
  if (!u) return n === 1 ? 'unit' : 'units';
  // Vietnamese: the client's word for this kind comes from the server in English; a translated word, if the dictionary has one, wins.
  const k = `unit.${u.kind}.${n === 1 ? 'one' : 'other'}`;
  if (getLang() === 'vi' && isKey(k)) return t(k);
  const one = u.kind_label || u.kind.replace(/_/g, ' ');
  if (n === 1) return one;
  return u.kind_label_plural || (/(s|x|ch|sh)$/.test(one) ? `${one}es` : `${one}s`);
}
/** One unit of each kind, in the order they first appear. */
const byKind = (units: Unit[]) => {
  const m = new Map<string, { u: Unit; n: number }>();
  for (const u of units) {
    const e = m.get(u.kind);
    if (e) e.n++;
    else m.set(u.kind, { u, n: 1 });
  }
  return [...m.values()];
};
/** "a, b and c" or "a, b or c", in the screen's language. */
const join = (xs: string[], type: 'conjunction' | 'disjunction') =>
  xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${t(type === 'conjunction' ? 'common.and' : 'common.or')} ${xs[xs.length - 1]}`;
/** "Thu Duc Transaction Office", or "6 main branches, 42 branches and 8 departments". */
export function unitsLine(units: Unit[]) {
  if (units.length === 1) return units[0].name;
  return join(byKind(units).map(({ u, n }) => `${n} ${unitWord(u, n)}`), 'conjunction');
}
/** Plural words for all kinds: "Main branches, branches and departments". */
export function unitsTitle(units: Unit[]) {
  return cap(join(byKind(units).map(({ u }) => unitWord(u, 2)), 'conjunction'));
}
/** The label for a field that picks one of these units: "Main branch, branch or department", "Client pod". */
export function unitLabel(units: Unit[]) {
  return cap(join(byKind(units).map(({ u }) => unitWord(u)), 'disjunction'));
}
/** Units grouped under the unit above them (`parent_id`): each top unit with the units under it, in the order sent. */
export function unitTree(units: Unit[]) {
  const ids = new Set(units.map((u) => u.id));
  const isTop = (u: Unit) => !u.parent_id || !ids.has(u.parent_id);
  return units.filter(isTop).map((top) => ({ top, under: units.filter((u) => u.parent_id === top.id) }));
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The job's outside reference, in the client's own system (`client.job_ref.label` names it). */
export const jobRef = (j: Job) => j.external_ref || null;
/** The reference the screen shows: the client's label, then the value ("Requisition number 4471"); null when the job has none. */
export const jobRefText = (j: Job, label?: string | null) => {
  const r = jobRef(j);
  return r ? (label ? `${label} ${r}` : r) : null;
};
