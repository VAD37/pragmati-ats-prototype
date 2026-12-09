import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { guest, GuestError, type GuestCard, type GuestClient, type GuestList, type GuestPage, type GuestPerson, type GuestResult } from '../../api/share';
import { guestPagePath } from '../../api/pageimg';
import { PageImage } from '../../ui/PageImage';
import { locale, t, tn, type Key } from '../../i18n';
import { Logo, brandVars } from '../../ui/brand';
import { Prefs } from '../../ui/prefs';
import { Mark, RESULT_LABEL } from '../../ui/kit';
import { yearsNeeded } from './years';
import { answerName, msg } from '../share/words';
import { Icon } from '../../ui/Icon';
import './guest.css';

// The reviewer's page (api.md, steps 14 and 15): no sign-in, no sidebar. It looks like the client's own page: the logo,
// the colour and the name come from what the guest routes send. It shows only what the link's level shows, and adds nothing.
type Why = 'wrong' | 'locked' | 'ended' | 'taken_back' | 'session' | 'offline' | 'slow' | 'other';
const NEUTRAL = { accent: '#3a4a5c' };
const CLOSED: Why[] = ['locked', 'ended', 'taken_back'];
const REFUSED: Record<Why, Key> = { wrong: 'g.refused.wrong', locked: 'g.refused.locked', ended: 'g.refused.ended', taken_back: 'g.refused.taken_back', session: 'g.refused.session', offline: 'g.refused.offline', slow: 'g.refused.slow', other: 'g.refused.other' };
const CLOSED_H: Partial<Record<Why, Key>> = { locked: 'g.closed.locked', ended: 'g.closed.ended', taken_back: 'g.closed.taken_back' };

/** Which plain message a refusal gets. The server names a `reason` when it can; else its own words say which. */
function whyOf(e: unknown): Why {
  if (!(e instanceof GuestError)) return 'other';
  if (e.status === 0) return 'offline';
  if (e.code === 'slow_down' || e.status === 429) return 'slow';
  // The server names a reason on every refusal: wrong (a wrong password and an unknown code read the same), locked, ended, taken_back, session_ended.
  switch (e.reason) {
    case 'wrong':
    case 'locked':
    case 'ended':
    case 'taken_back':
      return e.reason;
    case 'session_ended':
      return 'session';
  }
  const r = `${e.reason || ''} ${e.message}`.toLowerCase();
  if (/page has ended|open the link again/.test(r)) return 'session';
  if (/taken[ _]back|took this link back|taken this link back|withdrawn/.test(r)) return 'taken_back';
  if (/locked|too many/.test(r)) return 'locked';
  if (/ended|expired/.test(r)) return 'ended';
  if (e.status === 401) return 'session';
  if (e.code === 'link_refused') return 'wrong';
  return 'other';
}

/** Placeholders the server put where a detail was removed ("[NAME]", "[EMPLOYER]") read like quiet marks, not words. */
function marked(text: string): ReactNode {
  const parts = text.split(/(\[[A-Z][A-Z_ ]{1,24}\])/);
  return parts.length === 1 ? text : parts.map((p, i) => (i % 2 ? <span key={i} className="redact">{p.slice(1, -1).replace(/_/g, ' ').toLowerCase()}</span> : p));
}

