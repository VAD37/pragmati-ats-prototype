import { useState } from 'react';
import { getLang, setLang, t } from '../i18n';
import { store } from './store';
import { Icon } from './Icon';

// Theme (light, dark), language (VI, EN) and look (the visual world). All three are kept in this browser
// (localStorage `theme`, `lang`, `world`). The client's colour stays the action colour in every combination.
export type Theme = 'light' | 'dark';

export function startTheme() {
  const saved = store.get('theme');
  const theme: Theme = saved === 'dark' || saved === 'light' ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
}

function useTheme(): [Theme, (x: Theme) => void] {
  const [cur, setCur] = useState<Theme>(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  return [
    cur,
    (x: Theme) => {
      document.documentElement.dataset.theme = x;
      store.set('theme', x);
      setCur(x);
    },
  ];
}

/** One icon button that flips light and dark. */
export function ThemeButton() {
  const [theme, setTheme] = useTheme();
  const label = theme === 'dark' ? t('prefs.light') : t('prefs.dark');
  return (
    <button className="btn ghost icon" aria-label={label} title={label} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  );
}

/** VI / EN, two buttons. */
export function LangSwitch() {
  const lang = getLang();
  return (
    <div className="seg small" role="group" aria-label={t('prefs.lang')}>
      <button aria-pressed={lang === 'vi'} onClick={() => setLang('vi')} lang="vi" title="Tiếng Việt">
        VI
      </button>
      <button aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en" title={t('prefs.langEn')}>
        EN
      </button>
    </div>
  );
}

/** Theme and language side by side (sign-in, guest page). */
export function Prefs() {
  return (
    <div className="prefs">
      <ThemeButton />
      <LangSwitch />
    </div>
  );
}

/** Theme in two labelled choices, for the account menu. */
export function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="seg small" role="group" aria-label={t('prefs.theme')}>
      <button aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
        <Icon name="sun" />
        {t('prefs.light')}
      </button>
      <button aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
        <Icon name="moon" />
        {t('prefs.dark')}
      </button>
    </div>
  );
}

// Visual worlds, compared on one server: <html data-world>. The first-paint script in index.html sets it before CSS.
// `celadon` is the default (owner, 9 Dec). styles.css holds the base tokens (they are Ink's); each world file remaps them.
export const WORLDS = ['celadon', 'ink', 'ochre', 'seal'] as const;
export type World = (typeof WORLDS)[number];
const isWorld = (x: string): x is World => WORLDS.some((w) => w === x);

export function WorldSwitch() {
  const start = document.documentElement.dataset.world || 'celadon';
  const [cur, setCur] = useState<World>(isWorld(start) ? start : 'celadon');
  const pick = (x: World) => {
    document.documentElement.dataset.world = x;
    store.set('world', x);
    setCur(x);
  };
  return (
    <div className="seg small world-switch" role="group" aria-label={t('prefs.world')} data-testid="world-switch">
      {WORLDS.map((w) => (
        <button key={w} aria-pressed={cur === w} onClick={() => pick(w)} data-world-id={w}>
          <i className={`world-chip w-${w}`} aria-hidden="true" />
          {t(`prefs.world.${w}`)}
        </button>
      ))}
    </div>
  );
}
