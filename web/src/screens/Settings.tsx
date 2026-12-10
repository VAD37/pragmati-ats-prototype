import { Link, useSearchParams } from 'react-router-dom';
import { useMe } from '../session';
import { unitsTitle } from '../ui/brand';
import { t, type Key } from '../i18n';
import { Units } from './settings/Units';
import { Reviewers, Sources, Tags } from './settings/Lists';
import { SettingsProvider } from './settings/ctx';
import { Templates } from './settings/Templates';
import { Brand, LinkLevels, Rules, Words } from './settings/Look';
import './admin/admin.css';

// DONE 63 and 68: one Settings page, open to every signed-in user. Every list on it is edited where it stands and saved at once;
// the other screens read the change on their next load (the units, words and colour at once).

const SECTIONS: { id: string; label: Key | null; view: () => JSX.Element }[] = [
  { id: 'units', label: null, view: Units },
  { id: 'people', label: 'set.people', view: Reviewers },
  { id: 'templates', label: 'set.templates', view: Templates },
  { id: 'sources', label: 'set.sources', view: Sources },
  { id: 'tags', label: 'set.tags', view: Tags },
  { id: 'words', label: 'set.words', view: Words },
  { id: 'links', label: 'set.links', view: LinkLevels },
  { id: 'rules', label: 'set.rules', view: Rules },
  { id: 'brand', label: 'set.brand', view: Brand },
];

export function Settings() {
  const me = useMe();
  const [sp, setSp] = useSearchParams();
  const cur = SECTIONS.find((s) => s.id === sp.get('s')) || SECTIONS[0];
  const View = cur.view;
  return (
    <div className="page" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          <h1>{t('set.h1')}</h1>
          <p className="muted">{t('set.lede', { client: me.client.name })}</p>
        </div>
      </div>
      <div className="set-wrap">
        <nav className="set-nav" aria-label={t('set.h1')}>
          {SECTIONS.map((s) => (
            <button key={s.id} aria-current={s.id === cur.id ? 'page' : undefined} onClick={() => setSp({ s: s.id }, { replace: true })}>
              {s.label ? t(s.label) : unitsTitle(me.units)}
            </button>
          ))}
          <Link className="btn ghost" to="/modules">{t('mod.view')}</Link>
        </nav>
        <div className="set-body">
          <SettingsProvider>
            <View key={cur.id} />
          </SettingsProvider>
        </div>
      </div>
    </div>
  );
}
