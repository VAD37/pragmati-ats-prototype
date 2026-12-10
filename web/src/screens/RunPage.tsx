import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { RunItem } from '../api/types';
import { Dialog, Empty, Failed, KIND_LABEL, Loading, Pager, RunDot, Show, Track, ago, duration, mb, toast, usdSmall, useLoad, usePoll, when } from '../ui/kit';
import { EntryButton } from '../ui/Entry';
import { consentText } from '../ui/consent';
import { AiMode } from '../ui/AiMode';
import { onRules, troubleKey, useAiStatus } from '../ui/aiTrouble';
import { ReadingLine, readingCounts } from '../ui/Progress';
import { useMe } from '../session';
import { aiRun } from '../api/aicalls';
import { isKey, t, tn } from '../i18n';
import { Icon } from '../ui/Icon';
import { runTitle } from './Runs';
import { FileTriage } from './upload/FileTriage';

const stageWord = (k: string): string => {
  const key = `run.stage.${k}`;
  return isKey(key) ? t(key) : k;
};

const stageText = (it: RunItem): string =>
  it.outcome === 'failed' ? t('run.o.failed') : it.outcome === 'refused' ? t('run.o.refused') : it.outcome === 'skipped_duplicate' ? t('run.o.dup') : it.outcome === 'already_held' ? t('run.o.held') : stageWord(it.stage);

// The recruiter's four words for a file.
const plainWord = (it: RunItem): string =>
  it.outcome === 'failed' || it.outcome === 'refused' ? t('read.o.failed') : it.outcome === 'skipped_duplicate' || it.outcome === 'already_held' ? t('read.o.held') : it.stage === 'done' ? t('read.o.ready') : t('read.o.still');

