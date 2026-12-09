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

type Pick = { reviewer: Reviewer; level: string; step?: number; sent?: string };
const firstName = (label: string) => label.split(' ')[0];
type Result = { pick: Pick; link?: MadeLink; error?: string };

/** "Send for review": the reviewers come filled in from the unit's review route; the level from the client's settings (api.md, step 13). */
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
  const laterNames = later.map((s) => s.reviewer.label).join(', ');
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
            {busy ? t('send.sending') : !picks ? t('send.loading') : picks.length === 1 ? t('send.goTo', { name: firstName(picks[0].reviewer.label) }) : tn('send.go', picks.length)}
          </button>
        </>
      }
    >
      <div className="send-body">
        <h3>{t('send.who')}</h3>
        {loadError ? (
          <div className="notice bad" role="alert">
            {loadError}
          </div>
        ) : !picks ? (
          <p className="hint">{t('send.loading')}</p>
        ) : (
          <>
            {picks.length === 0 || fromRoute === 0 ? (
              <div className="notice warn" role="status">
                <span>
                  {t('send.noRoute', { unit })} <Link to="/settings">{t('send.settings')}</Link>
                </span>
              </div>
            ) : (
              <p className="hint">{t('send.fromRoute', { unit })}</p>
            )}
            <HeldList people={held} />
            {sentAlready && <p className="hint">{t('send.again')}</p>}
            {later.length > 0 && <p className="hint">{t('send.later', { names: laterNames })}</p>}
            <ul className="picks">
              {picks.map((p, i) => (
                <li key={p.reviewer.id} className="pick">
                  <div className="pick-who">
                    <b>{p.reviewer.label}</b>
                    <span className="hint">{[p.reviewer.role_label, p.reviewer.unit?.name].filter(Boolean).join(', ')}</span>
                  </div>
                  <label className="pick-level">
                    <span className="sr">{t('send.levelFor', { name: p.reviewer.label })}</span>
                    <select className="input" value={p.level} onChange={(e) => set(i, { level: e.target.value })} aria-label={t('send.levelFor', { name: p.reviewer.label })}>
                      {levels.map((l) => (
                        <option key={l} value={l}>
                          {levelName(l)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="btn small ghost" onClick={() => setPicks((ps) => ps && ps.filter((_, j) => j !== i))} aria-label={t('send.remove', { name: p.reviewer.label })}>
                    {t('send.removeBtn')}
                  </button>
                  <span className="hint pick-hint">{levelSees(p.level, givenName(p.reviewer.label.split(',')[0] ?? ''))}</span>
                </li>
              ))}
            </ul>
            {rest.length > 0 && (
              <label className="field" style={{ marginTop: 8 }}>
                <span>{t('send.add')}</span>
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
            <EndPicker days={days} onChange={setDays} />
            {!levels.length && <p className="field-msg bad">{t('send.nolevels')}</p>}
            <p className="hint" style={{ marginTop: 10 }}>
              {t('send.how')}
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
  return (
    <Dialog
      title={t('sent.title')}
      onClose={onClose}
      modal
      footer={
        <>
          {made.length > 0 && (
            <Link className="btn ghost" to="/links#box" onClick={onClose}>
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
        {made.length > 0 && (
          <p className="sent-line" role="status">
            <Icon name="check" size={18} weight={2.25} />
            <b>{t('sent.line', { name: made.map((r) => r.pick.reviewer.label.split(',')[0]).join(', ') })}</b>
          </p>
        )}
        {results.map((r) =>
          r.link ? (
            <div key={r.link.id} className="secret">
              <div className="secret-h">
                <b>{r.pick.reviewer.label}</b> <span className="hint">{levelName(r.link.level)}</span>
              </div>
              <p className="hint">{levelSees(r.link.level, givenName(r.pick.reviewer.label.split(',')[0] ?? ''))}</p>
              <Secret label={t('sent.link')} name={r.pick.reviewer.label} text={r.link.url} />
              <Secret label={t('sent.password')} name={r.pick.reviewer.label} text={r.link.password} mono />
              <p className="hint">
                {t('sent.warn')}
                {r.link.ends_at && ` ${t('sent.ends', { at: when(r.link.ends_at) })}.`}
              </p>
              <HeldList people={r.link.held_people} level={r.link.level} />
            </div>
          ) : (
            <div key={r.pick.reviewer.id} className="notice bad" role="alert">
              {t('sent.failed', { name: r.pick.reviewer.label, why: r.error || '' })}
            </div>
          ),
        )}
        {made.length > 0 && (
          <p role="status">
            <b>{t('sent.next', { who: made.length === 1 ? t('sent.nextWho', { name: firstName(made[0].pick.reviewer.label) }) : t('sent.nextThey') })}</b>
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Secret({ label, name, text, mono }: { label: string; name: string; text: string; mono?: boolean }) {
  return (
    <div className="secret-row">
      <span className="secret-l">{label}</span>
      <code className={`secret-v${mono ? ' mono' : ''}`} tabIndex={0}>
        {text}
      </code>
      <button
        className="btn small"
        aria-label={t('sent.copyFor', { what: label.toLowerCase(), name })}
        onClick={async () => toast((await copyText(text)) ? t('sent.copied') : t('sent.copyFailed'))}
      >
        <Icon name="copy" />
        {t('sent.copy')}
      </button>
    </div>
  );
}
