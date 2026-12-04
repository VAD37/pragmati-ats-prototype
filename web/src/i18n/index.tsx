// Screen words in two languages (DONE 77). Every word on a translated screen comes from `en.ts` or `vi.ts`;
// data from the server is shown unchanged. The choice is kept in the browser (`lang`).
// Each language is its own chunk, loaded before the first render (English) or on first use.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { restore, snapshot, type Snap } from './keep';
import type { Key } from './en';
import { store } from '../ui/store';

export type Lang = 'en' | 'vi';
export type Dict = Record<Key, string>;
type Base<K> = K extends `${infer B}.one` ? B : never;
export type PluralKey = Base<Key>;
type Vars = Record<string, string | number>;

export type { Key };
export const isKey = (k: string): k is Key => k in dict;

let dict: Partial<Dict> = {};
let lang: Lang = 'en';
export const getLang = () => lang;
/** The locale for numbers and dates. */
export const locale = () => (lang === 'vi' ? 'vi-VN' : 'en-GB');

const fill = (s: string, v?: Vars) =>
  v ? s.replace(/\{(\w+)\}/g, (m, n: string) => (v[n] === undefined ? m : typeof v[n] === 'number' ? v[n].toLocaleString(locale()) : String(v[n]))) : s;

/** One screen word, with {name} slots filled. */
export function t(k: Key, v?: Vars): string {
  return fill(dict[k] ?? k, v);
}
/** A count with its noun: `x.one` for 1, else `x.other`. {n} is the count. */
export function tn(k: PluralKey, n: number, v?: Vars): string {
  const key: Key = n === 1 ? `${k}.one` : `${k}.other`;
  return t(key, { ...v, n });
}

async function load(l: Lang): Promise<Dict> {
  return l === 'vi' ? (await import('./vi')).vi : (await import('./en')).en;
}
const saved = (): Lang => (store.get('lang') === 'vi' ? 'vi' : 'en');

/** Call before the first render, so a saved choice shows from the first paint. */
export async function startLang() {
  lang = saved();
  dict = await load(lang);
  document.documentElement.lang = lang;
}

let change: ((l: Lang) => void) | null = null;
export function setLang(l: Lang) {
  change?.(l);
}

/** Holds the language. A change remounts the app under it, so every word is read again. */
export function LangProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<Lang>(lang);
  const root = useRef<HTMLDivElement>(null);
  const kept = useRef<Snap>([]);
  useEffect(() => {
    restore(root.current, kept.current);
    kept.current = [];
  }, [cur]);
  change = (l: Lang) => {
    kept.current = snapshot(root.current);
    void load(l).then((d) => {
      dict = d;
      lang = l;
      store.set('lang', l);
      document.documentElement.lang = l;
      setCur(l);
    });
  };
  return <div key={cur} ref={root} className="lang-root">{children}</div>;
}
