import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, HttpError } from '../api/client';
import type { List, RunItem } from '../api/types';
import { Dialog, Empty, Failed, KIND_LABEL, Loading, Pager, Show, Tabs, Track, ago, duration, mb, toast, usdSmall, useLoad, usePoll, when } from '../ui/kit';
import { EntryButton } from '../ui/Entry';
import { consentText } from '../ui/consent';
import { AiMode } from '../ui/AiMode';
import { useAiTrouble } from '../ui/aiTrouble';
import { ReadingLine, readingCounts } from '../ui/Progress';
import { useMe } from '../session';
import { aiRun } from '../api/aicalls';
import { isKey, t, tn } from '../i18n';
import { Icon } from '../ui/Icon';
import { runTitle } from './Runs';
import './run.css';

// One set of CVs being read, file by file (Owner 2, intake). Everyone sees the same three words (ready, still reading,
// could not be read, with the reason); managers and admins also get the reading line's stages, AI calls and cost under "Details for support".

type View = 'all' | 'bad' | 'held';
const PAGE = 50;

// The API filters on one outcome at a time: "could not be read" is failed + refused, "already in your library" is the two repeat kinds.
const OUTCOMES: Record<Exclude<View, 'all'>, string[]> = { bad: ['failed', 'refused'], held: ['already_held', 'skipped_duplicate'] };
async function itemsOf(id: string, view: View, offset: number): Promise<List<RunItem>> {
  if (view === 'all') return api.runItems(id, { limit: PAGE, offset });
  const parts = await Promise.all(OUTCOMES[view].map((o) => api.runItems(id, { outcome: o, limit: 200 })));
  const items = parts.flatMap((p) => p.items).sort((a, b) => a.no - b.no);
  return { items, total: items.length };
}

const stageWord = (k: string): string => {
  const key = `run.stage.${k}`;
  return isKey(key) ? t(key) : k;
};

/** The recruiter's word for one file, and the class that colours it. */
const plain = (it: RunItem): { word: string; cls: string } =>
  it.outcome === 'failed' || it.outcome === 'refused'
    ? { word: t('read.o.failed'), cls: 'is-bad' }
    : it.outcome === 'skipped_duplicate'
      ? { word: t('read.o.dup'), cls: 'is-quiet' }
      : it.outcome === 'already_held' || it.stage === 'done' || it.outcome === 'ok'
        ? { word: t('read.o.ready'), cls: 'is-ok' }
        : { word: t('read.o.still'), cls: 'is-wait' };

