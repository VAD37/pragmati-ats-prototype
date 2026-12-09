import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { admin, type ImportResult, type WaitingSource } from '../../api/admin';
import { HttpError } from '../../api/client';
import { ago, toast, useLoad } from '../../ui/kit';
import { t, tn } from '../../i18n';
import { Icon, type IconName } from '../../ui/Icon';

// Beside the upload area: one button per import source, its mark, its name and how many wait. One click pulls them into this job
// and lands on the job's list with the reading line, like an upload. The long explanation is the button's tooltip and accessible name.

type Done = { title: string; r: ImportResult };

const markOf = (m: WaitingSource): IconName => {
  const id = `${m.module} ${m.title}`.toLowerCase();
  return id.includes('linkedin') ? 'linkedin' : /mail/.test(id) ? 'mail' : 'files';
};

export function ImportPanel({ jobId, off }: { jobId: string; off?: boolean }) {
  const load = useLoad(() => admin.waiting(), []);
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A server without the route (404 or 501) shows no panel, rather than an error on an upload page.
  if (load.error && (load.error.status === 404 || load.error.status === 501)) return null;
  if (load.data && load.data.items.length === 0) return null;

  const go = async (m: WaitingSource, n: number) => {
    setBusy(m.module);
    setError(null);
    setDone(null);
    try {
      const r = await admin.importFrom(m.module, m.pick === 'count' ? { job_id: jobId, count: n } : { job_id: jobId });
      // Like an upload: a toast, then the job's list with the reading line.
      if (r.files > 0 && r.run) {
        toast(tn('imp.started', r.files, { title: m.title }));
        nav(`/jobs/${jobId}`, { state: { expect: r.files } });
        return;
      }
      setDone({ title: m.title, r });
      load.reload();
    } catch (e) {
      setError(e instanceof HttpError && e.status < 500 ? e.message : t('imp.down'));
    }
    setBusy(null);
  };

  return (
    <aside className="panel import-panel" aria-labelledby="imp-h" aria-busy={!load.data && !load.error}>
      <h2 id="imp-h">{t('imp.h2')}</h2>
      {load.error ? (
        <div className="imp-down" role="status">
          <span>{t('imp.listDown')}</span>
          <button type="button" className="linkbtn" onClick={load.reload}>
            {t('common.retry')}
          </button>
        </div>
      ) : !load.data ? (
        // Hold the buttons' place while the list loads, so nothing arrives under the pointer.
        [0, 1].map((i) => (
          <div key={i} className="import-row is-skel" aria-hidden="true">
            <span className="skel" />
          </div>
        ))
      ) : (
        load.data.items.map((m) => {
          const sample = m.pick === 'count';
          const down = m.installed === false || !m.up;
          // A source that takes a set per click shows the size of the next set, not everything it holds.
          const n = sample ? Math.min(m.waiting ?? 0, m.max_per_pull) : m.waiting ?? 0;
          const empty = !down && n === 0;
          const status = busy === m.module ? t('imp.busy') : m.installed === false ? t('imp.off') : !m.up ? t('imp.downShort') : empty ? t('imp.zero') : t(sample ? 'imp.ready' : 'imp.new', { n });
          const tip = [sample ? t('imp.ariaAny', { title: m.title, n }) : t('imp.aria', { n, title: m.title }), t('imp.tip'), m.last ? t('imp.last', { count: m.last.count, at: ago(m.last.at) }) : '']
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={m.module}
              type="button"
              className={`btn outline import-row${down || empty ? ' is-quiet' : ''}`}
              data-testid={`import-${m.module}`}
              disabled={off || busy !== null || down || empty}
              aria-label={t('imp.name', { title: m.title, status })}
              title={tip}
              onClick={() => void go(m, n)}
            >
              <span className={`imp-mark mark-${markOf(m)}`}>
                <Icon name={markOf(m)} size={20} />
              </span>
              <span className="imp-title">{m.title}</span>
              <span className={`imp-status${empty || down ? '' : ' num'}`}>{status}</span>
            </button>
          );
        })
      )}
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
