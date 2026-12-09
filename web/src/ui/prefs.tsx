import { useState } from 'react';
import { getLang, setLang, t } from '../i18n';
import { store } from './store';
import { Icon } from './Icon';

// DONE 78: light or dark; the client's colour stays the accent in both. DONE 77: English or Vietnamese.
// Both choices are kept in this browser (localStorage `theme`, `lang`).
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

/** The two switches: theme (one icon button that flips it) and language (VI / EN). */
export function Prefs() {
  const [theme, setTheme] = useTheme();
  const lang = getLang();
  return (
    <div className="prefs">
      <button
        className="btn ghost icon"
        aria-label={theme === 'dark' ? t('prefs.light') : t('prefs.dark')}
        title={theme === 'dark' ? t('prefs.light') : t('prefs.dark')}
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
      </button>
      <div className="seg small" role="group" aria-label={t('prefs.lang')}>
        <button aria-pressed={lang === 'vi'} onClick={() => setLang('vi')} lang="vi" title="Tiếng Việt">
          VI
        </button>
        <button aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en" title={t('prefs.langEn')}>
          EN
        </button>
      </div>
    </div>
  );
}
