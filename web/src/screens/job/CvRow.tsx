import type { ApplicationRow, Criterion } from '../../api/types';
import { BandChip, DECISION_LABEL } from '../../ui/kit';
import { stagger, useChanged } from '../../ui/motion';
import { t, tn } from '../../i18n';
import { Icon } from '../../ui/Icon';
import { MustStrip } from './MustStrip';
import { whyLine } from './why';

/**
 * One person in the results. Read left to right: who, fit, why, the one action.
 * The whole row opens the drawer; the star (shortlist) and the actions menu sit at its right end.
 * The list is a size container (job.css): wide, the four parts are columns; narrow, they stack under the name.
 * Up and down arrows on a row move to the row above or below (and open it, when the drawer is open).
 */
export function CvRow({ r, i, crit, apart, on, onOpen, onMenu, onShortlist, onStep }: { r: ApplicationRow; i: number; crit: Map<string, Criterion>; apart?: string; on: boolean; onOpen: () => void; onMenu: (x: number, y: number) => void; onShortlist: () => void; onStep: (d: number) => void }) {
  // After a move or a decision, the row flashes once and the changed chip flips in.
  const changed = useChanged(`${r.person_band}|${r.decision}`);
  const name = r.card.name;
  return (
    <li
      className={`cvrow${on ? ' on' : ''}${r.decision === 'reject' ? ' rejected' : ''}${r.shortlisted ? ' starred' : ''}${changed ? ' flash' : ''}`}
      style={stagger(i)}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpen();
        onMenu(e.clientX, e.clientY);
      }}
    >
      <button
        className="cvrow-main"
        data-testid="cv-row"
        onClick={onOpen}
        aria-current={on || undefined}
        onKeyDown={(e) => {
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault();
            const b = e.currentTarget.getBoundingClientRect();
            onMenu(b.left + 40, b.top + 30);
          } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            onStep(e.key === 'ArrowDown' ? 1 : -1);
          }
        }}
      >
        <span className="cv-who">
          <b className="cv-name">{name}</b>
          <span className="cv-sub">
            {r.card.title}
            {r.card.years != null ? `, ${tn('cv.years', r.card.years)}` : ''}
          </span>
          {apart && <span className="cv-apart">{apart}</span>}
        </span>
        <span className="cv-fit">
          {r.person_band && r.person_band !== r.band ? (
            <span className="cv-bands">
              <span className="who-band" title={t('scr.youTitle')}>
                <span className="hint">{t('scr.you')}</span>
                <span className="flip" key={r.person_band}>
                  <BandChip band={r.person_band} person />
                </span>
              </span>
              <span className="who-band" title={t('scr.aiTitle')}>
                <span className="hint">{t('scr.ai')}</span>
                <BandChip band={r.band} />
              </span>
            </span>
          ) : (
            <BandChip band={r.band} />
          )}
          <MustStrip results={r.results} crit={crit} />
        </span>
        <span className="cv-why">
          {r.decision && (
            <span className={`dec ${r.decision} flip`} key={r.decision}>
              {DECISION_LABEL[r.decision]}
            </span>
          )}
          {r.card.instruction_flag ? <span className="part">{t('scr.flag')}</span> : whyLine(r, crit, false)}
        </span>
      </button>
      <span className="cv-end">
        <button
          className={`btn small cv-sl${r.shortlisted ? ' on' : ''}`}
          aria-pressed={r.shortlisted}
          aria-label={t(r.shortlisted ? 'sh.removeFor' : 'sh.addFor', { name })}
          title={t(r.shortlisted ? 'sh.removeFor' : 'sh.addFor', { name })}
          onClick={onShortlist}
        >
          <Icon name={r.shortlisted ? 'star-filled' : 'star'} size={18} />
          <span className="cv-sl-l">{r.shortlisted ? t('sh.on') : t('sh.add')}</span>
        </button>
        <button
          className="btn small ghost icon cv-more"
          aria-label={t('act.for', { name })}
          title={t('act.for', { name })}
          aria-haspopup="menu"
          onClick={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            onMenu(b.right - 230, b.bottom + 4);
          }}
        >
          <Icon name="kebab" size={18} />
        </button>
      </span>
    </li>
  );
}

/** Eight grey rows the shape of real ones, while the list loads. */
export function RowsSkeleton({ n = 8 }: { n?: number }) {
  return (
    <ul className="cvlist is-loading" aria-busy="true" aria-label={t('common.loading')}>
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="cvrow">
          {/* the shape of a row, not a row: `.cvrow-main` stays the hook for real, openable rows only */}
          <span className="cvrow-shape">
            <span className="cv-who">
              <span className="skel" style={{ width: `${[62, 48, 70, 55][i % 4]}%`, height: 16 }} />
              <span className="skel" style={{ width: `${[80, 66, 74, 58][i % 4]}%`, marginTop: 8 }} />
            </span>
            <span className="cv-fit">
              <span className="skel" style={{ width: 76, height: 22 }} />
            </span>
            <span className="cv-why">
              <span className="skel" style={{ width: `${[90, 72, 84, 60][i % 4]}%` }} />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
