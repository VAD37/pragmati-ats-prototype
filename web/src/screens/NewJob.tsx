import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { Template } from '../api/types';
import { useMe } from '../session';
import { plural, toast, useLoad } from '../ui/kit';
import { unitLabel } from '../ui/brand';
import { GlowGroup } from '../ui/motion';
import { JobSteps, markNew } from './job/steps';

// DONE 66: "New job" offers the templates by name, a pasted text, or the HR position (when the client has one).
// After "Create job" the user lands on the job's page. Every step says in one line what happens next.

type From = 'template' | 'text' | 'file' | 'hr';

export function NewJob() {
  const me = useMe();
  const nav = useNavigate();
  const templates = useLoad(() => api.templates(), []);
  const hrOn = me.client.hr_system !== false;
  const positions = useLoad(() => (hrOn ? api.hrPositions() : Promise.resolve({ items: [], total: 0 })), [hrOn]);
  const [from, setFrom] = useState<From>('template');
  const [tpl, setTpl] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [unit, setUnit] = useState(me.units.length === 1 ? me.units[0].id : '');
  const [pos, setPos] = useState('');
  const [posFrom, setPosFrom] = useState<'template' | 'text'>('template');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const tplList = templates.data?.items || [];
  const posList = positions.data?.items || [];
  const hasHr = hrOn && posList.length > 0;
  const position = from === 'hr' ? posList.find((p) => p.id === pos) : undefined;
  const unitId = position ? position.unit_id : unit;
  const chosen = tplList.find((t) => t.id === tpl);
  // What the job is made from, as the API names it.
  const made: 'template' | 'text' | 'file' = from === 'hr' ? posFrom : from;

  const missing = useMemo(() => {
    const m: string[] = [];
    if (from === 'hr' && !pos) m.push('position');
    if (from !== 'hr' && !unitId) m.push('unit');
    if (made === 'template' && !tpl) m.push('template');
    if (made === 'text' && text.trim().length < 40) m.push('text');
    if (made === 'file' && !file) m.push('file');
    return m;
  }, [from, pos, unitId, made, tpl, text, file]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (missing.length) return;
    setBusy(true);
    setError(null);
    try {
      const job = await api.makeJob({
        made_from: made,
        template_id: made === 'template' ? tpl : undefined,
        text: made === 'text' ? text : undefined,
        unit_id: unitId,
        hr_position_id: position?.id,
        title: position ? position.title : undefined,
      });
      if (made === 'file' && file) await api.jobFile(job.id, file);
      markNew(job.id);
      toast(`Job made: ${job.title}`);
      nav(`/jobs/${job.id}`);
    } catch (e) {
      setError(e instanceof HttpError ? e.message : 'The job was not saved. Try again.');
      setBusy(false);
    }
  };

  const bad = (k: string) => tried && missing.includes(k);
  const next = nextLine(made, chosen, !!position);

  return (
    <div className="page" style={{ maxWidth: 940 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/jobs">
            Jobs
          </Link>
          <h1>New job</h1>
        </div>
      </div>
      <JobSteps now={0} />

      <form className="panel panel-pad stack" onSubmit={submit} noValidate>
        <div>
          <span className="field-label">Start from</span>
          <div className="from-tiles" role="group" aria-label="Start from">
            <button type="button" className="from-tile" aria-pressed={from === 'template'} onClick={() => setFrom('template')}>
              <b>A template</b>
              <span>{templates.data ? plural(tplList.length, 'saved job') : 'Loading'}, with criteria ready</span>
            </button>
            <button type="button" className="from-tile" aria-pressed={from === 'text' || from === 'file'} onClick={() => setFrom('text')}>
              <b>Pasted text</b>
              <span>The AI drafts the criteria from it</span>
            </button>
            {hasHr && (
              <button type="button" className="from-tile" aria-pressed={from === 'hr'} onClick={() => setFrom('hr')}>
                <b>An HR position</b>
                <span>{plural(posList.length, 'budgeted position')} in the HR system</span>
              </button>
            )}
          </div>
          {positions.error && hrOn && <p className="field-msg">The HR system is not answering, so its positions are not shown. Templates and pasted text still work.</p>}
        </div>

        {from !== 'hr' && me.units.length > 1 && (
          <label className="field" style={{ maxWidth: 520 }}>
            <span>{unitLabel(me.units)}</span>
            <select className={`input${bad('unit') ? ' bad' : ''}`} value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="">Pick one</option>
              {me.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            {bad('unit') && <div className="field-msg bad">Pick who this job is for.</div>}
          </label>
        )}

        {from === 'hr' && (
          <div>
            <span className="field-label">Which position does this job fill?</span>
            <GlowGroup as="ul" className="tplcards stagger">
              {posList.map((p) => (
                <li key={p.id}>
                  <button type="button" className="tplcard glow" aria-pressed={pos === p.id} onClick={() => setPos(p.id)}>
                    <b>{p.title}</b>
                    <span className="meta">
                      {me.units.find((u) => u.id === p.unit_id)?.name}. Grade {p.grade}, {p.open} open
                    </span>
                    <span className="pick">{pos === p.id ? 'Picked' : 'Pick this position'}</span>
                  </button>
                </li>
              ))}
            </GlowGroup>
            {bad('position') && <div className="field-msg bad">Pick the position this job fills.</div>}
            {position && (
              <div style={{ marginTop: 14 }}>
                <span className="field-label">Where do its criteria come from?</span>
                <div className="seg" role="group" aria-label="Criteria from">
                  <button type="button" aria-pressed={posFrom === 'template'} onClick={() => setPosFrom('template')}>
                    A template
                  </button>
                  <button type="button" aria-pressed={posFrom === 'text'} onClick={() => setPosFrom('text')}>
                    Pasted text
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {made === 'template' && (from !== 'hr' || position) && (
          <div>
            <span className="field-label">Pick a template</span>
            {templates.data && !tplList.length ? (
              <p className="muted">No templates yet. Paste the job text instead.</p>
            ) : (
              <GlowGroup as="ul" className="tplcards stagger">
                {tplList.map((t) => (
                  <li key={t.id}>
                    <button type="button" className="tplcard glow" aria-pressed={tpl === t.id} onClick={() => setTpl(t.id)}>
                      <b>{t.title}</b>
                      <span className="meta">
                        {t.level ? `${cap(t.level)}, ` : ''}
                        {plural(t.criteria_count, 'criterion', 'criteria')}
                      </span>
                      {t.criteria && t.criteria.length > 0 && (
                        <ul>
                          {t.criteria
                            .filter((c) => c.must)
                            .slice(0, 3)
                            .map((c, i) => (
                              <li key={i}>{c.text}</li>
                            ))}
                        </ul>
                      )}
                      <span className="pick">{tpl === t.id ? 'Picked' : 'Use this template'}</span>
                    </button>
                  </li>
                ))}
              </GlowGroup>
            )}
            {bad('template') && <div className="field-msg bad">Pick a template.</div>}
          </div>
        )}

        {made === 'text' && (from !== 'hr' || position) && (
          <label className="field">
            <span>Job text</span>
            <textarea className={`input${bad('text') ? ' bad' : ''}`} rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the job description here, in English or Vietnamese." />
            <div className={`field-msg${bad('text') ? ' bad' : ''}`}>
              {bad('text') ? 'Paste the whole job text: at least a few lines.' : 'Pay is never sent to the AI.'}
              {from === 'text' && (
                <>
                  {' '}
                  <button type="button" className="linkbtn" onClick={() => setFrom('file')}>
                    Upload a file instead
                  </button>
                </>
              )}
            </div>
          </label>
        )}
        {made === 'file' && (
          <div>
            <span className="field-label">Job file</span>
            <div className={`drop small${bad('file') ? ' bad' : ''}`}>
              <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" className="sr" id="jobfile" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <label htmlFor="jobfile" className="btn">
                Choose a file
              </label>
              <span className={file ? '' : 'hint'}>{file ? file.name : 'PDF, Word or text, 10 MB at most'}</span>
              <button type="button" className="linkbtn" style={{ marginLeft: 'auto' }} onClick={() => setFrom('text')}>
                Paste text instead
              </button>
            </div>
            {bad('file') && <div className="field-msg bad">Choose the job file.</div>}
          </div>
        )}

        {error && (
          <div className="notice bad" role="alert">
            {error}
          </div>
        )}
        <div className="row" style={{ paddingTop: 4 }}>
          <p className="grow muted" aria-live="polite">
            {next}
          </p>
          <Link className="btn ghost" to="/jobs">
            Cancel
          </Link>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Creating' : 'Create job'}
          </button>
        </div>
      </form>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function nextLine(made: 'template' | 'text' | 'file', t: Template | undefined, hr: boolean) {
  const fill = hr ? 'The job fills this position. ' : '';
  if (made === 'template') return t ? `${fill}Next: the job opens with this template's ${t.criteria_count} criteria for you to check.` : 'Pick a template. Next, you check its criteria.';
  return `${fill}Next: the AI drafts the criteria in about a minute, and you check them.`;
}
