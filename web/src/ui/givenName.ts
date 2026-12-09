// The name to use after "Email". Vietnamese order puts the given name last: when the first word is a Vietnamese family
// name, or the name has a Vietnamese-only letter and 2+ words, take the last word; otherwise the first (Western order,
// even when the family name is last: "Clara Nguyen"). Matches with and without accents, any case.
const FAMILY = new Set('nguyen tran le pham hoang huynh phan vu vo dang bui do ho ngo duong ly trinh dinh mai luong truong doan ha cao lam ta thai chau dao to tang quach phung vuong luu la kieu tu van'.split(' '));
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Vietnamese-only letters (a-breve, a-circumflex, d-stroke, e-circumflex, o-circumflex, o-horn, u-horn) or a tone mark (grave, acute, tilde, hook, dot below)
const VN_ONLY = /[ăâđêôơư]|[̣̀́̃̉]/i;

export function givenName(full: string): string {
  const w = full.trim().split(/\s+/);
  if (w.length < 2) return w[0] || '';
  const vn = FAMILY.has(fold(w[0] ?? '')) || VN_ONLY.test(full.normalize('NFC')) || VN_ONLY.test(full.normalize('NFD'));
  return (vn ? w[w.length - 1] : w[0]) ?? '';
}
