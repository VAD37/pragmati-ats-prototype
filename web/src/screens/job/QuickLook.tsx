import { useEffect, useRef, useState, type ReactNode } from 'react';
import { onForget } from '../../api/signout';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { ApplicationRow, Criterion, Job, QuickLook } from '../../api/types';
import { lowWhy, whyHead, whyLine } from './why';
import { BAND_LABEL, BandChip, DECISION_LABEL, Mark, Tabs } from '../../ui/kit';
import { CvReader, type Goto } from './CvReader';
import { givenName } from '../../ui/givenName';
import { consentText } from '../../ui/consent';
import { t, tn } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { MustStrip } from './MustStrip';
import { CloseButton } from '../../ui/CloseButton';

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

export type Tab = 'sum' | 'cv';
// Within each group the gaps come first: what is not found, then short, then not checked or not stated, then met.
const RANK: Record<string, number> = { not_found: 0, partly: 1, not_checked: 2, likely: 2.5, met: 3 };
/** Where this person sits in the list, and the moves to the people around them. */
export type Nav = { pos: number; total: number; prev?: () => void; next?: () => void };

/** The frame of a person's drawer (job page and CVs page): who, the actions, close; Summary and "Read the CV"; the body
 *  scrolls under a fixed head; previous and next at the foot, in thumb reach on a phone. */
