import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { ApplicationRow, Criterion, Job, QuickLook } from '../../api/types';
import { BAND_LABEL, BandChip, DECISION_LABEL, Failed, Loading, Mark, RESULT_LABEL, day, mb, plural } from '../../ui/kit';
import { downloadOriginal } from './actions';
import { summary } from './Screened';

// The quick look may stay in memory for the session (api.md, caching rule).
const cache = new Map<string, QuickLook>();
export function useQuickLook(cvId: string) {
  const [data, setData] = useState<QuickLook | null>(cache.get(cvId) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    const hit = cache.get(cvId);
    setData(hit || null);
    if (hit) return;
    api.cv(cvId).then(
      (d) => {
        cache.set(cvId, d);
        if (live) setData(d);
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [cvId, n]);
  return { data, error, reload: () => setN((x) => x + 1) };
}

export function QuickLookPanel({ row, job, crit, onMenu, onClose }: { row: ApplicationRow; job: Job; crit: Map<string, Criterion>; onMenu: (x: number, y: number) => void; onClose: () => void }) {
  const ql = useQuickLook(row.card.cv_id);
  const s = summary(row, crit);
  const order = [...row.results].sort((a, b) => {
    const ca = crit.get(a.criterion_id);
    const cb = crit.get(b.criterion_id);
    const w = (must?: boolean, r?: string) => (must ? 0 : 10) + ({ not_found: 0, partly: 1, not_checked: 2, met: 3 }[r || ''] ?? 4);
    return w(ca?.must, a.result) - w(cb?.must, b.result) || (ca?.position || 0) - (cb?.position || 0);
  });

  return (
    <div className="panel ql">
      <div className="ql-head">
        <div className="grow">
          <h2 className="clip">{row.card.name}</h2>
          <p className="muted clip">
            {row.card.title}
            {row.card.years != null ? `, ${plural(row.card.years, 'year')}` : ''}
          </p>
        </div>
        <button
          className="btn primary small"
          aria-haspopup="menu"
          onClick={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            onMenu(b.right - 230, b.bottom + 4);
          }}
        >
          Actions
        </button>
        <button className="btn small ghost" onClick={onClose} aria-label="Close quick look">
          Close
        </button>
      </div>
      <div className="ql-body">
        <div className="row wrap" style={{ gap: 6 }}>
          {row.person_band && row.person_band !== row.band ? (
            <>
              <span className="hint">You:</span> <BandChip band={row.person_band} person />
              <span className="hint">AI:</span> <BandChip band={row.band} />
            </>
          ) : (
            <BandChip band={row.band} />
          )}
          {row.decision && <span className={`dec ${row.decision}`}>{DECISION_LABEL[row.decision]}</span>}
          <span className="hint">
            {s.must.length - s.missing.length - s.partly.length} of {s.must.length} must-haves met, {s.niceMet} of {s.nice.length} nice-to-haves
          </span>
        </div>
        {row.card.instruction_flag ? (
          <div className="notice warn" style={{ marginTop: 8 }}>
            This CV has a hidden line telling the AI what to do. It was not followed. Check the original.
          </div>
        ) : (
          row.card.short_line && <p className="ql-line">{row.card.short_line}</p>
        )}

        <h3 className="ql-sub">Criteria, with the line from the CV</h3>
        <ul className="ev">
          {order.map((r) => {
            const c = crit.get(r.criterion_id);
            return <Evidence key={r.criterion_id} c={c} r={r} />;
          })}
        </ul>
        <p className="hint" style={{ marginTop: 6 }}>
          Quotes are copied from the CV text. The AI never rejects: you decide.
        </p>

        {ql.error ? (
          <Failed error={ql.error} retry={ql.reload} />
        ) : !ql.data ? (
          <Loading rows={3} />
        ) : (
          <Details q={ql.data} jobId={job.id} />
        )}
      </div>
    </div>
  );
}

function Evidence({ c, r }: { c?: Criterion; r: ApplicationRow['results'][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={`ev-item ${r.result}`}>
      <Mark r={r.result} />
      <div className="grow">
        <div className="ev-c">
          <span>{c?.text}</span>
          <span className="hint nowrap">{c?.must ? 'Must' : 'Nice'}</span>
        </div>
        {r.quote ? (
          <button className={`ev-q${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} title={open ? 'Show less' : 'Show the whole line'}>
            <span className={open ? '' : 'clip'}>“{r.quote.text}”</span>
            <span className="pg">p. {r.quote.page}</span>
          </button>
        ) : (
          <div className="ev-none">{r.result === 'not_checked' ? 'Not asked yet' : `${RESULT_LABEL[r.result]} in the CV`}</div>
        )}
      </div>
    </li>
  );
}

function Details({ q, jobId }: { q: QuickLook; jobId: string }) {
  const read = q.pages.filter((p) => p.status === 'text').length;
  const unread = q.pages.filter((p) => p.status !== 'text');
  const others = q.on_jobs.filter((o) => o.job.id !== jobId);
  return (
    <div className="ql-details">
      {unread.length ? (
        <div className="notice warn">
          {read} of {q.pages_total} pages read. Page {unread.map((p) => p.page).join(', ')} {unread.length === 1 ? 'is an image' : 'are images'} and was not read. Check {unread.length === 1 ? 'it' : 'them'} in the original.
        </div>
      ) : (
        <p className="hint">
          All {q.pages_total} {q.pages_total === 1 ? 'page' : 'pages'} read.
        </p>
      )}
      <dl className="kv">
        <dt>Came from</dt>
        <dd>
          {q.person.sources.map((s, i) => (
            <span key={i} style={{ display: 'block' }}>
              {s.name}, agreed {day(s.consent_at)}
            </span>
          ))}
          {q.person.sources.length > 1 && <span className="hint">One person, found in {q.person.sources.length} sources.</span>}
        </dd>
        {q.roles.length > 0 && (
          <>
            <dt>Work</dt>
            <dd>
              {q.roles.map((r, i) => (
                <span key={i} style={{ display: 'block' }}>
                  {r.title}, {r.employer_kind}, {r.start.slice(0, 4)} to {r.end === 'present' ? 'now' : r.end.slice(0, 4)}
                </span>
              ))}
            </dd>
          </>
        )}
        {others.length > 0 && (
          <>
            <dt>Also on</dt>
            <dd>
              {others.map((o) => (
                <span key={o.application_id} style={{ display: 'block' }}>
                  <Link to={`/jobs/${o.job.id}`}>{o.job.title}</Link>
                  {o.band ? `, ${BAND_LABEL[o.band]}` : ''}
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
      <button className="linkbtn" onClick={() => downloadOriginal(q.card.cv_id)}>
        Download the original ({q.file.kind === 'word' ? 'Word' : 'PDF'}, {mb(q.file.bytes_size)})
      </button>
    </div>
  );
}
