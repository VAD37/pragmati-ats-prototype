import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { calls } from '../api/calls';
import { NotesDialog } from '../ui/Notes';
import { admin, type AgedCard } from '../api/admin';
import { HeldCheck } from './library/HeldCheck';
import { Fits } from './library/Fits';
import { EraseButton } from './admin/Erase';
import './admin/admin.css';
import { BAND_LABEL, Empty, Failed, Loading, Pager, Show, day, toast, useLoad } from '../ui/kit';
import { useQuickLook } from './job/QuickLook';
import { CvReader } from './job/CvReader';
import { TagFilter } from '../ui/TagPicker';
import { tellApart } from '../ui/sameName';
import { consentText } from '../ui/consent';
import { t, tn } from '../i18n';

/** How long ago a CV arrived, in the screen's words: days under two months, months after that, years after 24. */
export const ageText = (days: number) => (days < 60 ? tn('lib.ageDays', Math.max(1, days)) : days < 730 ? tn('lib.ageMonths', Math.round(days / 30.4375)) : tn('lib.ageYears', Math.round(days / 365)));
const AGES = ['', '3', '6', '12', '24', 'all'] as const;

export function Library() {
  const [sp, setSp] = useSearchParams();
  const held = sp.get('tab') === 'held';
  const [age, setAge] = useState<(typeof AGES)[number]>('');
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [tag, setTag] = useState('');
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState<AgedCard | null>(null);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const cvs = useLoad(
    () => admin.cvs({ q, tag: tag || undefined, older: age === 'all' ? 'show' : undefined, max_age_months: age && age !== 'all' ? Number(age) : undefined, limit: 50, offset }),
    [q, tag, offset, age],
  );
  const apart = useMemo(() => tellApart((cvs.data?.items || []).map((card) => ({ card }))), [cvs.data]);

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
          <h1>{t('nav.cvs')}</h1>
          <p className="muted">{t('lib.lede')}</p>
        </div>
      </div>
      <div className="seg libtabs" role="group" aria-label={t('lib.tabs')}>
        <button aria-pressed={!held} onClick={() => setSp({}, { replace: true })}>
          {t('lib.tabCvs')}
        </button>
        <button aria-pressed={held} onClick={() => setSp({ tab: 'held' }, { replace: true })}>
          {t('lib.tabHeld')}
        </button>
      </div>
      {held ? (
        <div className="panel panel-pad">
          <h2>{t('held.title')}</h2>
          <HeldCheck />
        </div>
      ) : (
      <>
      <form
        className="row"
        style={{ marginBottom: 12 }}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(typed.trim());
        }}
      >
        <input className="input" style={{ width: 380 }} type="search" placeholder={t('lib.searchPh')} aria-label={t('lib.search')} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        <TagFilter tags={tags.data?.items || []} value={tag || undefined} onChange={(x) => (setTag(x || ''), setOffset(0))} />
        <label className="sr" htmlFor="lib-age">{t('lib.ageFilter')}</label>
        <select id="lib-age" className="sel" value={age} onChange={(e) => (setAge(e.target.value as (typeof AGES)[number]), setOffset(0))}>
          <option value="">{t('lib.ageDefault', { n: cvs.data?.max_age_months ?? 0 })}</option>
          {AGES.filter(Boolean).map((a) => (
            <option key={a} value={a}>
              {a === 'all' ? t('lib.ageAll') : t('lib.ageOlder', { n: a })}
            </option>
          ))}
        </select>
        <button className="btn primary">{t('lib.searchBtn')}</button>
      </form>
      <div className="split">
        <div>
          <Show
            load={cvs}
            empty={(d) =>
              d.items.length ? null : (
                <Empty title={q ? t('lib.noneFor', { q }) : t('lib.none')}>{q ? t('lib.noneForLong') : t('lib.noneLong')}</Empty>
              )
            }
          >
            {(d) => (
              <>
                <p className="hint" style={{ marginBottom: 6 }}>
                  {q ? tn('lib.found', d.total) : tn('lib.count', d.total)}
                  {(d.hidden_old ?? 0) > 0 && (
                    <>
                      {' · '}
                      {tn('lib.hiddenOld', d.hidden_old!)}{' '}
                      <button className="linkbtn" onClick={() => (setAge('all'), setOffset(0))}>
                        {t('lib.showThem')}
                      </button>
                    </>
                  )}
                </p>
                <ul className="cards">
                  {d.items.map((c) => (
                    <li key={c.cv_id}>
                      <button className={`cvcard${sel?.cv_id === c.cv_id ? ' on' : ''}`} onClick={() => setSel(c)}>
                        <b className="clip">{c.name}</b>
                        <span className="muted clip">
                          {c.title}
                          {c.years != null ? `, ${tn('cv.years', c.years)}` : ''}
                        </span>
                        {apart.get(c.cv_id) && <span className="cv-apart clip">{apart.get(c.cv_id)}</span>}
                        {c.short_line && <span className="cv-l2 clip">{c.short_line}</span>}
                        {c.age_days !== undefined && (
                          <span className={`age${cvs.data?.max_age_months && c.age_days > cvs.data.max_age_months * 30.4375 ? ' old' : ''}`}>{t('lib.arrived', { age: ageText(c.age_days) })}</span>
                        )}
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
        <aside className="split-side" aria-label={t('ql.label')}>
          {sel ? <CvLook key={sel.cv_id} card={sel} apart={apart.get(sel.cv_id)} onClose={() => setSel(null)} onErased={() => (setSel(null), cvs.reload())} /> : <div className="panel panel-pad hint">{t('lib.pick')}</div>}
        </aside>
      </div>
      </>
      )}
    </div>
  );
}

function CvLook({ card, apart, onClose, onErased }: { card: AgedCard; apart?: string; onClose: () => void; onErased: () => void }) {
  const ql = useQuickLook(card.cv_id);
  const [tab, setTab] = useState<'sum' | 'cv'>('sum');
  const [splitting, setSplitting] = useState(false);
  const [noting, setNoting] = useState(false);
  const [notes, setNotes] = useState(card.note_count ?? 0);
  const split = async (personId: string, cvId: string) => {
    setSplitting(true);
    try {
      await calls.split(personId, cvId);
      toast(t('lib.splitDone'));
      ql.reload();
    } catch (e) {
      toast(e instanceof HttpError ? e.message : t('lib.splitFail'));
    }
    setSplitting(false);
  };
  return (
    <div className="panel ql">
      <div className="ql-head">
        <div className="grow">
          <h2 className="clip">{card.name}</h2>
          <p className="muted clip">
            {card.title}
            {card.years != null ? `, ${tn('cv.years', card.years)}` : ''}
            {apart && ` · ${apart}`}
            {card.age_days !== undefined && ` · ${t('lib.arrived', { age: ageText(card.age_days) })}`}
          </p>
        </div>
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
          <CvReader cvId={card.cv_id} />
        </div>
      ) : (
      <div className="ql-body">
        {card.short_line && <p className="ql-line">{card.short_line}</p>}
        {ql.error ? (
          <Failed error={ql.error} retry={ql.reload} />
        ) : !ql.data ? (
          <Loading rows={4} />
        ) : (
          <>
            <h3 className="ql-sub">{t('lib.onJobs')}</h3>
            <ul className="plain">
              {ql.data.on_jobs.map((o) => (
                <li key={o.application_id}>
                  <Link to={`/jobs/${o.job.id}`}>{o.job.title}</Link>
                  {o.band ? `, ${BAND_LABEL[o.band]}` : ''}
                </li>
              ))}
            </ul>
            <Fits cvId={card.cv_id} />
            <h3 className="ql-sub">{t('lib.found.title')}</h3>
            <ul className="facts-list">
              {ql.data.facts.slice(0, 10).map((f, i) => (
                <li key={i}>
                  <span className={f.status === 'found' ? '' : 'part'}>
                    {f.tag_name || f.tag}
                    {f.kind === 'years' ? `, ${tn('cv.years', Number(f.level) || 0)}` : f.kind === 'language' && f.level ? `, ${f.level}` : ''}
                    {f.status !== 'found' ? `, ${t('lib.partly')}` : ''}
                  </span>
                  {f.quotes[0] && <span className="hint clip" style={{ display: 'block' }}>“{f.quotes[0].text}” {t('ql.pg', { n: f.quotes[0].page })}</span>}
                </li>
              ))}
            </ul>
            <dl className="kv" style={{ marginTop: 12 }}>
              <dt>{t('ql.from')}</dt>
              <dd>
                {ql.data.person.sources.map((s, i) => (
                  <span key={i} style={{ display: 'block' }}>
                    {t('ql.agreed', { name: s.name, consent: consentText(s.consent_at, s.consent_basis) })}
                  </span>
                ))}
              </dd>
              <dt>{t('lib.pages')}</dt>
              <dd>{t('lib.pagesRead', { a: ql.data.pages.filter((p) => p.status === 'text').length, b: ql.data.pages_total })}</dd>
            </dl>
            <button className="linkbtn" style={{ marginTop: 10 }} onClick={() => setTab('cv')}>
              {tn('ql.readCvPages', ql.data.pages_total)}
            </button>
            {ql.data.person.cv_count > 1 && (
              <div style={{ marginTop: 14 }}>
                <p className="hint">{t('lib.splitHint', { n: ql.data.person.cv_count })}</p>
                <button className="btn small" disabled={splitting} onClick={() => split(ql.data!.person.id, card.cv_id)}>
                  {splitting ? t('lib.splitBusy') : t('lib.split')}
                </button>
              </div>
            )}
            <div style={{ marginTop: 14 }}>
              <button className="btn small" onClick={() => setNoting(true)}>
                {notes > 0 ? t('notes.btnN', { n: notes }) : t('notes.btn')}
              </button>
            </div>
            {noting && <NotesDialog kind="cv" id={card.cv_id} name={card.name} onClose={() => setNoting(false)} onChanged={setNotes} />}
            <div style={{ marginTop: 14 }}>
              <EraseButton personId={ql.data.person.id} name={ql.data.person.name} onDone={onErased} />
            </div>
          </>
        )}
      </div>
      )}
    </div>
  );
}
