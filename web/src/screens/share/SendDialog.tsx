import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Job } from '../../api/types';
import { share, type HeldPerson, type MadeLink, type Reviewer, type RouteStep } from '../../api/share';
import { useMe } from '../../session';
import { t, tn } from '../../i18n';
import { Dialog, toast, when } from '../../ui/kit';
import { givenName } from '../../ui/givenName';
import { copyText, levelName, levelSees, msg } from './words';
import { EndPicker } from './EndPicker';
import { HeldList } from './Held';
import { Icon } from '../../ui/Icon';
import './share.css';

type Pick = { reviewer: Reviewer; level: string; step?: number; sent?: string };
type Result = { pick: Pick; link?: MadeLink; error?: string };
/** "Kenji Morita, Engineering manager, Lion City Freight": the name, then the rest. */
const nameOf = (label: string) => label.split(',')[0]?.trim() || label;
const restOf = (r: Reviewer) => {
  const rest = r.label.split(',').slice(1).join(',').trim();
  return rest || [r.role_label, r.unit?.name].filter(Boolean).join(', ');
};
/** The word to call a reviewer by: "Kenji", or "Hà" in Vietnamese order. */
const callName = (label: string) => givenName(nameOf(label)) || nameOf(label);

/** Send the shortlist: who gets it (filled from the unit's review route), what each sees, how long the link works. One primary: "Send to Kenji". */
export function SendDialog({ job, hidden, hide, onClose }: { job: Job; hidden: boolean; hide: () => Promise<boolean>; onClose: () => void }) {
  const me = useMe();
  const [levels, setLevels] = useState<string[]>(me.client.link_levels || []);
  const [later, setLater] = useState<RouteStep[]>([]);
  const [sentAlready, setSentAlready] = useState(false);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [all, setAll] = useState<Reviewer[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromRoute, setFromRoute] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [days, setDays] = useState(() => Math.min(7, me.client.link_limits?.days_max ?? 7)); // send.md: the link works 7 days unless the sender picks another
  const [held, setHeld] = useState<HeldPerson[]>([]);

  useEffect(() => {
    let live = true;
    Promise.all([share.recipients(job.id), share.reviewers().catch((): Reviewer[] => [])]).then(
      ([rec, reviewers]) => {
        if (!live) return;
        const offered = rec.levels.length ? rec.levels : levels;
        setLevels(offered);
        setAll(reviewers);
        setFromRoute(rec.items.length);
        setHeld(rec.held_people);
        // Steps go in order: the lowest step with no live link goes first; the later steps wait for it.
        const free = rec.items.filter((s) => s.link?.state !== 'live');
        const open = free.length ? free : rec.items; // all sent already: send again, the old links stay until taken back
        setSentAlready(free.length === 0 && rec.items.length > 0);
        const first = Math.min(...open.map((s) => s.step));
        const now = open.filter((s) => s.step === first);
        setLater(open.filter((s) => s.step !== first));
        setPicks(now.map((s) => ({ reviewer: s.reviewer, level: offered.includes(s.level) ? s.level : rec.default_level || offered[0] || s.level, step: s.step })));
      },
      (e) => live && setLoadError(msg(e)),
    );
    return () => {
      live = false;
    };
  }, [job.id]);

  const unit = me.units.find((u) => u.id === job.unit.id)?.name || job.unit.name;
  const rest = all.filter((r) => !(picks || []).some((p) => p.reviewer.id === r.id));
  const laterNames = later.map((s) => nameOf(s.reviewer.label)).join(', ');
  const set = (i: number, patch: Partial<Pick>) => setPicks((ps) => ps && ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const go = async () => {
    if (!picks?.length) return setError(t('send.nobody'));
    setBusy(true);
    setError(null);
    if (!hidden && !(await hide())) {
      setBusy(false);
      return;
    }
    const out: Result[] = [];
    for (const p of picks) {
      try {
        out.push({ pick: p, link: await share.makeLink(job.id, p.reviewer.id, p.level, days) });
      } catch (e) {
        out.push({ pick: p, error: msg(e) });
      }
    }
    setBusy(false);
    setResults(out);
  };

  if (results) return <Sent results={results} onClose={onClose} />;
  return (
    <Dialog
      title={t('send.title')}
      onClose={onClose}
      modal={busy}
      footer={
        <>
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button className="btn primary" data-testid="send-confirm" onClick={go} disabled={busy || !picks?.length || !levels.length}>
            <Icon name="send" />
            {busy ? t('send.sending') : !picks ? t('send.loading') : picks.length === 1 ? t('send.goTo', { name: callName(picks[0].reviewer.label) }) : tn('send.go', picks.length)}
          </button>
        </>
      }
    >
      <div className="send-body">
        {loadError ? (
          <div className="notice bad" role="alert">
            {loadError}
          </div>
        ) : !picks ? (
          <p className="hint" role="status">
            {t('send.loading')}
          </p>
        ) : (
          <>
            <section className="sd-part" aria-labelledby="sd-to">
              <h3 className="sd-l" id="sd-to">
                {t('send.who')}
              </h3>
              {(picks.length === 0 || fromRoute === 0) && (
                <p className="notice warn" role="status">
                  <span>
                    {t('send.noRoute', { unit })} <Link to="/settings">{t('send.settings')}</Link>
                  </span>
                </p>
              )}
              <ul className="picks">
                {picks.map((p, i) => (
                  <li key={p.reviewer.id} className="pick">
                    <div className="pick-who">
                      <b>{nameOf(p.reviewer.label)}</b>
                      {restOf(p.reviewer) && <span className="hint">{restOf(p.reviewer)}</span>}
                    </div>
                    <div className="pick-end">
                      {levels.length > 1 ? (
                        <select className="input pick-level" value={p.level} onChange={(e) => set(i, { level: e.target.value })} aria-label={t('send.levelFor', { name: nameOf(p.reviewer.label) })}>
                          {levels.map((l) => (
                            <option key={l} value={l}>
                              {levelName(l)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="chip">{levelName(p.level)}</span>
                      )}
                      <button className="btn small ghost" onClick={() => setPicks((ps) => ps && ps.filter((_, j) => j !== i))} aria-label={t('send.remove', { name: nameOf(p.reviewer.label) })}>
                        {t('send.removeBtn')}
                      </button>
                    </div>
                    <p className="pick-sees">
                      <Icon name="eye" />
                      <span>{levelSees(p.level, callName(p.reviewer.label))}</span>
                    </p>
                  </li>
                ))}
              </ul>
              {rest.length > 0 && (
                <label className="sd-add">
                  <span className="sr">{t('send.add')}</span>
                  <Icon name="plus" />
                  <select
                    className="input"
                    value=""
                    onChange={(e) => {
                      const r = rest.find((x) => x.id === e.target.value);
                      if (r) setPicks((ps) => [...(ps || []), { reviewer: r, level: levels[0] || '' }]);
                    }}
                  >
                    <option value="">{t('send.addPick')}</option>
                    {rest.map((r) => (
                      <option key={r.id} value={r.id}>
                        {[r.label, r.unit?.name].filter(Boolean).join(', ')}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {sentAlready && <p className="hint">{t('send.again')}</p>}
              {later.length > 0 && <p className="hint">{t('send.later', { names: laterNames })}</p>}
              <HeldList people={held} />
            </section>
            <section className="sd-part">
              <EndPicker days={days} onChange={setDays} />
            </section>
            {!levels.length && <p className="field-msg bad">{t('send.nolevels')}</p>}
            <p className="sd-how">
              <Icon name="lock" />
              <span>{t('send.how')}</span>
            </p>
          </>
        )}
        {error && (
          <div className="field-msg bad" role="alert">
            {error}
          </div>
        )}
      </div>
    </Dialog>
  );
}

function Sent({ results, onClose }: { results: Result[]; onClose: () => void }) {
  const made = results.filter((r) => r.link);
  const one = made.length === 1 ? callName(made[0].pick.reviewer.label) : '';
  return (
    <Dialog
      title={made.length === 0 ? t('sent.none') : one ? t('sent.titleTo', { name: one }) : tn('sent.titleN', made.length)}
      onClose={onClose}
      modal
      footer={
        <>
          {made.length > 0 && (
            <Link className="btn ghost" to="/links#box" onClick={onClose}>
              <Icon name="inbox" />
              {t('sent.box')}
            </Link>
          )}
          <button className="btn primary" data-testid="sent-done" onClick={onClose}>
            <Icon name="check" />
            {t('sent.done')}
          </button>
        </>
      }
    >
      <div className="send-body">
        {made.length > 0 && <p className="hint sent-box-hint">{t('sent.boxHint')}</p>}
        {results.map((r) =>
          r.link ? (
            <section key={r.link.id} className="secret" aria-label={nameOf(r.pick.reviewer.label)}>
              <div className="secret-h">
                <b>{nameOf(r.pick.reviewer.label)}</b> <span className="hint">{levelName(r.link.level)}</span>
              </div>
              <p className="secret-sees" role="status">
                <Icon name="check" />
                <span>{levelSees(r.link.level, callName(r.pick.reviewer.label))}</span>
              </p>
              <Secret label={t('sent.link')} name={nameOf(r.pick.reviewer.label)} text={r.link.url} testId="sent-link" />
              <div className="secret-pw">
                <p className="secret-once">
                  <Icon name="lock" />
                  <span>
                    <b>{t('sent.warn')}</b> {t('sent.lost')}
                  </span>
                </p>
                <Secret label={t('sent.password')} name={nameOf(r.pick.reviewer.label)} text={r.link.password} testId="sent-password" mono />
              </div>
              <p className="hint secret-foot">
                {t('sent.msgs')}
                {r.link.ends_at && ` ${t('sent.ends', { at: when(r.link.ends_at) })}`}
              </p>
              <HeldList people={r.link.held_people} level={r.link.level} />
            </section>
          ) : (
            <div key={r.pick.reviewer.id} className="notice bad" role="alert">
              {t('sent.failed', { name: nameOf(r.pick.reviewer.label), why: r.error || '' })}
            </div>
          ),
        )}
        {made.length > 0 && (
          <p className="sent-next">
            <Icon name="inbox" />
            <span>{t('sent.next', { who: one ? t('sent.nextWho', { name: one }) : t('sent.nextThey') })}</span>
          </p>
        )}
      </div>
    </Dialog>
  );
}

/** One value to copy: the label, the value (selectable), and a Copy button that stays "Copied" once it worked. */
function Secret({ label, name, text, mono, testId }: { label: string; name: string; text: string; mono?: boolean; testId: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className={`secret-row${done ? ' is-copied' : ''}`}>
      <span className="secret-l">{label}</span>
      <code className={`secret-v${mono ? ' mono' : ''}`} tabIndex={0} data-testid={testId}>
        {text}
      </code>
      <button
        className="btn small secret-copy"
        aria-label={t('sent.copyFor', { what: label.toLowerCase(), name })}
        onClick={async () => {
          const ok = await copyText(text);
          setDone(ok);
          toast(ok ? t('sent.copied') : t('sent.copyFailed'));
        }}
      >
        <Icon name={done ? 'check' : 'copy'} />
        {done ? t('sent.copiedBtn') : t('sent.copy')}
      </button>
    </div>
  );
}
