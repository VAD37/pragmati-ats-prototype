import { useEffect, useState } from 'react';
import { onForget } from '../../api/signout';
import { calls } from '../../api/calls';
import type { CvText } from '../../api/types';
import { t } from '../../i18n';
import { Failed, Loading } from '../../ui/kit';
import type { HttpError } from '../../api/client';

// DONE 80: the CV is read in the page, from the text the server read (GET /api/cvs/{id}/text), page by page.
// There is no download and no file link. Quoted lines are marked.
const cache = new Map<string, CvText>();
onForget(() => cache.clear());

export function CvReader({ cvId, marked }: { cvId: string; marked?: Set<string> }) {
  const [data, setData] = useState<CvText | null>(cache.get(cvId) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    const hit = cache.get(cvId);
    setData(hit || null);
    if (hit) return;
    calls.cvText(cvId).then(
      (d) => {
        cache.set(cvId, d);
        if (live) setData(d);
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [cvId, n]);

  if (error) return <Failed error={error} retry={() => setN((x) => x + 1)} />;
  if (!data) return <Loading rows={6} />;
  if (!data.pages.length) return <p className="hint">{t('reader.noText')}</p>;
  return (
    <div className="reader" aria-label={t('reader.label')}>
      {data.pages.map((p) => (
        <section key={p.page} className="sheet" aria-label={t('reader.page', { n: p.page, total: data.pages.length })}>
          <header className="sheet-h">
            <span>{t('reader.page', { n: p.page, total: data.pages.length })}</span>
            {p.status !== 'text' && <span className="chip warn">{p.status === 'image' ? t('reader.image') : t('reader.unreadable')}</span>}
          </header>
          {p.lines.length ? (
            p.lines.map((l) => (
              <p key={l.id} className={marked?.has(l.id) ? 'ln hit' : 'ln'}>
                {l.text}
              </p>
            ))
          ) : (
            <p className="hint">{p.status === 'image' ? t('reader.imageLong') : t('reader.emptyPage')}</p>
          )}
        </section>
      ))}
      <p className="hint">{t('reader.note')}</p>
    </div>
  );
}
