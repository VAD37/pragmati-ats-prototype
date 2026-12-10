// Tiếng Việt cho ui-m: trang Mô-đun, câu hỏi khi tạo vị trí, chọn ngày nhanh, các màn hình ít bấm.
// Cùng các khóa với modules.en.ts. "CV" giữ nguyên như nhà tuyển dụng vẫn nói.
import type { modulesEn } from './modules.en';

export const modulesVi: Record<keyof typeof modulesEn, string> = {
  'nav.modules': 'Tích hợp',
  'mod.title': 'Mô-đun và tích hợp',
  'mod.sub': 'Đây là các mô-đun của hệ thống tuyển dụng. Các dịch vụ bên ngoài được mô phỏng trong bản thử nghiệm này.',
  'mod.view': 'Xem các tích hợp',
  'mod.absent': 'Chưa cài đặt',
  'posting.viewDraft': 'Xem bản nháp',
  'posting.reviewCriteria': 'Xem lại tiêu chí',
  'posting.manualCriteria': 'Xem mô tả vị trí rồi thêm hoặc sửa các tiêu chí bên dưới.',
  'posting.status': 'Trạng thái vị trí',
  'posting.open': 'Đang tuyển trong ATS',
  'posting.draft': 'Bản nháp',
  'posting.openHelp': 'Đã xác nhận tiêu chí. Bạn có thể sàng lọc CV và lập danh sách chọn cho vị trí này.',
  'posting.closedHelp': 'Vị trí đã đóng, không nhận thêm CV.',
  'posting.draftHelp': 'Xác nhận tiêu chí tuyển dụng để bắt đầu sàng lọc CV.',
  'posting.boards': 'Quản lý tin tuyển dụng và kiểm tra trạng thái đăng tin trực tiếp trên từng trang việc làm.',
  'mod.on': 'Đang bật',
  'mod.off': 'Đang tắt',
  'mod.last': 'Việc gần nhất',
  'mod.never': 'Chưa ghi nhận hoạt động.',
  'mod.none': 'Khách hàng này chỉ dùng phần lõi.',
  'mod.noneLong': 'Mọi bước đều chạy được khi không có mô-đun: tạo vị trí, xác nhận tiêu chí, tải CV, sàng lọc, lập danh sách chọn, gửi duyệt.',
  'mod.error': 'Không tải được danh sách mô-đun. Thử lại.',
  'mod.count.one': '{n} mô-đun',
  'mod.count.other': '{n} mô-đun',

  // What a module last did, by the stable code the server sends with the line (values in braces come from the server too).
  'last.module.confirmed': 'Một người chọn tiếp tục sau khi mô-đun đặt câu hỏi.',
  'last.module.failed': 'Dừng vì lỗi và đã được bỏ qua.',
  'last.import.started': 'Đã bắt đầu nhập: {files} tệp, trong đó {repeats} tệp đã có.',
  'last.link.opened': 'Đã báo cho người gửi rằng một người duyệt vừa mở liên kết.',
  'last.review.answered': 'Đã báo cho người gửi rằng một người duyệt vừa trả lời.',
  'last.link.made': 'Đã gửi danh sách chọn {people} người cho khách hàng cuối.',
  'last.review.confirmed': 'Nhà tuyển dụng đã xác nhận câu trả lời của khách hàng cuối: {accepted} nhận, {held} chờ, {declined} loại.',
  'last.person.restricted': 'Đã giữ một người được nhận trong một nhóm khách hàng.',

  'ask.title': 'Kiểm tra trước khi làm tiếp',
  'ask.go': 'Vẫn tiếp tục',
  'ask.back': 'Chọn vị trí khác',
  'ask.note': 'Nếu tiếp tục, vị trí sẽ được tạo và lựa chọn của bạn được ghi vào nhật ký.',

  'qd.date': 'Chọn ngày',
  'qd.days.one': 'Sau {n} ngày',
  'qd.days.other': 'Sau {n} ngày',
  'qd.quick': 'Chọn nhanh',

  'jobs.upload': 'Tải CV lên',
  'jobs.openList': 'Mở danh sách',
  'jobs.th.actions': 'Thao tác',
  'nj.tplOneClick': 'Một cú bấm tạo vị trí từ mẫu và mở nó ra. Muốn đổi tên hoặc nội dung, dùng biểu mẫu bên dưới.',
};