export function RunPage() {
  const { id = '' } = useParams();
  const admin = useMe().user.role === 'admin';
  const [stopping, setStopping] = useState(false);
  const [params, setParams] = useSearchParams();
  const unread = params.get('view') === 'unread';
  const [offset, setOffset] = useState(0);
  const showUnread = (on: boolean) => {
    setOffset(0);
    setParams(on ? { view: 'unread' } : {});
  };
  const run = useLoad(() => api.run(id), [id]);
  const items = useLoad(() => api.runItems(id, { outcome: unread ? 'unread' : undefined, limit: 50, offset }), [id, unread, offset]);
  const running = run.data?.status === 'running';
  const { trouble, available } = useAiStatus(running, id);
  usePoll(running, 4000, () => {
    run.reload();
    items.reload();
  });

  const stop = async () => {
    try {
      const stopped = await api.stopRun(id);
      run.set(stopped);
      items.reload();
      toast(admin ? t('run.stopped') : t('read.stopped', { n: readingCounts(stopped).ready }));
    } catch (e) {
      toast(e instanceof HttpError ? e.message : t('run.notStopped'));
    }
    setStopping(false);
  };

  if (run.error) return <div className="page"><Failed error={run.error} retry={run.reload} back={admin ? { to: '/runs', label: t('run.back') } : undefined} /></div>;
  if (!run.data) return <div className="page"><Loading /></div>;
  const r = run.data;

  return (
    <div className="page wide" style={{ maxWidth: 1180 }}>
      <div className="head">
        <div className="grow">
          {admin || !r.job ? (
            <Link className="crumb" to="/runs">
              {t('run.crumb')}
            </Link>
          ) : (
            <Link className="crumb" to={`/jobs/${r.job.id}`}>
              <Icon name="back" />
              {t('read.crumb')}
            </Link>
          )}
          <h1 className="clip">{runTitle(r)}</h1>
          <p className="muted">
            {admin
              ? t('run.subtitle', { kind: KIND_LABEL[r.kind], from: r.source ? t('run.from', { source: r.source.name }) : '', who: r.by.name, ago: ago(r.started_at), when: when(r.started_at) })
              : t('read.sub', { files: tn('runs.files', r.total), ago: ago(r.started_at) })}{' · '}
            <Link to={`/activity?run=${r.id}`}>{t('scr.batchActivity')}</Link>
          </p>
        </div>
        {admin && <RunDot status={r.status} />}
        {running && r.kind === 'upload' && (
          <button className="btn" onClick={() => setStopping(true)}>
            {admin ? t('run.stop') : t('read.stop')}
          </button>
        )}
        {admin && <EntryButton title={t('run.entryTitle', { title: runTitle(r) })} path={`/api/runs/${r.id}`} initial={{ ...r }} />}
        {r.job && (
          <Link className={admin ? 'btn' : 'btn primary'} to={`/jobs/${r.job.id}`}>
            <Icon name="list" />
            {admin ? t('run.openJob') : t('read.openJob')}
          </Link>
        )}
      </div>

      {admin ? <Track run={r} /> : <ReadingLine run={r} problems={r.failed > 0 && !unread ? { onClick: () => showUnread(true) } : undefined} />}
      {admin && (<>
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
      </>)}
      {running && trouble && (
        <div className="notice" role="status" style={{ marginBottom: 10 }}>
          {admin || onRules(trouble) || trouble === 'budget_blocked' ? t(troubleKey(trouble)) : t('read.slow')}
        </div>
      )}
      {running && <p className="hint" style={{ marginBottom: 10 }}>{admin ? t('run.leave') : t('read.leave')}</p>}
      {r.status === 'failed' && (
        <div className="notice bad" style={{ marginBottom: 10 }}>
          {admin ? tn('run.failedNote', r.stages.done) : t('read.failedNote', { done: r.stages.done, total: r.total })}
          {!admin && r.kind === 'upload' && r.job && <> <Link to={`/jobs/${r.job.id}/upload`}>{t('scr.upload')}</Link></>}
        </div>
      )}

      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="grow">{t('run.files')}</h2>
        <div className="seg" role="group" aria-label={t('run.show')}>
          <button aria-pressed={!unread} onClick={() => showUnread(false)}>
            {t('run.all')}
          </button>
          <button aria-pressed={unread} onClick={() => showUnread(true)}>
            {t('read.problems', { n: r.failed })}
          </button>
        </div>
      </div>
      <Show load={items} empty={(d) => (d.items.length ? null : <Empty title={unread ? t('read.noProblems') : t(admin ? 'run.noFiles' : 'read.noFiles')}>{unread ? null : r.kind === 'upload' ? t('run.filesArrive') : t('run.noFilesKind')}</Empty>)}>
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
                    <th>{admin ? t('run.col.where') : t('read.col.state')}</th>
                    <th>{t('run.col.note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((it) => (
                    <tr key={it.no}>
                      <td className="r num hint">{it.no}</td>
                      <td style={{ maxWidth: 320 }} className="clip">
                        {it.cv?.file_name || t('run.fileNumber', { n: it.no })}
                      </td>
                      <td className="r num">{it.bytes_size ? mb(it.bytes_size) : '0 KB'}</td>
                      <td className="r num">{it.pages ?? ''}</td>
                      <td className="nowrap">
                        {admin ? stageText(it) : <span className={it.outcome === 'failed' || it.outcome === 'refused' ? 'miss' : it.outcome === 'ok' || it.stage === 'done' ? '' : 'muted'}>{running && available && r.kind === 'upload' && it.outcome == null && it.stage === 'identity_hidden'
                          ? t('scr.awaitingReview') : plainWord(it)}</span>}
                      </td>
                      <td className="muted">
                        {it.outcome === 'failed' || it.outcome === 'refused'
                          ? <FileTriage runId={id} item={it} reload={items.reload} />
                          : it.message || (running && trouble && it.outcome === null && (
                            trouble === 'budget_blocked' ? t('scr.aiStopped') : onRules(trouble) ? t('run.rowAiRules') :
                            admin ? t(trouble === 'down' ? 'run.rowAiDown' : 'run.rowAiRetry') : t('read.rowSlow')
                          ))}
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
          title={admin ? t('run.stopTitle') : t('read.stopTitle')}
          onClose={() => setStopping(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setStopping(false)}>
                {admin ? t('run.keep') : t('read.keep')}
              </button>
              <button className="btn danger" onClick={stop}>
                {admin ? t('run.stop') : t('read.stop')}
              </button>
            </>
          }
        >
          <p>{admin ? t('run.stopBody') : t('read.stopBody')}</p>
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
      <button className="btn small" disabled={busy || name.trim().length < 2}>
        {t('run.nameSave')}
      </button>
    </form>
  );
}
