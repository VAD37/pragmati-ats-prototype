import { useCallback, useEffect, useRef, useState } from 'react';
import { PageError, pageSrc, release } from '../api/pageimg';
import { Icon } from './Icon';
import { t } from '../i18n';

const AUTO = 4; // a page not ready yet is asked for again by itself this many times, 3 seconds apart
type Why = 'withheld' | 'wait' | 'other';

/** One page of a CV, an image. Loads when it comes near the screen; a skeleton until then. It is read with `fetch`, so the
 *  reason a page is refused is known: withheld (a plain line, no retry), not ready or busy (asked again by itself, then a
 *  button), anything else (a plain line and a retry). Not draggable, no link. */
export function PageImage({ path, alt, held, onText }: { path: string; alt: string; held: string; onText?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [why, setWhy] = useState<Why>('other');
  const [tries, setTries] = useState(0);
  const [auto, setAuto] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') return setNear(true);
    const io = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let live = true;
    let mine: string | null = null;
    setState('loading');
    setSrc(null);
    pageSrc(path).then(
      (s) => {
        if (!live) return release(s);
        mine = s;
        setSrc(s);
      },
      (e) => {
        if (!live) return;
        setWhy(e instanceof PageError ? (e.code === 'page_withheld' ? 'withheld' : e.code === 'page_pending' || e.code === 'busy' ? 'wait' : 'other') : 'other');
        setState('failed');
      },
    );
    return () => {
      live = false;
      release(mine);
    };
  }, [near, path, tries]);

  // Not ready yet or busy: ask again by itself a few times.
  useEffect(() => {
    if (state !== 'failed' || why !== 'wait' || auto >= AUTO) return;
    const id = setTimeout(() => (setAuto((x) => x + 1), setTries((x) => x + 1)), 3000);
    return () => clearTimeout(id);
  }, [state, why, auto]);

  const fail = useCallback(() => {
    setWhy('other');
    setState('failed');
  }, []);
  const again = () => (setAuto(0), setTries((x) => x + 1));
  const waiting = why === 'wait' && auto < AUTO;

  return (
    <div ref={box} className={`pg-img${state === 'ready' ? ' is-ready' : ''}`} aria-busy={state === 'loading' || waiting}>
      {state !== 'failed' && src && <img key={tries} src={src} alt={alt} draggable={false} decoding="async" onLoad={() => setState('ready')} onError={fail} onDragStart={(e) => e.preventDefault()} />}
      {(state === 'idle' || state === 'loading' || waiting) && <div className="skel pg-skel" aria-label={t('common.loading')} />}
      {state === 'failed' && (
        <div className="pg-fail" role={why === 'wait' ? 'status' : 'alert'}>
          <p>{why === 'withheld' ? held : why === 'wait' ? (waiting ? t('pv.waiting') : t('pv.stillPending')) : t('pv.failed')}</p>
          {why === 'withheld' && onText && (
            <button className="btn small" onClick={onText}>
              <Icon name="doc" />
              {t('pv.showText')}
            </button>
          )}
          {why !== 'withheld' && !waiting && (
            <button className="btn small" onClick={again}>
              {why === 'wait' ? t('pv.checkAgain') : t('common.retry')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
