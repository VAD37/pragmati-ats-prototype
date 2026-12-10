import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { calls, FieldError } from '../../api/calls';
import type { Job } from '../../api/types';
import { t, tn } from '../../i18n';
import { jobRefText } from '../../ui/brand';
import { toast } from '../../ui/kit';
import { NotesDialog } from '../../ui/Notes';
import { TagsDialog } from '../../ui/Tags';
import { TITLE_MAX } from '../NewJob';
import { Icon } from '../../ui/Icon';
import { useMe } from '../../session';
import { reportStatus } from '../../api/signout';

export function ExportList({ jobId, count, still }: { jobId: string; count: number; still: number }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const path = `/api/jobs/${encodeURIComponent(jobId)}/export.csv`;
    try {
      const response = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'text/csv' } });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('text/csv')) {
        reportStatus(response.status, path);
        throw new Error();
      }
      const encoded = /filename\*=UTF-8''([^;]+)/i.exec(response.headers.get('content-disposition') || '')?.[1];
      const link = document.createElement('a');
      link.download = encoded ? decodeURIComponent(encoded) : 'candidates.csv';
      const url = URL.createObjectURL(await response.blob());
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      const saved = Number(response.headers.get('X-Row-Count') ?? count);
      toast([tn('scr.exportSaved', saved), still > 0 && t('read.still', { n: still })].filter(Boolean).join(' · '));
    } catch {
      toast(t('scr.exportFailed'));
    } finally {
      setBusy(false);
    }
  };
  return <button className="btn ghost" disabled={busy} onClick={save}><Icon name="download" />{t('scr.export', { n: count })}</button>;
}

// DONE 79: the job page shows the title and the full description; both can be edited (PATCH /api/jobs/{id}).
// The server decides what may change; its refusal shows beside the field (for example a confirmed job).
const DESC_MAX = 20000; // the job text cap (api.md, text_too_long)

/** The job text: `description`, or `text` until the server sends it under one name. */
export const descOf = (j: Job) => j.description ?? j.text ?? null;

export function JobHead({ job, onChange, children, sub, hideTags }: { job: Job; onChange: (j: Job) => void; children?: ReactNode; sub?: ReactNode; hideTags?: boolean }) {
  const me = useMe();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(job.title);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    const v = title.trim();
    if (!v) return setErr(t('job.titleEmpty'));
    setBusy(true);
    setErr(null);
    try {
      const j = await calls.patchJob(job.id, { title: v });
      onChange(j);
      setEditing(false);
      toast(t('job.titleSaved'));
    } catch (e) {
      setErr(e instanceof FieldError ? e.message : t('common.notSaved'));
    }
    setBusy(false);
  };

  return (
    <div className="head" style={{ marginBottom: 10 }}>
      <div className="grow" style={{ minWidth: 0 }}>
        <Link className="crumb" to="/jobs">
          <Icon name="back" />
          {t('nav.jobs')}
        </Link>
        {editing ? (
          <form
            className="title-edit"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label className="sr" htmlFor="job-title">
              {t('job.title')}
            </label>
            <input id="job-title" className={`input h1-input${err ? ' bad' : ''}`} value={title} maxLength={TITLE_MAX} autoFocus onChange={(e) => (setTitle(e.target.value), setErr(null))} onKeyDown={(e) => e.key === 'Escape' && (setEditing(false), setTitle(job.title), setErr(null))} />
            <button className="btn primary small" disabled={busy}>
              {t('common.save')}
            </button>
            <button type="button" className="btn small ghost" onClick={() => (setEditing(false), setTitle(job.title), setErr(null))}>
              {t('common.cancel')}
            </button>
            <span className="hint">{t('job.titleCount', { n: title.length, max: TITLE_MAX })}</span>
            {err && (
              <div className="field-msg bad" role="alert" style={{ flexBasis: '100%' }}>
                {err}
              </div>
            )}
          </form>
        ) : (
          <div className="title-row">
            <h1 className="clip">{job.title}</h1>
            <button className="btn small ghost icon" onClick={() => (setTitle(job.title), setEditing(true))} aria-label={t('job.editTitle')} title={t('job.editTitle')}>
              <Icon name="edit" />
            </button>
          </div>
        )}
        <p className="muted clip">
          {job.unit.name}
          {jobRefText(job, me.client.job_ref?.label) ? `, ${jobRefText(job, me.client.job_ref?.label)}` : ''}
          {job.level ? `, ${job.level}` : ''}
          {job.place ? `, ${job.place}` : ''}
          {sub}
        </p>
        <details className="job-status">
          <summary>{t('posting.status')} · {t(job.status === 'confirmed' ? 'posting.open' : job.status === 'closed' ? 'jobs.state.closed' : 'posting.draft')}</summary>
          <p>{t(job.status === 'confirmed' ? 'posting.openHelp' : job.status === 'closed' ? 'posting.closedHelp' : 'posting.draftHelp')}</p>
          <p>{t('posting.boards')}</p>
          <Link to="/modules">{t('mod.view')}</Link>
        </details>
        {!hideTags && <JobTags job={job} onChange={onChange} />}
      </div>
      {children}
    </div>
  );
}