export default function Guest() {
  const { hash } = useLocation();
  // The code rides after # only, so it reaches no server log and no proxy log; a code in the path is not read.
  const code = hash.replace(/^#/, '').trim();
  const [list, setList] = useState<GuestList | null>(null);
  const [note, setNote] = useState<Why | null>(null);
  const [client, setClient] = useState<GuestClient | null>(null);

  const read = useCallback(async (): Promise<boolean> => {
    try {
      const l = await guest.shortlist();
      if (code) window.history.replaceState({ ...window.history.state, gOpened: code }, '');
      setList(l);
      if (l.client) setClient(l.client);
      return true;
    } catch (e) {
      setList(null);
      setNote(whyOf(e));
      return false;
    }
  }, []);

  // A reload keeps the visit (the cookie lasts): read the list once, quietly. Only for the link that was opened in this page entry
  // (the browser keeps the mark in the history entry, not in storage): another link in the same browser asks for its own password.
  useEffect(() => {
    if (!code || window.history.state?.gOpened !== code) return;
    let live = true;
    guest.shortlist().then(
      (l) => {
        if (!live) return;
        setList(l);
        if (l.client) setClient(l.client);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    document.title = client ? `${client.name}, ${t('g.brandLine')}` : t('g.brandLine');
  }, [client]);

  const accent = client?.accent || NEUTRAL.accent;
  return (
    <div className="branded guest" style={brandVars({ accent })}>
      {list && list.people.some((p) => !p.answer) && (
        <button type="button" className="g-skip" onClick={() => skipToAnswers(list)}>
          {t('g.skip')}
        </button>
      )}
      <header className="g-head">
        <div className="g-brand">
          {client ? (
            <Logo brand={client} name={client.name} size={36} />
          ) : (
            <span className="g-lock" aria-hidden="true">
              <Icon name="lock" size={20} />
            </span>
          )}
          <div className="g-brand-t">
            <b>{client?.name || t('g.brandLine')}</b>
            {client && <span className="g-sub">{t('g.brandLine')}</span>}
          </div>
        </div>
        <Prefs />
      </header>
      <main className="g-main" id="main">
        {list ? <Shortlist list={list} reload={read} lost={(w) => (setList(null), setNote(w))} /> : <Password code={code} note={note} onOpen={read} />}
        <p className="g-only">
          <Icon name="lock" />
          <span>{t('g.only')}</span>
        </p>
      </main>
    </div>
  );
}

/** "Skip to the answers": move the focus to the first person with no answer. (An `#anchor` href would replace the link's code.) */
function skipToAnswers(list: GuestList) {
  const p = list.people.find((x) => !x.answer);
  const el = p && document.getElementById(`g-ans-${p.token}`);
  if (!el) return;
  el.focus();
  el.scrollIntoView({ block: 'start' });
}

function Password({ code, note, onOpen }: { code: string; note: Why | null; onOpen: () => Promise<boolean> }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState<Why | 'empty' | null>(note);
  const [wait, setWait] = useState(0);
  useEffect(() => setWhy(note), [note]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pw.trim()) return setWhy('empty');
    setBusy(true);
    setWhy(null);
    setWait(0);
    try {
      await guest.open(code, pw.trim());
      if (!(await onOpen())) setWhy('other');
    } catch (err) {
      setWhy(whyOf(err));
      if (err instanceof GuestError && err.retryAfter) setWait(err.retryAfter);
    }
    setBusy(false);
  };

  // A link that can no longer open: say which, and the one way on. No field to type into.
  if (why && why !== 'empty' && CLOSED.includes(why)) {
    return (
      <section className="g-card g-gate g-closed" aria-labelledby="g-pw-h" role="alert">
        <span className="g-gate-ico" aria-hidden="true">
          <Icon name="lock" size={22} />
        </span>
        <h1 id="g-pw-h">{t(CLOSED_H[why] ?? 'g.pw.title')}</h1>
        <p>{t(REFUSED[why])}</p>
      </section>
    );
  }

  return (
    <section className="g-card g-gate" aria-labelledby="g-pw-h">
      <span className="g-gate-ico" aria-hidden="true">
        <Icon name="lock" size={22} />
      </span>
      <h1 id="g-pw-h">{t('g.pw.title')}</h1>
      {!code ? (
        <p className="g-msg bad" role="alert">
          {t('g.pw.nocode')}
        </p>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="g-lede">{t('g.pw.lead')}</p>
          <label className="g-label" htmlFor="g-pw">
            {t('g.pw.label')}
          </label>
          <div className="g-pw-row">
            <input
              id="g-pw"
              className={`input${why && why !== 'session' ? ' bad' : ''}`}
              type={show ? 'text' : 'password'}
              value={pw}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              aria-describedby={why ? 'g-pw-msg' : undefined}
              aria-invalid={!!why && why !== 'session'}
              onChange={(e) => (setPw(e.target.value), why === 'empty' && setWhy(null))}
            />
            <button type="button" className="btn ghost g-show" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? t('g.pw.hideFull') : t('g.pw.showFull')}>
              <Icon name="eye" />
              {show ? t('g.pw.hide') : t('g.pw.show')}
            </button>
          </div>
          {why && (
            <p id="g-pw-msg" className={`g-msg${why === 'session' ? '' : ' bad'}`} role="alert">
              {why === 'empty' ? t('g.pw.empty') : why === 'slow' && wait ? t('g.refused.slowN', { n: wait }) : t(REFUSED[why])}
            </p>
          )}
          <button className="btn primary g-big" data-testid="guest-open" disabled={busy}>
            <Icon name="arrow" />
            {busy ? t('g.pw.opening') : t('g.pw.go')}
          </button>
        </form>
      )}
    </section>
  );
}

const day = (x: string) => new Date(x).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });

