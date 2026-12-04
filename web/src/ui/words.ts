import { isKey, t } from '../i18n';

const plain = (code: string) => code.replace(/[._]/g, ' ');

/** The words for an event name (`link.made`), in the reader's language; an unknown name shows plain, never as a code. */
export const eventWord = (name: string): string => {
  const k = `ev.${name}`;
  return isKey(k) ? t(k) : plain(name);
};

/** The words for a field name of an entry (`consent_at`); the raw name stays one click further, in the raw JSON. */
export const fieldWord = (name: string): string => {
  const k = `fld.${name}`;
  if (isKey(k)) return t(k);
  const s = plain(name);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
