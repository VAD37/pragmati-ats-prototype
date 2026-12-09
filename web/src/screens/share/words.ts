import { isKey, t } from '../../i18n';

// Words for the codes the server sends. The codes are the core's (levels, kinds of detail, link states); the words are the dictionary's.
const word = (prefix: string, code: string): string => {
  const k = `${prefix}.${code}`;
  return isKey(k) ? t(k) : code.replace(/_/g, ' ');
};
export const levelName = (l: string) => word('lvl', l);
export const levelHint = (l: string) => word('lvlHint', l);
/** Who sees what, for the send dialog: starts with the person's given name. */
export const levelSees = (l: string, name: string) => (l === 'anonymous' ? t('lvlSees.anonymous', { name }) : l === 'masked' ? t('lvlSees.masked', { name }) : l === 'original' ? t('lvlSees.original', { name }) : levelHint(l));
/** The kinds of detail a level may hide: the platform's own list (the mask), not a client's. */
export const KINDS = ['name', 'email', 'phone', 'id_number', 'link', 'address', 'birth_date', 'pay', 'employer'];
export const kindName = (k: string) => word('kind', k);
export const stateName = (s: string) => word('lkState', s);
export const stateHint = (s: string) => word('lkHint', s);
export const answerName = (v: string) => word('ans', v);

/** The words of an error, whatever was thrown. */
export const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** "Names 12, Phones 5" from a count per kind. */
export const kindsList = (c: Record<string, number>) =>
  Object.entries(c)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${kindName(k)} ${n}`)
    .join(', ');

/** Copies text; true when it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let done = false;
    try {
      done = document.execCommand('copy');
    } catch {
      done = false;
    }
    ta.remove();
    return done;
  }
}
