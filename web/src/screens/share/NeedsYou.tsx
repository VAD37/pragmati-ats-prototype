import type { ReactNode } from 'react';
import type { Need } from '../../api/share';
import { NeedLine } from './NeedLine';
import { t } from '../../i18n';

/** One more thing that waits, from the page that shows the panel. `dupOf`: the job title of a criteria line the server list may hold too. */
export type NeedExtra = { key: string; node: ReactNode; dupOf?: string };

const MAX = 4;

/** On the home page: the one "Needs you" list. Client answers and drafted criteria from the server come first, then the page's own lines.
 *  The page reads the list (`useNeeds`) and draws this only once it has arrived: a skeleton here that grew into the list moved everything below it. */
export default function AnswersPanel({ items, extra = [] }: { items: Need[]; extra?: NeedExtra[] }) {
  const have = new Set(items.filter((n) => n.kind === 'criteria').map((n) => n.job?.title));
  const rest = extra.filter((x) => !(x.dupOf && have.has(x.dupOf)));
  type Line = { key: string; node: ReactNode; n: Need | null };
  const lines: Line[] = [
    ...items.map((n): Line => ({ key: n.key, node: null, n })),
    ...rest.map((x): Line => ({ key: x.key, node: x.node, n: null })),
  ].slice(0, MAX);
  return (
    <section className="panel needs" aria-label={t('home.needs')} style={{ marginBottom: 16 }}>
      <h2 className="panel-title">{t('home.needs')}</h2>
      {lines.length === 0 ? (
        <p className="muted" style={{ padding: '0 16px 16px' }}>
          {t('home.nothing')}
        </p>
      ) : (
        <ul className="todo stagger">{lines.map((l, i) => (l.n ? <NeedLine key={l.key} n={l.n} i={i} /> : l.node))}</ul>
      )}
    </section>
  );
}
