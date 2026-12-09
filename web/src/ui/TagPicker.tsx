import { useId, useMemo, useRef, useState } from 'react';
import type { Named } from '../api/types';
import { t, tn } from '../i18n';

// DONE 72: a tag is picked by typing. The box filters the tag list while you type and offers "make" for new text.
// No dropdown of every tag: at most SHOWN matches are listed, so 500 tags read the same as 5.
const SHOWN = 8; // agent-set; d995f05:.agents/decisions.md

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

/** Tags whose name holds the typed text; names that start with it first. Accents do not matter ("ky nang" finds "kỹ năng"). */
export function matchTags(all: Named[], typed: string, skip: Set<string> = new Set()): Named[] {
  const q = norm(typed);
  const pool = all.filter((x) => !skip.has(x.id));
  if (!q) return pool.slice(0, SHOWN);
  const hits = pool.filter((x) => norm(x.name).includes(q));
  hits.sort((a, b) => Number(!norm(a.name).startsWith(q)) - Number(!norm(b.name).startsWith(q)) || a.name.localeCompare(b.name));
  return hits;
}

/**
 * A search box for tags. `onPick` gets an existing tag; `onCreate` (when given) gets typed text that matches no tag.
 * The list opens while the box has focus and closes on Escape.
 */
export function TagPicker({
  tags,
  onPick,
  onCreate,
  skip,
  label,
  placeholder,
  autoFocus,
  width,
}: {
  tags: Named[];
  onPick: (t: Named) => void;
  onCreate?: (name: string) => void;
  skip?: Set<string>;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  width?: number;
}) {
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(!!autoFocus);
  const [at, setAt] = useState(0);
  const id = useId();
  const box = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => matchTags(tags, typed, skip), [tags, typed, skip]);
  const exact = hits.some((x) => norm(x.name) === norm(typed));
  const canMake = !!onCreate && typed.trim().length > 1 && !exact;
  const shown = hits.slice(0, SHOWN);
  const options = shown.length + (canMake ? 1 : 0);

  const choose = (i: number) => {
    if (i < shown.length) onPick(shown[i]);
    else if (canMake) onCreate!(typed.trim());
    else return;
    setTyped('');
    setAt(0);
    setOpen(false); // gate 2, G2-2: the list closes on a pick, so it never covers the dialog's buttons
  };

  return (
    <div className="tagpick" style={{ width }} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <input
        ref={box}
        className="input"
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={id}
        aria-autocomplete="list"
        aria-label={label}
        placeholder={placeholder ?? t('tags.search')}
        value={typed}
        autoFocus={autoFocus}
        onFocus={() => setOpen(true)}
        onChange={(e) => (setTyped(e.target.value), setAt(0), setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), setAt((x) => Math.min(options - 1, x + 1)));
          else if (e.key === 'ArrowUp') (e.preventDefault(), setAt((x) => Math.max(0, x - 1)));
          else if (e.key === 'Enter') (e.preventDefault(), choose(at));
          else if (e.key === 'Escape' && open) (e.stopPropagation(), setOpen(false));
        }}
      />
      {open && (
        <ul className="tagpick-list" id={id} role="listbox" aria-label={label}>
          {shown.map((x, i) => (
            <li key={x.id} role="option" aria-selected={i === at}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)} onMouseEnter={() => setAt(i)}>
                {x.name}
              </button>
            </li>
          ))}
          {canMake && (
            <li role="option" aria-selected={at === shown.length}>
              <button type="button" tabIndex={-1} className="make" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(shown.length)} onMouseEnter={() => setAt(shown.length)}>
                {t('tags.create', { name: typed.trim() })}
              </button>
            </li>
          )}
          {!options && <li className="hint none">{typed ? t('tags.none') : t('tags.empty')}</li>}
          {hits.length > SHOWN && <li className="hint more">{tn('tags.more', hits.length - SHOWN)}</li>}
        </ul>
      )}
    </div>
  );
}

/** A tag filter: the chosen tag in a chip with a clear button, else the search box. */
export function TagFilter({ tags, value, onChange, width = 220 }: { tags: Named[]; value?: string; onChange: (id: string | undefined) => void; width?: number }) {
  const cur = value ? tags.find((x) => x.id === value) : undefined;
  if (value)
    return (
      <span className="tagchosen">
        <span className="hint">{t('tags.tag')}</span>
        <span className="chip on">{cur?.name || value}</span>
        <button type="button" className="linkbtn" onClick={() => onChange(undefined)} aria-label={t('tags.clear', { name: cur?.name || '' })}>
          {t('tags.clearShort')}
        </button>
      </span>
    );
  return <TagPicker tags={tags} onPick={(x) => onChange(x.id)} label={t('tags.filter')} placeholder={t('tags.filterBy')} width={width} />;
}
