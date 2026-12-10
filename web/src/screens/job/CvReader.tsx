import { useEffect, useState } from 'react';
import { onForget } from '../../api/signout';
import { api } from '../../api/client';
import { calls } from '../../api/calls';
import { cvPagePath, type CvView } from '../../api/pageimg';
import type { CvText, QuickLook } from '../../api/types';
import { t } from '../../i18n';
import { Failed, Loading } from '../../ui/kit';
import { PageImage } from '../../ui/PageImage';
import type { HttpError } from '../../api/client';

// DONE 80, round 004: the CV is read in the page. A PDF opens on the uploaded file itself, page by page, in images
// (GET /api/cvs/{id}/pages/{n}); "Identity hidden" is the same pages the way the AI is sent them; the third choice is the text
// the server read (GET /api/cvs/{id}/text) with the quoted lines marked. A file that is not a PDF shows in text only.
// There is no download and no file link.
type Mode = CvView | 'text';
const VIEW = { original: 'pv.view.original', masked: 'pv.view.masked', text: 'pv.view.text' } as const;
const meta = new Map<string, { page_view: boolean; pages: number }>();
const texts = new Map<string, CvText>();
onForget(() => (meta.clear(), texts.clear()));

export function CvReader({ cvId, marked }: { cvId: string; marked?: Set<string> }) {
  const [info, setInfo] = useState(meta.get(cvId) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  const [mode, setMode] = useState<Mode>('original');

  useEffect(() => {
    let live = true;
    setError(null);
    setMode('original');
    const hit = meta.get(cvId);
    setInfo(hit || null);
    if (hit) return;
    api.cv(cvId).then(
      (q: QuickLook) => {
        const m = { page_view: q.page_view === true, pages: q.pages?.length || q.pages_total || 1 };
        meta.set(cvId, m);
        if (live) setInfo(m);
      },
      (e) => live && setError(e),
    );
    return () => {
      live = false;
    };
  }, [cvId, n]);

  if (error) return <Failed error={error} retry={() => setN((x) => x + 1)} />;
  if (!info) return <Loading rows={6} />;
  if (!info.page_view)
    return (
      <div>
        <p className="hint pv-kind">{t('pv.textOnly')}</p>
        <TextReader cvId={cvId} marked={marked} />
      </div>
    );
  const MODES: Mode[] = ['original', 'masked', 'text'];
  return (
    <div className="pv">
      <div className="seg pv-switch" role="group" aria-label={t('pv.view.label')}>
        {MODES.map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {t(VIEW[m])}
          </button>
        ))}
      </div>
      {mode === 'text' ? (
        <TextReader cvId={cvId} marked={marked} />
      ) : (
        <div className="reader" aria-label={t('pv.label')}>
          {Array.from({ length: info.pages }, (_, i) => (
            <section key={`${mode}${i}`} className="sheet pv-sheet" aria-label={t('reader.page', { n: i + 1, total: info.pages })}>
              <header className="sheet-h">
                <span>{t('reader.page', { n: i + 1, total: info.pages })}</span>
              </header>
              <PageImage path={cvPagePath(cvId, i + 1, mode)} alt={t(mode === 'masked' ? 'pv.altMasked' : 'pv.altOriginal', { n: i + 1, total: info.pages })} held={t('pv.withheldRec')} />
            </section>
          ))}
          <p className="hint">{t(mode === 'masked' ? 'pv.noteMasked' : 'pv.noteOriginal')}</p>
        </div>
      )}
    </div>
  );
}

export function TextReader({ cvId, marked }: { cvId: string; marked?: Set<string> }) {
  const [data, setData] = useState<CvText | null>(texts.get(cvId) || null);
  const [error, setError] = useState<HttpError | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    const hit = texts.get(cvId);
    setData(hit || null);
    if (hit) return;
    calls.cvText(cvId).then(
      (d) => {
        texts.set(cvId, d);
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
