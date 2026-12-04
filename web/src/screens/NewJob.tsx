import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { calls, FieldError } from '../api/calls';
import type { Template } from '../api/types';
import { useMe } from '../session';
import { plural, toast, useLoad } from '../ui/kit';
import { unitLabel } from '../ui/brand';
import { GlowGroup } from '../ui/motion';
import { JobSteps, markNew } from './job/steps';

// DONE 66: "New job" offers the templates by name, a pasted text, or the HR position (when the client has one).
// After "Create job" the user lands on the job's page. Every step says in one line what happens next.
// A client with an HR system fills a budgeted position with every job, so then the position is asked on every path.

type From = 'template' | 'text' | 'file' | 'hr';
type Field = 'position' | 'unit' | 'title' | 'template' | 'text' | 'file';

// The shortest pasted text taken as a job description (agent-set, decisions.md).
const MIN_TEXT = 40;
// How many must-haves a template card shows (agent-set, decisions.md).
const CARD_MUSTS = 3;

// The stored cap on a job title (AI contract), so the form stops there too.
export const TITLE_MAX = 80;

// The request field the server names (error.field), as a field of this form.
const FIELD_OF: Record<string, Field> = { external_ref: 'position', unit_id: 'unit', title: 'title', template_id: 'template', text: 'text', file: 'file' };

/** Which field a refusal from the server is about: its `field` when sent, else from its words (the fallback). */
function fieldOf(msg: string, field?: string): Field | null {
  if (field) return FIELD_OF[field] || null;
  if (/position/i.test(msg)) return 'position';
  if (/title/i.test(msg)) return 'title';
  if (/template|saved job/i.test(msg)) return 'template';
  if (/file/i.test(msg)) return 'file';
  if (/text/i.test(msg)) return 'text';
  if (/unit|branch|department|pod/i.test(msg)) return 'unit';
  return null;
}

