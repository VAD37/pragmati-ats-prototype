import { useEffect, useState, type ReactNode } from 'react';
import { admin } from '../api/admin';
import { Dialog, when } from './kit';
import { t } from '../i18n';
import { fieldWord } from './words';
import './entry.css';

// A click on a line of the log, the runs list or the jobs list opens the whole entry: every field, plainly, and the raw JSON one click
// further (default 87). The line's own data shows at once; the entry read from the server replaces it when it arrives.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const label = fieldWord; // the reader's words; the raw field name is in the raw JSON, one click further

function Value({ v }: { v: unknown }): ReactNode {
  if (v === null || v === undefined || v === '') return <span className="hint">{t('entry.empty')}</span>;
  if (typeof v === 'boolean') return v ? t('entry.yes') : t('entry.no');
  if (typeof v === 'number') return v.toLocaleString();
  if (typeof v === 'string') return ISO.test(v) && !Number.isNaN(Date.parse(v)) ? <time dateTime={v} title={v}>{when(v)}</time> : v;
  if (Array.isArray(v)) {
    if (v.every((x) => ['string', 'number', 'boolean'].includes(typeof x))) return v.length ? v.join(', ') : <span className="hint">{t('entry.empty')}</span>;
    return <pre className="entry-json">{JSON.stringify(v, null, 2)}</pre>;
  }
  return isObj(v) ? <Fields o={v} /> : <pre className="entry-json">{JSON.stringify(v)}</pre>;
}

function Fields({ o }: { o: Obj }) {
  const keys = Object.keys(o);
  if (!keys.length) return <span className="hint">{t('entry.empty')}</span>;
  return (
    <dl className="entry-fields">
      {keys.map((k) => (
        <div key={k}>
          <dt>{label(k)}</dt>
          <dd>
            <Value v={o[k]} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** `path` is the entry's own route (`/api/events/ID`, `/api/runs/ID`, `/api/jobs/ID`); `initial` is what the line already holds. */
export function EntryDialog({ title, path, initial, onClose }: { title: string; path?: string; initial: Obj; onClose: () => void }) {
  const [data, setData] = useState<Obj>(initial);
  const [failed, setFailed] = useState(false);
  const [raw, setRaw] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!path) return; // an entry with no route of its own shows what the line holds
    let live = true;
    admin.entry(path).then(
      (d) => live && setData(d),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [path]);
  // A run or job carries every stored column under `stored`; an event carries its stored row under `raw`. Show the entry's fields, not that copy twice.
  const { stored, raw: _row, ...rest } = data;
  const shown: Obj = isObj(stored) ? { ...rest, ...stored } : rest;
  const json = JSON.stringify(data, null, 2);
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn" aria-expanded={raw} onClick={() => setRaw((x) => !x)}>
            {raw ? t('entry.rawHide') : t('entry.raw')}
          </button>
          {raw && (
            <button
              className="btn"
              onClick={() => void navigator.clipboard?.writeText(json).then(() => setCopied(true))}
            >
              {copied ? t('entry.copied') : t('entry.copy')}
            </button>
          )}
          <button className="btn primary" onClick={onClose}>
            {t('entry.close')}
          </button>
        </>
      }
    >
      <div className="entry">
        {failed && (
          <p className="field-msg bad" role="alert">
            {t('entry.loadFailed')}
          </p>
        )}
        {raw ? (
          <pre className="entry-json" tabIndex={0} aria-label={t('entry.raw')}>
            {json}
          </pre>
        ) : (
          <Fields o={shown} />
        )}
      </div>
    </Dialog>
  );
}

/** A small button for a list line that opens its whole entry. Stops the click so the line's own action does not also run. */
export function EntryButton({ title, path, initial }: { title: string; path: string; initial: Obj }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="linkbtn"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {t('entry.open')}
      </button>
      {open && <EntryDialog title={title} path={path} initial={initial} onClose={() => setOpen(false)} />}
    </>
  );
}
