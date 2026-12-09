// The name to use after "Email". Vietnamese order puts the given name last: when the first word is a Vietnamese family
// name, or the name has a Vietnamese-only mark and 2+ words, take the last word; otherwise the first (Western order).
// A family name LAST with a non-family first word ("Clara Nguyen", "Anh Nguyễn") is Western order: take the first. Matches with and without accents, any case.
const FAMILY = new Set('nguyen tran le pham hoang huynh phan vu vo dang bui do ho ngo duong ly trinh dinh mai luong truong doan ha cao lam ta thai chau dao to tang quach phung vuong luu la kieu tu van'.split(' '));
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Marks only Vietnamese uses, tested on the NFD form: breve (a-breve), d-stroke, horn (o-horn, u-horn), dot below, hook above.
// The circumflex, grave, acute and tilde are shared with French, Spanish and Portuguese names, so they do not count.
const VN_ONLY = /đ|[\u0306\u031B\u0323\u0309]/i;

export function givenName(full: string): string {
  const w = full.trim().split(/\s+/);
  if (w.length < 2) return w[0] || '';
  const first = FAMILY.has(fold(w[0] ?? ''));
  const last = FAMILY.has(fold(w[w.length - 1] ?? ''));
  const vn = first || VN_ONLY.test(full.normalize('NFD'));
  return (vn && !(last && !first) ? w[w.length - 1] : w[0]) ?? '';
}
