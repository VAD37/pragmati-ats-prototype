import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { RunItem } from '../api/types';
import { canWrite, useMe } from '../session';
import { Dialog, Empty, Failed, KIND_LABEL, Loading, Pager, RunDot, Show, Track, ago, duration, mb, plural, toast, usdSmall, useLoad, usePoll, when } from '../ui/kit';
import { runTitle } from './Runs';

const STAGE_WORD: Record<string, string> = { receiving: 'Waiting', received: 'Waiting to be read', read: 'Read', identity_hidden: 'Identity hidden', screened: 'Screened', done: 'Done' };

export function RunPage() {
  const { id = '' } = useParams();
  const me = useMe();
  const [stopping, setStopping] = useState(false);
  const [view, setView] = useState<'all' | 'problem'>('all');
  const [offset, setOffset] = useState(0);
  const run = useLoad(() => api.run(id), [id]);
  const items = useLoad(() => api.runItems(id, { outcome: view === 'problem' ? 'problem' : undefined, limit: 50, offset }), [id, view, offset]);
  const running = run.data?.status === 'running';
  usePoll(running, 4000, () => {
    api.run(id).then(run.set, () => {});
    api.runItems(id, { outcome: view === 'problem' ? 'problem' : undefined, limit: 50, offset }).then(items.set, () => {});
  });

  const stop = async () => {
    try {
      run.set(await api.stopRun(id));
      items.reload();
      toast('Run stopped. Files already being read will finish.');
    } catch (e) {
      toast(e instanceof HttpError ? e.message : 'The run did not stop. Try again.');
    }
    setStopping(false);
  };

  if (run.error) return <div className="page"><Failed error={run.error} retry={run.reload} back={{ to: '/runs', label: 'Back to runs' }} /></div>;
  if (!run.data) return <div className="page"><Loading /></div>;
  const r = run.data;
  const problems = r.failed + r.skipped;

  return (
    <div className="page wide" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/runs">
            Runs
          </Link>
          <h1 className="clip">{runTitle(r)}</h1>
          <p className="muted">
            {KIND_LABEL[r.kind]}
            {r.source ? ` from ${r.source.name}` : ''}, started by {r.by.name} {ago(r.started_at)} ({when(r.started_at)})
          </p>
        </div>
        <RunDot status={r.status} />
        {running && r.kind === 'upload' && canWrite(me) && (
          <button className="btn" onClick={() => setStopping(true)}>
            Stop the run
          </button>
        )}
        {r.job && (
          <Link className="btn" to={`/jobs/${r.job.id}`}>
            Open the job
          </Link>
        )}
      </div>

      <Track run={r} />
      <div className="facts">
        <div>
          <span className="l">Files</span>
          <span className="n num">{r.total}</span>
        </div>
        <div>
          <span className="l">Repeats skipped</span>
          <span className="n num">{r.skipped}</span>
        </div>
        <div>
          <span className="l">Failed</span>
          <span className={`n num${r.failed ? ' miss' : ''}`}>{r.failed}</span>
        </div>
        <div>
          <span className="l">AI calls</span>
          <span className="n num">{r.ai_calls}</span>
        </div>
        <div>
          <span className="l">AI cost</span>
          <span className="n num">{usdSmall(r.cost_usd)}</span>
        </div>
        <div>
          <span className="l">Time</span>
          <span className="n num">{r.ended_at ? duration(r.started_at, r.ended_at) : 'Running'}</span>
        </div>
      </div>
      {running && <p className="hint" style={{ marginBottom: 10 }}>You can leave this page. The run carries on.</p>}
      {r.status === 'failed' && (
        <div className="notice bad" style={{ marginBottom: 10 }}>
          This run stopped before the end. {plural(r.stages.done, 'item')} finished and are kept. Start it again to finish the rest.
        </div>
      )}

      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">Files</h2>
        <div className="seg" role="group" aria-label="Show">
          <button aria-pressed={view === 'all'} onClick={() => (setView('all'), setOffset(0))}>
            All
          </button>
          <button aria-pressed={view === 'problem'} onClick={() => (setView('problem'), setOffset(0))}>
            Problems ({problems})
          </button>
        </div>
      </div>
      <Show load={items} empty={(d) => (d.items.length ? null : <Empty title={view === 'problem' ? 'No problems in this run.' : 'No files in this run.'}>{view === 'problem' ? 'Every file was read.' : r.kind === 'upload' ? 'Files show here as they arrive.' : 'This kind of run has no files.'}</Empty>)}>
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t">
                <thead>
                  <tr>
                    <th className="r">#</th>
                    <th>File</th>
                    <th className="r">Size</th>
                    <th className="r">Pages</th>
                    <th>Where it is</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((it) => (
                    <tr key={it.no}>
                      <td className="r num hint">{it.no}</td>
                      <td style={{ maxWidth: 320 }} className="clip">
                        {it.cv?.file_name || 'Unnamed file'}
                      </td>
                      <td className="r num">{it.bytes_size ? mb(it.bytes_size) : '0 KB'}</td>
                      <td className="r num">{it.pages ?? ''}</td>
                      <td className="nowrap">
                        {it.outcome === 'failed' ? (
                          <span className="miss">Failed</span>
                        ) : it.outcome === 'refused' ? (
                          <span className="miss">Refused</span>
                        ) : it.outcome === 'skipped_duplicate' ? (
                          <span className="muted">Skipped, a repeat</span>
                        ) : it.outcome === 'already_held' ? (
                          <span className="muted">Already held, linked</span>
                        ) : (
                          STAGE_WORD[it.stage]
                        )}
                      </td>
                      <td className="muted">
                        {it.message || ''}
                        {it.fail_code === 'no_name_found' && it.cv?.person_id && canWrite(me) && <NameFix item={it} onSaved={() => items.reload()} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager total={d.total} offset={offset} limit={50} onPage={setOffset} />
          </>
        )}
      </Show>
      {stopping && (
        <Dialog
          title="Stop this run?"
          onClose={() => setStopping(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setStopping(false)}>
                Keep it running
              </button>
              <button className="btn danger" onClick={stop}>
                Stop the run
              </button>
            </>
          }
        >
          <p>Files already being read will finish. The rest are dropped and listed as failed. Upload them again in a new batch.</p>
        </Dialog>
      )}
    </div>
  );
}

function NameFix({ item, onSaved }: { item: RunItem; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="row"
      style={{ marginTop: 6 }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return;
        setBusy(true);
        try {
          await api.setPersonName(item.cv!.person_id!, name.trim());
          toast('Name saved. This CV is being read again.');
          onSaved();
        } catch (er) {
          toast(er instanceof HttpError ? er.message : 'Not saved. Try again.');
          setBusy(false);
        }
      }}
    >
      <input className="input" style={{ width: 220, height: 30 }} placeholder="Full name as in the CV" aria-label={`Name in ${item.cv?.file_name}`} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn small primary" disabled={busy || name.trim().length < 2}>
        Save the name
      </button>
    </form>
  );
}
