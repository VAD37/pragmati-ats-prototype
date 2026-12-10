import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { Criterion, CriterionKind, Job } from '../../api/types';
import { confirmJobAsking } from '../../api/modules';
import { Dialog, toast } from '../../ui/kit';
import { JobSteps } from './steps';
import { JobHead, JobText } from './JobHead';
import { t, tn, type Key } from '../../i18n';
import { Icon } from '../../ui/Icon';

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
  const [ask, setAsk] = useState<string | null>(null); // a module asked before confirming (DONE 86)

  // When the draft arrives, show it.
  useEffect(() => {
    if (!dirty) setLines(job.criteria.map(keyed));
  }, [job.criteria, dirty]);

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
    setLines((ls) => ls.filter((l) => l.key !== key));
  };
  const add = (must: boolean) => {
    setDirty(true);
    setLines((ls) => [...ls, keyed({ position: ls.length + 1, must, kind: 'skill', tag: '', any_of: [], level: '', text: '', drafted_by: 'person', edited: true })]);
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
      setError(e instanceof HttpError ? e.message : t('common.notSaved'));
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
      setError(e instanceof HttpError ? e.message : t('crit.notConfirmed'));
      setBusy(false);
    }
  };

  const drafting = job.criteria_state === 'drafting';
  const failed = job.criteria_state === 'failed';

  return (
    <div className="page" style={{ maxWidth: 940 }}>
      <JobHead job={job} onChange={onChange}>
        {!drafting && (
          <div className="row">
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
        )}
      </JobHead>

      <JobSteps now={1} />
      <div className={`nextline${failed ? ' warn' : ''}`} role="status" aria-live="polite">
        {drafting ? (
          <>
            <span className="dot running" />
            <span>
              <b>{job.made_from === 'file' ? t('crit.draftingFile') : t('crit.draftingText')}</b> {t('crit.draftingLong')}
            </span>
          </>
        ) : job.criteria_state === 'none' ? (
          <span>{t('posting.manualCriteria')}</span>
        ) : failed ? (
          <span>
            <b>{t('crit.failed')}</b> {t('crit.failedLong')}
          </span>
        ) : (
          <span>
            <b>{tn('crit.next', lines.length)}</b> {t('crit.noneBefore')}{' '}
            <span className="chip">{job.made_from === 'template' ? t('crit.fromTemplate') : t('crit.fromAi')}</span>
          </span>
        )}
      </div>
      {error && (
        <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      <JobText job={job} onChange={onChange} />
      {drafting ? (
        <div className="panel panel-pad" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skel" style={{ width: `${80 - i * 8}%`, marginTop: i ? 14 : 0 }} />
          ))}
        </div>
      ) : (
        <div className="crit-cols">
          <Group title={t('crit.must')} count={t('crit.mustCount', { n: musts.length, max: MAX_MUST })} bad={tooMany} lines={musts} edit={edit} remove={remove} add={() => add(true)} addLabel={t('crit.addMust')} moveLabel={t('crit.makeNice')} />
          <Group title={t('crit.nice')} count={`${nices.length}`} lines={nices} edit={edit} remove={remove} add={() => add(false)} addLabel={t('crit.addNice')} moveLabel={t('crit.makeMust')} />
        </div>
      )}
      {tooMany && (
        <p className="field-msg bad" role="alert">
          {t('crit.tooMany', { max: MAX_MUST })}
        </p>
      )}
      {blank && <p className="field-msg bad">{t('crit.blank')}</p>}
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

function Group(props: {
  title: string;
  count: string;
  bad?: boolean;
  lines: Line[];
  edit: (k: string, p: Partial<Criterion>) => void;
  remove: (k: string) => void;
  add: () => void;
  addLabel: string;
  moveLabel: string;
}) {
  const { lines, edit, remove } = props;
  return (
    <section className="panel crit-group" aria-label={props.title}>
      <header>
        <h2>{props.title}</h2>
        <span className={props.bad ? 'field-msg bad' : 'hint'}>{props.count}</span>
      </header>
      <ol className="crit-list stagger">
        {lines.map((l) => (
          <li key={l.key}>
            <input className="input crit-text" value={l.text} maxLength={90} aria-label={t('crit.line')} placeholder={t('crit.linePh')} onChange={(e) => edit(l.key, { text: e.target.value })} />
            <select className="input crit-kind" value={l.kind} aria-label={t('crit.kind')} onChange={(e) => edit(l.key, { kind: e.target.value as CriterionKind, level: '' })}>
              {KINDS.map((k) => (
                <option key={k.k} value={k.k}>
                  {t(k.label)}
                </option>
              ))}
            </select>
            {l.kind === 'years' ? (
              <input className="input crit-level" type="number" min={0} max={40} aria-label={t('crit.yearsMin')} title={t('crit.yearsMin')} value={l.level} onChange={(e) => edit(l.key, { level: e.target.value })} />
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
              <button className="btn small ghost icon" type="button" onClick={() => edit(l.key, { must: !l.must })} title={l.must ? t('crit.toNice') : t('crit.toMust')} aria-label={`${props.moveLabel}: ${l.text}`}>
                <Icon name="swap" />
              </button>
              <button className="btn small ghost icon crit-del" type="button" onClick={() => remove(l.key)} aria-label={t('crit.deleteLine', { text: l.text })} title={t('common.delete')}>
                <Icon name="trash" />
              </button>
            </span>
          </li>
        ))}
      </ol>
      <button className="linkbtn" type="button" onClick={props.add} style={{ margin: '4px 12px 12px' }}>
        <Icon name="plus" />
        {props.addLabel}
      </button>
    </section>
  );
}