export function NewJob() {
  const me = useMe();
  const nav = useNavigate();
  const templates = useLoad(() => api.templates(), []);
  // client.job_ref is the new name of client.hr_system; read both until the rename lands.
  const ref = me.client.job_ref;
  const hrOn = ref !== undefined ? !!ref : me.client.hr_system !== false;
  const refRequired = ref !== undefined ? !!ref?.required : me.client.hr_system === true;
  const positions = useLoad(() => (hrOn ? calls.jobRefs() : Promise.resolve({ items: [], total: 0 })), [hrOn]);
  const [from, setFrom] = useState<From>('template');
  const [tpl, setTpl] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [unit, setUnit] = useState(me.units.length === 1 ? me.units[0].id : '');
  const [pos, setPos] = useState('');
  const [posFrom, setPosFrom] = useState<'template' | 'text'>('template');
  const [title, setTitle] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: Field | null; msg: string } | null>(null);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const tplList = templates.data?.items || [];
  const posList = positions.data?.items || [];
  // The client has an HR system: the session says so, or (until it does) the HR system lists positions.
  const hasHr = refRequired || (hrOn && posList.length > 0);
  const position = hasHr ? posList.find((p) => p.id === pos) : undefined;
  const unitId = position ? position.unit_id : unit;
  const chosen = tplList.find((t) => t.id === tpl);
  // What the job is made from, as the API names it.
  const made: 'template' | 'text' | 'file' = from === 'hr' ? posFrom : from;
  // The title starts from the position or the template; once the user types, it is theirs.
  const shownTitle = (titleEdited ? title : position?.title || (made === 'template' ? chosen?.title : '') || '').slice(0, TITLE_MAX);

  const missing = useMemo(() => {
    const m: Field[] = [];
    if (hasHr && !pos) m.push('position');
    if (!hasHr && !unitId) m.push('unit');
    if (made === 'template' && !tpl) m.push('template');
    if (made === 'text' && text.trim().length < MIN_TEXT) m.push('text');
    if (made === 'file' && !file) m.push('file');
    return m;
  }, [hasHr, pos, unitId, made, tpl, text, file]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError(null);
    if (missing.length) return;
    setBusy(true);
    try {
      const job = await calls.makeJob({
        made_from: made,
        template_id: made === 'template' ? tpl : undefined,
        text: made === 'text' ? text : undefined,
        unit_id: unitId,
        external_ref: position?.id,
        hr_position_id: position?.id, // old name, until the rename lands
        title: shownTitle.trim() || undefined,
      });
      if (made === 'file' && file) await api.jobFile(job.id, file);
      markNew(job.id);
      toast(`Job made: ${job.title}`);
      nav(`/jobs/${job.id}`);
    } catch (e) {
      // Keep everything the user entered; show the message beside the field it is about.
      const msg = e instanceof HttpError ? e.message : 'The job was not saved. Try again.';
      const named = e instanceof FieldError ? e.field : undefined;
      setError({ field: e instanceof HttpError && e.status < 500 ? fieldOf(msg, named) : null, msg });
      setBusy(false);
    }
  };

  const bad = (k: Field) => (tried && missing.includes(k)) || error?.field === k;
  const errFor = (k: Field, fallback: string) =>
    error?.field === k ? <div className="field-msg bad" role="alert">{error.msg}</div> : tried && missing.includes(k) ? <div className="field-msg bad">{fallback}</div> : null;
  const next = nextLine(made, chosen, !!position);

  const positionSelect = (
    <label className="field" style={{ maxWidth: 620 }}>
      <span>{ref?.label ? `${ref.label}: which one does this job fill?` : 'Which budgeted position does this job fill?'}</span>
      <select className={`input${bad('position') ? ' bad' : ''}`} value={pos} onChange={(e) => (setPos(e.target.value), setError(null))}>
        <option value="">Pick a position</option>
        {posList.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}, {me.units.find((u) => u.id === p.unit_id)?.name} ({p.open} open)
          </option>
        ))}
      </select>
      {errFor('position', 'Pick the position this job fills.')}
    </label>
  );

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
          {positions.error && hrOn && <p className="field-msg">The HR system is not answering, so its positions are not shown. Reload the page to try again.</p>}
        </div>

        {hasHr && from !== 'hr' && positionSelect}
        {!hasHr && me.units.length > 1 && (
          <label className="field" style={{ maxWidth: 520 }}>
            <span>{unitLabel(me.units)}</span>
            <select className={`input${bad('unit') ? ' bad' : ''}`} value={unit} onChange={(e) => (setUnit(e.target.value), setError(null))}>
              <option value="">Pick one</option>
              {me.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            {errFor('unit', 'Pick who this job is for.')}
          </label>
        )}

        {from === 'hr' && (
          <div>
            <span className="field-label">Which budgeted position does this job fill?</span>
            <GlowGroup as="ul" className="tplcards stagger">
              {posList.map((p) => (
                <li key={p.id}>
                  <button type="button" className="tplcard glow" aria-pressed={pos === p.id} onClick={() => (setPos(p.id), setError(null))}>
                    <b>{p.title}</b>
                    <span className="meta">
                      {me.units.find((u) => u.id === p.unit_id)?.name}. Grade {p.grade}, {p.open} open
                    </span>
                    <span className="pick">{pos === p.id ? 'Picked' : 'Pick this position'}</span>
                  </button>
                </li>
              ))}
            </GlowGroup>
            {errFor('position', 'Pick the position this job fills.')}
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
                    <button type="button" className="tplcard glow" aria-pressed={tpl === t.id} onClick={() => (setTpl(t.id), setError(null))}>
                      <b>{t.title}</b>
                      <span className="meta">
                        {t.level ? `${cap(t.level)}, ` : ''}
                        {plural(t.criteria_count, 'criterion', 'criteria')}
                      </span>
                      {t.criteria && t.criteria.length > 0 && (
                        <ul>
                          {t.criteria
                            .filter((c) => c.must)
                            .slice(0, CARD_MUSTS)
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
            {errFor('template', 'Pick a template.')}
          </div>
        )}

        {made === 'text' && (from !== 'hr' || position) && (
          <label className="field">
            <span>Job text</span>
            <textarea className={`input${bad('text') ? ' bad' : ''}`} rows={8} value={text} onChange={(e) => (setText(e.target.value), setError(null))} placeholder="Paste the job description here, in English or Vietnamese." />
            {errFor('text', 'Paste the whole job text: at least a few lines.') || (
              <div className="field-msg">
                Pay is never sent to the AI.
                {from === 'text' && (
                  <>
                    {' '}
                    <button type="button" className="linkbtn" onClick={() => setFrom('file')}>
                      Upload a file instead
                    </button>
                  </>
                )}
              </div>
            )}
          </label>
        )}
        {made === 'file' && (
          <div>
            <span className="field-label">Job file</span>
            <div className={`drop small${bad('file') ? ' bad' : ''}`}>
              <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" className="sr" id="jobfile" onChange={(e) => (setFile(e.target.files?.[0] || null), setError(null))} />
              <label htmlFor="jobfile" className="btn">
                Choose a file
              </label>
              <span className={file ? '' : 'hint'}>{file ? file.name : 'PDF, Word or text, 10 MB at most'}</span>
              <button type="button" className="linkbtn" style={{ marginLeft: 'auto' }} onClick={() => setFrom('text')}>
                Paste text instead
              </button>
            </div>
            {errFor('file', 'Choose the job file.')}
          </div>
        )}

        <label className="field" style={{ maxWidth: 620 }}>
          <span>Job title</span>
          <input
            className={`input${bad('title') ? ' bad' : ''}`}
            value={shownTitle}
            maxLength={TITLE_MAX}
            placeholder={made === 'template' ? 'Pick a template, or type a title' : 'Taken from the job text, or type one'}
            onChange={(e) => (setTitle(e.target.value), setTitleEdited(true), setError(null))}
          />
          {errFor('title', '') || (shownTitle.length > TITLE_MAX - 10 && <div className="hint">{shownTitle.length} of {TITLE_MAX} characters</div>)}
        </label>

        {error && !error.field && (
          <div className="notice bad" role="alert">
            {error.msg}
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
  return `${fill}Next: the AI drafts the criteria from the ${made === 'file' ? 'file' : 'text'}, and you check them.`;
}
