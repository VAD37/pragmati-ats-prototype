import { Link } from 'react-router-dom';
import type { Run } from '../api/types';
import { t, tn, type Key } from '../i18n';
import { Icon } from './Icon';
import { Num } from './motion';
import './progress.css';

// Owner 2 (intake) owns this file: the reading line every screen shows for a set of CVs being read, the four setup steps,
// and the sticky action bar the intake screens end with (`.intake-bar`, styled in progress.css).

/** What the recruiter reads about a set of CVs: ready to review, still reading, could not be read. */
export function readingCounts(run: Run) {
  const total = Math.max(0, run.total);
  const ready = Math.min(run.stages.done, total);
  const failed = run.failed;
  const held = run.skipped;
  const still = run.status === 'running' ? Math.max(0, total - ready - failed - held) : 0;
  return { total, ready, failed, held, still };
}

/** Before the server has a count: the number the recruiter just sent ("Reading 12 CVs"), else a plain starting line. Never an empty bar without a number. */
export function ReadingStart({ n }: { n?: number }) {
  return (
    <div className="readline" role="status">
      <div className="readline-top">
        <p className="readline-text">{n ? tn('up.reading', n) : t('read.starting')}</p>
      </div>
      <div className="readbar wait" aria-hidden="true">
        <span className="rest" />
      </div>
      <p className="readline-sub">
        <span className="readline-hint">{t('read.leave')}</span>
      </p>
    </div>
  );
}

/**
 * "12 of 40 ready to review", one bar, then "28 still reading · 2 could not be read, see which".
 * `problems` makes "See which" a link or a button; `files` adds "See each file" at the right end of the first row.
 */
export function ReadingLine({ run, problems, expect, files }: { run: Run; problems?: { to?: string; onClick?: () => void }; expect?: number; files?: string }) {
  const { total, ready, failed, still, held } = readingCounts(run);
  // The server counts files only once reading has begun: until then total is 0. Never show "0 of 0".
  if (run.status === 'running' && total === 0) {
    return <ReadingStart n={expect} />;
  }
  const running = run.status === 'running';
  const pct = total ? (ready / total) * 100 : 0;
  const bad = total ? (failed / total) * 100 : 0;
  const all = !running && total > 0 && ready === total;
  const seeWhich = problems?.to ? (
    <Link to={problems.to}>{t('read.seeWhich')}</Link>
  ) : problems?.onClick ? (
    <button type="button" className="linkbtn" onClick={problems.onClick}>
      {t('read.seeWhich')}
    </button>
  ) : null;
  return (
    <div className={`readline${running ? ' running' : ''}`} role="status">
      <div className="readline-top">
        <p className="readline-text">
          {all ? (
            <>
              <Icon name="check" size={18} weight={2.5} />
              {tn('read.allN', total)}
            </>
          ) : (
            <>
              <b className="num">
                <Num value={ready} />
              </b>{' '}
              {t('read.ofReady', { n: total })}
            </>
          )}
        </p>
        {files && (
          <Link className="readline-files" to={files}>
            {t('read.eachFile')}
            <Icon name="arrow" />
          </Link>
        )}
      </div>
      <div className="readbar" aria-hidden="true">
        <span className="ok" style={{ width: `${pct}%` }} />
        {failed > 0 && <span className="bad" style={{ width: `${bad}%` }} />}
        {running && <span className="rest" />}
      </div>
      {(still > 0 || failed > 0 || (running && held > 0) || running || run.status === 'stopped') && (
        <p className="readline-sub">
          {run.status === 'stopped' && <span>{t('read.stoppedShort')}</span>}
          {still > 0 && (
            <span>
              <b className="num">{still}</b> {t('read.stillWord')}
            </span>
          )}
          {running && held > 0 && (
            <span>
              <b className="num">{held}</b> {t('read.heldWord')}
            </span>
          )}
          {failed > 0 && (
            <span className="miss">
              <b className="num">{failed}</b> {t('read.failedWord')}
              {seeWhich && <> {seeWhich}</>}
            </span>
          )}
          {running && <span className="readline-hint">{t('read.leave')}</span>}
        </p>
      )}
    </div>
  );
}

const STEPS: Key[] = ['steps.make', 'steps.confirm', 'steps.upload', 'steps.see'];

/** The four setup steps of a new job. Wide: four labelled segments. Narrow (under 560 px of room): four bars and "Step 2 of 4: Confirm criteria". */
export function Steps({ now }: { now: number }) {
  return (
    <div className="setup">
      <ol aria-label={t('steps.label')}>
        {STEPS.map((s, i) => (
          <li key={s} className={i < now ? 'done' : i === now ? 'now' : undefined} aria-current={i === now ? 'step' : undefined}>
            <span className="setup-n" aria-hidden="true">
              {i < now ? <Icon name="check" size={14} weight={2.75} /> : i + 1}
            </span>
            <span className="setup-l">{t(s)}</span>
          </li>
        ))}
      </ol>
      <p className="setup-now" aria-hidden="true">
        {t('steps.of', { n: now + 1, total: STEPS.length })} <b>{t(STEPS[now] ?? 'steps.make')}</b>
      </p>
    </div>
  );
}
