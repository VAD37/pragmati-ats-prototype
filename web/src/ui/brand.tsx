import { useState, type CSSProperties } from 'react';
import type { Brand, Unit } from '../api/types';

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

// ---------- words for units: from the unit's own kind ----------
const UNIT_WORD: Record<string, [string, string]> = {
  branch: ['branch', 'branches'],
  head_office: ['department', 'departments'],
  pod: ['client pod', 'client pods'],
};
export const unitWord = (kind: string | undefined, n = 1) => {
  const w = UNIT_WORD[kind || ''] || ['unit', 'units'];
  return n === 1 ? w[0] : w[1];
};
/** "Thu Duc Transaction Office", or "3 branches and 3 departments". */
export function unitsLine(units: Unit[]) {
  if (units.length === 1) return units[0].name;
  const by = new Map<string, number>();
  for (const u of units) by.set(u.kind, (by.get(u.kind) || 0) + 1);
  return [...by].map(([k, n]) => `${n} ${unitWord(k, n)}`).join(' and ');
}
/** The label for a field that picks one of these units: "Branch or department", "Client pod". */
export function unitLabel(units: Unit[]) {
  const kinds = [...new Set(units.map((u) => u.kind))];
  const s = kinds.map((k) => unitWord(k)).join(' or ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
