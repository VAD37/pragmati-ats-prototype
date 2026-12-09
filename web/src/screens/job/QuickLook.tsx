import { useEffect, useState } from 'react';
import { onForget } from '../../api/signout';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { ApplicationRow, Criterion, Job, QuickLook } from '../../api/types';
import { BAND_LABEL, BandChip, DECISION_LABEL, Failed, Loading, Mark, RESULT_LABEL, day } from '../../ui/kit';
import { likelyLine, summary } from './Screened';
import { CvReader } from './CvReader';
import { ref } from '../../ui/sameName';
import { givenName } from '../../ui/givenName';
import { consentText } from '../../ui/consent';
import { t, tn } from '../../i18n';

// The quick look may stay in memory for the session (api.md, caching rule).
const cache = new Map<string, QuickLook>();
onForget(() => cache.clear());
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
  return { data, error, reload: () => (cache.clear(), setN((x) => x + 1)) };
}

export function QuickLookPanel({ row, job, crit, onMenu, onClose, onShortlist }: { row: ApplicationRow; job: Job; crit: Map<string, Criterion>; onMenu: (x: number, y: number) => void; onClose: () => void; onShortlist?: () => void }) {
  const ql = useQuickLook(row.card.cv_id);
  const [tab, setTab] = useState<'sum' | 'cv'>('sum');
  const s = summary(row, crit);
  // The quoted lines, marked in the CV text.
  const marked = new Set(row.results.map((r) => r.quote?.line_id).filter((x): x is string => !!x));
  const order = [...row.results].sort((a, b) => {
    const ca = crit.get(a.criterion_id);
    const cb = crit.get(b.criterion_id);
    const w = (must?: boolean, r?: string) => (must ? 0 : 10) + (({ not_found: 0, partly: 1, not_checked: 2, likely: 2.5, met: 3 } as Record<string, number>)[r || ''] ?? 4);
    return w(ca?.must, a.result) - w(cb?.must, b.result) || (ca?.position || 0) - (cb?.position || 0);
  });

  return (
    <div className="panel ql">
      <div className="ql-head">
        <div className="grow">
          <h2 className="clip">{row.card.name}</h2>
          <p className="muted clip">
            {row.card.title}
            {row.card.years != null ? `, ${tn('cv.years', row.card.years)}` : ''}
            {' · '}
            {t('cv.ref', { ref: ref(row.card.cv_id) })}
          </p>
        </div>
        {onShortlist && (
          <button className={`btn small${row.shortlisted ? '' : ' primary'}`} aria-pressed={row.shortlisted} onClick={onShortlist}>
            {row.shortlisted ? t('sh.on') : t('sh.addMenu')}
          </button>
        )}
        <button
          className="btn small"
          aria-haspopup="menu"
          onClick={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            onMenu(b.right - 230, b.bottom + 4);
          }}
        >
          {t('act.actions')}
        </button>
        <button className="btn small ghost" onClick={onClose} aria-label={t('ql.close')}>
          {t('common.close')}
        </button>
      </div>
      <div className="seg ql-tabs" role="tablist" aria-label={t('ql.label')}>
        <button role="tab" aria-selected={tab === 'sum'} aria-pressed={tab === 'sum'} onClick={() => setTab('sum')}>
          {t('ql.summary')}
        </button>
        <button role="tab" aria-selected={tab === 'cv'} aria-pressed={tab === 'cv'} onClick={() => setTab('cv')}>
          {t('ql.readCv')}
        </button>
      </div>
      {tab === 'cv' ? (
        <div className="ql-body">
          <CvReader cvId={row.card.cv_id} marked={marked} />
        </div>
      ) : (
      <div className="ql-body">
        {row.shortlisted && <ContactPanel q={ql.data} name={row.card.name} jobTitle={job.title} />}
        <div className="row wrap" style={{ gap: 6 }}>
          {row.person_band && row.person_band !== row.band ? (
            <>
              <span className="hint">{t('scr.you')}:</span> <BandChip band={row.person_band} person />
              <span className="hint">{t('scr.ai')}:</span> <BandChip band={row.band} />
            </>
          ) : (
            <BandChip band={row.band} />
          )}
          {row.decision && <span className={`dec ${row.decision}`}>{DECISION_LABEL[row.decision]}</span>}
          <span className="hint">
            {t('ql.met', { a: s.must.length - s.missing.length - s.partly.length, b: s.must.length, c: s.niceMet, d: s.nice.length })}
          </span>
        </div>
        {row.card.instruction_flag ? (
          <div className="notice warn" style={{ marginTop: 8 }}>
            {t('ql.flag')}
          </div>
        ) : (
          row.card.short_line && <p className="ql-line">{row.card.short_line}</p>
        )}

        <h3 className="ql-sub">{t('ql.criteria')}</h3>
        <ul className="ev">
          {order.map((r) => {
            const c = crit.get(r.criterion_id);
            return <Evidence key={r.criterion_id} c={c} r={r} />;
          })}
        </ul>
        <p className="hint" style={{ marginTop: 6 }}>
          {t('ql.quotesNote')}
        </p>

        {ql.error ? (
          <Failed error={ql.error} retry={ql.reload} />
        ) : !ql.data ? (
          <Loading rows={3} />
        ) : (
          <Details q={ql.data} jobId={job.id} onRead={() => setTab('cv')} />
        )}
      </div>
      )}
    </div>
  );
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn small"
      aria-label={label}
      onClick={() => void navigator.clipboard?.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
    >
      {done ? t('ct.copied') : t('ct.copy')}
    </button>
  );
}

