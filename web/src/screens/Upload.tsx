import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMe } from '../session';
import { api, HttpError } from '../api/client';
import type { Run } from '../api/types';
import { Empty, Failed, Loading, mb, toast, useLoad } from '../ui/kit';
import { t, tn } from '../i18n';
import { Steps } from '../ui/Progress';
import { ImportPanel } from './upload/ImportPanel';
import './upload/upload.css';
import { Icon } from '../ui/Icon';

// Add CVs (Owner 2, intake): drop or choose files, or pull them from an import source, then land on the job's list with the reading line.
// One primary, "Upload N files", at the end of the files panel. The browser sends 4 files at once (api.md, runs).

const MB = 1024 * 1024;
const OK_TYPES = /\.(pdf|docx?|zip)$/i;

type Sent = { name: string; size: number; file: File; state: 'waiting' | 'sending' | 'accepted' | 'refused' | 'busy'; msg?: string };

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
  const [toClose, setToClose] = useState<Run | null>(null);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);

  if (job.error) return <div className="page"><Failed error={job.error} retry={job.reload} back={{ to: '/jobs', label: t('nav.jobs') }} /></div>;
  if (!job.data) return <div className="page"><Loading /></div>;
  const j = job.data;

  const add = (list: FileList | null) => {
    if (!list || !list.length) return;
    const now = Array.from(list);
    setFiles((f) => [...f, ...now.filter((x) => !f.some((y) => y.name === x.name && y.size === x.size))]);
    setError(null);
    if (input.current) input.current.value = '';
  };
  const drop = (i: number) => setFiles((f) => f.filter((_, k) => k !== i));
  const tooBig = lim ? files.filter((f) => f.size > lim.request_mb * MB) : [];
  const bigCv = lim ? files.filter((f) => !/\.zip$/i.test(f.name) && f.size > lim.file_mb * MB && f.size <= lim.request_mb * MB) : [];
  const wrong = files.filter((f) => !OK_TYPES.test(f.name));
  const size = files.reduce((s, f) => s + f.size, 0);
  const rowNote = (f: File) =>
    !OK_TYPES.test(f.name) ? t('up.skipType') : lim && f.size > lim.request_mb * MB ? t('up.overMb', { mb: lim.request_mb }) : lim && !/\.zip$/i.test(f.name) && f.size > lim.file_mb * MB ? t('up.overMb', { mb: lim.file_mb }) : '';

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
        setError(tn('up.busyFiles', wait.length));
        return;
      }
      setFiles([]);
      toast(bad.length ? t('up.toastSome', { ok, bad: bad.length }) : tn('up.toast', ok));
      nav(`/jobs/${j.id}`, { state: { expect: ok } });
    } catch (e) {
      // 503 busy: the files are in and wait to be read; one click finishes.
      setToClose(r);
      setError(e instanceof HttpError && e.code === 'busy' ? t('up.busyClose') : e instanceof HttpError && e.status < 500 ? e.message : t('up.didNotStart'));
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
            await api.sendFile(r.id, files[i]);
            list[i] = { ...list[i], state: 'accepted' };
          } catch (e) {
            list[i] = e instanceof HttpError && e.code === 'busy' ? { ...list[i], state: 'busy' } : { ...list[i], state: 'refused', msg: e instanceof HttpError ? e.message : t('up.notSent') };
          }
          setSent([...list]);
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      await finishRun(r, list);
    } catch (e) {
      // 503 busy on the first call: nothing was made, the files stay chosen.
      setSent(null);
      setError(e instanceof HttpError && e.code === 'busy' ? t('up.busy') : e instanceof HttpError && e.status < 500 ? e.message : t('up.didNotStart'));
    }
    setBusy(false);
  };

  const done = sent?.filter((s) => s.state !== 'waiting' && s.state !== 'sending').length || 0;
  const shown: { name: string; size: number; state?: Sent['state']; msg?: string; note: string }[] = sent
    ? sent.map((s) => ({ name: s.name, size: s.size, state: s.state, msg: s.msg, note: '' }))
    : files.map((f) => ({ name: f.name, size: f.size, note: rowNote(f) }));
  const label = busy ? t('up.sending', { done, total: files.length }) : toClose ? t('up.closeAgain') : error && files.length ? t('up.tryAgain') : files.length ? tn('up.send', files.length - wrong.length || files.length) : t('up.send');

  return (
    <div className="page up">
      <div className="head">
        <div className="grow">
          <Link className="crumb" to={`/jobs/${j.id}`}>
            <Icon name="back" />
            <span className="up-crumb">{j.title}</span>
          </Link>
          <h1>{t('up.h1')}</h1>
        </div>
      </div>
      {j.status === 'confirmed' && <Steps now={2} />}
      {j.status !== 'confirmed' ? (
        <Empty
          icon="criteria"
          title={t('up.notConfirmed')}
          action={
            <Link className="btn primary" to={`/jobs/${j.id}`}>
              <Icon name="criteria" />
              {t('up.confirmFirst')}
            </Link>
          }
        >
          {t('up.notConfirmedLong')}
        </Empty>
      ) : (
        <div className="up-wrap">
        <div className="up-grid">
          <section className="panel up-main" aria-label={t('up.h1')}>
            <div
              className={`up-drop${over ? ' over' : ''}${tried && !files.length ? ' bad' : ''}${files.length ? ' small' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                if (!busy) add(e.dataTransfer.files);
              }}
            >
              <input ref={input} id="cvfiles" type="file" multiple accept=".pdf,.doc,.docx,.zip" className="sr" onChange={(e) => add(e.target.files)} disabled={busy} />
              <span className="up-ico" aria-hidden="true">
                <Icon name="upload" size={files.length ? 18 : 24} />
              </span>
              <span className="up-say">
                <b>{files.length ? t('up.dropMore') : t('up.dropHere')}</b>
                <span className="hint" title={lim ? t('up.limits', { file: lim.file_mb, zip: lim.zip_mb }) : undefined}>
                  {t('up.types')}
                </span>
              </span>
              <label htmlFor="cvfiles" className={`btn${busy ? ' is-off' : ''}`} aria-disabled={busy}>
                <Icon name="plus" />
                {files.length ? t('up.chooseMore') : t('up.choose')}
              </label>
            </div>
            {tried && !files.length && <div className="field-msg bad up-msg">{t('up.needFiles')}</div>}

            {shown.length > 0 && (
              <div className="up-files">
                <div className="up-files-head">
                  <span className="num">{tn('up.files', files.length, { size: mb(size) })}</span>
                  {!busy && !sent && (
                    <button type="button" className="linkbtn" onClick={() => (setFiles([]), setTried(false), setError(null))}>
                      {t('up.clear')}
                    </button>
                  )}
                </div>
                <ul aria-live="polite">
                  {shown.map((s, i) => (
                    <li key={`${s.name}-${i}`} className={s.state ? `is-${s.state}` : s.note ? 'is-skip' : undefined}>
                      <Icon name="doc" />
                      <span className="up-fname">{s.name}</span>
                      <span className="up-fsize num">{mb(s.size)}</span>
                      {s.state ? (
                        <span className="up-fstate" title={s.msg}>
                          {t(`up.state.${s.state}`)}
                          {s.msg && <span className="up-why">{s.msg}</span>}
                        </span>
                      ) : (
                        <span className="up-fstate">
                          {s.note && <span className="up-why">{s.note}</span>}
                          <button type="button" className="btn small ghost icon" onClick={() => drop(i)} aria-label={t('up.remove', { name: s.name })} title={t('up.remove', { name: s.name })}>
                            <Icon name="close" />
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {tooBig.length > 0 && <div className="field-msg bad up-msg">{tn('up.tooBig', tooBig.length, { mb: lim?.request_mb ?? 0 })}</div>}
            {bigCv.length > 0 && lim && <div className="field-msg up-msg">{tn('up.bigCv', bigCv.length, { mb: lim.file_mb })}</div>}
            {wrong.length > 0 && <div className="field-msg up-msg">{tn('up.wrong', wrong.length)}</div>}

            <div className="intake-bar">
              {error ? (
                <p className="intake-note bad" role="alert">
                  {error}
                </p>
              ) : (
                <p className="intake-note" role="status">{busy ? t('up.keepOpen') : files.length || toClose ? t('up.after') : t('up.chooseFirst')}</p>
              )}
              <div className="intake-acts">
                <Link className="btn ghost" to={`/jobs/${j.id}`}>
                  {t('up.cancel')}
                </Link>
                <button className="btn primary" data-testid="upload-submit" onClick={submit} disabled={busy || tooBig.length > 0 || (!files.length && !toClose)}>
                  <Icon name="upload" />
                  {label}
                </button>
              </div>
            </div>
          </section>
          <ImportPanel jobId={j.id} off={busy} />
        </div>
        </div>
      )}
    </div>
  );
}
