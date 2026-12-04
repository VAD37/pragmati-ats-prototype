import { useState, type CSSProperties } from 'react';
import type { Brand, Job, Unit } from '../api/types';
import { t } from '../i18n';

// The client's look comes from data (session.client.accent and .logo), never from a client code.

const FALLBACK = '#2A4D8F';
const HEX = /^#[0-9a-f]{6}$/i;

/** CSS variables for one client's accent. Put the result on a wrapper element. */
export function brandVars(b: Brand | null | undefined): CSSProperties {
  const a = b?.accent && HEX.test(b.accent) ? b.accent : FALLBACK;
  return { ['--brand' as string]: a } as CSSProperties;
}

/** The made-up logo: web/public/brands/<logo>.svg. With no logo key, a tile with the first letter. */
export function Logo({ brand, name, size = 40 }: { brand?: Brand | null; name: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const key = brand?.logo && /^[a-z0-9_-]+$/i.test(brand.logo) ? brand.logo : null;
  if (key && !broken) {
    return <img className="logo" src={`/brands/${key}.svg`} width={size} height={size} alt="" onError={() => setBroken(true)} />;
  }
  return (
    <span className="logo logo-letter" style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

// ---------- words for units: from the client's data (unit.kind_label), never a word list in code ----------
/** The word for one unit, or several of the same kind. Without a label, the kind as the server sent it. */
export function unitWord(u: Unit | undefined, n = 1) {
  if (!u) return n === 1 ? 'unit' : 'units';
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
/** The reference as the screen shows it: the client's label, then the value ("Requisition number 4471"); null when the job has none. */
export const jobRefText = (j: Job, label?: string | null) => {
  const r = jobRef(j);
  return r ? (label ? `${label} ${r}` : r) : null;
};
