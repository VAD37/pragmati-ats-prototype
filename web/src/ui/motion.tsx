import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

// Small motion helpers. Each one explains a change, lasts 150 to 400 ms, never blocks a click,
// and does nothing when the browser asks for reduced motion. Patterns: .agents/docs/ui-style.md.

export const reduced = () => typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off');

/** A number that counts up to its value (400 ms), and counts again from where it was when it changes. */
export function Num({ value, format = (n: number) => n.toLocaleString('en') }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(() => (reduced() ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    if (reduced()) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 400);
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round(a + (value - a) * e);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="num">{format(shown)}</span>;
}

/**
 * A group of cards with a soft light that follows the pointer. One listener for the group;
 * each child with class "glow" gets --mx and --my, read by CSS.
 */
export function GlowGroup({ as: Tag = 'div', className = '', children, style }: { as?: 'div' | 'ul' | 'section'; className?: string; children: ReactNode; style?: CSSProperties }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const move = (e: PointerEvent) => {
      for (const c of el.querySelectorAll<HTMLElement>('.glow')) {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--mx', `${e.clientX - r.left}px`);
        c.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
    };
    el.addEventListener('pointermove', move);
    return () => el.removeEventListener('pointermove', move);
  }, []);
  const T = Tag as 'div';
  return (
    <T ref={ref as React.RefObject<HTMLDivElement>} className={`glow-group ${className}`} style={style}>
      {children}
    </T>
  );
}

/** Index for a staggered arrival: style={stagger(i)} on each item of a list with class "stagger". */
export const stagger = (i: number): CSSProperties => ({ ['--i' as string]: Math.min(i, 12) }) as CSSProperties;

/** True for 600 ms after `value` changes (not on first render): drives a one-off "this changed" flash. */
export function useChanged(value: unknown) {
  const first = useRef(true);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setOn(true);
    const t = setTimeout(() => setOn(false), 600);
    return () => clearTimeout(t);
  }, [value]);
  return on;
}
