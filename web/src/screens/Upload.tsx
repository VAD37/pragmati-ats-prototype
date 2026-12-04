import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { Run } from '../api/types';
import { Failed, Loading, mb, plural, useLoad } from '../ui/kit';
import { JobSteps } from './job/steps';

const MAX = 95 * 1024 * 1024;
const OK_TYPES = /\.(pdf|docx?|zip)$/i;

type Sent = { name: string; size: number; state: 'waiting' | 'sending' | 'accepted' | 'refused'; msg?: string; ms?: number };

const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export function Upload() {
  const { id = '' } = useParams();
  const job = useLoad(() => api.job(id), [id]);
  const sources = useLoad(() => api.sources(), []);
  const [source, setSource] = useState('');
  const [consent, setConsent] = useState(localNow());
  const [files, setFiles] = useState<File[]>([]);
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
    if (!source || !consent || !files.length || tooBig.length) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.startRun({ job_id: j.id, source_id: source, consent_at: new Date(consent).toISOString(), kind: 'upload' });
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
            list[i] = { ...list[i], state: 'refused', msg: e instanceof HttpError ? e.message : 'Not sent. Try this file again.' };
          }
          setSent([...list]);
        }
      };
      // The browser sends 4 files at once (api.md, runs).
      await Promise.all([worker(), worker(), worker(), worker()]);
      setRun(await api.closeRun(r.id));
    } catch (e) {
      setError(e instanceof HttpError ? e.message : 'The upload did not start. Try again.');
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
            <h1>{plural(accepted, 'file')} accepted</h1>
            <p className="muted">
              Each was accepted in {maxMs} ms or less. They are being read and screened now. You can keep working.
            </p>
          </div>
        </div>
        <JobSteps now={3} />
        <div className="nextline" role="status">
          <span className="dot running" />
          <span>
            <b>Next: see who fits.</b> Each CV joins the job's list as soon as it is screened.
          </span>
        </div>
        {refused.length > 0 && (
          <div className="notice bad" role="alert" style={{ marginBottom: 12 }}>
            {plural(refused.length, 'file')} not accepted: {refused.map((r) => `${r.name} (${r.msg})`).join('; ')}
          </div>
        )}
        <div className="row">
          <Link className="btn primary" to={`/jobs/${j.id}`}>
            See who fits
          </Link>
          <Link className="btn" to={`/runs/${run!.id}`}>
            Watch this run
          </Link>
          <button
            className="btn ghost"
            onClick={() => {
              setSent(null);
              setRun(null);
              setFiles([]);
              setSource('');
              setTried(false);
            }}
          >
            Upload another batch
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to={`/jobs/${j.id}`}>
            {j.title}
          </Link>
          <h1>Upload CVs</h1>
          <p className="muted">One batch from one source. For another source, upload a second batch.</p>
        </div>
      </div>
      {j.status === 'confirmed' && <JobSteps now={2} />}
      {j.status !== 'confirmed' ? (
        <div className="notice warn">
          Screening starts after the criteria are confirmed. <Link to={`/jobs/${j.id}`}>Confirm them first.</Link>
        </div>
      ) : (
        <div className="panel panel-pad stack">
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <label className="field grow">
              <span>Where the CVs came from</span>
              <select className={`input${tried && !source ? ' bad' : ''}`} value={source} onChange={(e) => setSource(e.target.value)} disabled={busy}>
                <option value="">Pick a source</option>
                {(sources.data?.items || []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {tried && !source && <div className="field-msg bad">Pick the source of this batch.</div>}
            </label>
            <label className="field" style={{ width: 230 }}>
              <span>When the people agreed</span>
              <input className={`input${tried && !consent ? ' bad' : ''}`} type="datetime-local" value={consent} onChange={(e) => setConsent(e.target.value)} disabled={busy} />
              <div className="field-msg">Kept with each CV.</div>
            </label>
          </div>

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
              Choose files
            </label>
            <span className={files.length ? '' : 'hint'}>
              {files.length ? `${plural(files.length, 'file')}, ${mb(size)}` : 'Or drop CVs here: PDF, Word, or a ZIP of them. 95 MB at most per file.'}
            </span>
            {files.length > 0 && !busy && (
              <button className="linkbtn" style={{ marginLeft: 'auto' }} onClick={() => setFiles([])}>
                Clear
              </button>
            )}
          </div>
          {tried && !files.length && <div className="field-msg bad">Choose the CV files or a ZIP.</div>}
          {tooBig.length > 0 && <div className="field-msg bad">{tooBig.map((f) => f.name).join(', ')}: over 95 MB. Split it and upload the parts in this batch.</div>}
          {wrong.length > 0 && <div className="field-msg">{plural(wrong.length, 'file')} not PDF, Word or ZIP. They will be listed as refused, and the rest go on.</div>}

          {sent && (
            <ul className="sent" aria-live="polite">
              {sent.map((s, i) => (
                <li key={i}>
                  <span className="clip grow">{s.name}</span>
                  <span className={`sent-state ${s.state}`}>{s.state === 'waiting' ? 'Waiting' : s.state === 'sending' ? 'Sending' : s.state === 'accepted' ? 'Accepted' : 'Not accepted'}</span>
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
              Cancel
            </Link>
            <button className="btn primary" onClick={submit} disabled={busy || tooBig.length > 0}>
              {busy ? `Sending ${accepted} of ${files.length}` : files.length ? `Upload ${plural(files.length, 'file')}` : 'Upload'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
