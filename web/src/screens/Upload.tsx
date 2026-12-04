import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { Run } from '../api/types';
import { Failed, Loading, mb, useLoad } from '../ui/kit';
import { t, tn } from '../i18n';
import { JobSteps } from './job/steps';
import { ImportPanel } from './upload/ImportPanel';
import './upload/upload.css';

const MAX = 95 * 1024 * 1024;
const OK_TYPES = /\.(pdf|docx?|zip)$/i;

type Sent = { name: string; size: number; state: 'waiting' | 'sending' | 'accepted' | 'refused'; msg?: string; ms?: number };

// The chosen files outlive a language switch (it remounts the app), per job.
const kept: Record<string, File[]> = {};

export function Upload() {
  const { id = '' } = useParams();
  const job = useLoad(() => api.job(id), [id]);
  const [files, setFilesState] = useState<File[]>(kept[id] || []);
  const setFiles = (f: File[] | ((p: File[]) => File[])) => setFilesState((p) => (kept[id] = typeof f === 'function' ? f(p) : f));
  const [over, setOver] = useState(false);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<Sent[] | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  if (job.error) return <div className="page"><Failed error={job.error} retry={job.reload} /></div>;
  if (!job.data) return <div className="page"><Loading /></div>;
  const j = job.data;

  const add = (list: FileList | null) => {
    if (!list) return;
    setFiles((f) => [...f, ...Array.from(list)]);
  };
  const tooBig = files.filter((f) => f.size > MAX);
  const wrong = files.filter((f) => !OK_TYPES.test(f.name));
  const size = files.reduce((s, f) => s + f.size, 0);

  const submit = async () => {
    setTried(true);
    if (!files.length || tooBig.length) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.startRun({ job_id: j.id, kind: 'upload' });
      setRun(r);
      const list: Sent[] = files.map((f) => ({ name: f.name, size: f.size, state: 'waiting' }));
      setSent([...list]);
      let next = 0;
      const worker = async () => {
        while (next < files.length) {
          const i = next++;
          list[i] = { ...list[i], state: 'sending' };
          setSent([...list]);
          try {
            const a = await api.sendFile(r.id, files[i]);
            list[i] = { ...list[i], state: 'accepted', ms: a.accept_ms };
          } catch (e) {
            list[i] = { ...list[i], state: 'refused', msg: e instanceof HttpError ? e.message : t('up.notSent') };
          }
          setSent([...list]);
        }
      };
      // The browser sends 4 files at once (api.md, runs).
      await Promise.all([worker(), worker(), worker(), worker()]);
      setRun(await api.closeRun(r.id));
      kept[id] = [];
    } catch (e) {
      setError(e instanceof HttpError ? e.message : t('up.didNotStart'));
    }
    setBusy(false);
  };

  const accepted = sent?.filter((s) => s.state === 'accepted').length || 0;
  const refused = sent?.filter((s) => s.state === 'refused') || [];
  const finished = sent && !busy && run;
  const maxMs = Math.max(0, ...(sent || []).map((s) => s.ms || 0));

  if (finished) {
    return (
      <div className="page" style={{ maxWidth: 760 }}>
        <div className="head">
          <div className="grow">
            <Link className="crumb" to={`/jobs/${j.id}`}>
              {j.title}
            </Link>
            <h1>{tn('up.done', accepted)}</h1>
            <p className="muted">{t('up.doneLede', { ms: maxMs })}</p>
          </div>
        </div>
        <JobSteps now={3} />
        <div className="nextline" role="status">
          <span className="dot running" />
          <span>
            <b>{t('up.next')}</b> {t('up.nextBody')}
          </span>
        </div>
        {refused.length > 0 && (
          <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>
            {tn('up.refused', refused.length, { list: refused.map((r) => `${r.name} (${r.msg})`).join('; ') })}
          </div>
        )}
        <div className="row">
          <Link className="btn primary" to={`/jobs/${j.id}`}>
            {t('up.see')}
          </Link>
          <Link className="btn" to={`/runs/${run!.id}`}>
            {t('up.watch')}
          </Link>
          <button
            className="btn ghost"
            onClick={() => {
              setSent(null);
              setRun(null);
              setFiles([]);
              setTried(false);
            }}
          >
            {t('up.another')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ maxWidth: 1080 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to={`/jobs/${j.id}`}>
            {j.title}
          </Link>
          <h1>{t('up.h1')}</h1>
          <p className="muted">{t('up.lede')}</p>
        </div>
      </div>
      {j.status === 'confirmed' && <JobSteps now={2} />}
      {j.status !== 'confirmed' ? (
        <div className="notice warn">
          {t('up.notConfirmed')} <Link to={`/jobs/${j.id}`}>{t('up.confirmFirst')}</Link>
        </div>
      ) : (
        <div className="upload-grid">
        <div className="panel panel-pad stack">
          <div
            className={`drop${over ? ' over' : ''}${tried && !files.length ? ' bad' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              add(e.dataTransfer.files);
            }}
          >
            <input ref={input} id="cvfiles" type="file" multiple accept=".pdf,.doc,.docx,.zip" className="sr" onChange={(e) => add(e.target.files)} disabled={busy} />
            <label htmlFor="cvfiles" className="btn">
              {t('up.choose')}
            </label>
            <span className={files.length ? '' : 'hint'}>
              {files.length ? tn('up.files', files.length, { size: mb(size) }) : t('up.drop')}
            </span>
            {files.length > 0 && !busy && (
              <button className="linkbtn" style={{ marginLeft: 'auto' }} onClick={() => setFiles([])}>
                {t('up.clear')}
              </button>
            )}
          </div>
          {tried && !files.length && <div className="field-msg bad">{t('up.needFiles')}</div>}
          {tooBig.length > 0 && <div className="field-msg bad">{t('up.tooBig', { names: tooBig.map((f) => f.name).join(', ') })}</div>}
          {wrong.length > 0 && <div className="field-msg">{tn('up.wrong', wrong.length)}</div>}

          {sent && (
            <ul className="sent" aria-live="polite">
              {sent.map((s, i) => (
                <li key={i}>
                  <span className="clip grow">{s.name}</span>
                  <span className={`sent-state ${s.state}`}>{t(`up.state.${s.state}`)}</span>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <div className="notice bad" role="alert">
              {error}
            </div>
          )}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link className="btn ghost" to={`/jobs/${j.id}`}>
              {t('up.cancel')}
            </Link>
            <button className="btn primary" onClick={submit} disabled={busy || tooBig.length > 0}>
              {busy ? t('up.sending', { done: accepted, total: files.length }) : files.length ? tn('up.send', files.length) : t('up.send')}
            </button>
          </div>
        </div>
        <ImportPanel jobId={j.id} />
        </div>
      )}
    </div>
  );
}
