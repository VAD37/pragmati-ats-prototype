import { listModules, type ModuleCard } from '../../api/modules';
import { Empty, Show, ago, useLoad, when } from '../../ui/kit';
import { isKey, t, tn } from '../../i18n';

// DONE 83: the signed-in client's modules, one card each: its name, one plain line of what it does, on or off,
// and what it last did and when. From GET /api/modules. A client with none runs on the core alone.
// The words of a module the product knows by code come from the dictionary (both languages); any other shows the server's words.

// A module's code may carry its client's name as a first part ("<client>_pod_wall"): the words are looked up by the full code, then without that part.
const word = (kind: 'n' | 'd', m: ModuleCard) => {
  const full = `mod.${kind}.${m.code}`;
  const short = `mod.${kind}.${m.code.split('_').slice(1).join('_')}`;
  const k = isKey(full) ? full : isKey(short) ? short : null;
  return k ? t(k) : kind === 'n' ? m.name || m.code : m.description;
};

function Card({ m }: { m: ModuleCard }) {
  return (
    <li className="modcard panel panel-pad">
      <div className="row">
        <h2 className="grow">{word('n', m)}</h2>
        <span className={`modstate ${m.enabled ? 'on' : 'off'}`}>{m.enabled ? t('mod.on') : t('mod.off')}</span>
      </div>
      <p className="muted">{word('d', m)}</p>
      <div className="modlast">
        <span className="hint">{t('mod.last')}</span>
        {m.last ? (
          <p>
            {m.last.text}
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
