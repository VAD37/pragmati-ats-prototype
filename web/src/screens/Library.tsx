import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { calls } from '../api/calls';
import { NotesDialog } from '../ui/Notes';
import { admin, type AgedCard } from '../api/admin';
import { HeldCheck } from './library/HeldCheck';
import { Fits } from './library/Fits';
import { EraseButton } from './admin/Erase';
import './admin/admin.css';
import './job/job.css';
import './library/library.css';
import { BAND_LABEL, Empty, Failed, Pager, Tabs, toast, useLoad } from '../ui/kit';
import { DrawerFailed, DrawerFrame, DrawerLoading, WhoLine, useQuickLook, type Nav, type Tab } from './job/QuickLook';
import { CvReader } from './job/CvReader';
import { Over, useWide } from './job/Over';
import { TagFilter } from '../ui/TagPicker';
import { tellApart } from '../ui/sameName';
import { consentText } from '../ui/consent';
import { Icon } from '../ui/Icon';
import { t, tn } from '../i18n';

/** How long ago a CV arrived, in the screen's words: days under two months, months after that, years after 24. */
export const ageText = (days: number) => (days < 60 ? tn('lib.ageDays', Math.max(1, days)) : days < 730 ? tn('lib.ageMonths', Math.round(days / 30.4375)) : tn('lib.ageYears', Math.round(days / 365)));
const AGES = ['', '3', '6', '12', '24', 'all'];
type Age = '' | '3' | '6' | '12' | '24' | 'all';
const isAge = (v: string): v is Age => AGES.includes(v);