export function DrawerFrame({ id, name, sub, actions, onClose, tab, onTab, pages, nav, children }: { id: string; name: string; sub: ReactNode; actions?: ReactNode; onClose: () => void; tab: Tab; onTab: (t: Tab) => void; pages?: number; nav?: Nav; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  // A new person starts at the top of the body; the open tab stays.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [id]);
  return (
    <div className="ql">
      <header className="drawer-head ql-head">
        <div className="ql-who">
          <h2>{name}</h2>
          {sub}
        </div>
        {actions && <div className="ql-acts">{actions}</div>}
        <CloseButton onClick={onClose} label={t('ql.close')} testId="ql-close" />
      </header>
      <div className="ql-tabs">
        <Tabs
          label={t('ql.label')}
          value={tab}
          onChange={onTab}
          items={[
            { id: 'sum', label: t('ql.summary'), testId: 'ql-tab-summary' },
            { id: 'cv', label: t('ql.readCv'), n: pages, testId: 'ql-tab-cv' },
          ]}
        />
      </div>
      <div className="drawer-body ql-body" ref={body} role="tabpanel" aria-label={tab === 'cv' ? t('ql.readCv') : t('ql.summary')}>
        {children}
      </div>
      {nav && nav.total > 1 && (
        <footer className="ql-foot">
          <button className="btn small ghost" onClick={nav.prev} disabled={!nav.prev} title={t('ql.prevKey')}>
            <Icon name="chevron-up" size={18} />
            {t('ql.prev')}
          </button>
          <span className="hint num">{t('ql.pos', { n: nav.pos, total: nav.total })}</span>
          <button className="btn small ghost" onClick={nav.next} disabled={!nav.next} title={t('ql.nextKey')}>
            {t('ql.next')}
            <Icon name="chevron-down" size={18} />
          </button>
        </footer>
      )}
    </div>
  );
}

/** "Senior Frontend Engineer, 8.3 years" under the name, and the line that tells two people of one name apart. */
export function WhoLine({ title, years, apart, extra }: { title?: string | null; years: number | null | undefined; apart?: string; extra?: string }) {
  return (
    <>
      <p className="muted">
        {title}
        {years != null ? `, ${tn('cv.years', years)}` : ''}
        {extra ? ` · ${extra}` : ''}
      </p>
      {apart && <p className="cv-apart">{apart}</p>}
    </>
  );
}

export function QuickLookPanel({ row, job, crit, apart, nav, onMenu, onClose, onShortlist, onSend }: { row: ApplicationRow; job: Job; crit: Map<string, Criterion>; apart?: string; nav?: Nav; onMenu: (x: number, y: number) => void; onClose: () => void; onShortlist?: () => void; onSend?: () => void }) {
  const ql = useQuickLook(row.card.cv_id, row.shortlisted);
  const [tab, setTab] = useState<Tab>('sum');
  const [goto, setGoto] = useState<Goto | null>(null);
  // The quoted lines, marked in the CV text.
  const marked = new Set(row.results.map((r) => r.quote?.line_id).filter((x): x is string => !!x));
  const rank = (r?: string) => RANK[r || ''] ?? 4;
  const order = [...row.results].sort((a, b) => rank(a.result) - rank(b.result) || (crit.get(a.criterion_id)?.position || 0) - (crit.get(b.criterion_id)?.position || 0));
  const must = order.filter((r) => crit.get(r.criterion_id)?.must);
  const nice = order.filter((r) => !crit.get(r.criterion_id)?.must);
  const low = row.band === 'low' ? lowWhy(row, crit) : null;
  const open = (n: number, line?: string) => (setGoto({ n, line, k: Date.now() }), setTab('cv'));

  return (
    <DrawerFrame
      id={row.id}
      name={row.card.name}
      sub={<WhoLine title={row.card.title} years={row.card.years} apart={apart} />}
      tab={tab}
      onTab={setTab}
      pages={ql.data?.pages_total}
      nav={nav}
      onClose={onClose}
      actions={
        <>
          {onShortlist && (
            <button data-testid="ql-shortlist" className={`btn ql-main${row.shortlisted ? ' is-on' : ' primary'}`} aria-pressed={row.shortlisted} onClick={onShortlist}>
              <Icon name={row.shortlisted ? 'star-filled' : 'star'} />
              {row.shortlisted ? t('sh.on') : t('sh.addMenu')}
            </button>
          )}
          <button
            className="btn ghost icon"
            aria-haspopup="menu"
            aria-label={t('act.for', { name: row.card.name })}
            title={t('act.actions')}
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              onMenu(b.right - 230, b.bottom + 4);
            }}
          >
            <Icon name="kebab" size={18} />
          </button>
        </>
      }
    >
      {tab === 'cv' ? (
        <CvReader cvId={row.card.cv_id} marked={marked} goto={goto} />
      ) : (
        <>
          {row.shortlisted && <ContactPanel q={ql.data} failed={!!ql.error} retry={ql.reload} name={row.card.name} jobTitle={job.title} onSend={onSend} />}
          <section className="ql-fit" aria-label={t('ql.fit')}>
            <div className="ql-fitline">
              <MustStrip results={row.results} crit={crit} big />
              <span className="ql-chips">
                {row.person_band && row.person_band !== row.band ? (
                  <>
                    <span className="who-band"><span className="hint">{t('scr.you')}</span> <BandChip band={row.person_band} person /></span>
                    <span className="who-band"><span className="hint">{t('scr.ai')}</span> <BandChip band={row.band} /></span>
                  </>
                ) : (
                  <BandChip band={row.band} />
                )}
                {row.decision && <span className={`dec ${row.decision}`}>{DECISION_LABEL[row.decision]}</span>}
              </span>
            </div>
            <p className="ql-why">{low ? whyHead(row, crit) : whyLine(row, crit)}</p>
            {low && <p className="ql-line" data-testid="low-why">{low}</p>}
            {row.card.instruction_flag ? <p className="notice warn">{t('ql.flag')}</p> : row.card.short_line && <p className="ql-line">{row.card.short_line}</p>}
          </section>

          {must.length > 0 && (
            <section className="ql-sec">
              <h3 className="ql-sub">
                {t('ql.musts')} <span className="num">{must.filter((r) => r.result === 'met').length}/{must.length}</span>
              </h3>
              <ul className="ev">
                {must.map((r) => (
                  <Evidence key={r.criterion_id} c={crit.get(r.criterion_id)} r={r} onPage={open} />
                ))}
              </ul>
            </section>
          )}
          {nice.length > 0 && (
            <section className="ql-sec">
              <h3 className="ql-sub">
                {t('ql.nices')} <span className="num">{nice.filter((r) => r.result === 'met').length}/{nice.length}</span>
              </h3>
              <ul className="ev">
                {nice.map((r) => (
                  <Evidence key={r.criterion_id} c={crit.get(r.criterion_id)} r={r} onPage={open} />
                ))}
              </ul>
            </section>
          )}

          {ql.error ? (
            <DrawerFailed retry={ql.reload} />
          ) : !ql.data ? (
            <DrawerLoading />
          ) : (
            <Details q={ql.data} jobId={job.id} onRead={() => setTab('cv')} />
          )}
        </>
      )}
    </DrawerFrame>
  );
}

/** Three grey lines where the drawer's facts will be. */
export function DrawerLoading() {
  return (
    <div className="ql-sec" aria-busy="true" aria-label={t('common.loading')}>
      {[80, 56, 68].map((w, i) => (
        <div key={i} className="skel" style={{ width: `${w}%`, marginTop: i ? 12 : 0 }} />
      ))}
    </div>
  );
}

/** The drawer's facts did not come: say so, and the one way out. */
export function DrawerFailed({ retry }: { retry: () => void }) {
  return (
    <div className="pv-state" role="alert">
      <Icon name="alert" size={22} />
      <b>{t('ql.failed')}</b>
      <button className="btn small" onClick={retry}>
        {t('common.retry')}
      </button>
    </div>
  );
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn small ghost"
      data-testid="copy"
      aria-label={label}
      title={label}
      onClick={() => void navigator.clipboard?.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
    >
      <Icon name={done ? 'check' : 'copy'} />
      {done ? t('ct.copied') : t('ct.copy')}
    </button>
  );
}

