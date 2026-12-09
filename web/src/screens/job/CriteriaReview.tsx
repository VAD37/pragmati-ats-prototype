import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { Criterion, CriterionKind, Job } from '../../api/types';
import { confirmJobAsking } from '../../api/modules';
import { Dialog, toast } from '../../ui/kit';
import { Steps } from '../../ui/Progress';
import { JobHead, JobText } from './JobHead';
import { t, tn, type Key } from '../../i18n';
import { Icon } from '../../ui/Icon';
import '../newjob.css';

// Check criteria (Owner 2, intake): the lines the AI will judge every CV on, before any CV is read.
// Must-haves first, nice-to-haves beside them on wide screens; each line edits in place; where the lines came from is written out.
// One primary, "Confirm criteria", in the action bar at the end; it opens the upload screen.

const KINDS: { k: CriterionKind; label: Key }[] = [
  { k: 'skill', label: 'crit.kind.skill' },
  { k: 'years', label: 'crit.kind.years' },
  { k: 'certificate', label: 'crit.kind.certificate' },
  { k: 'language', label: 'crit.kind.language' },
  { k: 'field', label: 'crit.kind.field' },
];
const MAX_MUST = 8;

type Line = Criterion & { key: string };
let n = 0;
const keyed = (c: Criterion): Line => ({ ...c, key: c.id || `new${n++}` });

export function CriteriaReview({ job, onChange }: { job: Job; onChange: (j: Job) => void }) {
  const [lines, setLines] = useState<Line[]>(() => job.criteria.map(keyed));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();
  const [ask, setAsk] = useState<string | null>(null); // a module asked before confirming
  const focusKey = useRef<string | null>(null);

  // When the draft arrives, show it.
  useEffect(() => {
    if (!dirty) setLines(job.criteria.map(keyed));
  }, [job.criteria, dirty]);
  // A line just added takes the cursor.
  useEffect(() => {
    if (!focusKey.current) return;
    (document.getElementById(`crit-${focusKey.current}`) || document.getElementById(focusKey.current))?.focus();
    focusKey.current = null;
  }, [lines]);

  const musts = lines.filter((l) => l.must);
  const nices = lines.filter((l) => !l.must);
  const tooMany = musts.length > MAX_MUST;
  const blank = lines.some((l) => !l.text.trim());

  const edit = (key: string, patch: Partial<Criterion>) => {
    setDirty(true);
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch, edited: true } : l)));
  };
  const remove = (key: string) => {
    setDirty(true);
    // The cursor moves to the next line of the same group, else to that group's "Add" button, never to the page top.
    const gone = lines.find((l) => l.key === key);
    const group = lines.filter((l) => l.must === gone?.must);
    const at = group.findIndex((l) => l.key === key);
    const next = group[at + 1] || group[at - 1];
    focusKey.current = next ? next.key : `add-${gone?.must ? 'must' : 'nice'}`;
    setLines((ls) => ls.filter((l) => l.key !== key));
  };
  const add = (must: boolean) => {
    setDirty(true);
    const line = keyed({ position: lines.length + 1, must, kind: 'skill', tag: '', any_of: [], level: '', text: '', drafted_by: 'person', edited: true });
    focusKey.current = line.key;
    setLines((ls) => [...ls, line]);
  };

  const payload = (): Criterion[] =>
    [...musts, ...nices].map(({ key: _k, ...c }, i) => ({
      ...c,
      position: i + 1,
      tag: c.tag || `new:${c.text.trim().toLowerCase().replace(/[^a-z0-9à-ỹ]+/gi, '_').slice(0, 40)}`,
    }));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const j = await api.putCriteria(job.id, payload());
      setDirty(false);
      onChange(j);
      toast(t('crit.saved'));
    } catch (e) {
      setError(e instanceof HttpError && e.status < 500 ? e.message : t('crit.notSaved'));
    }
    setBusy(false);
  };
  const confirm = async (confirmed?: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (dirty) await api.putCriteria(job.id, payload());
      const r = await confirmJobAsking(job.id, confirmed);
      if ('ask' in r) {
        setAsk(r.ask.question);
        setBusy(false);
        return;
      }
      const j = r.job;
      setDirty(false);
      onChange(j);
      toast(t('crit.confirmedToast'));
      nav(`/jobs/${job.id}/upload`);
    } catch (e) {
      setError(e instanceof HttpError && e.status < 500 ? e.message : t('crit.notConfirmed'));
      setBusy(false);
    }
  };

  const drafting = job.criteria_state === 'drafting' || job.criteria_state === 'none';
  const failed = job.criteria_state === 'failed';
  const source = job.made_from === 'template' ? t('crit.fromTemplate') : job.made_from === 'file' ? t('crit.fromAiFile') : t('crit.fromAi');
  const note = tooMany ? t('crit.tooMany', { max: MAX_MUST }) : blank ? t('crit.blank') : dirty ? t('crit.unsaved') : t('crit.nextUpload');

  return (
    <div className="page crit-page">
      <JobHead job={job} onChange={onChange} />
      <Steps now={1} />

      {drafting ? (
        <div className="crit-intro wait" role="status" aria-live="polite">
          <h2>
            <span className="dot running" />
            {job.made_from === 'file' ? t('crit.draftingFile') : t('crit.draftingText')}
          </h2>
          <p className="crit-facts">
            <span>{t('crit.draftingLong')}</span>
          </p>
        </div>
      ) : (
        <div className={`crit-intro${failed ? ' bad' : ''}`} role="status" aria-live="polite">
          <h2>{failed ? t('crit.failed') : tn('crit.next', lines.length)}</h2>
          <p className="crit-facts">
            {failed ? (
              <span>{t('crit.failedLong')}</span>
            ) : (
              <span>
                <Icon name={job.made_from === 'template' ? 'files' : 'doc'} />
                {source}
              </span>
            )}
            <span>
              <Icon name="lock" />
              {t('crit.noneBefore')}
            </span>
          </p>
        </div>
      )}

      <JobText job={job} onChange={onChange} />
      {drafting ? (
        <div className="panel panel-pad" aria-busy="true" aria-label={t('crit.draftingText')}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skel" style={{ width: `${80 - i * 8}%`, marginTop: i ? 14 : 0 }} />
          ))}
        </div>
      ) : (
        <div className="crit-cols">
          <div className="crit-pair">
            <Group must title={t('crit.must')} count={t('crit.mustCount', { n: musts.length, max: MAX_MUST })} bad={tooMany} lines={musts} edit={edit} remove={remove} add={() => add(true)} />
            <Group title={t('crit.nice')} count={tn('crit.niceCount', nices.length)} lines={nices} edit={edit} remove={remove} add={() => add(false)} />
          </div>
        </div>
      )}

      {error && (
        <div className="notice bad" role="alert" style={{ marginTop: 16 }}>
          {error}
        </div>
      )}
      {!drafting && (
        <div className="intake-bar free">
          <p className={`intake-note${tooMany || blank ? ' bad' : ''}`} aria-live="polite">
            {note}
          </p>
          <div className="intake-acts">
            {dirty && (
              <button className="btn" onClick={save} disabled={busy}>
                {t('crit.saveDraft')}
              </button>
            )}
            <button className="btn primary" data-testid="confirm-criteria" onClick={() => void confirm()} disabled={busy || tooMany || blank || !lines.length}>
              <Icon name="check" />
              {t('crit.confirm')}
            </button>
          </div>
        </div>
      )}
      {ask && (
        <Dialog
          title={t('ask.title')}
          onClose={() => setAsk(null)}
          footer={
            <>
              <button className="btn" onClick={() => setAsk(null)}>
                {t('ask.back')}
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  setAsk(null);
                  void confirm(true);
                }}
              >
                {t('ask.go')}
              </button>
            </>
          }
        >
          <p>{ask}</p>
          <p className="hint" style={{ marginTop: 8 }}>
            {t('ask.note')}
          </p>
        </Dialog>
      )}
    </div>
  );
}