// After "Add to shortlist": how to reach the person, on the same screen (signed-in recruiters only; the guest view never has it).
function ContactPanel({ q, name, jobTitle }: { q: QuickLook | null; name: string; jobTitle: string }) {
  const email = q?.person.email || '';
  const phone = q?.person.phone || '';
  return (
    <div className="panel contact" role="region" aria-label={t('ct.title')} style={{ marginBottom: 10 }}>
      <h3 className="ql-sub" style={{ marginTop: 0 }}>{t('ct.title')}</h3>
      {!q ? (
        <Loading rows={2} />
      ) : !email && !phone ? (
        <p className="hint">{t('ct.none')}</p>
      ) : (
        <dl className="kv">
          {!email && (
            <>
              <dt>{t('ct.email')}</dt>
              <dd className="hint">{t('ct.noEmail')}</dd>
            </>
          )}
          {email && (
            <>
              <dt>{t('ct.email')}</dt>
              <dd className="row wrap" style={{ gap: 6 }}>
                <a href={`mailto:${email}?subject=${encodeURIComponent(jobTitle)}`}>{t('ct.emailName', { name: givenName(name) })}</a>
                <span className="hint">{email}</span>
                <CopyBtn text={email} label={t('ct.copyEmail')} />
              </dd>
            </>
          )}
          {phone && (
            <>
              <dt>{t('ct.phone')}</dt>
              <dd className="row wrap" style={{ gap: 6 }}>
                <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a>
                <CopyBtn text={phone} label={t('ct.copyPhone')} />
              </dd>
            </>
          )}
        </dl>
      )}
      {q && (email || phone) && <p className="hint">{t('ct.next', { name: givenName(name) })}</p>}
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
          <span className="hint nowrap">{c?.must ? t('ql.must') : t('ql.nice')}</span>
        </div>
        {r.result === 'likely' && <div className="ev-none part">{likelyLine(c?.text || '', r.likely)}</div>}
        {r.quote ? (
          <button className={`ev-q${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} title={open ? t('ql.less') : t('ql.whole')}>
            <span className={open ? '' : 'clip'}>“{r.quote.text}”</span>
            <span className="pg">{t('ql.pg', { n: r.quote.page })}</span>
          </button>
        ) : (
          <div className="ev-none">{r.result === 'not_checked' ? t('ql.notAsked') : t('ql.inCv', { r: RESULT_LABEL[r.result] })}</div>
        )}
      </div>
    </li>
  );
}

function Details({ q, jobId, onRead }: { q: QuickLook; jobId: string; onRead: () => void }) {
  const read = q.pages.filter((p) => p.status === 'text').length;
  const unread = q.pages.filter((p) => p.status !== 'text');
  const others = q.on_jobs.filter((o) => o.job.id !== jobId);
  return (
    <div className="ql-details">
      {unread.length ? (
        <div className="notice warn">
          {t('ql.pagesSome', { a: read, b: q.pages_total, list: unread.map((p) => p.page).join(', ') })}
        </div>
      ) : (
        <p className="hint">{tn('ql.pagesAll', q.pages_total)}</p>
      )}
      <dl className="kv">
        <dt>{t('ql.from')}</dt>
        <dd>
          {q.person.sources.map((s, i) => (
            <span key={i} style={{ display: 'block' }}>
              {t('ql.agreed', { name: s.name, consent: consentText(s.consent_at, s.consent_basis) })}
            </span>
          ))}
          {q.person.sources.length > 1 && <span className="hint">{t('ql.onePerson', { n: q.person.sources.length })}</span>}
        </dd>
        {q.roles.length > 0 && (
          <>
            <dt>{t('ql.work')}</dt>
            <dd>
              {q.roles.map((r, i) => (
                <span key={i} style={{ display: 'block' }}>
                  {t('ql.role', { title: r.title, kind: r.employer_kind, a: r.start.slice(0, 4), b: r.end === 'present' ? t('ql.now') : r.end.slice(0, 4) })}
                </span>
              ))}
            </dd>
          </>
        )}
        {others.length > 0 && (
          <>
            <dt>{t('ql.alsoOn')}</dt>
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
      <button className="linkbtn" onClick={onRead}>
        {tn('ql.readCvPages', q.pages_total)}
      </button>
    </div>
  );
}