export function RunPage() {
  const { id = '' } = useParams();
  const role = useMe().user.role;
  const admin = role === 'admin';
  const desk = role !== 'recruiter'; // managers and admins came from the list of all reading
  const [stopping, setStopping] = useState(false);
  const [view, setView] = useState<View>('all');
  const [offset, setOffset] = useState(0);
  const run = useLoad(() => api.run(id), [id]);
  const items = useLoad(() => itemsOf(id, view, offset), [id, view, offset]);
  const running = run.data?.status === 'running';
  const trouble = useAiTrouble(running, id);
  usePoll(running, 4000, () => {
    api.run(id).then(run.set, () => {});
    itemsOf(id, view, offset).then(items.set, () => {});
  });
  const show = (v: View) => (setView(v), setOffset(0));

  const stop = async () => {
    try {
      const stopped = await api.stopRun(id);
      run.set(stopped);
      items.reload();
      toast(t('read.stopped', { n: readingCounts(stopped).ready }));
    } catch (e) {
      toast(e instanceof HttpError && e.status < 500 ? e.message : t('read.notStopped'));
    }
    setStopping(false);
  };

  if (run.error) return <div className="page"><Failed error={run.error} retry={run.reload} back={{ to: desk ? '/runs' : '/jobs', label: desk ? t('runs.h1') : t('nav.jobs') }} /></div>;
  if (!run.data) return <div className="page"><Loading /></div>;
  const r = run.data;
  const tabs: { id: View; label: string; n?: number }[] = [{ id: 'all', label: t('run.all'), n: r.total }];
  if (r.failed > 0 || view === 'bad') tabs.push({ id: 'bad', label: t('read.problems'), n: r.failed });
  if (r.skipped > 0 || view === 'held') tabs.push({ id: 'held', label: t('read.heldTab'), n: r.skipped });

  return (
    <div className="page runp">
      <div className="head">
        <div className="grow">
          {desk || !r.job ? (
            <Link className="crumb" to="/runs">
              <Icon name="back" />
              {t('runs.h1')}
            </Link>
          ) : (
            <Link className="crumb" to={`/jobs/${r.job.id}`}>
              <Icon name="back" />
              {t('read.crumb')}
            </Link>
          )}
          <h1>{runTitle(r)}</h1>
          <p className="muted">
            {t('read.sub', { files: tn('runs.files', r.total), ago: ago(r.started_at), who: r.by.name })}
            {r.source ? ` · ${r.source.name}` : ''}
          </p>
        </div>
        <div className="head-actions">
          {running && r.kind === 'upload' && (
            <button className="btn" onClick={() => setStopping(true)}>
              {t('read.stop')}
            </button>
          )}
          {r.job && (
            <Link className="btn primary" to={`/jobs/${r.job.id}`}>
              <Icon name="list" />
              {t('read.openJob')}
            </Link>
          )}
        </div>
      </div>

      <section className="panel runp-line" aria-label={t('read.label')}>
        <ReadingLine run={r} problems={r.failed > 0 && view !== 'bad' ? { onClick: () => show('bad') } : undefined} />
        {running && trouble && (
          <p className="runp-note" role="status">
            <Icon name="info" />
            {t('read.slow')}
          </p>
        )}
        {r.status === 'failed' && (
          <p className="runp-note bad" role="alert">
            <Icon name="alert" />
            {t('read.failedNote', { done: r.stages.done, total: r.total })}
          </p>
        )}
      </section>

      <Tabs<View>
        label={t('run.show')}
        value={view}
        onChange={show}
        items={tabs}
      />
      <div className="runp-files">
        <Show
          load={items}
          empty={(d) =>
            d.items.length ? null : (
              <Empty icon={view === 'bad' ? 'check' : 'inbox'} title={view === 'bad' ? t('read.noProblems') : t('read.noFiles')}>
                {view === 'all' && r.kind === 'upload' ? t('run.filesArrive') : undefined}
              </Empty>
            )
          }
        >
          {(d) => (
            <>
              <div className="tablewrap">
                <table className="t stack runp-t">
                  <thead>
                    <tr>
                      <th>{t('run.col.file')}</th>
                      <th className="r">{t('run.col.pages')}</th>
                      <th>{t('read.col.state')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((it) => {
                      const p = plain(it);
                      const why = it.message || (running && trouble && it.outcome === null ? t('read.rowSlow') : it.outcome === 'already_held' ? t('read.o.held') : '');
                      return (
                        <tr key={it.no}>
                          <td className="runp-file">
                            <span className="runp-name">{it.cv?.file_name || t('run.unnamed')}</span>
                            <span className="hint num">{it.bytes_size ? mb(it.bytes_size) : ''}</span>
                          </td>
                          <td className="r num runp-pages">{it.pages ? tn('read.pages', it.pages) : ''}</td>
                          <td className="runp-state">
                            <span className={`runp-word ${p.cls}`} title={desk ? stageWord(it.stage) : undefined}>
                              <i aria-hidden="true" />
                              {p.word}
                            </span>
                            {why && <span className="runp-why">{why}</span>}
                            {it.fail_code === 'no_name_found' && it.cv?.person_id && <NameFix item={it} onSaved={() => items.reload()} />}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {view === 'all' && <Pager total={d.total} offset={offset} limit={PAGE} onPage={setOffset} />}
            </>
          )}
        </Show>
      </div>

      {desk && (
        <details className="panel runp-more">
          <summary>{t('read.support')}</summary>
          <div className="runp-more-body">
            <p className="hint">{t('run.subtitle', { kind: KIND_LABEL[r.kind], from: r.source ? t('run.from', { source: r.source.name }) : '', who: r.by.name, ago: ago(r.started_at), when: when(r.started_at) })}</p>
            <Track run={r} />
            <dl className="runp-facts">
              <div>
                <dt>{t('run.f.files')}</dt>
                <dd className="num">{r.total}</dd>
              </div>
              <div>
                <dt>{t('run.f.repeats')}</dt>
                <dd className="num">{r.skipped}</dd>
              </div>
              <div>
                <dt>{t('run.f.failed')}</dt>
                <dd className="num">{r.failed}</dd>
              </div>
              <div>
                <dt>{t('run.f.ai')}</dt>
                <dd className="num">{r.ai_calls}</dd>
              </div>
              {admin && (
                <div>
                  <dt>{t('run.f.cost')}</dt>
                  <dd className="num">{usdSmall(r.cost_usd)}</dd>
                </div>
              )}
              <div>
                <dt>{t('run.f.time')}</dt>
                <dd className="num">{r.ended_at ? duration(r.started_at, r.ended_at) : t('run.f.running')}</dd>
              </div>
            </dl>
            <p className="row wrap hint">
              <AiMode ai={aiRun(r.ai)} label />
              <Link to={`/ai-calls?run=${r.id}`}>{t('aic.linkRun')}</Link>
              {admin && <EntryButton title={t('run.entryTitle', { title: runTitle(r) })} path={`/api/runs/${r.id}`} initial={{ ...r }} />}
            </p>
            {r.kind === 'upload' && <p className="hint">{t('run.consent', { consent: consentText(r.consent_at, r.consent_basis) })}</p>}
            {running && trouble && <p className="hint">{t(trouble === 'down' ? 'run.aiDown' : 'run.aiRetry')}</p>}
          </div>
        </details>
      )}

      {stopping && (
        <Dialog
          title={t('read.stopTitle')}
          onClose={() => setStopping(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setStopping(false)}>
                {t('read.keep')}
              </button>
              <button className="btn danger" onClick={stop}>
                {t('read.stop')}
              </button>
            </>
          }
        >
          <p>{t('read.stopBody')}</p>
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
      className="runp-namefix"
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
      <input className="input" placeholder={t('run.namePh')} aria-label={t('run.nameAria', { file: item.cv?.file_name || '' })} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn small" disabled={busy || name.trim().length < 2}>
        {t('run.nameSave')}
      </button>
    </form>
  );
}
