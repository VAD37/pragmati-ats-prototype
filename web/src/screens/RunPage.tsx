import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { RunItem } from '../api/types';
import { Dialog, Empty, Failed, KIND_LABEL, Loading, Pager, RunDot, Show, Track, ago, duration, mb, toast, usdSmall, useLoad, usePoll, when } from '../ui/kit';
import { EntryButton } from '../ui/Entry';
import { consentText } from '../ui/consent';
import { AiMode } from '../ui/AiMode';
import { useAiTrouble } from '../ui/aiTrouble';
import { aiRun } from '../api/aicalls';
import { isKey, t, tn } from '../i18n';
import { runTitle } from './Runs';

const stageWord = (k: string): string => {
  const key = `run.stage.${k}`;
  return isKey(key) ? t(key) : k;
};

export function RunPage() {
  const { id = '' } = useParams();
  const [stopping, setStopping] = useState(false);
  const [view, setView] = useState<'all' | 'problem'>('all');
  const [offset, setOffset] = useState(0);
  const run = useLoad(() => api.run(id), [id]);
  const items = useLoad(() => api.runItems(id, { outcome: view === 'problem' ? 'problem' : undefined, limit: 50, offset }), [id, view, offset]);
  const running = run.data?.status === 'running';
  const trouble = useAiTrouble(running, id);
  usePoll(running, 4000, () => {
    api.run(id).then(run.set, () => {});
    api.runItems(id, { outcome: view === 'problem' ? 'problem' : undefined, limit: 50, offset }).then(items.set, () => {});
  });

  const stop = async () => {
    try {
      run.set(await api.stopRun(id));
      items.reload();
      toast(t('run.stopped'));
    } catch (e) {
      toast(e instanceof HttpError ? e.message : t('run.notStopped'));
    }
    setStopping(false);
  };

  if (run.error) return <div className="page"><Failed error={run.error} retry={run.reload} back={{ to: '/runs', label: t('run.back') }} /></div>;
  if (!run.data) return <div className="page"><Loading /></div>;
  const r = run.data;
  const problems = r.failed + r.skipped;

  return (
    <div className="page wide" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          <Link className="crumb" to="/runs">
            {t('run.crumb')}
          </Link>
          <h1 className="clip">{runTitle(r)}</h1>
          <p className="muted">
            {t('run.subtitle', { kind: KIND_LABEL[r.kind], from: r.source ? t('run.from', { source: r.source.name }) : '', who: r.by.name, ago: ago(r.started_at), when: when(r.started_at) })}
          </p>
        </div>
        <RunDot status={r.status} />
        {running && r.kind === 'upload' && (
          <button className="btn" onClick={() => setStopping(true)}>
            {t('run.stop')}
          </button>
        )}
        <EntryButton title={t('run.entryTitle', { title: runTitle(r) })} path={`/api/runs/${r.id}`} initial={{ ...r }} />
        {r.job && (
          <Link className="btn" to={`/jobs/${r.job.id}`}>
            {t('run.openJob')}
          </Link>
        )}
      </div>

      <Track run={r} />
      <div className="facts">
        <div>
          <span className="l">{t('run.f.files')}</span>
          <span className="n num">{r.total}</span>
        </div>
        <div>
          <span className="l">{t('run.f.repeats')}</span>
          <span className="n num">{r.skipped}</span>
        </div>
        <div>
          <span className="l">{t('run.f.failed')}</span>
          <span className={`n num${r.failed ? ' miss' : ''}`}>{r.failed}</span>
        </div>
        <div>
          <span className="l">{t('run.f.ai')}</span>
          <span className="n num">{r.ai_calls}</span>
        </div>
        <div>
          <span className="l">{t('run.f.cost')}</span>
          <span className="n num">{usdSmall(r.cost_usd)}</span>
        </div>
        <div>
          <span className="l">{t('run.f.time')}</span>
          <span className="n num">{r.ended_at ? duration(r.started_at, r.ended_at) : t('run.f.running')}</span>
        </div>
      </div>
      <p className="hint row wrap" style={{ marginBottom: 10 }}>
        <AiMode ai={aiRun(r.ai)} label />
        <Link to={`/ai-calls?run=${r.id}`}>{t('aic.linkRun')}</Link>
      </p>
      {r.kind === 'upload' && <p className="hint" style={{ marginBottom: 10 }}>{t('run.consent', { consent: consentText(r.consent_at, r.consent_basis) })}</p>}
      {running && trouble && (
        <div className="notice" role="status" style={{ marginBottom: 10 }}>
          {t(trouble === 'down' ? 'run.aiDown' : 'run.aiRetry')}
        </div>
      )}
      {running && <p className="hint" style={{ marginBottom: 10 }}>{t('run.leave')}</p>}
      {r.status === 'failed' && (
        <div className="notice bad" style={{ marginBottom: 10 }}>
          {tn('run.failedNote', r.stages.done)}
        </div>
      )}

      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">{t('run.files')}</h2>
        <div className="seg" role="group" aria-label={t('run.show')}>
          <button aria-pressed={view === 'all'} onClick={() => (setView('all'), setOffset(0))}>
            {t('run.all')}
          </button>
          <button aria-pressed={view === 'problem'} onClick={() => (setView('problem'), setOffset(0))}>
            {t('run.problems', { n: problems })}
          </button>
        </div>
      </div>
      <Show load={items} empty={(d) => (d.items.length ? null : <Empty title={view === 'problem' ? t('run.noProblems') : t('run.noFiles')}>{view === 'problem' ? t('run.everyRead') : r.kind === 'upload' ? t('run.filesArrive') : t('run.noFilesKind')}</Empty>)}>
        {(d) => (
          <>
            <div className="tablewrap">
              <table className="t">
                <thead>
                  <tr>
                    <th className="r">#</th>
                    <th>{t('run.col.file')}</th>
                    <th className="r">{t('run.col.size')}</th>
                    <th className="r">{t('run.col.pages')}</th>
                    <th>{t('run.col.where')}</th>
                    <th>{t('run.col.note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((it) => (
                    <tr key={it.no}>
                      <td className="r num hint">{it.no}</td>
                      <td style={{ maxWidth: 320 }} className="clip">
                        {it.cv?.file_name || t('run.unnamed')}
                      </td>
                      <td className="r num">{it.bytes_size ? mb(it.bytes_size) : '0 KB'}</td>
                      <td className="r num">{it.pages ?? ''}</td>
                      <td className="nowrap">
                        {it.outcome === 'failed' ? (
                          <span className="miss">{t('run.o.failed')}</span>
                        ) : it.outcome === 'refused' ? (
                          <span className="miss">{t('run.o.refused')}</span>
                        ) : it.outcome === 'skipped_duplicate' ? (
                          <span className="muted">{t('run.o.dup')}</span>
                        ) : it.outcome === 'already_held' ? (
                          <span className="muted">{t('run.o.held')}</span>
                        ) : (
                          stageWord(it.stage)
                        )}
                      </td>
                      <td className="muted">
                        {it.message || (running && trouble && it.outcome === null ? t(trouble === 'down' ? 'run.rowAiDown' : 'run.rowAiRetry') : '')}
                        {it.fail_code === 'no_name_found' && it.cv?.person_id && <NameFix item={it} onSaved={() => items.reload()} />}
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
          title={t('run.stopTitle')}
          onClose={() => setStopping(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setStopping(false)}>
                {t('run.keep')}
              </button>
              <button className="btn danger" onClick={stop}>
                {t('run.stop')}
              </button>
            </>
          }
        >
          <p>{t('run.stopBody')}</p>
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
          toast(t('run.nameSaved'));
          onSaved();
        } catch (er) {
          toast(er instanceof HttpError ? er.message : t('run.nameNotSaved'));
          setBusy(false);
        }
      }}
    >
      <input className="input" style={{ width: 220, height: 30 }} placeholder={t('run.namePh')} aria-label={t('run.nameAria', { file: item.cv?.file_name || '' })} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn small primary" disabled={busy || name.trim().length < 2}>
        {t('run.nameSave')}
      </button>
    </form>
  );
}
