import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Card } from '../api/types';
import { BAND_LABEL, Empty, Failed, Loading, Pager, Show, day, mb, plural, useLoad } from '../ui/kit';
import { downloadOriginal } from './job/actions';
import { useQuickLook } from './job/QuickLook';

export function Library() {
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [tag, setTag] = useState('');
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState<Card | null>(null);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const cvs = useLoad(() => api.cvs({ q, tag, limit: 50, offset }), [q, tag, offset]);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(typed.trim());
      setOffset(0);
    }, 350);
    return () => clearTimeout(t);
  }, [typed]);

  return (
    <div className="page wide">
      <div className="head">
        <div className="grow">
          <h1>CVs</h1>
          <p className="muted">Every CV you may see, across your jobs.</p>
        </div>
      </div>
      <form
        className="row"
        style={{ marginBottom: 12 }}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(typed.trim());
        }}
      >
        <input className="input" style={{ width: 380 }} type="search" placeholder="Search by name, job title or skill" aria-label="Search CVs" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        <select className="input" style={{ width: 220 }} aria-label="Tag" value={tag} onChange={(e) => (setTag(e.target.value), setOffset(0))}>
          <option value="">Any tag</option>
          {(tags.data?.items || []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button className="btn primary">Search</button>
      </form>
      <div className="split">
        <div>
          <Show
            load={cvs}
            empty={(d) =>
              d.items.length ? null : (
                <Empty title={q ? `No CVs found for “${q}”.` : 'No CVs yet.'}>{q ? 'Check the spelling, or search a job title or skill.' : 'CVs show here once they are uploaded to a job.'}</Empty>
              )
            }
          >
            {(d) => (
              <>
                <p className="hint" style={{ marginBottom: 6 }}>
                  {q ? `${plural(d.total, 'CV')} found` : `${plural(d.total, 'CV')}`}
                </p>
                <ul className="cards">
                  {d.items.map((c) => (
                    <li key={c.cv_id}>
                      <button className={`cvcard${sel?.cv_id === c.cv_id ? ' on' : ''}`} onClick={() => setSel(c)}>
                        <b className="clip">{c.name}</b>
                        <span className="muted clip">
                          {c.title}
                          {c.years != null ? `, ${plural(c.years, 'year')}` : ''}
                        </span>
                        {c.short_line && <span className="cv-l2 clip">{c.short_line}</span>}
                        {c.tags.length > 0 && (
                          <span className="row wrap" style={{ gap: 4 }}>
                            {c.tags.map((t) => (
                              <span key={t.id} className="chip">
                                {t.name}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
                <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
              </>
            )}
          </Show>
        </div>
        <aside className="split-side" aria-label="Quick look">
          {sel ? <CvLook card={sel} onClose={() => setSel(null)} /> : <div className="panel panel-pad hint">Click a CV for its short version. The original file opens only when you ask.</div>}
        </aside>
      </div>
    </div>
  );
}

function CvLook({ card, onClose }: { card: Card; onClose: () => void }) {
  const ql = useQuickLook(card.cv_id);
  return (
    <div className="panel ql">
      <div className="ql-head">
        <div className="grow">
          <h2 className="clip">{card.name}</h2>
          <p className="muted clip">
            {card.title}
            {card.years != null ? `, ${plural(card.years, 'year')}` : ''}
          </p>
        </div>
        <button className="btn small ghost" onClick={onClose} aria-label="Close quick look">
          Close
        </button>
      </div>
      <div className="ql-body">
        {card.short_line && <p className="ql-line">{card.short_line}</p>}
        {ql.error ? (
          <Failed error={ql.error} retry={ql.reload} />
        ) : !ql.data ? (
          <Loading rows={4} />
        ) : (
          <>
            <h3 className="ql-sub">On jobs</h3>
            <ul className="plain">
              {ql.data.on_jobs.map((o) => (
                <li key={o.application_id}>
                  <Link to={`/jobs/${o.job.id}`}>{o.job.title}</Link>
                  {o.band ? `, ${BAND_LABEL[o.band]}` : ''}
                </li>
              ))}
            </ul>
            <h3 className="ql-sub">Found in the CV</h3>
            <ul className="facts-list">
              {ql.data.facts.slice(0, 10).map((f, i) => (
                <li key={i}>
                  <span className={f.status === 'found' ? '' : 'part'}>
                    {f.tag_name || f.tag}
                    {f.kind === 'years' ? `, ${f.level} years` : f.kind === 'language' && f.level ? `, ${f.level}` : ''}
                    {f.status !== 'found' ? ', partly' : ''}
                  </span>
                  {f.quotes[0] && <span className="hint clip" style={{ display: 'block' }}>“{f.quotes[0].text}” p. {f.quotes[0].page}</span>}
                </li>
              ))}
            </ul>
            <dl className="kv" style={{ marginTop: 12 }}>
              <dt>Came from</dt>
              <dd>
                {ql.data.person.sources.map((s, i) => (
                  <span key={i} style={{ display: 'block' }}>
                    {s.name}, agreed {day(s.consent_at)}
                  </span>
                ))}
              </dd>
              <dt>Pages</dt>
              <dd>
                {ql.data.pages.filter((p) => p.status === 'text').length} of {ql.data.pages_total} read
              </dd>
            </dl>
            <button className="linkbtn" style={{ marginTop: 10 }} onClick={() => downloadOriginal(card.cv_id)}>
              Download the original ({ql.data.file.kind === 'word' ? 'Word' : 'PDF'}, {mb(ql.data.file.bytes_size)})
            </button>
          </>
        )}
      </div>
    </div>
  );
}
