import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { admin, type ImportResult, type WaitingSource } from '../../api/admin';
import { HttpError } from '../../api/client';
import { Loading, ago, toast, useLoad } from '../../ui/kit';
import { t, tn } from '../../i18n';
import { Icon } from '../../ui/Icon';

// Beside the upload area: each import module shows how many new CVs wait in its outside source and pulls them on one click
// (defaults 82, 83, 88). The sample-CV module has no count that matters; its button is safe to click many times.

type Done = { title: string; r: ImportResult };

export function ImportPanel({ jobId }: { jobId: string }) {
  const load = useLoad(() => admin.waiting(), []);
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A server that has not built the route yet (404 or 501) shows no panel, rather than an error on an upload page.
  if (load.error && (load.error.status === 404 || load.error.status === 501)) return null;
  if (load.error) return null;
  // While the list loads, hold the panel's place so the buttons do not arrive under the pointer.
  if (!load.data) return <aside className="panel panel-pad import-panel" aria-busy="true" style={{ minHeight: 168 }}><Loading rows={3} /></aside>;
  if (load.data.items.length === 0) return null;

  const go = async (m: WaitingSource) => {
    setBusy(m.module);
    setError(null);
    setDone(null);
    try {
      const r = await admin.importFrom(m.module, { job_id: jobId });
      // Like an upload: a toast, then the job's list with the reading line.
      if (r.files > 0 && r.run) {
        toast(tn('imp.started', r.files, { title: m.title }));
        nav(`/jobs/${jobId}`, { state: { expect: r.files } });
        return;
      }
      setDone({ title: m.title, r });
      load.reload();
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('imp.down'));
    }
    setBusy(null);
  };

  return (
    <aside className="panel panel-pad stack import-panel" aria-labelledby="imp-h">
      <h2 id="imp-h">{t('imp.h2')}</h2>
      {load.data.items.map((m) => {
        const sample = m.pick === 'count';
        const off = m.installed === false || !m.up;
        const n = m.next_pull ?? 0;
        const empty = !off && n === 0;
        const status =
          busy === m.module ? t('imp.busy') : m.installed === false ? t('imp.off') : !m.up ? t('imp.downShort') : empty ? t('imp.zero') : t(sample ? 'imp.ready' : 'imp.new', { n });
        const id = `${m.module} ${m.title}`.toLowerCase();
        const mark = id.includes('linkedin') ? 'linkedin' : /mail/.test(id) ? 'mail' : 'files';
        const tip = [t('imp.tip'), m.last ? t('imp.last', { count: m.last.count, at: ago(m.last.at) }) : ''].filter(Boolean).join(' ');
        return (
          <button
            key={m.module}
            className="btn outline import-row"
            data-testid={`import-${m.module}`}
            disabled={busy !== null || off || empty}
            aria-label={sample ? t('imp.ariaAny', { title: m.title }) : t('imp.aria', { n, title: m.title })}
            title={tip}
            onClick={() => void go(m)}
          >
            <Icon name={mark} />
            {t('imp.row', { title: m.title, status })}
          </button>
        );
      })}
      {error && (
        <div className="notice bad" role="alert">
          {error}
        </div>
      )}
      {done && (
        <div className="notice" role="status">
          {t('imp.none', { title: done.title })}
        </div>
      )}
    </aside>
  );
}