/** Every CV the recruiter may see: a search line, then one row per CV; a row opens the drawer the job page uses. */
export function Library() {
  const [sp, setSp] = useSearchParams();
  const held = sp.get('tab') === 'held';
  const [age, setAge] = useState<Age>('');
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [tag, setTag] = useState('');
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const docked = useWide(1366);
  const tags = useLoad(() => api.tags().catch(() => ({ items: [], total: 0 })), []);
  const cvs = useLoad(
    () => admin.cvs({ q, tag: tag || undefined, older: age === 'all' ? 'show' : undefined, max_age_months: age && age !== 'all' ? Number(age) : undefined, limit: 50, offset }),
    [q, tag, offset, age],
  );
  const items = cvs.data?.items || [];
  const apart = useMemo(() => tellApart((cvs.data?.items || []).map((card) => ({ card }))), [cvs.data]);
  const at = items.findIndex((c) => c.cv_id === sel);
  const card = at >= 0 ? items[at] : null;
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setQ(typed.trim());
      setOffset(0);
    }, 350);
    return () => clearTimeout(id);
  }, [typed]);

  /** The open CV (or, with none open, the focus) moves d rows. */
  const step = (from: number, d: number) => {
    const i = Math.min(items.length - 1, Math.max(0, from + d));
    if (i === from) return;
    const row = list.current?.querySelectorAll<HTMLElement>('.librow')[i];
    const inList = !!document.activeElement?.closest('.liblist');
    if (sel || !inList) setSel(items[i].cv_id);
    if (inList) row?.focus();
    row?.scrollIntoView({ block: 'nearest' });
  };
  const nav: Nav | undefined = card ? { pos: offset + at + 1, total: cvs.data?.total || 0, prev: at > 0 ? () => step(at, -1) : undefined, next: at < items.length - 1 ? () => step(at, 1) : undefined } : undefined;
  const maxAge = cvs.data?.max_age_months ?? 0;

  return (
    <div className={`page wide results lib-page${card && docked && !held ? ' with-drawer' : ''}`}>
      <div className="head">
        <div className="grow">
          <h1>{t('nav.cvs')}</h1>
        </div>
      </div>
      <div className="lib-tabs">
        <Tabs
          label={t('lib.tabs')}
          value={held ? 'held' : 'cvs'}
          onChange={(v) => setSp(v === 'held' ? { tab: 'held' } : {}, { replace: true })}
          items={[
            { id: 'cvs', label: t('lib.tabCvs') },
            { id: 'held', label: t('lib.tabHeld') },
          ]}
        />
      </div>
      {held ? (
        <div className="panel panel-pad lib-held">
          <h2>{t('held.title')}</h2>
          <HeldCheck />
        </div>
      ) : (
        <>
          <form
            className="lib-bar"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setQ(typed.trim());
            }}
          >
            <span className="lib-search">
              <Icon name="search" />
              <input className="input" type="search" placeholder={t('lib.searchPh')} aria-label={t('lib.search')} value={typed} onChange={(e) => setTyped(e.target.value)} />
            </span>
            <TagFilter tags={tags.data?.items || []} value={tag || undefined} onChange={(x) => (setTag(x || ''), setOffset(0))} width={200} />
            <label className="sr" htmlFor="lib-age">
              {t('lib.ageFilter')}
            </label>
            <select id="lib-age" className="input lib-age" value={age} onChange={(e) => (isAge(e.target.value) && setAge(e.target.value), setOffset(0))}>
              <option value="">{t('lib.ageDefault', { n: maxAge })}</option>
              {AGES.filter(Boolean).map((a) => (
                <option key={a} value={a}>
                  {a === 'all' ? t('lib.ageAll') : t('lib.ageOlder', { n: a })}
                </option>
              ))}
            </select>
          </form>
          {cvs.error ? (
            <Failed error={cvs.error} retry={cvs.reload} />
          ) : !cvs.data ? (
            <LibSkeleton />
          ) : !items.length ? (
            q || tag ? (
              <Empty title={q ? t('lib.noneFor', { q }) : t('lib.noneTag')} icon="search">
                <button className="linkbtn" onClick={() => (setTyped(''), setQ(''), setTag(''))}>
                  {t('lib.clear')}
                </button>
              </Empty>
            ) : (
              <Empty title={t('lib.none')} icon="doc">
                {t('lib.noneLong')}
              </Empty>
            )
          ) : (
            <>
              <p className="lib-status" role="status">
                <span className="num">{q || tag ? tn('lib.found', cvs.data.total) : tn('lib.count', cvs.data.total)}</span>
                {(cvs.data.hidden_old ?? 0) > 0 && (
                  <>
                    <span className="hint num">{tn('lib.hiddenOld', cvs.data.hidden_old!)}</span>
                    <button className="linkbtn" onClick={() => (setAge('all'), setOffset(0))}>
                      {t('lib.showThem')}
                    </button>
                  </>
                )}
              </p>
              <ul className="liblist" ref={list} aria-label={t('nav.cvs')}>
                {items.map((c, i) => {
                  const old = !!maxAge && c.age_days !== undefined && c.age_days > maxAge * 30.4375;
                  return (
                    <li key={c.cv_id} className={c.cv_id === sel ? 'on' : undefined}>
                      <button
                        className={`librow${c.cv_id === sel ? ' on' : ''}`}
                        aria-current={c.cv_id === sel || undefined}
                        onClick={() => setSel(c.cv_id)}
                        onKeyDown={(e) => {
                          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
                            e.preventDefault();
                            e.stopPropagation();
                            step(i, e.key === 'ArrowDown' ? 1 : -1);
                          }
                        }}
                      >
                        <span className="lib-who">
                          <b>{c.name}</b>
                          <span className="lib-sub">
                            {c.title}
                            {c.years != null ? `, ${tn('cv.years', c.years)}` : ''}
                          </span>
                          {apart.get(c.cv_id) && <span className="cv-apart">{apart.get(c.cv_id)}</span>}
                        </span>
                        <span className="lib-line">{c.short_line}</span>
                        <span className="lib-meta">
                          {c.age_days !== undefined && <span className={`lib-age-t${old ? ' old' : ''}`}>{t('lib.ago', { age: ageText(c.age_days) })}</span>}
                          {c.tags.map((x) => (
                            <span key={x.id} className="chip">
                              {x.name}
                            </span>
                          ))}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Pager total={cvs.data.total} offset={offset} limit={50} onPage={(o) => (setSel(null), setOffset(o))} />
            </>
          )}
          {card && (
            <Over docked={docked} onClose={() => setSel(null)} onPrev={nav?.prev} onNext={nav?.next}>
              <CvLook card={card} apart={apart.get(card.cv_id)} nav={nav} onClose={() => setSel(null)} onErased={() => (setSel(null), cvs.reload())} />
            </Over>
          )}
        </>
      )}
    </div>
  );
}

