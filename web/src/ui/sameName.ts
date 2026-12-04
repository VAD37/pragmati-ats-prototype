import type { Card } from '../api/types';
import { t, tn } from '../i18n';

// DONE 74: two people with the same name are told apart wherever a person is listed: a second line with what differs,
// from fields the list already has, and always a short reference from the CV id.
type Extra = { sources?: string[] };
// Optional card fields the server may add (last employer, place, arrival date); read when present.
type MaybeCard = Card & { employer?: string | null; place?: string | null; arrived_at?: string | null; source?: string | null };

const key = (name: string) => name.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
/** A short reference for one CV: the first 6 characters of its id. */
export const ref = (cvId: string) => cvId.replace(/-/g, '').slice(0, 6).toUpperCase();

/** For each CV whose name appears more than once in this list, the line that tells it apart. */
export function tellApart(items: { card: MaybeCard; extra?: Extra }[]): Map<string, string> {
  const groups = new Map<string, { card: MaybeCard; extra?: Extra }[]>();
  for (const it of items) {
    const k = key(it.card.name);
    groups.set(k, [...(groups.get(k) || []), it]);
  }
  const out = new Map<string, string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const facts = g.map(({ card, extra }) => ({
      id: card.cv_id,
      title: card.title || '',
      employer: card.employer || '',
      years: card.years == null ? '' : tn('cv.years', card.years),
      place: card.place || '',
      source: card.source || (extra?.sources || []).join(', '),
      arrived: card.arrived_at ? new Date(card.arrived_at).toLocaleDateString() : '',
      line: card.short_line || '',
    }));
    const fields = ['title', 'employer', 'years', 'place', 'source', 'arrived'] as const;
    const differs = fields.filter((f) => new Set(facts.map((x) => x[f])).size > 1);
    for (const x of facts) {
      const parts = differs.map((f) => x[f]).filter(Boolean);
      // Nothing listed differs: the CV's own short line is the next best clue.
      if (!parts.length && x.line) parts.push(x.line.length > 70 ? `${x.line.slice(0, 70)}…` : x.line);
      parts.push(t('cv.ref', { ref: ref(x.id) }));
      out.set(x.id, t('cv.sameName', { n: g.length - 1, what: parts.join(' · ') }));
    }
  }
  return out;
}
