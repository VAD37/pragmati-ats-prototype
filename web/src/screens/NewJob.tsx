import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { useMe } from '../session';
import { useLoad } from '../ui/kit';

type From = 'template' | 'text' | 'file';

export function NewJob() {
  const me = useMe();
  const nav = useNavigate();
  const templates = useLoad(() => api.templates(), []);
  const positions = useLoad(() => api.hrPositions(), []);
  const [from, setFrom] = useState<From>('template');
  const [tpl, setTpl] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [unit, setUnit] = useState(me.units.length === 1 ? me.units[0].id : '');
  const [pos, setPos] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const posList = positions.data?.items || [];
  const hasHr = posList.length > 0;
  const position = posList.find((p) => p.id === pos);
  const unitId = position ? position.unit_id : unit;

  const missing = useMemo(() => {
    const m: string[] = [];
    if (hasHr && !pos) m.push('position');
    if (!hasHr && !unitId) m.push('team');
    if (from === 'template' && !tpl) m.push('template');
    if (from === 'text' && text.trim().length < 40) m.push('text');
    if (from === 'file' && !file) m.push('file');
    return m;
  }, [hasHr, pos, unitId, from, tpl, text, file]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (missing.length) return;
    setBusy(true);
    setError(null);
    try {
      const job = await api.makeJob({
        made_from: from,
        template_id: from === 'template' ? tpl : undefined,
        text: from === 'text' ? text : undefined,
        unit_id: unitId,
        hr_position_id: position?.id,
        title: position && from !== 'template' ? position.title : undefined,
      });
      if (from === 'file' && file) await api.jobFile(job.id, file);
      nav(`/jobs/${job.id}`);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : 'The job was not saved. Try again.');
      setBusy(false);
    }
  };

  const bad = (k: string) => tried && missing.includes(k);
  const action = from === 'template' ? 'Make the job' : 'Make the job and draft criteria';

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/jobs">
            Jobs
          </Link>
          <h1>New job</h1>
          <p className="muted">You check the criteria before any CV is screened.</p>
        </div>
      </div>
      <form className="panel panel-pad stack" onSubmit={submit} noValidate>
        {hasHr ? (
          <label className="field">
            <span>Budgeted position</span>
            <select className={`input${bad('position') ? ' bad' : ''}`} value={pos} onChange={(e) => setPos(e.target.value)}>
              <option value="">Pick a position</option>
              {posList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}, {p.id} ({p.open} open)
                </option>
              ))}
            </select>
            {position && <div className="field-msg">Team: {me.units.find((u) => u.id === position.unit_id)?.name}</div>}
            {bad('position') && <div className="field-msg bad">Pick the position this job fills.</div>}
          </label>
        ) : (
          <label className="field">
            <span>{me.units[0]?.kind === 'pod' ? 'Client pod' : 'Team'}</span>
            <select className={`input${bad('team') ? ' bad' : ''}`} value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="">Pick one</option>
              {me.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            {bad('team') && <div className="field-msg bad">Pick who this job is for.</div>}
          </label>
        )}

        <div>
          <span className="field-label">Start from</span>
          <div className="seg" role="group" aria-label="Start from">
            <button type="button" aria-pressed={from === 'template'} onClick={() => setFrom('template')}>
              A saved job
            </button>
            <button type="button" aria-pressed={from === 'text'} onClick={() => setFrom('text')}>
              Pasted text
            </button>
            <button type="button" aria-pressed={from === 'file'} onClick={() => setFrom('file')}>
              A file
            </button>
          </div>
        </div>

        {from === 'template' && (
          <fieldset className="tpls" aria-label="Saved jobs">
            {(templates.data?.items || []).map((t) => (
              <label key={t.id} className={`tpl${tpl === t.id ? ' on' : ''}`}>
                <input type="radio" name="tpl" value={t.id} checked={tpl === t.id} onChange={() => setTpl(t.id)} />
                <span className="grow">
                  <b>{t.title}</b>
                  <span className="hint">
                    {t.level}, {t.criteria_count} criteria
                  </span>
                </span>
              </label>
            ))}
            {templates.data && !templates.data.items.length && <p className="muted">No saved jobs yet. Paste the text or upload a file.</p>}
            {bad('template') && <div className="field-msg bad">Pick a saved job.</div>}
          </fieldset>
        )}
        {from === 'text' && (
          <label className="field">
            <span>Job text</span>
            <textarea className={`input${bad('text') ? ' bad' : ''}`} rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the job description here, in English or Vietnamese." />
            <div className={`field-msg${bad('text') ? ' bad' : ''}`}>{bad('text') ? 'Paste the whole job text: at least a few lines.' : 'The AI drafts the criteria in about a minute. Pay is never sent to it.'}</div>
          </label>
        )}
        {from === 'file' && (
          <div>
            <span className="field-label">Job file</span>
            <div className={`drop small${bad('file') ? ' bad' : ''}`}>
              <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" className="sr" id="jobfile" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <label htmlFor="jobfile" className="btn">
                Choose a file
              </label>
              <span className={file ? '' : 'hint'}>{file ? file.name : 'PDF, Word or text, 10 MB at most'}</span>
            </div>
            {bad('file') && <div className="field-msg bad">Choose the job file.</div>}
          </div>
        )}

        {error && (
          <div className="notice bad" role="alert">
            {error}
          </div>
        )}
        <div className="row" style={{ justifyContent: 'flex-end', paddingTop: 4 }}>
          <Link className="btn ghost" to="/jobs">
            Cancel
          </Link>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving' : action}
          </button>
        </div>
      </form>
    </div>
  );
}
