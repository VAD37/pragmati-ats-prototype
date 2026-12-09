import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useMe } from '../../session';
import { brandVars } from '../../ui/brand';
import { t } from '../../i18n';

/** True while the window is at least `px` wide; follows resizing. */
export function useWide(px = 1366) {
  const q = `(min-width: ${px}px)`;
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia(q);
    const f = () => setOn(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [q]);
  return on;
}

/** Where a docked drawer starts: under a top bar when the world puts the pages in one (Ochre from 768 px), else at 0. */
function useTopBar(on: boolean) {
  const [top, setTop] = useState(0);
  useEffect(() => {
    if (!on) return setTop(0);
    const read = () => {
      const r = document.querySelector('.side')?.getBoundingClientRect();
      setTop(r && r.width > window.innerWidth / 2 && r.height < 160 && r.top <= 0 ? Math.round(r.bottom) : 0);
    };
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [on]);
  return top;
}

/** A key typed into a field, or while a menu or dialog is open, belongs to that control, not to the drawer. */
export function keyIsFree(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return false;
  const el = e.target instanceof HTMLElement ? e.target : null;
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return false;
  return !document.querySelector('.scrim, .menu');
}

/**
 * The candidate drawer. From 1366 px it is docked: the page leaves room for it, the list stays beside it.
 * Under that it lies over the list; under 768 px it fills the screen.
 * Escape closes. j and k (and the up and down arrows, outside the scrolling body) go to the next and previous person.
 * Focus goes into the drawer on open and back to the list row on close.
 */
export function Over({ onClose, onPrev, onNext, docked, label, children }: { onClose: () => void; onPrev?: () => void; onNext?: () => void; docked?: boolean; label?: string; children: ReactNode }) {
  const me = useMe();
  const ref = useRef<HTMLElement>(null);
  const fns = useRef({ onClose, onPrev, onNext });
  fns.current = { onClose, onPrev, onNext };
  const isDocked = useRef(!!docked);
  isDocked.current = !!docked;
  const top = useTopBar(!!docked);
  useEffect(() => {
    const active = document.activeElement;
    const before = active instanceof HTMLElement ? active : null;
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // One Escape closes the top layer only: a menu, the account menu or the bell list first, the drawer after.
        if (!e.defaultPrevented && !document.querySelector('.scrim, .menu, .account-pop, .recent')) fns.current.onClose();
        return;
      }
      // Overlaid (not docked) the drawer is modal: Tab stays inside it, unless a menu opened from outside it has the focus.
      if (e.key === 'Tab' && !isDocked.current && ref.current) {
        const el = e.target instanceof HTMLElement ? e.target : null;
        if (el?.closest('.scrim, .menu, .account-pop, .recent')) return;
        const box = ref.current;
        const items = [...box.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled') && x.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const inside = !!el && box.contains(el) && el !== box;
        if (!inside) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && el === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && el === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
      if (!keyIsFree(e) || e.shiftKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      // In the drawer's scrolling body the arrows scroll the text; j and k still move.
      const arrowsFree = !el?.closest('.drawer-body');
      const next = e.key === 'j' || (arrowsFree && e.key === 'ArrowDown');
      const prev = e.key === 'k' || (arrowsFree && e.key === 'ArrowUp');
      if (!next && !prev) return;
      e.preventDefault();
      (next ? fns.current.onNext : fns.current.onPrev)?.();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      const row = document.querySelector<HTMLElement>('.cvrow.on .cvrow-main, .librow.on');
      (row || before)?.focus?.({ preventScroll: true });
    };
  }, []);
  // In a portal on <body>: the page's rise (a transform) would make `position: fixed` scroll with the page.
  return createPortal(
    <div className="branded ql-wrap" style={brandVars(me.client)}>
      <aside className={`drawer ql-over${docked ? ' docked' : ''}`} ref={ref} tabIndex={-1} role={docked ? 'complementary' : 'dialog'} aria-label={label || t('ql.label')} style={top ? { top } : undefined}>
        {children}
      </aside>
    </div>,
    document.body,
  );
}
