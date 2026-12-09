// Tiếng Việt cho CV dạng trang (vòng 004): trình đọc của nhà tuyển dụng và trang của người duyệt. Cùng khóa với pageview.en.ts.
import type { pageviewEn } from './pageview.en';

export const pageviewVi: Record<keyof typeof pageviewEn, string> = {
  'pv.label': 'Các trang CV',
  'pv.view.label': 'Cách đọc CV này',
  'pv.view.original': 'File gốc',
  'pv.view.masked': 'Đã ẩn danh tính',
  'pv.view.text': 'Văn bản đã đọc',
  'pv.altOriginal': 'Trang {n}/{total}',
  'pv.altMasked': 'Trang {n} trên {total}, thông tin riêng tư đã ẩn',
  'pv.noteOriginal': 'File đã tải lên, chỉ xem tại đây (không tải xuống)',
  'pv.noteMasked': 'Thông tin cá nhân được thay bằng dấu.',
  'pv.textOnly': 'Loại file này được hiển thị dạng văn bản.',
  'pv.failed': 'Không tải được trang này.',
  'pv.guestH': 'CV, đã ẩn danh tính',
  'pv.guestAlt': 'Trang {n} trên {total}, đã ẩn danh tính',
  'pv.pending': 'Đang chuẩn bị',
  'pv.pendingLong': 'Đang chuẩn bị trang này. Chờ một lát.',
  'pv.stillPending': 'Trang này mất nhiều thời gian hơn thường lệ.',
  'pv.waiting': 'Chưa sẵn sàng. Đang kiểm tra lại.',
  'pv.checkAgain': 'Kiểm tra lại',
  'pv.withheld': 'Không hiện trang này khi đã ẩn danh tính. Đọc phần chữ bên dưới.',
  'pv.withheldShort': 'Không hiện trang này khi đã ẩn danh tính. Xem quá trình làm việc bên dưới.',
  'pv.withheldRec': 'Không hiện trang này khi đã ẩn danh tính. Dùng bản chữ.',
  'pv.withheldChip': 'Không hiển thị',
};
