import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { calls, FieldError } from '../api/calls';
import type { Template } from '../api/types';
import { useMe } from '../session';
import { toast, useLoad } from '../ui/kit';
import { t, tn } from '../i18n';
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
      toast(t('nj.made', { title: job.title }));
      nav(`/jobs/${job.id}`);
    } catch (e) {
      // Keep everything the user entered; show the message beside the field it is about.
      const msg = e instanceof HttpError ? e.message : t('nj.notSaved');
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
      <span>{t('nj.posWhich')}</span>
      <select className={`input${bad('position') ? ' bad' : ''}`} value={pos} onChange={(e) => (setPos(e.target.value), setError(null))}>
        <option value="">{t('nj.posPick')}</option>
        {posList.map((p) => (
          <option key={p.id} value={p.id}>
            {t('nj.posOption', { title: p.title, unit: me.units.find((u) => u.id === p.unit_id)?.name || '', n: p.open })}
          </option>
        ))}
      </select>
      {errFor('position', t('nj.posMissing'))}
    </label>
  );

  return (
    <div className="page" style={{ maxWidth: 940 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/jobs">
            {t('nav.jobs')}
          </Link>
          <h1>{t('jobs.new')}</h1>
        </div>
      </div>
      <JobSteps now={0} />

      <form className="panel panel-pad stack" onSubmit={submit} noValidate>
        <div>
          <span className="field-label">{t('nj.from')}</span>
          <div className="from-tiles" role="group" aria-label={t('nj.from')}>
            <button type="button" className="from-tile" aria-pressed={from === 'template'} onClick={() => setFrom('template')}>
              <b>{t('nj.fromTpl')}</b>
              <span>{templates.data ? tn('nj.fromTplLong', tplList.length) : t('common.loading')}</span>
            </button>
            <button type="button" className="from-tile" aria-pressed={from === 'text' || from === 'file'} onClick={() => setFrom('text')}>
              <b>{t('nj.fromText')}</b>
              <span>{t('nj.fromTextLong')}</span>
            </button>
            {hasHr && (
              <button type="button" className="from-tile" aria-pressed={from === 'hr'} onClick={() => setFrom('hr')}>
                <b>{t('nj.fromPos')}</b>
                <span>{tn('nj.fromPosLong', posList.length)}</span>
              </button>
            )}
          </div>
          {positions.error && hrOn && <p className="field-msg">{t('nj.posDown')}</p>}
        </div>

        {hasHr && from !== 'hr' && positionSelect}
        {!hasHr && me.units.length > 1 && (
          <label className="field" style={{ maxWidth: 520 }}>
            <span>{unitLabel(me.units)}</span>
            <select className={`input${bad('unit') ? ' bad' : ''}`} value={unit} onChange={(e) => (setUnit(e.target.value), setError(null))}>
              <option value="">{t('nj.pickOne')}</option>
              {me.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            {errFor('unit', t('nj.unitMissing'))}
          </label>
        )}

        {from === 'hr' && (
          <div>
            <span className="field-label">{t('nj.posWhich')}</span>
            <GlowGroup as="ul" className="tplcards stagger">
              {posList.map((p) => (
                <li key={p.id}>
                  <button type="button" className="tplcard glow" aria-pressed={pos === p.id} onClick={() => (setPos(p.id), setError(null))}>
                    <b>{p.title}</b>
                    <span className="meta">
                      {t('nj.posMeta', { unit: me.units.find((u) => u.id === p.unit_id)?.name || '', grade: p.grade, n: p.open })}
                    </span>
                    <span className="pick">{pos === p.id ? t('nj.picked') : t('nj.pickPos')}</span>
                  </button>
                </li>
              ))}
            </GlowGroup>
            {errFor('position', t('nj.posMissing'))}
            {position && (
              <div style={{ marginTop: 14 }}>
                <span className="field-label">{t('nj.critFrom')}</span>
                <div className="seg" role="group" aria-label={t('nj.critFrom')}>
                  <button type="button" aria-pressed={posFrom === 'template'} onClick={() => setPosFrom('template')}>
                    {t('nj.fromTpl')}
                  </button>
                  <button type="button" aria-pressed={posFrom === 'text'} onClick={() => setPosFrom('text')}>
                    {t('nj.fromText')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {made === 'template' && (from !== 'hr' || position) && (
          <div>
            <span className="field-label">{t('nj.pickTpl')}</span>
            {templates.data && !tplList.length ? (
              <p className="muted">{t('nj.noTpl')}</p>
            ) : (
              <GlowGroup as="ul" className="tplcards stagger">
                {tplList.map((x) => (
                  <li key={x.id}>
                    <button type="button" className="tplcard glow" aria-pressed={tpl === x.id} onClick={() => (setTpl(x.id), setError(null))}>
                      <b>{x.title}</b>
                      <span className="meta">
                        {x.level ? `${cap(x.level)}, ` : ''}
                        {tn('nj.critCount', x.criteria_count)}
                      </span>
                      {x.criteria && x.criteria.length > 0 && (
                        <ul>
                          {x.criteria
                            .filter((c) => c.must)
                            .slice(0, CARD_MUSTS)
                            .map((c, i) => (
                              <li key={i}>{c.text}</li>
                            ))}
                        </ul>
                      )}
                      <span className="pick">{tpl === x.id ? t('nj.picked') : t('nj.useTpl')}</span>
                    </button>
                  </li>
                ))}
              </GlowGroup>
            )}
            {errFor('template', t('nj.tplMissing'))}
          </div>
        )}

        {made === 'text' && (from !== 'hr' || position) && (
          <label className="field">
            <span>{t('nj.text')}</span>
            <textarea className={`input${bad('text') ? ' bad' : ''}`} rows={8} value={text} onChange={(e) => (setText(e.target.value), setError(null))} placeholder={t('nj.textPh')} />
            {errFor('text', t('nj.textMissing')) || (
              <div className="field-msg">
                {t('nj.payNote')}
                {from === 'text' && (
                  <>
                    {' '}
                    <button type="button" className="linkbtn" onClick={() => setFrom('file')}>
                      {t('nj.fileInstead')}
                    </button>
                  </>
                )}
              </div>
            )}
          </label>
        )}
        {made === 'file' && (
          <div>
            <span className="field-label">{t('nj.file')}</span>
            <div className={`drop small${bad('file') ? ' bad' : ''}`}>
              <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" className="sr" id="jobfile" onChange={(e) => (setFile(e.target.files?.[0] || null), setError(null))} />
              <label htmlFor="jobfile" className="btn">
                {t('nj.chooseFile')}
              </label>
              <span className={file ? '' : 'hint'}>{file ? file.name : t('nj.fileHint')}</span>
              <button type="button" className="linkbtn" style={{ marginLeft: 'auto' }} onClick={() => setFrom('text')}>
                {t('nj.textInstead')}
              </button>
            </div>
            {errFor('file', t('nj.fileMissing'))}
          </div>
        )}

        <label className="field" style={{ maxWidth: 620 }}>
          <span>{t('job.title')}</span>
          <input
            className={`input${bad('title') ? ' bad' : ''}`}
            value={shownTitle}
            maxLength={TITLE_MAX}
            placeholder={made === 'template' ? t('nj.titlePhTpl') : t('nj.titlePhText')}
            onChange={(e) => (setTitle(e.target.value), setTitleEdited(true), setError(null))}
          />
          {errFor('title', '') || (shownTitle.length > TITLE_MAX - 10 && <div className="hint">{t('job.titleCount', { n: shownTitle.length, max: TITLE_MAX })}</div>)}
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
            {t('common.cancel')}
          </Link>
          <button className="btn primary" disabled={busy}>
            {busy ? t('nj.creating') : t('nj.create')}
          </button>
        </div>
      </form>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function nextLine(made: 'template' | 'text' | 'file', tp: Template | undefined, hr: boolean) {
  const fill = hr ? `${t('nj.fills')} ` : '';
  if (made === 'template') return tp ? `${fill}${tn('nj.nextTpl', tp.criteria_count)}` : t('nj.nextPick');
  return `${fill}${made === 'file' ? t('nj.nextFile') : t('nj.nextText')}`;
}