function Group(props: { must?: boolean; title: string; count: string; bad?: boolean; lines: Line[]; edit: (k: string, p: Partial<Criterion>) => void; remove: (k: string) => void; add: () => void }) {
  const { lines, edit, remove, must } = props;
  return (
    <section className="panel crit-group" aria-label={props.title}>
      <header>
        <h2>{props.title}</h2>
        {lines.length > 0 && <span className={`crit-n${props.bad ? ' bad' : ''}`}>{props.count}</span>}
      </header>
      {lines.length === 0 && <p className="crit-empty">{must ? t('crit.noMust') : t('crit.noNice')}</p>}
      <ol className="crit-list">
        {lines.map((l) => (
          <li key={l.key}>
            <textarea
              id={`crit-${l.key}`}
              rows={1}
              className="input crit-text"
              value={l.text}
              maxLength={90}
              aria-label={t('crit.line')}
              placeholder={t('crit.linePh')}
              onChange={(e) => edit(l.key, { text: e.target.value })}
              onKeyDown={(e) => {
                // Enter adds the next line in the same group, so a list can be typed without the mouse.
                // A criterion is one line: Enter never adds a line break.
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (l.text.trim()) props.add();
              }}
            />
            <select className="input crit-kind" value={l.kind} aria-label={t('crit.kind')} onChange={(e) => edit(l.key, { kind: kindOf(e.target.value), level: '' })}>
              {KINDS.map((k) => (
                <option key={k.k} value={k.k}>
                  {t(k.label)}
                </option>
              ))}
            </select>
            {l.kind === 'years' ? (
              <span className="crit-level crit-years">
                <input className="input" type="number" inputMode="numeric" min={0} max={40} aria-label={t('crit.yearsMin')} value={l.level} onChange={(e) => edit(l.key, { level: e.target.value })} />
                <span aria-hidden="true">{t('crit.orMore')}</span>
              </span>
            ) : l.kind === 'language' ? (
              <select className="input crit-level" aria-label={t('crit.level')} value={l.level || 'working'} onChange={(e) => edit(l.key, { level: e.target.value })}>
                <option value="basic">{t('crit.lv.basic')}</option>
                <option value="working">{t('crit.lv.working')}</option>
                <option value="fluent">{t('crit.lv.fluent')}</option>
                <option value="native">{t('crit.lv.native')}</option>
              </select>
            ) : (
              <span className="crit-level" />
            )}
            <span className="crit-tools">
              <button className="btn small ghost icon" type="button" onClick={() => edit(l.key, { must: !l.must })} title={l.must ? t('crit.toNice') : t('crit.toMust')} aria-label={`${l.must ? t('crit.makeNice') : t('crit.makeMust')}: ${l.text}`}>
                <Icon name="swap" />
              </button>
              <button className="btn small ghost icon crit-del" type="button" onClick={() => remove(l.key)} aria-label={t('crit.deleteLine', { text: l.text })} title={t('common.delete')}>
                <Icon name="trash" />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <button id={`add-${must ? 'must' : 'nice'}`} className="btn small ghost crit-add" type="button" onClick={props.add}>
        <Icon name="plus" />
        {must ? t('crit.addMust') : t('crit.addNice')}
      </button>
    </section>
  );
}

const kindOf = (v: string): CriterionKind => KINDS.find((k) => k.k === v)?.k ?? 'skill';
