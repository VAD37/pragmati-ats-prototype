// The name to use after "Email": Vietnamese names put the given name last, so when the first word is a common family
// name take the last word; otherwise the first (Western order). Matches with and without accents.
const FAMILY = new Set(['nguyen', 'tran', 'le', 'pham', 'hoang', 'huynh', 'phan', 'vu', 'vo', 'dang', 'bui', 'do', 'ho', 'ngo', 'duong', 'ly']);
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function givenName(full: string): string {
  const w = full.trim().split(/\s+/);
  return w.length > 1 && FAMILY.has(fold(w[0])) ? w[w.length - 1] : w[0] || '';
}