// After "Add to shortlist": how to reach the person, on the same screen (signed-in recruiters only; the guest view never has it).
function ContactPanel({ q, failed, retry, name, jobTitle, onSend }: { q: QuickLook | null; failed: boolean; retry: () => void; name: string; jobTitle: string; onSend?: () => void }) {
  const email = q?.person.email || '';
  const phone = q?.person.phone || '';
  // The one primary of the panel once the person is on the list: email, else phone, else sending the shortlist.
  const mainOn = email ? 'email' : phone ? 'phone' : 'send';
  return (
    <section className="ql-contact" role="region" aria-label={t('ct.title')}>
      <h3 className="ql-sub">{t('ct.title')}</h3>
      {failed ? (
        <DrawerFailed retry={retry} />
      ) : !q ? (
        <DrawerLoading />
      ) : !email && !phone ? (
        <p className="hint">{t('ct.none')}</p>
      ) : (
        <ul className="ct-list">
          {email ? (
            <li>
              <a className="btn primary" href={`mailto:${email}?subject=${encodeURIComponent(jobTitle)}`}>
                <Icon name="mail" />
                {t('ct.emailName', { name: givenName(name) })}
              </a>
              <span className="ct-val">
                <span>{email}</span>
                <CopyBtn text={email} label={t('ct.copyEmail')} />
              </span>
            </li>
          ) : (
            <li>
              <span className="hint">{t('ct.noEmail')}</span>
            </li>
          )}
          {phone && (
            <li>
              <a className={`btn${mainOn === 'phone' ? ' primary' : ''}`} href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
                <Icon name="phone" />
                {t('ct.call', { name: givenName(name) })}
              </a>
              <span className="ct-val">
                <span className="num">{phone}</span>
                <CopyBtn text={phone} label={t('ct.copyPhone')} />
              </span>
            </li>
          )}
        </ul>
      )}
      {q && onSend && (
        <button className={mainOn === 'send' ? 'btn primary' : 'linkbtn'} onClick={onSend}>
          <Icon name="send" />
          {t('ct.send')}
        </button>
      )}
    </section>
  );
}

function Evidence({ c, r, onPage }: { c?: Criterion; r: ApplicationRow['results'][number]; onPage: (n: number, line?: string) => void }) {
  const [open, setOpen] = useState(false);
  const quote = r.quote && !(r.years && r.years.cv == null) ? r.quote : null;
  return (
    <li className={`ev-item ${r.result}`}>
      <Mark r={r.result} />
      <div className="ev-main">
        <div className="ev-c">{c?.text}</div>
        {r.years && <div className="ev-years num">{r.years.cv != null ? t('scr.why.years', { need: r.years.need, cv: r.years.cv }) : t('ql.needYears', { need: r.years.need })}</div>}
        {r.result === 'likely' && <div className="ev-none part">{r.likely ? t('ql.likely', { c: c?.text || '', via: r.likely.name, n: r.likely.years }) : `${c?.text || ''}: ${t('result.likely')}`}</div>}
        {quote ? (
          <div className="ev-qrow">
            <button className={`ev-q${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} title={open ? t('ql.less') : t('ql.whole')}>
              {'“'}
              {quote.text}
              {'”'}
            </button>
            <button className="ev-pg" onClick={() => onPage(quote.page, quote.line_id)} title={t('ql.toPage', { n: quote.page })}>
              {t('ql.pg', { n: quote.page })}
            </button>
          </div>
        ) : (
          <div className="ev-none">{r.years ? t('ql.noLine') : r.result === 'not_checked' ? t('ql.notAsked') : t('ql.inCv', { r: t(`ql.res.${r.result}`) })}</div>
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
    <section className="ql-sec ql-details">
      <h3 className="ql-sub">{t('ql.about')}</h3>
      <dl className="kv">
        <dt>{t('ql.pages')}</dt>
        <dd>
          {unread.length ? (
            <span className="part">{t('ql.pagesSome', { a: read, b: q.pages_total, list: unread.map((p) => p.page).join(', ') })}</span>
          ) : (
            tn('ql.pagesAll', q.pages_total)
          )}{' '}
          <button className="linkbtn" onClick={onRead}>
            {t('ql.readCv')}
          </button>
        </dd>
        <dt>{t('ql.from')}</dt>
        <dd>
          {q.person.sources.map((s, i) => (
            <span key={i} className="kv-line">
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
                <span key={i} className="kv-line">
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
                <span key={o.application_id} className="kv-line">
                  <Link to={`/jobs/${o.job.id}`}>{o.job.title}</Link>
                  {o.band ? `, ${BAND_LABEL[o.band]}` : ''}
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
    </section>
  );
}
