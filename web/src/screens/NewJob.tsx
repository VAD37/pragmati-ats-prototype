import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import { calls, FieldError } from '../api/calls';
import { makeJobAsking, type ConfirmNeeded } from '../api/modules';
import type { NewJob as NewJobBody, Template } from '../api/types';
import { useMe } from '../session';
import { store } from '../ui/store';
import { Dialog, toast, useLoad } from '../ui/kit';
import { t, tn } from '../i18n';
import { unitLabel, unitTree } from '../ui/brand';
import { markNew } from './job/steps';
import { Steps } from '../ui/Progress';
import { Icon } from '../ui/Icon';
import './newjob.css';

// New job (Owner 2, intake). The order a recruiter thinks in: who it is for, what the client sent, what to call it.
// The client's job text comes first: paste it (or a file) and the AI drafts the criteria; a saved job brings its criteria ready.
// `client.job_ref` names the client's own reference (`label`): picked from GET /api/job-refs when `lookup`, else typed; required when `required`.
// One primary, "Create job", at the end of the form in the action bar that stays in view while the form is longer than the window.

type From = 'template' | 'text' | 'file';
type Field = 'ref' | 'unit' | 'title' | 'template' | 'text' | 'file';

// The shortest pasted text taken as a job description (agent-set; d995f05:.agents/decisions.md).
const MIN_TEXT = 40;

// The stored cap on a job title (AI contract), so the form stops there too.
export const TITLE_MAX = 80;

// The request field the server names (error.field), in this form's words, and the element that takes focus for each.
const FIELD_OF: Record<string, Field> = { external_ref: 'ref', unit_id: 'unit', title: 'title', template_id: 'template', text: 'text', file: 'file' };
const FOCUS_OF: Record<Field, string> = { ref: 'nj-ref', unit: 'nj-unit', title: 'nj-title', template: 'nj-tpl', text: 'nj-text', file: 'nj-file' };

/** Which field a refusal from the server is about: its `field` (api.md, errors). None: the message shows above the action bar. */
const fieldOf = (field?: string): Field | null => (field && FIELD_OF[field]) || null;

