// Tiếng Việt cho CV dạng trang (vòng 004): trình đọc của nhà tuyển dụng và trang của người duyệt. Cùng khóa với pageview.en.ts.
import type { pageviewEn } from './pageview.en';

export const pageviewVi: Record<keyof typeof pageviewEn, string> = {
  'pv.label': 'Các trang CV',
  'pv.view.label': 'Cách đọc CV này',
  'pv.view.original': 'File gốc',
  'pv.view.masked': 'Đã ẩn danh tính',
  'pv.view.text': 'Văn bản đã đọc',
  'pv.altOriginal': 'Trang {n} trên {total}, CV như lúc tải lên',
  'pv.altMasked': 'Trang {n} trên {total}, thông tin riêng tư đã ẩn',
  'pv.noteOriginal': 'Đây là file như lúc tải lên. Không thể tải về từ đây.',
  'pv.noteMasked': 'Thông tin riêng tư được thay bằng dấu, giống như CV gửi cho AI.',
  'pv.textOnly': 'Loại file này được hiển thị dạng văn bản.',
  'pv.failed': 'Không tải được trang này.',
  'pv.guestH': 'CV, đã ẩn danh tính',
  'pv.guestAlt': 'Trang {n} trên {total}, đã ẩn danh tính',
  'pv.pending': 'Đang chuẩn bị',
  'pv.pendingLong': 'Trang này đang được chuẩn bị. Một lát nữa sẽ hiện ở đây.',
  'pv.stillPending': 'Trang này mất nhiều thời gian hơn thường lệ. Hãy mở lại liên kết sau vài phút.',
  'pv.withheld': 'Trang này không thể hiển thị khi đã ẩn danh tính. Hãy đọc phần văn bản bên dưới.',
  'pv.withheldChip': 'Không hiển thị',
};
