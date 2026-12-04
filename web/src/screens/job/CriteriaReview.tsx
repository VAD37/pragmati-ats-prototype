import { jobRef } from '../../ui/brand';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HttpError } from '../../api/client';
import type { Criterion, CriterionKind, Job } from '../../api/types';
import { plural, toast } from '../../ui/kit';
import { JobSteps } from './steps';

const KINDS: { k: CriterionKind; label: string }[] = [
  { k: 'skill', label: 'Skill' },
  { k: 'years', label: 'Years' },
  { k: 'certificate', label: 'Certificate' },
  { k: 'language', label: 'Language' },
  { k: 'field', label: 'Field' },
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
      toast('Criteria saved. Nothing is screened yet.');
    } catch (e) {
      setError(e instanceof HttpError ? e.message : 'Not saved. Try again.');
    }
    setBusy(false);
  };
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      if (dirty) await api.putCriteria(job.id, payload());
      const j = await api.confirm(job.id);
      setDirty(false);
      onChange(j);
      toast('Criteria confirmed. Next, upload CVs.');
    } catch (e) {
      setError(e instanceof HttpError ? e.message : 'Not confirmed. Try again.');
      setBusy(false);
    }
  };

  const drafting = job.criteria_state === 'drafting' || job.criteria_state === 'none';
  const failed = job.criteria_state === 'failed';

  return (
    <div className="page" style={{ maxWidth: 940 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/jobs">
            Jobs
          </Link>
          <h1>{job.title}</h1>
          <p className="muted">
            {job.unit.name}
            {jobRef(job) ? `, position ${jobRef(job)}` : ''}
            {job.level ? `, ${job.level}` : ''}
            {job.place ? `, ${job.place}` : ''}
          </p>
        </div>
        {!drafting && (
          <div className="row">
            {dirty && (
              <button className="btn" onClick={save} disabled={busy}>
                Save draft
              </button>
            )}
            <button className="btn primary" onClick={confirm} disabled={busy || tooMany || blank || !lines.length}>
              Confirm criteria
            </button>
          </div>
        )}
      </div>

      <JobSteps now={1} />
      <div className={`nextline${failed ? ' warn' : ''}`} role="status" aria-live="polite">
        {drafting ? (
          <>
            <span className="dot running" />
            <span>
              <b>The AI is drafting the criteria from the {job.made_from === 'file' ? 'file' : 'job text'}.</b> This page updates by itself. Next, you check each line and confirm.
            </span>
          </>
        ) : failed ? (
          <span>
            <b>The AI could not draft criteria from this text.</b> Write them below, then press Confirm criteria.
          </span>
        ) : (
          <span>
            <b>Next: check these {plural(lines.length, 'line')}, then press Confirm criteria.</b> {job.made_from === 'template' ? 'They come from the template.' : 'The AI drafted them.'} No CV is screened before you confirm.
          </span>
        )}
      </div>
      {error && (
        <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      {drafting ? (
        <div className="panel panel-pad" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skel" style={{ width: `${80 - i * 8}%`, marginTop: i ? 14 : 0 }} />
          ))}
        </div>
      ) : (
        <div className="crit-cols">
          <Group title="Must-have" count={`${musts.length} of ${MAX_MUST} at most`} bad={tooMany} lines={musts} edit={edit} remove={remove} add={() => add(true)} addLabel="Add a must-have" moveLabel="Make nice-to-have" />
          <Group title="Nice-to-have" count={`${nices.length}`} lines={nices} edit={edit} remove={remove} add={() => add(false)} addLabel="Add a nice-to-have" moveLabel="Make must-have" />
        </div>
      )}
      {tooMany && (
        <p className="field-msg bad" role="alert">
          A job can have 8 must-haves at most. Move one to nice-to-have.
        </p>
      )}
      {blank && <p className="field-msg bad">Fill in or delete the empty line.</p>}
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
            <input className="input crit-text" value={l.text} maxLength={90} aria-label="Criterion" placeholder="One line, for example: 3 years of Go" onChange={(e) => edit(l.key, { text: e.target.value })} />
            <select className="input crit-kind" value={l.kind} aria-label="Kind" onChange={(e) => edit(l.key, { kind: e.target.value as CriterionKind, level: '' })}>
              {KINDS.map((k) => (
                <option key={k.k} value={k.k}>
                  {k.label}
                </option>
              ))}
            </select>
            {l.kind === 'years' ? (
              <input className="input crit-level" type="number" min={0} max={40} aria-label="Years at least" title="Years at least" value={l.level} onChange={(e) => edit(l.key, { level: e.target.value })} />
            ) : l.kind === 'language' ? (
              <select className="input crit-level" aria-label="Level" value={l.level || 'working'} onChange={(e) => edit(l.key, { level: e.target.value })}>
                <option value="basic">Basic</option>
                <option value="working">Working</option>
                <option value="fluent">Fluent</option>
                <option value="native">Native</option>
              </select>
            ) : (
              <span className="crit-level" />
            )}
            <span className="crit-tools">
              <button className="btn small ghost" type="button" onClick={() => edit(l.key, { must: !l.must })} title={props.moveLabel} aria-label={`${props.moveLabel}: ${l.text}`}>
                {l.must ? 'To nice-to-have' : 'To must-have'}
              </button>
              <button className="btn small ghost" type="button" onClick={() => remove(l.key)} aria-label={`Delete: ${l.text}`} title="Delete">
                Delete
              </button>
            </span>
          </li>
        ))}
      </ol>
      <button className="linkbtn" type="button" onClick={props.add} style={{ margin: '4px 12px 12px' }}>
        {props.addLabel}
      </button>
    </section>
  );
}
