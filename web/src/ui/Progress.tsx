import { Link } from 'react-router-dom';
import type { Run } from '../api/types';
import { t, tn } from '../i18n';
import { Num } from './motion';
import './progress.css';

/** What the recruiter reads about a batch: ready to review, still reading, could not be read. */
export function readingCounts(run: Run) {
  const total = Math.max(0, run.total);
  const ready = Math.min(run.stages.done, total);
  const failed = run.failed;
  const held = run.skipped;
  const still = run.status === 'running' ? Math.max(0, total - ready - failed - held) : 0;
  return { total, ready, failed, held, still };
}

/** "12 of 40 ready to review · 28 still reading · 2 could not be read", with one bar. `problems` makes "see which" a link or a button. */
export function ReadingLine({ run, problems, expect }: { run: Run; problems?: { to?: string; onClick?: () => void }; expect?: number }) {
  const { total, ready, failed, still } = readingCounts(run);
  // The server counts files only once reading has begun: until then total is 0. Never show "0 of 0".
  if (run.status === 'running' && total === 0) {
    return (
      <div className="readline" role="status">
        <p className="readline-text">{expect ? tn('up.reading', expect) : t('read.starting')}</p>
        <div className="readbar" aria-hidden="true">
          <span className="ok" style={{ width: '0%' }} />
        </div>
      </div>
    );
  }
  const pct = total ? (ready / total) * 100 : 0;
  const bad = total ? (failed / total) * 100 : 0;
  return (
    <div className="readline" role="status">
      <p className="readline-text">
        <b className="num">
          <Num value={ready} />
        </b>{' '}
        {t('read.ofReady', { n: total })}
        {still > 0 && <span className="muted"> · {t('read.still', { n: still })}</span>}
        {failed > 0 && (
          <span className="miss">
            {' · '}
            {t('read.failed', { n: failed })}
            {problems?.to && (
              <>
                {' '}
                <Link to={problems.to}>{t('read.seeWhich')}</Link>
              </>
            )}
            {problems?.onClick && (
              <>
                {' '}
                <button className="linkbtn" onClick={problems.onClick}>
                  {t('read.seeWhich')}
                </button>
              </>
            )}
          </span>
        )}
        {failed === 0 && still === 0 && total > 0 && ready === total && <span className="muted"> · {t('read.allReady')}</span>}
      </p>
      <div className="readbar" aria-hidden="true">
        <span className="ok" style={{ width: `${pct}%` }} />
        <span className="bad" style={{ width: `${bad}%` }} />
      </div>
    </div>
  );
}
