import type { HeldPerson } from '../../api/share';
import { isKey, t, tn } from '../../i18n';
import { kindName, levelName } from './words';

const reasonText = (h: HeldPerson): string => {
  const k = `held.${h.reason}`;
  if (isKey(k)) return t(k, { kinds: h.kinds.map(kindName).join(', ') });
  return h.reason_text || h.reason.replace(/_/g, ' ');
};

/** Who is held back from a reviewer and why, shown before anything is sent (api.md, step 12). Nothing when nobody is held. */
export function HeldList({ people, level }: { people: HeldPerson[]; level?: string }) {
  if (!people.length) return null;
  return (
    <div className="notice warn held" role="status">
      <b>{tn('held.title', people.length)}</b>
      <ul className="held-list">
        {people.map((h) => (
          <li key={h.application_id + h.reason}>
            <b>{h.name || t('held.noName')}</b>: {reasonText(h)}
            {!level && h.levels.length > 0 && <span className="hint"> ({h.levels.map(levelName).join(', ')})</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
