import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useMe } from '../../session';
import { brandVars } from '../../ui/brand';
import { t } from '../../i18n';

/**
 * A CV opens in a preview over the list (DONE 90): the list stays where it is, under the panel, and stays usable
 * on its left. One click on Close, or Escape, closes it. Focus goes into the panel and comes back to the row.
 */
export function Over({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const me = useMe();
  const ref = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const active = document.activeElement;
    const before = active instanceof HTMLElement ? active : null;
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      // A menu or a dialog opened from the panel handles its own Escape first.
      if (e.key === 'Escape' && !document.querySelector('.scrim, .menu')) close.current();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      const row = document.querySelector<HTMLElement>('.cvrow.on .cvrow-main');
      (row || before)?.focus?.({ preventScroll: true });
    };
  }, []);
  // In a portal on <body>: the page's rise (a transform) would make `position: fixed` scroll with the page.
  return createPortal(
    <div className="branded ql-wrap" style={brandVars(me.client)}>
      <aside className="ql-over" ref={ref} tabIndex={-1} role="complementary" aria-label={t('ql.label')}>
        {children}
      </aside>
    </div>,
    document.body,
  );
}
