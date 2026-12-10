import { useEffect, useState } from 'react';
import { onForget } from '../../api/signout';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { ApplicationRow, Criterion, Job, QuickLook } from '../../api/types';
import { lowWhy, whyHead, whyLine } from './why';
import { BAND_LABEL, DECISION_LABEL, Failed, Loading, Mark, day } from '../../ui/kit';
import { CvReader, TextReader } from './CvReader';
import { givenName } from '../../ui/givenName';
import { consentText } from '../../ui/consent';
import { t, tn } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { track } from '../../telemetry';
import { CandidateFit, MustStrip } from './MustStrip';

// The quick look may stay in memory for the session (api.md, caching rule).
const cache = new Map<string, QuickLook>();
onForget(() => cache.clear());
// Contact only comes back for a shortlisted person, so that read is never kept: it is read again on each open and after "Add".
export function useQuickLook(cvId: string, shortlisted = false) {
  const [data, setData] = useState<QuickLook | null>((!shortlisted && cache.get(cvId)) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    const hit = shortlisted ? undefined : cache.get(cvId);
    setData(hit || null);
    if (hit) return;
    api.cv(cvId).then(
      (d) => {
        if (!shortlisted) cache.set(cvId, d);
        if (live) setData(d);
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [cvId, shortlisted, n]);
  return { data, error, reload: () => (cache.clear(), setN((x) => x + 1)) };
}

export function QuickLookPanel({ row, job, crit, apart, onMenu, onClose, onShortlist, onSend }: { row: ApplicationRow; job: Job; crit: Map<string, Criterion>; apart?: string; onMenu: (x: number, y: number) => void; onClose: () => void; onShortlist?: () => void; onSend?: () => void }) {
  const ql = useQuickLook(row.card.cv_id, row.shortlisted);
  const [tab, setTab] = useState<'sum' | 'cv'>('sum');
  // The quoted lines, marked in the CV text.
  const marked = new Set(row.results.map((r) => r.quote?.line_id).filter((x): x is string => !!x));
  const needsReview = row.screened_by !== 'ai' || row.card.instruction_flag;
  const advisory = row.card.instruction_flag ? null : row.ats_advisory;
  const openActions = (button: HTMLButtonElement) => {
    const bounds = button.getBoundingClientRect();
    onMenu(Math.max(8, bounds.right - 230), bounds.bottom + 4);
  };
  const order = [...row.results].sort((a, b) => {
    const ca = crit.get(a.criterion_id);
    const cb = crit.get(b.criterion_id);
    const w = (must?: boolean, r?: string) => (must ? 0 : 10) + (({ not_found: 0, partly: 1, not_checked: 2, likely: 2.5, met: 3 } as Record<string, number>)[r || ''] ?? 4);
    return w(ca?.must, a.result) - w(cb?.must, b.result) || (ca?.position || 0) - (cb?.position || 0);
  });

  return (
    <div className="panel ql" data-cv-id={row.card.cv_id}>
      <div className="ql-head">
        <div className="grow">
          <h2 className="clip">{row.card.name}</h2>
          <p className="muted clip">
            {row.card.title}
            {row.card.years != null ? `, ${tn('cv.years', row.card.years)}` : ''}
          </p>
          {apart && <p className="hint">{apart}</p>}
        </div>
        {onShortlist && (
          <button data-testid="ql-shortlist" className={`btn small${row.shortlisted ? '' : ' primary'}`} aria-pressed={row.shortlisted} onClick={onShortlist}>
            <Icon name={row.shortlisted ? 'star-filled' : 'star'} />
            {row.shortlisted ? t('sh.on') : t('sh.addMenu')}
          </button>
        )}
        <button
          className="btn small icon"
          aria-haspopup="menu"
          aria-label={t('act.for', { name: row.card.name })}
          title={t('act.actions')}
          onClick={(e) => openActions(e.currentTarget)}
        >
          <Icon name="more" size={18} />
        </button>
        <button className="btn small ghost icon" data-testid="ql-close" onClick={onClose} aria-label={t('ql.close')} title={t('ql.close')}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="seg ql-tabs" role="tablist" aria-label={t('ql.label')}>
        <button role="tab" data-testid="ql-tab-summary" aria-selected={tab === 'sum'} aria-pressed={tab === 'sum'} onClick={() => setTab('sum')}>
          {t('ql.summary')}
        </button>
        <button role="tab" data-testid="ql-tab-cv" aria-selected={tab === 'cv'} aria-pressed={tab === 'cv'} onClick={() => setTab('cv')}>
          {t('ql.readCv')}
        </button>
      </div>
      {tab === 'cv' ? (
        <div className="ql-body">
          {row.card.instruction_flag ? (
            <TextReader cvId={row.card.cv_id} marked={marked} />
          ) : <CvReader cvId={row.card.cv_id} marked={marked} />}
        </div>
      ) : (
      <div className="ql-body">
        {row.shortlisted && <ContactPanel q={ql.data} name={row.card.name} jobTitle={job.title} onSend={onSend} />}
        <div className="row wrap" style={{ gap: 8 }}>
          {row.screened_by === 'ai' && <MustStrip results={row.results} crit={crit} big />}
          <CandidateFit row={row} />
          {row.decision && <span className={`dec ${row.decision}`}>{DECISION_LABEL[row.decision]}</span>}
          {row.screened_by === 'ai' && <span className="hint">{row.band === 'low' && lowWhy(row, crit) ? whyHead(row, crit) : whyLine(row, crit, job.nice_half)}</span>}
        </div>
        {needsReview && (
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="linkbtn" onClick={() => setTab('cv')}>{t('scr.openCv')}</button>
            <button className="linkbtn" aria-haspopup="menu" onClick={(e) => openActions(e.currentTarget)}>{t('scr.manualDecision')}</button>
          </div>
        )}
        {row.screened_by !== 'ai' && <p className="ql-line">{t('scr.humanNext')}</p>}
        {advisory && (
          <div className="ql-line">
            <strong>{advisory.coverage_pct == null ? t('scr.atsUnavailable') : t('scr.atsPercent', { n: advisory.coverage_pct })}</strong>
            {advisory.coverage_pct != null && <>
              <p className="hint">{t('scr.atsMeaning')}</p>
              {advisory.matched.length > 0 && <p>{t('scr.termsFound', { terms: advisory.matched.join(', ') })}</p>}
              {advisory.missing.length > 0 && <p>{t('scr.termsMissing', { terms: advisory.missing.join(', ') })}</p>}
            </>}
          </div>
        )}
        {row.screened_by === 'ai' && row.band === 'low' && lowWhy(row, crit) && <p className="ql-line" data-testid="low-why">{lowWhy(row, crit)}</p>}
        {row.card.instruction_flag ? (
          <div className="notice warn" style={{ marginTop: 8 }}>
            {t('ql.flag')}
          </div>
        ) : (
          row.card.short_line && <p className="ql-line">{row.card.short_line}</p>
        )}

        <h3 className="ql-sub">{t(row.screened_by === 'ai' ? 'ql.criteria' : 'scr.cvEvidence')}</h3>
        {row.screened_by !== 'ai' && !order.some((result) => result.quote) && <p className="hint">{t('scr.noExtractedEvidence')}</p>}
        <ul className="ev">
          {order.filter((result) => row.screened_by === 'ai' || result.quote).map((r) => {
            const c = crit.get(r.criterion_id);
            return <Evidence key={r.criterion_id} c={c} r={r} evaluated={row.screened_by === 'ai'} onExpand={() => track('reason.opened', {
              job_id: job.id, band: row.person_band || row.ai_band || (row.screened_by === 'ai' && row.band) || 'none',
            })} />;
          })}
        </ul>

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
      data-testid="copy"
      aria-label={label}
      onClick={() => void navigator.clipboard?.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
    >
      <Icon name={done ? 'check' : 'copy'} />
      {done ? t('ct.copied') : t('ct.copy')}
    </button>
  );
}

// After "Add to shortlist": how to reach the person, on the same screen (signed-in recruiters only; the guest view never has it).
function ContactPanel({ q, name, jobTitle, onSend }: { q: QuickLook | null; name: string; jobTitle: string; onSend?: () => void }) {
  const email = q?.person.email || '';
  const phone = q?.person.phone || '';
  // The one primary of the panel once the person is on the list: email, else phone, else sending the shortlist.
  const mainOn = email ? 'email' : phone ? 'phone' : 'send';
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
                <a className="btn small primary" href={`mailto:${email}?subject=${encodeURIComponent(jobTitle)}`}>
                  <Icon name="mail" />
                  {t('ct.emailName', { name: givenName(name) })}
                </a>
                <span className="hint">{email}</span>
                <CopyBtn text={email} label={t('ct.copyEmail')} />
              </dd>
            </>
          )}
          {phone && (
            <>
              <dt>{t('ct.phone')}</dt>
              <dd className="row wrap" style={{ gap: 6 }}>
                <a className={`btn small${mainOn === 'phone' ? ' primary' : ''}`} href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
                  {mainOn === 'phone' && <Icon name="phone" />}
                  {phone}
                </a>
                <CopyBtn text={phone} label={t('ct.copyPhone')} />
              </dd>
            </>
          )}
        </dl>
      )}
      {q && (
        <p className="hint">
          {(email || phone) && `${t('ct.next', { name: givenName(name) })} `}
          {onSend && (
            <button className={mainOn === 'send' ? 'btn small primary' : 'linkbtn'} onClick={onSend}>
              {mainOn === 'send' && <Icon name="send" />}
              {t('ct.send')}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

function Evidence({ c, r, evaluated, onExpand }: { c?: Criterion; r: ApplicationRow['results'][number]; evaluated: boolean; onExpand: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={`ev-item ${evaluated ? r.result : ''}`}>
      {evaluated && <Mark r={r.result} />}
      <div className="grow">
        <div className="ev-c">
          <span>{c?.text}</span>
          <span className="hint nowrap">{c?.must ? t('ql.must') : t('ql.nice')}</span>
        </div>
        {evaluated && r.years && <div className="ev-years"><b>{r.years.cv != null ? t('scr.why.years', { need: r.years.need, cv: r.years.cv }) : t('ql.needYears', { need: r.years.need })}</b></div>}
        {evaluated && r.result === 'likely' && <div className="ev-none part">{r.likely ? t('ql.likely', { c: c?.text || '', via: r.likely.name, n: r.likely.years }) : `${c?.text || ''}: ${t('result.likely')}`}</div>}
        {r.quote && !(r.years && r.years.cv == null) ? (
          <button className={`ev-q${open ? ' open' : ''}`} onClick={() => { if (!open) onExpand(); setOpen(!open); }} aria-expanded={open} title={open ? t('ql.less') : t('ql.whole')}>
            <span className={open ? '' : 'clip'}>“{r.quote.text}”</span>
            <span className="pg">{t('ql.pg', { n: r.quote.page })}</span>
          </button>
        ) : (
          <div className="ev-none">{r.result === 'not_checked' ? t('ql.notAsked') : t('ql.noLine')}</div>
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
