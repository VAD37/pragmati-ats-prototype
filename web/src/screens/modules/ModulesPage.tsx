import { listModules, type ModuleCard, type ModuleLast } from '../../api/modules';
import { Link } from 'react-router-dom';
import { Empty, Show, ago, useLoad, when } from '../../ui/kit';
import { getLang, isKey, t, tn } from '../../i18n';

// DONE 83: the signed-in client's modules, one card each: its name, one plain line of what it does, on or off,
// and what it last did and when. From GET /api/modules. A client with none runs on the core alone.
// The page words nothing by module name: the title and the line come from the server (English), or from its `translations` in
// Vietnamese. What a module last did comes as a stable code and plain values; a dictionary word for the code is used when there is one,
// else the server's English line.

const ownWords = (m: ModuleCard) => {
  const l = getLang();
  const own = l === 'en' ? undefined : m.translations[l];
  return { title: own?.title || m.name || m.code, line: own?.description || m.description };
};

function lastLine(last: ModuleLast) {
  const k = `last.${last.code}`;
  if (!isKey(k)) return last.text;
  const said = t(k, last.values);
  return said.includes('{') ? last.text : said;
}

function Card({ m }: { m: ModuleCard }) {
  const own = ownWords(m);
  return (
    <li className="modcard panel panel-pad">
      <div className="row">
        <h2 className="grow">{own.title}</h2>
        <span className={`modstate ${m.installed && m.enabled ? 'on' : 'off'}`}>{!m.installed ? t('mod.absent') : m.enabled ? t('mod.on') : t('mod.off')}</span>
      </div>
      <p className="muted">{own.line}</p>
      <div className="modlast">
        <span className="hint">{t('mod.last')}</span>
        {m.last ? (
          <p>
            {lastLine(m.last)}
            {m.last.at && (
              <>
                {' '}
                <span className="hint" title={when(m.last.at)}>
                  {ago(m.last.at)}
                </span>
              </>
            )}
          </p>
        ) : (
          <p className="muted">{t('mod.never')}</p>
        )}
      </div>
    </li>
  );
}

export function ModulesPage() {
  const mods = useLoad(() => listModules(), []);
  return (
    <div className="page">
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/settings">{t('nav.settings')}</Link>
          <h1>{t('mod.title')}</h1>
          <p className="muted">
            {t('mod.sub')}
            {mods.data && mods.data.total > 0 && <> {tn('mod.count', mods.data.total)}.</>}
          </p>
        </div>
      </div>
      <Show load={mods} empty={(d) => (d.items.length ? null : <Empty title={t('mod.none')}>{t('mod.noneLong')}</Empty>)}>
        {(d) => (
          <ul className="modgrid">
            {d.items.map((m) => (
              <Card key={m.code || m.name} m={m} />
            ))}
          </ul>
        )}
      </Show>
    </div>
  );
}
