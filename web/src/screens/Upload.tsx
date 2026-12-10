import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMe } from '../session';
import { api, HttpError } from '../api/client';
import type { Run } from '../api/types';
import { Failed, Loading, mb, toast, useLoad } from '../ui/kit';
import { t, tn } from '../i18n';
import { JobSteps } from './job/steps';
import { ImportPanel } from './upload/ImportPanel';
import './upload/upload.css';
import { Icon } from '../ui/Icon';

const MB = 1024 * 1024;
const OK_TYPES = /\.(pdf|docx?|zip)$/i;

type Sent = { name: string; size: number; file: File; state: 'waiting' | 'sending' | 'accepted' | 'refused' | 'busy'; msg?: string; ms?: number };

// The chosen files outlive a language switch (it remounts the app), per job.
const kept: Record<string, File[]> = {};

export function Upload() {
  const { id = '' } = useParams();
  const lim = useMe().client.upload_limits; // the server's numbers; none sent: nothing is checked here
  const job = useLoad(() => api.job(id), [id]);
  const [files, setFilesState] = useState<File[]>(kept[id] || []);
  const setFiles = (f: File[] | ((p: File[]) => File[])) => setFilesState((p) => (kept[id] = typeof f === 'function' ? f(p) : f));
  const [over, setOver] = useState(false);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<Sent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [readingN, setReadingN] = useState(0);
  const [toClose, setToClose] = useState<Run | null>(null);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);

  if (job.error) return <div className="page"><Failed error={job.error} retry={job.reload} /></div>;
  if (!job.data) return <div className="page"><Loading /></div>;
  const j = job.data;

  const add = (list: FileList | null) => {
    if (!list) return;
    setFiles((f) => [...f, ...Array.from(list)]);
  };
  const tooBig = lim ? files.filter((f) => f.size > lim.request_mb * MB) : [];
  const bigCv = lim ? files.filter((f) => !/\.zip$/i.test(f.name) && f.size > lim.file_mb * MB && f.size <= lim.request_mb * MB) : [];
  const wrong = files.filter((f) => !OK_TYPES.test(f.name));
  const size = files.reduce((s, f) => s + f.size, 0);

  const finishRun = async (r: Run, list: Sent[]) => {
    try {
      await api.closeRun(r.id);
      setToClose(null);
      const ok = list.filter((s) => s.state === 'accepted').length;
      const bad = list.filter((s) => s.state === 'refused');
      const wait = list.filter((s) => s.state === 'busy');
      if (wait.length) {
        // The server was busy for some files: they stay chosen, one click sends them again.
        setFiles(wait.map((w) => w.file));
        setSent(null);
        setTried(false);
        setError(tn('up.busyFiles', wait.length, { list: wait.map((w) => w.name).join('; ') }));
        return;
      }
      setFiles([]);
      setReadingN(0);
      toast(bad.length ? t('up.toastSome', { ok, bad: bad.length, list: bad.map((b) => `${b.name} (${b.msg})`).join('; ') }) : tn('up.toast', ok));
      nav(`/jobs/${j.id}`, { state: { expect: ok } });
    } catch (e) {
      // 503 busy: the files are in, the batch is open; one click closes it.
      setToClose(r);
      setError(e instanceof HttpError && e.code === 'busy' ? t('up.busyClose') : e instanceof HttpError ? e.message : t('up.didNotStart'));
    }
  };

  const submit = async () => {
    if (toClose && sent) {
      setBusy(true);
      setError(null);
      await finishRun(toClose, sent);
      return setBusy(false);
    }
    setTried(true);
    if (!files.length || tooBig.length) return;
    setBusy(true);
    setError(null);
    // Show the status at once; the server's numbers replace it when the files are in.
    setReadingN(files.length);
    toast(tn('up.toast', files.length));
    let list: Sent[] = [];
    try {
      const r = await api.startRun({ job_id: j.id, kind: 'upload' });
      list = files.map((f) => ({ name: f.name, size: f.size, file: f, state: 'waiting' }));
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
            list[i] = e instanceof HttpError && e.code === 'busy' ? { ...list[i], state: 'busy' } : { ...list[i], state: 'refused', msg: e instanceof HttpError ? e.message : t('up.notSent') };
          }
          setSent([...list]);
        }
      };
      // The browser sends 4 files at once (api.md, runs).
      await Promise.all([worker(), worker(), worker(), worker()]);
      await finishRun(r, list);
    } catch (e) {
      // 503 busy on the first call: nothing was made, the files stay chosen.
      setError(e instanceof HttpError && e.code === 'busy' ? t('up.busy') : e instanceof HttpError ? e.message : t('up.didNotStart'));
    }
    setBusy(false);
  };

  const accepted = sent?.filter((s) => s.state === 'accepted').length || 0;

  return (
    <div className="page" style={{ maxWidth: 1080 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to={`/jobs/${j.id}`}>
            <Icon name="back" />
            {j.title}
          </Link>
          <h1>{t('up.h1')}</h1>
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
            <span className="drop-ico" aria-hidden="true">
              <Icon name="upload" size={22} />
            </span>
            <label htmlFor="cvfiles" className="btn">
              {t('up.choose')}
            </label>
            <span className={files.length ? '' : 'hint'} title={lim ? t('up.limits', { file: lim.file_mb, zip: lim.zip_mb }) : undefined}>
              {files.length ? tn('up.files', files.length, { size: mb(size) }) : t('up.dropPlain')}
            </span>
            {files.length > 0 && !busy && (
              <button className="linkbtn" style={{ marginLeft: 'auto' }} onClick={() => setFiles([])}>
                {t('up.clear')}
              </button>
            )}
          </div>
          {tried && !files.length && <div className="field-msg bad">{t('up.needFiles')}</div>}
          {tooBig.length > 0 && <div className="field-msg bad">
            {t('up.tooBig', { names: tooBig.map((f) => f.name).join(', '), mb: lim?.request_mb ?? 0 })}{' '}
            <button className="linkbtn" disabled={busy} onClick={() => setFiles(f => f.filter(file => !tooBig.includes(file)))}>
              {t('up.skipOversized')}
            </button>
          </div>}
          {bigCv.length > 0 && lim && <div className="field-msg">{tn('up.bigCv', bigCv.length, { mb: lim.file_mb })}</div>}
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
          {busy && readingN > 0 && !error && (
            <p className="readline-text" role="status">
              {tn('up.reading', readingN)}
            </p>
          )}
          {error && (
            <div className="notice bad" role="alert">
              {error}
            </div>
          )}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <p className="hint grow" style={{ margin: 0 }}>
              {!files.length && !toClose ? t('up.chooseFirst') : busy ? t('up.stay') : t('up.after')}
            </p>
            <Link className="btn ghost" to={`/jobs/${j.id}`}>
              {t('up.cancel')}
            </Link>
            <button className="btn primary" data-testid="upload-submit" onClick={submit} disabled={busy || tooBig.length > 0 || (!files.length && !toClose)}>
              <Icon name="upload" />
              {busy ? t('up.sending', { done: accepted, total: files.length }) : toClose ? t('up.closeAgain') : error && files.length ? t('up.tryAgain') : files.length ? tn('up.send', files.length) : t('up.send')}
            </button>
          </div>
        </div>
        <ImportPanel jobId={j.id} />
        </div>
      )}
    </div>
  );
}