/** Tags and notes of a job, with their dialogs. Under the meta line on the draft page; behind "Job criteria" on the list. */
export function JobTags({ job, onChange }: { job: Job; onChange: (j: Job) => void }) {
  const [tagging, setTagging] = useState(false);
  const [noting, setNoting] = useState(false);
  return (
    <>
        <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
          {job.tags.map((x) => (
            <span key={x.id} className="chip on">
              {x.name}
            </span>
          ))}
          <button className="btn small ghost" onClick={() => setTagging(true)} aria-label={t('job.tagsEdit')}>
            <Icon name="tag" />
            {t('act.tag')}
          </button>
          <button className="btn small ghost" onClick={() => setNoting(true)} aria-label={t('job.notesOpen')}>
            <Icon name="note" />
            {job.note_count > 0 ? t('notes.btnN', { n: job.note_count }) : t('notes.btn')}
          </button>
        </div>
        {tagging && (
          <TagsDialog
            kind="jobs"
            id={job.id}
            name={job.title}
            initial={job.tags}
            unitId={job.unit.id}
            onClose={() => setTagging(false)}
            onSaved={(items) => {
              setTagging(false);
              onChange({ ...job, tags: items });
            }}
          />
        )}
        {noting && <NotesDialog kind="job" id={job.id} name={job.title} unitId={job.unit.id} onClose={() => setNoting(false)} onChanged={(n) => onChange({ ...job, note_count: n })} />}
    </>
  );
}

/** The full job description, read in the page and editable. */
export function JobText({ job, onChange, open: startOpen }: { job: Job; onChange: (j: Job) => void; open?: boolean }) {
  const text = descOf(job);
  const [open, setOpen] = useState(!!startOpen);
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(text || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const j = await calls.patchJob(job.id, { description: v });
      onChange(j);
      const kept = descOf(j);
      if (kept === null || kept.trim() !== v.trim()) {
        // The server answered without the change: say so beside the field, keep the typed text.
        setMsg({ bad: true, text: t('job.descNotKept') });
      } else {
        setEditing(false);
        setMsg({ bad: false, text: job.status === 'draft' ? t('job.descSavedDraft') : t('job.descSaved') });
      }
    } catch (e) {
      setMsg({ bad: true, text: e instanceof FieldError ? e.message : t('common.notSaved') });
    }
    setBusy(false);
  };

  return (
    <section className={`panel jobtext${open ? ' open' : ''}`} aria-label={t('job.desc')}>
      <header>
        <button className="jobtext-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <h2>{t('job.desc')}</h2>
          {!open && <span className="hint clip">{text ? text.replace(/\s+/g, ' ').slice(0, 140) : t('job.descNone')}</span>}
        </button>
        {open && !editing && (
          <button className="btn small" onClick={() => (setV(text || ''), setEditing(true), setMsg(null))}>
            {t('common.edit')}
          </button>
        )}
      </header>
      {open &&
        (editing ? (
          <div className="jobtext-body">
            <label className="sr" htmlFor="job-desc">
              {t('job.desc')}
            </label>
            <textarea id="job-desc" className={`input${msg?.bad ? ' bad' : ''}`} rows={14} value={v} maxLength={DESC_MAX} onChange={(e) => (setV(e.target.value), setMsg(null))} />
            {msg && (
              <div className={`field-msg${msg.bad ? ' bad' : ''}`} role={msg.bad ? 'alert' : 'status'}>
                {msg.text}
              </div>
            )}
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn primary small" onClick={save} disabled={busy}>
                {t('common.save')}
              </button>
              <button className="btn small ghost" onClick={() => (setEditing(false), setMsg(null))}>
                {t('common.cancel')}
              </button>
              <span className="hint">{job.status === 'draft' ? t('job.descHintDraft') : t('job.descHintConfirmed')}</span>
            </div>
          </div>
        ) : (
          <div className="jobtext-body">
            {msg && !msg.bad && (
              <div className="field-msg" role="status">
                {msg.text}
              </div>
            )}
            {text ? <div className="jobtext-read">{text}</div> : <p className="hint">{t('job.descNoneLong')}</p>}
          </div>
        ))}
    </section>
  );
}