function LibSkeleton() {
  return (
    <ul className="liblist" aria-busy="true" aria-label={t('common.loading')}>
      {[58, 44, 66, 50, 62, 40].map((w, i) => (
        <li key={i}>
          <span className="librow">
            <span className="lib-who">
              <span className="skel" style={{ width: `${w}%`, height: 16 }} />
              <span className="skel" style={{ width: `${w + 14}%`, marginTop: 8 }} />
            </span>
            <span className="lib-line">
              <span className="skel" style={{ width: '80%' }} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function CvLook({ card, apart, nav, onClose, onErased }: { card: AgedCard; apart?: string; nav?: Nav; onClose: () => void; onErased: () => void }) {
  const ql = useQuickLook(card.cv_id);
  const [tab, setTab] = useState<Tab>('sum');
  const [splitting, setSplitting] = useState(false);
  const [noting, setNoting] = useState(false);
  const [notes, setNotes] = useState(card.note_count ?? 0);
  useEffect(() => setNotes(card.note_count ?? 0), [card.cv_id, card.note_count]);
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
  const q = ql.data;
  return (
    <DrawerFrame
      id={card.cv_id}
      name={card.name}
      sub={<WhoLine title={card.title} years={card.years} apart={apart} extra={card.age_days !== undefined ? t('lib.arrived', { age: ageText(card.age_days) }) : undefined} />}
      tab={tab}
      onTab={setTab}
      pages={q?.pages_total}
      nav={nav}
      onClose={onClose}
      actions={
        <button className="btn ghost" onClick={() => setNoting(true)}>
          <Icon name="note" />
          {notes > 0 ? t('notes.btnN', { n: notes }) : t('notes.btn')}
        </button>
      }
    >
      {tab === 'cv' ? (
        <CvReader cvId={card.cv_id} />
      ) : (
        <>
          {card.short_line && <p className="ql-line lib-short">{card.short_line}</p>}
          {ql.error ? (
            <DrawerFailed retry={ql.reload} />
          ) : !q ? (
            <DrawerLoading />
          ) : (
            <>
              <section className="ql-sec">
                <h3 className="ql-sub">
                  {t('lib.onJobs')} <span className="num">{q.on_jobs.length}</span>
                </h3>
                {q.on_jobs.length ? (
                  <ul className="plain">
                    {q.on_jobs.map((o) => (
                      <li key={o.application_id}>
                        <Link to={`/jobs/${o.job.id}`}>{o.job.title}</Link>
                        {o.band ? `, ${BAND_LABEL[o.band]}` : ''}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">{t('lib.onNoJob')}</p>
                )}
              </section>
              <section className="ql-sec">
                <Fits cvId={card.cv_id} />
              </section>
              {q.facts.length > 0 && (
                <section className="ql-sec">
                  <h3 className="ql-sub">{t('lib.found.title')}</h3>
                  <ul className="facts-list">
                    {q.facts.slice(0, 10).map((f, i) => (
                      <li key={i}>
                        <span className={f.status === 'found' ? '' : 'part'}>
                          {f.tag_name || f.tag}
                          {f.kind === 'years' ? `, ${tn('cv.years', Number(f.level) || 0)}` : f.kind === 'language' && f.level ? `, ${f.level}` : ''}
                          {f.status !== 'found' ? `, ${t('lib.partly')}` : ''}
                        </span>
                        {f.quotes[0] && (
                          <span className="hint lib-quote">
                            {'“'}
                            {f.quotes[0].text}
                            {'”'} {t('ql.pg', { n: f.quotes[0].page })}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="ql-sec">
                <h3 className="ql-sub">{t('ql.about')}</h3>
                <dl className="kv">
                  <dt>{t('ql.pages')}</dt>
                  <dd>
                    {t('lib.pagesRead', { a: q.pages.filter((p) => p.status === 'text').length, b: q.pages_total })}{' '}
                    <button className="linkbtn" onClick={() => setTab('cv')}>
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
                  </dd>
                </dl>
              </section>
              <section className="ql-sec lib-tools">
                {q.person.cv_count > 1 && (
                  <div className="lib-tool">
                    <p className="hint">{t('lib.splitHint', { n: q.person.cv_count })}</p>
                    <button className="btn small" disabled={splitting} onClick={() => split(q.person.id, card.cv_id)}>
                      {splitting ? t('lib.splitBusy') : t('lib.split')}
                    </button>
                  </div>
                )}
                <div className="lib-tool">
                  <EraseButton personId={q.person.id} name={q.person.name} onDone={onErased} />
                </div>
              </section>
            </>
          )}
          {noting && <NotesDialog kind="cv" id={card.cv_id} name={card.name} onClose={() => setNoting(false)} onChanged={setNotes} />}
        </>
      )}
    </DrawerFrame>
  );
}
