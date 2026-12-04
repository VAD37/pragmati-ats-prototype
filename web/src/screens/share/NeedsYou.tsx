import { NeedLine } from './NeedLine';
import { t } from '../../i18n';
import { useNeeds } from './useNeeds';

/** On the home page: answers that wait for the recruiter, each one click from the check. Shows nothing when none wait. */
export default function AnswersPanel() {
  const { items } = useNeeds(null);
  if (items.length === 0) return null;
  return (
    <section className="panel needs" aria-label={t('ny.title')} style={{ marginBottom: 16 }}>
      <h2 className="panel-title">{t('ny.title')}</h2>
      <ul className="todo stagger">
        {items.slice(0, 6).map((n, i) => (
          <NeedLine key={n.key} n={n} i={i} />
        ))}
      </ul>
    </section>
  );
}
