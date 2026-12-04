import { useState, type CSSProperties } from 'react';
import type { Brand, Job, Unit } from '../api/types';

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
/** "Thu Duc Transaction Office", or "2 branches and 4 departments". */
export function unitsLine(units: Unit[]) {
  if (units.length === 1) return units[0].name;
  return byKind(units)
    .map(({ u, n }) => `${n} ${unitWord(u, n)}`)
    .join(' and ');
}
/** Plural words for all kinds: "Branches and departments". */
export function unitsTitle(units: Unit[]) {
  return cap(byKind(units).map(({ u }) => unitWord(u, 2)).join(' and '));
}
/** The label for a field that picks one of these units: "Branch or department", "Client pod". */
export function unitLabel(units: Unit[]) {
  return cap(byKind(units).map(({ u }) => unitWord(u)).join(' or '));
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The job's outside reference (a budgeted position): `external_ref`, or its old name until the rename lands. */
export const jobRef = (j: Job) => j.external_ref || j.hr_position_id || null;