function Shortlist({ list, reload, lost }: { list: GuestList; reload: () => Promise<boolean>; lost: (w: Why) => void }) {
  const total = list.people.length;
  const answered = list.people.filter((p) => p.answer).length;
  const prev = useRef(new Set(list.people.filter((p) => p.answer).map((p) => p.token)));
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const doneRef = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState<string | null>(null); // "Sent for Person 1": shown in the count bar, not in a toast that would cover Send answer
  // After "Send answer": say so, and bring the next person who has no answer into view, focus on their answer.
  useEffect(() => {
    const just = list.people.findIndex((p) => p.answer && !prev.current.has(p.token));
    if (just >= 0) {
      const idx = list.people.findIndex((p) => !p.answer);
      if (idx >= 0) {
        setSaid(t('g.sentFor', { who: list.people[just].label || t('g.person', { n: just + 1 }) }));
        const next = list.people[idx];
        document.getElementById(`g-p-${next.token}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById(`g-ans-${next.token}`)?.focus({ preventScroll: true });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        doneRef.current?.focus({ preventScroll: true });
      }
    }
    prev.current = new Set(list.people.filter((p) => p.answer).map((p) => p.token));
  }, [answered]);
  useEffect(() => {
    if (!said) return;
    const id = setTimeout(() => setSaid(null), 6000);
    return () => clearTimeout(id);
  }, [said]);
  // Opened from the password form: that form is gone, so the focus goes to the title (read out first; the next Tab is person 1).
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!document.activeElement || document.activeElement === document.body) titleRef.current?.focus({ preventScroll: true });
  }, []);
  const anyPicked = Object.values(picked).some(Boolean);
  const firstOpen = list.people.findIndex((x) => !x.answer);
  const allDone = total > 0 && answered === total;
  return (
    <>
      <section className="g-top" aria-labelledby="g-job">
        <h1 id="g-job" tabIndex={-1} ref={titleRef}>
          {list.job_title}
        </h1>
        <ul className="g-facts">
          {list.client?.name && (
            <li>
              <Icon name="briefcase" />
              {t('g.fromWho', { who: list.client.name })}
            </li>
          )}
          {total > 0 && (
            <li className="num">
              <Icon name="user" />
              {tn('g.people', total)}
            </li>
          )}
          {list.ends_at && (
            <li>
              <Icon name="calendar" />
              {t('g.by', { date: day(list.ends_at) })}
            </li>
          )}
        </ul>
      </section>
      {allDone ? (
        <div className="g-done" role="status" tabIndex={-1} ref={doneRef}>
          <span className="g-done-ico" aria-hidden="true">
            <Icon name="check" size={20} weight={2.25} />
          </span>
          <div>
            <b>{t('g.done')}</b>
            <p className="num">{t('g.progress', { a: answered, b: total })}</p>
          </div>
        </div>
      ) : (
        total > 0 && (
          <div className="g-progress" role="status">
            <b className="num">{t('g.progress', { a: answered, b: total })}</b>
            {said && (
              <span className="g-said">
                <Icon name="check" weight={2.25} />
                {said}
              </span>
            )}
            <span className="bar" aria-hidden="true">
              {list.people.map((p) => (
                <i key={p.token} className={p.answer ? `on ${p.answer.value}` : ''} />
              ))}
            </span>
          </div>
        )
      )}
      {total === 0 ? (
        <p className="g-card">{t('g.noPeople')}</p>
      ) : (
        <ol className="g-people">
          {list.people.map((p, i) => (
            <Person
              key={p.token}
              card={p}
              n={i + 1}
              total={total}
              primary={!p.answer && (picked[p.token] || (!anyPicked && i === firstOpen))}
              onPick={(on) => setPicked((x) => ({ ...x, [p.token]: on }))}
              level={list.level}
              onSaved={reload}
              lost={lost}
            />
          ))}
        </ol>
      )}
    </>
  );
}

const POLLS = 20;

/** The CV in pages with identity hidden, at the link's level. Each page is ready, being prepared, or withheld. */
function CvPages({ token, pages, level, gaveUp, again }: { token: string; pages: GuestPage[]; level: string; gaveUp: boolean; again: () => void }) {
  // The anonymous level has no CV text below the pages, only the short CV; the other levels show the text.
  const held = t(level === 'anonymous' ? 'pv.withheldShort' : 'pv.withheld');
  return (
    <section className="g-pages" aria-labelledby={`pg-${token}`}>
      <h3 id={`pg-${token}`}>{t('pv.guestH')}</h3>
      {pages.map((p) => (
        <figure key={p.page} className="pv-sheet g-page" aria-label={t('reader.page', { n: p.page, total: pages.length })}>
          <figcaption className="sheet-h">
            <span>{t('reader.page', { n: p.page, total: pages.length })}</span>
            {p.state === 'pending' && <span className="chip warn">{t('pv.pending')}</span>}
            {p.state === 'withheld' && <span className="chip warn">{t('pv.withheldChip')}</span>}
          </figcaption>
          {p.state === 'ready' && <PageImage path={guestPagePath(token, p.page)} alt={t('pv.guestAlt', { n: p.page, total: pages.length })} held={held} />}
          {p.state === 'pending' && (
            <div className="pg-wait" role="status">
              <div className="skel pg-skel" aria-hidden="true" />
              <p>{gaveUp ? t('pv.stillPending') : t('pv.pendingLong')}</p>
              {gaveUp && (
                <button className="btn small" onClick={again}>
                  {t('pv.checkAgain')}
                </button>
              )}
            </div>
          )}
          {p.state === 'withheld' && (
            <p className="pg-held" role="note">
              {held}
            </p>
          )}
        </figure>
      ))}
    </section>
  );
}

const guestAnswer = (v: string) => (v === 'hold' ? t('g.maybe') : answerName(v));
const VALUES = ['yes', 'hold', 'no'] as const;
type Value = (typeof VALUES)[number];
const HINT = { yes: 'g.yesHint', hold: 'g.holdHint', no: 'g.noHint' } as const;

const TOP = 3;
/** The must-haves a card shows without a click (the years one first, then in the job's order); the rest opens with "Show more". */
function splitEvidence(rs: GuestResult[]): [GuestResult[], GuestResult[]] {
  const musts = rs.filter((r) => r.must).sort((a, b) => Number(b.kind === 'years') - Number(a.kind === 'years'));
  const top = musts.slice(0, TOP);
  return [top, rs.filter((r) => !top.includes(r))];
}

/** "Needs 16 years · CV shows 8.2": the number the job asks for (read from the must-have's own words) next to the years on the card. */
function yearsLine(r: GuestResult, have: number | null): string | null {
  const need = r.kind === 'years' ? yearsNeeded(r.text) : null;
  return need && have != null ? t('g.need', { need, have: have.toLocaleString(locale(), { maximumFractionDigits: 1 }) }) : null;
}

function Evidence({ list, years }: { list: GuestResult[]; years: number | null }) {
  return (
    <ul className="ev">
      {list.map((r, i) => (
        <li key={i} className={`ev-item ${r.result}`}>
          <Mark r={r.result} />
          <div className="grow">
            <div className="ev-c">
              <span>{r.text}</span>
              {!r.must && <span className="hint nowrap">{t('ql.nice')}</span>}
            </div>
            {yearsLine(r, years) && <div className="hint">{yearsLine(r, years)}</div>}
            {r.quote ? <q className="g-q">{marked(r.quote)}</q> : <div className="ev-none">{RESULT_LABEL[r.result]}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Person({
  card,
  n,
  total,
  primary,
  onPick,
  level,
  onSaved,
  lost,
}: {
  card: GuestCard;
  n: number;
  total: number;
  primary: boolean;
  onPick: (on: boolean) => void;
  level: string;
  onSaved: () => Promise<boolean>;
  lost: (w: Why) => void;
}) {
  const [more, setMore] = useState(false);
  const [detail, setDetail] = useState<GuestPerson | null>(null);
  const [v, setV] = useState<Value | ''>('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);

  // The evidence shows without a click, so each card reads its person at once.
  // A request that fails for any other reason is tried again (three times), so a card never stays folded because one call was lost.
  const [tries, setTries] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (detail) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    guest.person(card.token).then(setDetail, (e) => {
      const w = whyOf(e);
      if (w !== 'other') lost(w);
      else if (tries < 3) timer = setTimeout(() => setTries(tries + 1), 800 * (tries + 1));
      else setGaveUp(true);
    });
    return () => clearTimeout(timer);
  }, [more, detail, tries, card.token, lost]);

  // A page still being made is asked for again every 3 seconds, 20 times at most.
  const [polls, setPolls] = useState(0);
  useEffect(() => {
    if (!more || !detail || polls >= POLLS || !detail.pages.some((x) => x.state === 'pending')) return;
    const id = setTimeout(() => {
      guest.person(card.token).then(
        (d) => (setDetail(d), setPolls((x) => x + 1)),
        (e) => {
          const w = whyOf(e);
          if (w !== 'other') lost(w);
          else setPolls((x) => x + 1);
        },
      );
    }, 3000);
    return () => clearTimeout(id);
  }, [more, detail, polls, card.token, lost]);

  const pick = (x: Value) => {
    setV(x);
    setError(null);
    onPick(true);
  };
  // One radio group: Tab lands on the picked choice (or the first), the arrow keys move and pick.
  const keys = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const j = (i + step + VALUES.length) % VALUES.length;
    pick(VALUES[j]);
    radios.current[j]?.focus();
  };

  const send = async () => {
    if (!v) return setError(t('g.pick'));
    setBusy(true);
    setError(null);
    try {
      await guest.answer(card.token, v, comment.trim());
      onPick(false);
      await onSaved();
    } catch (e) {
      const w = whyOf(e);
      if (e instanceof GuestError && e.code === 'already_answered') {
        setError(t('g.already'));
        await onSaved();
      } else if (w !== 'other' && w !== 'wrong') lost(w);
      else setError(msg(e));
    }
    setBusy(false);
  };

  // The server decides what a level shows: its label when it sends one (masked level), else "Person n"; employer and town when it sends them.
  const [top, rest] = detail ? splitEvidence(detail.results) : [[], []];
  const name = card.label || t('g.person', { n });
  const sub = [card.title || t('g.noRole'), card.years != null ? tn('cv.years', card.years) : null, card.employer, card.place].filter(Boolean).join(' · ');
  const showEvidence = !card.answer || more;
  return (
    <li id={`g-p-${card.token}`} className={`g-card g-person${card.answer ? ' is-answered' : ''}`} aria-labelledby={`g-h-${card.token}`}>
      <div className="g-p-head">
        <div className="grow">
          <h2 id={`g-h-${card.token}`}>
            {name}
            {!card.label && <span className="g-of"> {t('g.of', { b: total })}</span>}
          </h2>
          {sub && <p className="muted">{marked(sub)}</p>}
        </div>
        {card.answer && (
          <span className={`g-saved ${card.answer.value}`}>
            <Icon name="check" weight={2.25} />
            {t('g.savedChip', { value: guestAnswer(card.answer.value) })}
          </span>
        )}
      </div>
      {showEvidence && !detail && !gaveUp && <p className="hint" role="status">{t('common.loading')}</p>}
      {showEvidence && !detail && gaveUp && (
        <p className="hint" role="alert">
          {t('g.refused.other')}{' '}
          <button type="button" className="linkbtn" onClick={() => (setGaveUp(false), setTries(0))}>
            {t('common.retry')}
          </button>
        </p>
      )}
      {showEvidence && detail && detail.results.length > 0 && (
        <>
          <h3 className="g-ev-h">{t('g.checks')}</h3>
          <Evidence list={top} years={detail.years} />
        </>
      )}
      <button className="linkbtn g-more" aria-expanded={more} onClick={() => setMore(!more)}>
        <Icon name={more ? 'chevron-up' : 'chevron-down'} />
        {more ? t('g.less') : t('g.more')}
      </button>
      {more && (
        <div className="g-quotes">
          {!detail ? (
            <p className="hint">{t('common.loading')}</p>
          ) : (
            <>
              {detail.pages.length > 0 && <CvPages token={card.token} pages={detail.pages} level={level} gaveUp={polls >= POLLS} again={() => setPolls(0)} />}
              {rest.length > 0 && <Evidence list={rest} years={detail.years} />}
              {detail.body?.kind === 'short' && detail.body.roles.length > 0 && (
                <>
                  <h3>{t('g.work')}</h3>
                  <ul className="plain">
                    {detail.body.roles.map((r, i) => (
                      <li key={i}>{marked(r)}</li>
                    ))}
                  </ul>
                </>
              )}
              {detail.body?.kind === 'text' && (
                <>
                  <h3>{t('g.cvText')}</h3>
                  <div className="reader">
                    {detail.body.pages.map((pg) => (
                      <div key={pg.page} className="sheet">
                        {pg.lines.map((l, i) => (
                          <p key={i} className="ln">
                            {marked(l)}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
      {card.answer ? (
        <div className="g-answered">
          <span>{t('g.answered', { value: guestAnswer(card.answer.value) })}</span>
          {card.answer.comment && <p>{card.answer.comment}</p>}
        </div>
      ) : (
        <fieldset className="g-answer" id={`g-ans-${card.token}`} tabIndex={-1}>
          <legend>{t('g.q')}</legend>
          <div className="g-choices" role="radiogroup" aria-label={t('g.qFor', { name })}>
            {VALUES.map((x, i) => (
              <button
                key={x}
                ref={(el) => {
                  radios.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={v === x}
                tabIndex={v === x || (!v && i === 0) ? 0 : -1}
                className={`g-choice ${x}${v === x ? ' on' : ''}`}
                onClick={() => pick(x)}
                onKeyDown={(e) => keys(e, i)}
              >
                <b>{guestAnswer(x)}</b>
                <span>{t(HINT[x])}</span>
              </button>
            ))}
          </div>
          <label className="g-label" htmlFor={`c-${card.token}`}>
            {t('g.comment')} <span className="hint">{t('g.optional')}</span>
          </label>
          <textarea id={`c-${card.token}`} className="input" rows={2} maxLength={1000} value={comment} placeholder={t('g.commentPh')} onChange={(e) => setComment(e.target.value)} />
          {error && (
            <p className="g-msg bad" role="alert">
              {error}
            </p>
          )}
          <div className="g-send">
            <p className="g-draft" aria-live="polite">
              {v ? t('g.notSent', { value: guestAnswer(v) }) : t('g.pickFirst')}
            </p>
            <button type="button" data-testid="guest-send" className={`btn g-big${primary ? ' primary' : ''}`} onClick={send} disabled={busy}>
              <Icon name="send" />
              {busy ? t('g.sending') : t('g.send')}
            </button>
          </div>
        </fieldset>
      )}
    </li>
  );
}
