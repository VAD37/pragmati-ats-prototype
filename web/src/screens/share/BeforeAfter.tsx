import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import type { ApplicationRow, Job } from '../../api/types';
import { share, type Preview } from '../../api/share';
import { t, tn } from '../../i18n';
import { Dialog } from '../../ui/kit';
import { kindName, levelHint, levelName, msg } from './words';
import './share.css';

/** What a reviewer sees, beside what the recruiter sees, for each person on the shortlist (api.md, step 12). */
export function BeforeAfter({ job, level, levels = [], onLevel, onClose }: { job: Job; level: string; levels?: string[]; onLevel?: (l: string) => void; onClose: () => void }) {
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [after, setAfter] = useState<Preview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(0);
  const [i, setI] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([api.applications(job.id, { shortlisted: true, sort: 'best_first', limit: 50 }), share.preview(job.id, level)]).then(
      ([a, p]) => {
        if (!live) return;
        setRows(a.items.filter((r) => r.shortlisted));
        setAfter(p.people);
        setMissing(p.missing);
      },
      (e) => live && setError(msg(e) || t('ba.failed')),
    );
    return () => {
      live = false;
    };
  }, [job.id, level]);

  const row = rows?.[i];
  const view = row && after ? after.find((p) => p.application_id === row.id) : undefined;
  return (
    <Dialog
      title={t('ba.title')}
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={onClose}>
          {t('common.close')}
        </button>
      }
    >
      <div className="wide-body">
        <div className="ba-top">
          <p className="hint">{t('ba.intro', { level: levelName(level) })}</p>
          {levels.length > 1 && onLevel && (
            <div className="seg small" role="group" aria-label={t('sh.level')}>
              {levels.map((l) => (
                <button key={l} aria-pressed={level === l} onClick={() => onLevel(l)} title={levelHint(l)}>
                  {levelName(l)}
                </button>
              ))}
            </div>
          )}
        </div>
        {error ? (
          <div className="notice bad" role="alert">
            {error}
          </div>
        ) : !rows || !after ? (
          <p className="hint">{t('common.loading')}</p>
        ) : rows.length === 0 ? (
          <p>{t('ba.none')}</p>
        ) : (
          <>
            <div className="ba-people row wrap" role="group" aria-label={t('ba.people')}>
              {rows.map((r, j) => (
                <button key={r.id} className={`chip${j === i ? ' on' : ''}`} aria-pressed={j === i} onClick={() => setI(j)}>
                  {r.card.name}
                </button>
              ))}
            </div>
            {missing > 0 && <p className="notice warn">{tn('sh.held', missing)}</p>}
            {row && view && <Compare row={row} view={view} n={i + 1} />}
            {row && !view && <p className="hint">{t('ba.notShared')}</p>}
          </>
        )}
      </div>
    </Dialog>
  );
}

const Hidden = () => <span className="hid">{t('ba.hidden')}</span>;

function Compare({ row, view, n }: { row: ApplicationRow; view: Preview; n: number }) {
  const c: ApplicationRow['card'] & { employer?: string | null; place?: string | null } = row.card;
  const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null);
  const shown = (before: string | number | null | undefined, after: string | number | null | undefined, shared = true) => ({
    before: before ?? null,
    after: after ?? null,
    mark: before != null && after == null ? (shared ? 'hidden' : 'notShared') : 'plain',
    changed: !same(before, after),
  });
  const fields: { label: string; v: ReturnType<typeof shown>; fmt?: (x: string | number) => string }[] = [
    { label: t('ba.name'), v: shown(c.name, view.name ?? (view.label || t('ba.person', { n }))) },
    { label: t('ba.role'), v: shown(c.title, view.title) },
    { label: t('ba.years'), v: shown(c.years, view.years), fmt: (x) => tn('cv.years', Number(x)) },
    { label: t('ba.employer'), v: shown(c.employer, view.employer) },
    { label: t('ba.place'), v: shown(c.place, view.place) },
    { label: t('ba.line'), v: shown(c.short_line, view.short_line, false) },
  ];
  return (
    <div className="ba" aria-live="polite">
      <div className="ba-head">
        <span />
        <b>{t('ba.before')}</b>
        <b>{t('ba.after')}</b>
      </div>
      {fields.map((f) => (
        <div key={f.label} className={`ba-row${f.v.changed ? ' diff' : ''}`}>
          <span className="ba-l">{f.label}</span>
          <span className="ba-b" data-l={t('ba.before')}>{f.v.before == null ? <span className="hint">{t('ba.empty')}</span> : f.fmt ? f.fmt(f.v.before) : f.v.before}</span>
          <span className="ba-a" data-l={t('ba.after')}>
            {f.v.after != null ? (f.fmt ? f.fmt(f.v.after) : f.v.after) : f.v.before == null ? <span className="hint">{t('ba.empty')}</span> : f.v.mark === 'notShared' ? <span className="hid">{t('ba.notShared')}</span> : <Hidden />}
          </span>
        </div>
      ))}
      {view.quotes.length > 0 && (
        <div className="ba-row">
          <span className="ba-l">{t('ba.quotes')}</span>
          <span className="ba-b hint" data-l={t('ba.before')}>{t('ba.empty')}</span>
          <span className="ba-a" data-l={t('ba.after')}>
            {view.quotes.map((q) => (
              <q key={q} className="ba-q">
                {q}
              </q>
            ))}
          </span>
        </div>
      )}
      {Object.keys(view.replaced).length > 0 && (
        <p className="ba-rep">
          <b>{t('ba.replaced')}:</b> {Object.entries(view.replaced).map(([k, v]) => `${kindName(k)} ${v}`).join(', ')}
        </p>
      )}
    </div>
  );
}
