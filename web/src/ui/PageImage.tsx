import { useCallback, useEffect, useRef, useState } from 'react';
import { PageError, pageSrc } from '../api/pageimg';
import { t } from '../i18n';

/** One page of a CV, an image. Loads when it comes near the screen; a skeleton until then; a plain line and a retry on failure.
 *  Not draggable, no link, no menu entry that saves it by design of the page (the server also sends it inline and no-store). */
export function PageImage({ path, alt }: { path: string; alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [why, setWhy] = useState('');
  const [tries, setTries] = useState(0);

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
    setState('loading');
    setSrc(null);
    pageSrc(path).then(
      (s) => live && setSrc(s),
      (e) => {
        if (!live) return;
        setWhy(e instanceof PageError ? e.message : '');
        setState('failed');
      },
    );
    return () => {
      live = false;
    };
  }, [near, path, tries]);

  const fail = useCallback(() => {
    setWhy('');
    setState('failed');
  }, []);

  return (
    <div ref={box} className={`pg-img${state === 'ready' ? ' is-ready' : ''}`} aria-busy={state === 'loading'}>
      {state !== 'failed' && src && <img key={tries} src={src} alt={alt} draggable={false} decoding="async" onLoad={() => setState('ready')} onError={fail} onDragStart={(e) => e.preventDefault()} />}
      {(state === 'idle' || state === 'loading') && <div className="skel pg-skel" aria-label={t('common.loading')} />}
      {state === 'failed' && (
        <div className="pg-fail" role="alert">
          <p>{why || t('pv.failed')}</p>
          <button className="btn small" onClick={() => setTries((x) => x + 1)}>
            {t('common.retry')}
          </button>
        </div>
      )}
    </div>
  );
}