export function NewJob() {
  const me = useMe();
  const nav = useNavigate();
  const templates = useLoad(() => api.templates(), []);
  const ref = me.client.job_ref || null;
  const refRequired = !!ref?.required;
  const refList = !!ref?.lookup;
  const refItems = useLoad(() => (refList ? calls.jobRefs() : Promise.resolve({ items: [], total: 0 })), [refList]);
  const [from, setFrom] = useState<From>('text');
  const [tpl, setTpl] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  // The unit starts from the one used last on this machine (fewer clicks), or the only one.
  const unitKey = `lastUnit:${me.client.code}`;
  const [unit, setUnit] = useState(() => {
    if (me.units.length === 1) return me.units[0].id;
    const last = store.get(unitKey);
    return me.units.find((u) => u.id === last)?.id ?? '';
  });
  const [pos, setPos] = useState('');
  const [refText, setRefText] = useState('');
  // A client with a list may still type a reference by hand (the contract allows any text; its module may ask about it).
  const [byHand, setByHand] = useState(false);
  const [title, setTitle] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: Field | null; msg: string } | null>(null);
  const [tried, setTried] = useState(false);
  // A module asked before going on: its question, and the request to send again with `confirmed: true`.
  const [ask, setAsk] = useState<{ q: ConfirmNeeded; body: NewJobBody; file: File | null } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const tplList = templates.data?.items || [];
  const hasTemplates = tplList.length > 0;
  // No saved jobs (none kept, or the list did not load): back to the text.
  useEffect(() => {
    if (templates.data && !hasTemplates) setFrom((f) => (f === 'template' ? 'text' : f));
  }, [templates.data, hasTemplates]);
  const posList = refItems.data?.items || [];
  // A reference picked from the client's list: the unit comes with it.
  const fromList = refList && !byHand && (refRequired || posList.length > 0);
  // A reference typed as the client's system writes it; the unit is picked as usual.
  const typedRef = !!ref && (!refList || byHand);
  const label = ref?.label || '';
  const picked = fromList ? posList.find((p) => p.id === pos) : undefined;
  const unitId = picked ? picked.unit_id : unit;
  const chosen = tplList.find((x) => x.id === tpl);
  // What the job is made from, in the API's words: the last of the text, the file or a saved job the recruiter touched.
  const made: From = from;
  // The title starts from the picked position or the saved job; once the user types, it is theirs.
  const autoTitle = picked?.title || (made === 'template' ? chosen?.title : '') || '';
  const shownTitle = (titleEdited ? title : autoTitle).slice(0, TITLE_MAX);

  const missing = useMemo(() => {
    const m: Field[] = [];
    if (fromList && !pos) m.push('ref');
    if (typedRef && refRequired && !refText.trim()) m.push('ref');
    if (!fromList && !unitId) m.push('unit');
    if (made === 'template' && !tpl) m.push('template');
    if (made === 'text' && text.trim().length < MIN_TEXT) m.push('text');
    if (made === 'file' && !file) m.push('file');
    return m;
  }, [fromList, typedRef, refRequired, refText, pos, unitId, made, tpl, text, file]);

  /** Sends the request. A module's question opens the dialog; anything else lands on the job or shows beside its field. */
  const send = async (body: NewJobBody, f: File | null) => {
    setBusy(true);
    try {
      const r = await makeJobAsking(body);
      if ('ask' in r) {
        setAsk({ q: r.ask, body, file: f });
        setBusy(false);
        return;
      }
      const job = r.job;
      if (body.made_from === 'file' && f) await api.jobFile(job.id, f);
      if (me.units.length > 1) store.set(unitKey, body.unit_id);
      markNew(job.id);
      toast(t('nj.made', { title: job.title }));
      nav(`/jobs/${job.id}`);
    } catch (e) {
      // Keep everything the user entered; show the message beside the field it is about.
      const named = e instanceof FieldError ? e.field : undefined;
      const sure = e instanceof HttpError && e.status < 500;
      setError({ field: sure ? fieldOf(named) : null, msg: sure ? e.message : t('nj.notSaved') });
      setBusy(false);
    }
  };

  /** Makes the job from what the form holds. The pick lists only pick; "Create job" is the one primary. */
  const make = async () => {
    setTried(true);
    setError(null);
    if (missing.length) {
      document.getElementById(FOCUS_OF[missing[0]])?.focus();
      return;
    }
    await send(
      {
        made_from: made,
        template_id: made === 'template' ? tpl : undefined,
        text: made === 'text' ? text : undefined,
        unit_id: unitId,
        external_ref: picked?.id || (typedRef ? refText.trim() || undefined : undefined),
        title: shownTitle.trim() || undefined,
      },
      file,
    );
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void make();
  };
  // "Pick another": back to the form with the field the module asked about open to change.
  const pickAnother = () => {
    const field = ask?.q.field;
    setAsk(null);
    if (field === 'external_ref') {
      setPos('');
      setRefText('');
    }
    setTimeout(() => document.getElementById(field === 'unit_id' ? 'nj-unit' : 'nj-ref')?.focus(), 0);
  };

  const bad = (k: Field) => (tried && missing.includes(k)) || error?.field === k;
  const errFor = (k: Field, fallback: string) =>
    error?.field === k ? (
      <div className="field-msg bad" role="alert">
        {error.msg}
      </div>
    ) : tried && missing.includes(k) ? (
      <div className="field-msg bad">{fallback}</div>
    ) : null;
  const next = nextLine(made, chosen, !!picked);
  const tree = unitTree(me.units);
  // Typing the text sets a picked saved job aside, and picking one sets the text aside; both stay on screen.
  const typeText = (v: string) => (setText(v), setFrom('text'), setTpl(''), setError(null));
  const pickTpl = (id: string) => (setTpl(id), setFrom('template'), setError(null));
  const unpick = () => (setTpl(''), setFrom('text'));
  const payNote = (
    <span className="field-msg nj-pay">
      <Icon name="lock" />
      {t('nj.payNote')}
    </span>
  );

  return (
    <div className="page nj">
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/jobs">
            <Icon name="back" />
            {t('nav.jobs')}
          </Link>
          <h1>{t('jobs.new')}</h1>
        </div>
      </div>
      <Steps now={0} />

      <form className="panel nj-form" onSubmit={submit} noValidate aria-busy={busy}>
        <div className="nj-body">
          {/* 1. Who it is for */}
          {!fromList && me.units.length > 1 && (
            <label className="field nj-narrow">
              <span>{unitLabel(me.units)}</span>
              <select id="nj-unit" className={`input${bad('unit') ? ' bad' : ''}`} value={unit} onChange={(e) => (setUnit(e.target.value), setError(null))}>
                <option value="">{t('nj.pickOne')}</option>
                {tree.map(({ top, under }) =>
                  under.length ? (
                    <optgroup key={top.id} label={top.name}>
                      <option value={top.id}>{top.name}</option>
                      {under.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={top.id} value={top.id}>
                      {top.name}
                    </option>
                  ),
                )}
              </select>
              {errFor('unit', t('nj.unitMissing'))}
            </label>
          )}
          {fromList && (
            <label className="field nj-narrow">
              <span>{label}</span>
              <select id="nj-ref" className={`input${bad('ref') ? ' bad' : ''}`} value={pos} onChange={(e) => (setPos(e.target.value), setError(null))}>
                <option value="">{t('nj.posPick')}</option>
                {posList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {[t('nj.posOption', { title: p.title, unit: me.units.find((u) => u.id === p.unit_id)?.name || '' }), p.detail].filter(Boolean).join('. ')}
                  </option>
                ))}
              </select>
              {errFor('ref', t('nj.posMissing', { label }))}
            </label>
          )}
          {typedRef && (
            <label className="field nj-narrow">
              <span>
                {label} {!refRequired && <i className="nj-opt">{t('nj.optional')}</i>}
              </span>
              <input id="nj-ref" className={`input${bad('ref') ? ' bad' : ''}`} value={refText} maxLength={80} onChange={(e) => (setRefText(e.target.value), setError(null))} />
              {errFor('ref', t('nj.refMissing', { label })) || <div className="field-msg">{t('nj.refHint')}</div>}
            </label>
          )}
          {refList && (
            <button
              type="button"
              className="linkbtn nj-switch"
              aria-pressed={byHand}
              onClick={() => {
                setByHand(!byHand);
                setPos('');
                setRefText('');
                setError(null);
              }}
            >
              {byHand ? t('nj.refFromList', { label }) : t('nj.refByHand', { label })}
            </button>
          )}
          {refItems.error && refList && <p className="field-msg bad">{t('nj.posDown', { label })}</p>}

          {/* 2. What the client sent: the job text (or its file) and, beside it, the saved jobs */}
          <div className={`nj-job${hasTemplates || (!templates.data && !templates.error) ? ' two' : ''}`}>
            <div className={`nj-textside${made === 'template' ? ' aside' : ''}`}>
              {from !== 'file' ? (
                <div className="field">
                  <label className="field-label" htmlFor="nj-text">
                    {t('nj.text')}
                  </label>
                  <textarea
                    id="nj-text"
                    className={`input nj-text${bad('text') ? ' bad' : ''}`}
                    rows={9}
                    value={text}
                    onChange={(e) => typeText(e.target.value)}
                    placeholder={t('nj.textPh')}
                  />
                  <div className="nj-under">
                    {errFor('text', t('nj.textMissing')) || payNote}
                    <button type="button" className="linkbtn" onClick={() => (setFrom('file'), setTpl(''))}>
                      <Icon name="upload" />
                      {t('nj.fileInstead')}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <span className="field-label">{t('nj.file')}</span>
                  <div className={`nj-file${bad('file') ? ' bad' : ''}`}>
                    <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" className="sr" id="nj-file" onChange={(e) => (setFile(e.target.files?.[0] || null), setFrom('file'), setTpl(''), setError(null))} />
                    <label htmlFor="nj-file" className="btn">
                      <Icon name="upload" />
                      {file ? t('nj.otherFile') : t('nj.chooseFile')}
                    </label>
                    <span className={file ? 'nj-fname' : 'hint'}>{file ? file.name : t('nj.fileHint')}</span>
                  </div>
                  <div className="nj-under">
                    {errFor('file', t('nj.fileMissing')) || payNote}
                    <button type="button" className="linkbtn" onClick={() => setFrom('text')}>
                      <Icon name="doc" />
                      {t('nj.textInstead')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {(hasTemplates || (!templates.data && !templates.error)) && (
              <div className="nj-tplside">
                <span className="field-label" id="nj-tpl-l">
                  {t('nj.orSaved')} {hasTemplates && <span className="nj-count num">{tplList.length}</span>}
                </span>
                {!templates.data && !templates.error ? (
                  <div className="nj-picks" aria-busy="true">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="tplcard skelcard">
                        <div className="skel" style={{ width: `${70 - i * 12}%` }} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="nj-picks" role="radiogroup" aria-labelledby="nj-tpl-l" id="nj-tpl" tabIndex={-1}>
                    {tplList.map((x, i) => (
                      // One button per saved job (role radio): one click picks it, a second click on the picked one lets go.
                      // One Tab stop for the group; the arrow keys move to the next job and pick it.
                      <button
                        key={x.id}
                        type="button"
                        role="radio"
                        aria-checked={tpl === x.id}
                        tabIndex={tpl === x.id || (!tpl && i === 0) ? 0 : -1}
                        className={`tplcard${tpl === x.id ? ' on' : ''}`}
                        onClick={() => (tpl === x.id ? unpick() : pickTpl(x.id))}
                        onKeyDown={(e) => {
                          const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
                          if (!d) return;
                          e.preventDefault();
                          const to = tplList[(i + d + tplList.length) % tplList.length];
                          pickTpl(to.id);
                          const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role=radio]');
                          radios?.[(i + d + tplList.length) % tplList.length]?.focus();
                        }}
                      >
                        <span className="tpl-dot" aria-hidden="true" />
                        <span className="tpl-main">
                          <b>{x.title}</b>
                          <span className="meta">
                            {x.level ? `${cap(x.level)} · ` : ''}
                            {tn('nj.critCount', x.criteria_count)}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {errFor('template', t('nj.tplMissing'))}
              </div>
            )}
            {templates.error && <p className="field-msg">{t('nj.tplDown')}</p>}
          </div>

          {/* 3. What to call it */}
          <label className="field nj-narrow">
            <span>
              {t('job.title')} {!autoTitle && <i className="nj-opt">{t('nj.optional')}</i>}
            </span>
            <input
              id="nj-title"
              className={`input${bad('title') ? ' bad' : ''}`}
              value={shownTitle}
              maxLength={TITLE_MAX}
              placeholder={made === 'text' ? t('nj.titlePhText') : made === 'file' ? t('nj.titlePhFile') : t('nj.titlePhTpl')}
              onChange={(e) => (setTitle(e.target.value), setTitleEdited(true), setError(null))}
            />
            {errFor('title', '') || (shownTitle.length > TITLE_MAX - 10 && <div className="field-msg">{t('job.titleCount', { n: shownTitle.length, max: TITLE_MAX })}</div>)}
          </label>
        </div>

        <div className="intake-bar">
          {error && !error.field ? (
            <p className="intake-note bad" role="alert">
              {error.msg}
            </p>
          ) : (
            <p className="intake-note" aria-live="polite">
              {next}
            </p>
          )}
          <div className="intake-acts">
            <Link className="btn ghost" to="/jobs">
              {t('common.cancel')}
            </Link>
            <button className="btn primary" data-testid="create-job" disabled={busy}>
              <Icon name="plus" />
              {busy ? t('nj.creating') : t('nj.create')}
            </button>
          </div>
        </div>
      </form>
      {ask && (
        <Dialog
          title={t('ask.title')}
          onClose={pickAnother}
          footer={
            <>
              <button className="btn" onClick={pickAnother}>
                {t('ask.back')}
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  const a = ask;
                  setAsk(null);
                  void send({ ...a.body, confirmed: true }, a.file);
                }}
              >
                {t('ask.go')}
              </button>
            </>
          }
        >
          <p>{ask.q.question}</p>
          <p className="hint" style={{ marginTop: 8 }}>
            {t('ask.note')}
          </p>
        </Dialog>
      )}
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function nextLine(made: 'template' | 'text' | 'file', tp: Template | undefined, hr: boolean) {
  const fill = hr ? `${t('nj.fills')} ` : '';
  if (made === 'template') return tp ? `${fill}${tn('nj.nextTpl', tp.criteria_count)}` : t('nj.nextPick');
  return `${fill}${t('nj.nextText')}`;
}
